import type { StudyPlace } from '../game/coursework';
import { enrolledCourses } from '../game/schedule';
import { finishVisit, visitMinutes, visitStatus } from '../game/advising';
import { currentDay } from '../game/state';
import { parkOpen } from './park';
import { ariItems } from './backpack';
import { returnToAri, stolenItem } from '../game/backpack';
import { formatMoney } from '../game/money';
// Content: who lives in the Square, where they stand, and what they say.
// Dialogue scripts are async functions so branching reads top-to-bottom.
import { finishActivity, minutes } from '../game/activities';
import type { Look, Art } from '../world/character';
import type { Pt } from '../world/geometry';
import { SPEAKERS } from './speakers';
import { say, endTalk, type Choice, Speaker } from '../ui/dialogue';
import { save, session, addMoney, bumpFriend, persist, dailyStats } from '../game/state';
import { toast } from '../ui/dom';
import { firstSession } from '../game/schedule';
import { fmtClock } from '../game/state';
import { daysOn, setStoryFlag, nextGoal, lunchRushLocked } from '../game/days';
import { questStep } from '../game/pianoQuest';
import { ContactId, wantsToOffer, declineOffer, saveNumber, hasNumber } from '../game/contacts';

/** Hooks the scripts can call back into the game. */
export interface GameHooks {
  openChess(hustlerId: string, mode?: 'practice' | 'final'): void;
  openAlbert(): void;
  openStudy(place: StudyPlace): void;
  openLunchRush(): void;
  openJazzHands(): void;
  enterClass(course: import('./courses').Course): void;
  openPianoClass(): void;
  openLookalike(): void;
  openSquirrelWhisperer(): void;
  startHeist(): void;
  heistActive(): boolean;
  flashScreen(color: number): void;
  playerHasHalalBuff(): boolean;
  raceActive(): boolean;
  /** Cost of in-race interactions, in game seconds. */
  spendRaceTime(sec: number): void;
  openSubway(): void;
  snapPhoto(id: string): void;
}

export type Behavior = 'static' | 'wander' | 'chaser' | 'tourist';

export interface NpcDef {
  id: string;
  name: string;
  look: Look;
  behavior: Behavior;
  /** Resolved at spawn time once map data is available. */
  at: () => Pt;
  speaker: Speaker;
  talk?: (h: GameHooks) => Promise<void>;
  /** Ambient lines said when the player walks by. */
  barks?: string[];
  wanderRadius?: number;
  speed?: number;
  /** Draw as an object instead of a person. */
  prop?: 'kiosk' | 'subway' | 'photo' | 'desk';
  /** Sign drawn over a 'desk' prop, e.g. '🛏️ GODDARD'. */
  sign?: string;
  /** Prompt verb for props, e.g. 'Enter' → "Enter W 4 St station". Default 'Use'. */
  verb?: string;
  /** Shows a bobbing "game here" badge above the NPC, e.g. '🥙 Lunch Rush'. */
  game?: string;
  /** Pixel-art sprite; falls back to the procedural look. */
  art?: Art;
}

const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

// ---------------------------------------------------------------- scripts
async function guardTalk(h: GameHooks) {
  const s = SPEAKERS.guard;
  const course = firstSession();
  if (course) {
    const late = session.clock >= course.end;
    const choice = await say(s, `${course.title} · ${course.room}. ${late ? 'You can still catch the make-up session.' : 'Your first meeting starts at ' + fmtClock(course.start) + '.'}`, [
      { text: 'I’m here for class.', detail: 'Attend first class' }, 'I’ll come back later.',
    ]);
    endTalk();
    if (choice === 0) h.enterClass(late ? { ...course, end: session.clock + 15 } : course);
    return;
  }
  const f = save.friendship.guard ?? 0;
  const greet =
    f === 0 ? 'Silver Center. ID, please. Tap it on the reader.' :
    f < 3 ? 'You again. Tap it, let\'s see if it works today.' :
    f < 6 ? 'My favorite student. Go on, tap.' :
    'Don\'t even tap. I know your face. ...Okay, tap anyway, rules are rules.';
  const c = await say(s, greet, [
    { text: 'Yep, here you go.', detail: 'Tap NYU ID' },
    { text: 'Are the elevators always this slow?', done: !!save.flags.stairsTip }, 'Just wanted to say hi.', 'I’ll come back later.',
  ]);
  if (c === 0) {
    const fails = Math.random() < Math.max(0.12, 0.45 - f * 0.06);
    if (fails) {
      await say(SPEAKERS.you, '*tap* ...  *red light*  ...*tap tap*');
      await say(s, pick([
        'Red light. Did you put it in the same pocket as your phone again? Magnets, my friend.',
        'Card Center\'s at 7 Washington Place if it keeps doing that. Tell them Reggie sent you. They won\'t care, but tell them.',
        'Wipe it on your shirt. ...No, really, sometimes that works.',
      ]));
      const c2 = await say(SPEAKERS.you, 'Seriously?', [
        { text: 'Hang on, let me try again.', detail: 'Wipe ID on shirt' },
        { text: 'Can I use my phone?', detail: 'NYU Mobile ID' },
      ]);
      await say(s, c2 === 0 ? '*green light* There you go. Shirt technology.' : 'Phone works. Welcome to the future. Go on up.');
      if (h.raceActive()) h.spendRaceTime(20);
    } else {
      await say(SPEAKERS.you, '*tap*  ...*beep* ✅');
      await say(s, pick(['Have a good class.', 'Go learn something.', 'Elevators are to the left. Good luck with those.']));
    }
    bumpFriend('guard');
  } else if (c === 1) {
    if (f >= 3) {
      await say(s, 'Between you and me? Between :50 and :00 the elevators are a lost cause. Take the stairs. Every floor is like eight seconds if you hustle.');
      save.flags.stairsTip = true;
      persist();
      toast('Tip unlocked: stairs beat Silver elevators at class change', 'good');
    } else {
      await say(s, 'The elevators? Ha. Talk to me after I\'ve seen you a few more times.');
    }
    bumpFriend('guard');
  } else if (c === 2) {
    await say(s, pick([
      'Hi yourself. You know how many people say hi to me? Like four. You\'re number five.',
      'I\'ve been at this desk eleven years. I\'ve seen three deans, two renovations, and one guy try to ride a scooter through the lobby.',
      'Rain or shine, I\'m here. Like the pigeons, but with a pension.',
    ]));
    bumpFriend('guard');
  }
  if (!h.raceActive() && (save.friendship.guard ?? 0) >= 4) await offerNumber('guard', s, 'You\'re alright. Here\'s my number, for building emergencies. Real ones.');
  endTalk();
}

/** One line and two buttons. Returns true if saved. */
async function offerNumber(id: ContactId, s: Speaker, line: string): Promise<boolean> {
  const f = save.friendship[id] ?? 0;
  if (!wantsToOffer(id, f)) return false;
  const c = await say(s, line, [{ text: 'Yeah, let’s swap numbers.', detail: 'Save contact' }, 'Maybe another time.']);
  if (c === 0) { saveNumber(id); return true; }
  declineOffer(id, f);
  return false;
}

const MENU: { id: string; label: string; price: number }[] = [
  { id: 'chicken', label: 'Chicken over rice', price: 9 },
  { id: 'lamb', label: 'Lamb over rice', price: 10 },
  { id: 'combo', label: 'Combo over rice', price: 11 },
  { id: 'falafel', label: 'Falafel wrap', price: 7 },
];

// Wallet details belong in player choices and receipts, never spoken lines.
function walletAfter(price: number) {
  return save.money >= price ? ` · $${formatMoney(save.money - price)} left` : '';
}

async function halalTalk(h: GameHooks) {
  const s = SPEAKERS.halal;
  if (h.raceActive()) {
    const c = await say(s, 'In a hurry, my friend? I’ve got a combo ready to go.', [
      { text: 'I’ll take it to go, thanks!', detail: `$11 · ~45 sec${walletAfter(11)}` },
      'Sorry, gotta run!',
    ]);
    if (c === 0) {
      if (save.money < 11) await say(SPEAKERS.you, 'I’m short on cash. I’ll come back after class.');
      else { buy('combo', 11); h.spendRaceTime(45); await say(s, 'Go go go! White sauce is inside. Run!'); }
    }
    endTalk();
    return;
  }
  let opening = 'Salaam, my friend! What can I get you?';
  if (save.halalOrders >= 3 && save.usualOrder) {
    const item = MENU.find((m) => m.id === save.usualOrder)!;
    opening = `My friend! The usual? ${item.label}, extra white sauce?`;
  }
  const staff = save.lunch.served >= 20;
  const menu = MENU.map(m => ({ ...m, price: staff ? (m.id === 'chicken' ? 0 : m.price - 2) : m.price }));
  const opts: Choice[] = menu.map(m => ({
    text: m.id === 'falafel' ? 'Can I get a falafel wrap?' : `${m.label}, please.`,
    detail: `$${m.price}${staff ? ' · Staff' : ''}`,
  }));
  opts.push('I’m still deciding, thanks.', 'So what’s new around the park?');
  if (!lunchRushLocked()) opts.push({ text: 'Need a hand today?', detail: `Lunch Rush · ${minutes.shift} min` });
  const c = await say(s, opening, opts);
  if (c === MENU.length + 2) {
    await say(s, save.lunch.runs ? 'You came back! Good, good. Apron is on the hook.' : 'Actually... yes! My cousin is late again. You know the menu? You will learn fast.');
    endTalk();
    h.openLunchRush();
    return;
  }
  if (c < MENU.length) {
    const item = menu[c];
    if (save.money < item.price) {
      await say(SPEAKERS.you, `I’m $${formatMoney(item.price - save.money)} short. Maybe next time.`);
      endTalk();
      return;
    }
    const sauce = await say(s, 'White sauce, hot sauce?', ['Just white, please.', 'A little of both.', 'Extra hot. I can take it.']);
    const confirm = await say(SPEAKERS.order,
      `${item.label} · $${item.price.toFixed(2)} · ${minutes.meal} min${walletAfter(item.price)} in your wallet`,
      [item.price ? 'Pay and eat' : 'Eat for free', 'Cancel']);
    if (confirm !== 0) { endTalk(); return; }
    finishActivity('meal');
    buy(item.id, item.price);
    if (sauce === 2) {
      await say(s, 'Extra hot. Here, take a few more napkins. You’ll see why.');
      h.flashScreen(0xff2200);
      await say(SPEAKERS.you, '*sweating* ...I can see through time.');
      toast('🔥 Spicy rush: running lasts way longer', 'good');
    } else {
      await say(s, pick([
        'Here you go. Extra napkins, you will need them.',
        'Enjoy! Don\'t feed the squirrels, they are already too confident.',
        item.id === 'falafel' ? 'I slipped an extra falafel in there. Between us, okay?' : 'A little extra rice for you. Don’t tell anybody.',
      ]));
      toast('🥙 Fueled up: run energy boosted', 'good');
    }
  } else if (c === MENU.length + 1) {
    await say(s, pick([
      'Fifteen years on this corner. Students come, students go, white sauce is forever.',
      'The chess guys in the corner? They eat here every day. The Professor never tips. Don\'t tell him I said.',
      'Finals week I sell out by 2. Midterms, 3. Albert registration day? People forget to eat. Bad for business.',
    ]));
  }
  if (daysOn() && c < MENU.length && nextGoal()?.id === 'albert') {
    await say(s, 'Registration’s open. Try the computer at Bobst before the good classes fill up!');
  }
  if ((save.friendship.halal ?? 0) >= 3) await offerNumber('halal', s, 'Here, take my number. I’ll text you when the line dies down.');
  endTalk();
}

function buy(id: string, price: number) {
  addMoney(-price);
  save.halalOrders += 1;
  save.usualOrder = id;
  session.halalBuffUntil = performance.now() + 90_000;
  session.stamina = 1;
  bumpFriend('halal');
}

export const HUSTLERS = {
  teddy: {
    shortOnCash: 'Five bucks to play, college. We can always play a practice game for free.',
    id: 'teddy', speaker: SPEAKERS.teddy, stake: 5, depth: 1, blunder: 0.3, myClock: 5 * 60, theirClock: 5 * 60,
    pitch: 'Five bucks, five minutes, no takebacks. I\'m the friendly one. Allegedly.',
    talk: {
      start: ['Clock\'s running, college.', 'Touch it, move it.', 'Let\'s go, let\'s go.'],
      check: ['Check! Don\'t cry.', 'Check. You see it now?'],
      capture: ['Mine now.', 'Thank you very much.', 'That\'s a donation.'],
      lost_piece: ['Okay okay, I saw that.', 'Lucky.', 'I let you have that one.'],
      win: ['Good game! Five dollars, please. Venmo, Zelle, cash, smiles—no, not smiles.'],
      lose: ['Whoa. Okay. Okay! You got it. Rematch?'],
      draw: ['Draw. Nobody pays. Nobody\'s happy.'],
    },
  },
  vee: {
    shortOnCash: 'Ten at my table, sweetheart. Practice is free.',
    id: 'vee', speaker: SPEAKERS.vee, stake: 10, depth: 2, blunder: 0.08, myClock: 5 * 60, theirClock: 3 * 60,
    pitch: 'Ten dollars. You get five minutes, I take three. Time odds, baby. You\'re still not winning.',
    talk: {
      start: ['Go ahead, NYU. Show me what tuition buys.', 'Don\'t take all day.'],
      check: ['Check, sweetheart.', 'Check. Tick tock.'],
      capture: ['Delicious.', 'Gone.', 'You didn\'t need that.'],
      lost_piece: ['Mm. Cute.', 'Somebody\'s been watching YouTube.'],
      win: ['Ten dollars, and a lesson. The lesson is free.'],
      lose: ['...Huh. You can sit at my table anytime.'],
      draw: ['A draw? Fine. I\'ll allow it.'],
    },
  },
  prof: {
    shortOnCash: 'Twenty dollars for a match. For practice, just bring your best opening.',
    id: 'prof', speaker: SPEAKERS.prof, stake: 20, depth: 3, blunder: 0.0, myClock: 5 * 60, theirClock: 90,
    pitch: 'Twenty. You get five minutes. I need ninety seconds. I\'ve been at this table since before your parents met.',
    talk: {
      start: ['Begin.', 'Your move. Think carefully. Or don\'t, it won\'t matter.'],
      check: ['Check.', 'Check. As expected.'],
      capture: ['Hmm.', 'Predictable.', 'That piece was doing nothing anyway.'],
      lost_piece: ['Interesting.', '...A sacrifice. You\'ll see.'],
      win: ['Twenty dollars. Come back after you\'ve read a book. A chess book.'],
      lose: ['...I haven\'t lost here since 2009. Sit down. Tell me your name.'],
      draw: ['A draw. You should be very proud.'],
    },
  },
} as const;
export type HustlerId = keyof typeof HUSTLERS;

function hustlerTalk(id: HustlerId) {
  return async (h: GameHooks) => {
    const H = HUSTLERS[id];
    if (h.raceActive()) {
      await say(H.speaker, 'Keep moving. I’ll still be here when you’ve got time to sit down.');
      endTalk();
      return;
    }
    const beat = save.chess.beaten.includes(id);
    const risk = save.money >= H.stake ? `${walletAfter(H.stake)} if you lose` : '';
    const choices: Choice[] = [
      { text: 'All right, you’re on.', detail: `$${H.stake} · ${minutes.chess} min${risk}` },
      'Who’s the best player here?', 'Maybe next time.',
      { text: 'Can we play one for fun?', detail: `Free practice · ${minutes.chess} min` },
    ];
    if (save.chess.beaten.length >= 3) choices.push({
      text: 'I’m ready for the final.', detail: `Park final · Free · ${minutes.chess} min`,
    });
    const c = await say(H.speaker, (beat ? 'Back for more? ' : '') + H.pitch, choices);
    if (c === 3 || c === 4) {
      endTalk();
      h.openChess(c === 4 ? 'prof' : id, c === 4 ? 'final' : 'practice');
      return;
    }
    if (c === 0) {
      if (save.money < H.stake) {
        await say(H.speaker, H.shortOnCash);
        endTalk();
        return;
      }
      endTalk();
      h.openChess(id);
      return;
    }
    if (c === 1) {
      await say(H.speaker, pick([
        'Bobby Fischer played at these tables. He was alright.',
        'The Professor\'s the best. Don\'t tell him I said that, his head\'s big enough.',
        'Best? Whoever\'s got your money at the end of the day.',
      ]));
    }
    endTalk();
  };
}

async function ariTalk(h: GameHooks) {
  const s = SPEAKERS.ari;
  if (h.heistActive()) { await say(s, 'WHY ARE YOU TALKING TO ME. CHASE IT.'); endTalk(); return; }
  if (h.raceActive()) { await say(s, 'You look busy. Go, go.'); endTalk(); return; }
  if (save.squirrel.carry) {
    const item = ariItems[save.squirrel.carry.id];
    const choice = await say(s, 'Wait, did you catch that squirrel?', [
      { text: `Give Ari the ${item.name}`, detail: 'From your backpack' },
      'I’ll be right back.',
    ]);
    const returned = choice === 0 && returnToAri();
    if (returned) {
      const followUp = parkOpen() && !save.park?.trial;
      await say(s, `YOU GOT MY ${item.name.toUpperCase()} BACK?! In ${returned.seconds.toFixed(1)} seconds?! Here, $${returned.reward}. ${followUp ? 'Wait, I have an idea. Talk to me again when you catch your breath.' : 'No more granola bars near trees.'}`, ['You’re welcome. I need to sit down.']);
    }
    endTalk();
    return;
  }
  const c = await say(s, save.squirrel.heistWins
    ? `Okay so... it took my ${ariItems[stolenItem()].name}. Same squirrel. I think it’s personal now.`
    : 'I put my AirPods down for ONE second to open a granola bar and a squirrel just... took them. Like a professional.', [
      { text: 'I see it! I’ll go after it.', detail: `AirPod Heist · ${minutes.squirrels} min` },
      'Oh no. I’d help, but I’ve gotta go.',
    ]);
  endTalk();
  if (c === 0) h.startHeist();
}

async function hazelTalk(h: GameHooks) {
  const s = SPEAKERS.hazel;
  if (h.raceActive()) { await say(s, 'Slow down, you’ll scare them! Come back when you’ve got a minute.'); endTalk(); return; }
  const c = await say(s, save.squirrel.whisperRuns
    ? 'Back for more? Hold still a second. See those little ears behind the bench?'
    : 'I\'ve fed the squirrels of this park for thirty-one years. They trust me. They don\'t trust you. Yet. Want to learn?', [
      { text: 'Okay, show me how.', detail: `Squirrel Whisperer · ${minutes.squirrels} min` },
      { text: 'Do they bite?', done: !!save.flags.askedHazel }, 'Maybe later.',
    ]);
  if (c === 1) { save.flags.askedHazel = true; persist(); await say(s, 'Only if you’re a pair of AirPods. Ask Ari over there.'); endTalk(); return; }
  endTalk();
  if (c === 0) h.openSquirrelWhisperer();
}

async function hostTalk(h: GameHooks) {
  const s = SPEAKERS.host;
  if (h.raceActive()) { await say(s, 'And there goes our judge! Give ’em a hand, folks!'); endTalk(); return; }
  const c = await say(s, save.lookalike.runs
    ? 'The judge returns! We\'ve got a fresh batch of look-alikes and the bookies are hungry.'
    : 'Hey! You! You look like someone with TASTE. The Washington Square Look-Alike Contest needs a judge. Interested?', [
      { text: 'Sure, I’ll judge.', detail: `Bet on your picks · ${minutes.judging} min` },
      { text: 'How did this even start?', done: !!save.flags.askedLookalike }, 'I’ll sit this one out.',
    ]);
  if (c === 1) {
    save.flags.askedLookalike = true;
    persist();
    await say(s, 'Started with one guy dressed as a certain curly-haired actor. Now it\'s every weekend. Crowds. Cops. A mustache category. It\'s culture.');
    endTalk();
    return;
  }
  endTalk();
  if (c === 0) h.openLookalike();
}

async function ivoryTalk(h: GameHooks) {
  if (save.piano.prereq?.classDone) {
    await say(SPEAKERS.ivory, pick([
      'Office hours are by appointment. The appointment is never. Go practice.',
      'You passed. Don\'t make it weird. Go find a piano.',
      'If Piano Guy gives you a hard time, tell him I still have his midterm.',
    ]));
    endTalk();
    return;
  }
  const c = await say(SPEAKERS.ivory, questStep() === 'class'
    ? 'Ah. Sent by the gentleman with the piano by the fountain? He sends me all his strays. MPAP-UE 1601 starts now. Coming?'
    : 'MPAP-UE 1601, Keyboard for the Terrified. We have one seat left. We always have one seat left.', [
      { text: 'Sure, where do I sit?', detail: `Piano 101 · ${minutes.class} min` }, 'I can’t stay today.',
    ]);
  endTalk();
  if (c === 0) h.openPianoClass();
}

async function pianoTalk(h: GameHooks) {
  const q = questStep();
  if (q === 'class') {
    await say(SPEAKERS.piano, pick([
      '♪ Looking for Piano 101? Pless Hall, east side. Tell Ivory I sent you.',
      '♪ Steinhardt is that way. Gershwin is this way. Order matters.',
    ]));
  } else if (q === 'practice') {
    await say(SPEAKERS.piano, '♪ Got Ivory’s blessing? Pull up a seat. Let’s try Rhapsody.');
  }
  await say(SPEAKERS.piano, pick([
    '♪ ...Take requests? Sure. As long as it\'s Clair de Lune or the Interstellar theme. That\'s what everyone asks for anyway.',
    '♪ I rolled this piano here myself. Every day. Uphill both ways. There are no hills in Manhattan, but still.',
    '♪ Tips go in the jar. Feelings go in the music.',
  ]));
  const c = await say(SPEAKERS.piano, 'Leave a dollar in the jar?', [
    { text: 'That was lovely. Here you go.', detail: `Tip $1${walletAfter(1)}` },
    'I’m just listening, thanks.',
    { text: 'Mind if I play something?', detail: `Jazz Hands · ${minutes.piano} min` },
  ]);
  if (c === 2) {
    await say(SPEAKERS.piano, save.piano.runs ? '♪ Back for more? Bench is warm.' : '♪ ...You know what? Yes. But no Clair de Lune. Pick a tune off my setlist.');
    endTalk();
    h.openJazzHands();
    return;
  }
  if (c === 0 && save.money < 1) {
    await say(SPEAKERS.you, 'I’m out of singles. Next time.');
  } else if (c === 0) {
    addMoney(-1);
    bumpFriend('piano');
    await say(SPEAKERS.piano, '♪ For you, a little extra rubato.');
  }
  endTalk();
}

async function tiktokTalk(h: GameHooks) {
  const s = SPEAKERS.tiktok;
  const [question, answer] = pick([
    ['Hiii, quick question for my series! How much do you pay for tuition and what do you do?', 'Too much. Mostly I call financial aid.'],
    ['Okay, what’s the most delulu thing you’ve done at NYU? Go!', 'I thought I’d cook every night.'],
    ['Rate your major from one to ten, but you can’t say nine!', 'Eight. Ask me again after midterms.'],
    ['Quick! Name three buildings at NYU that are NOT Bobst!', 'Silver, Kimmel, Goddard. Was that fast enough?'],
  ]);
  const racing = h.raceActive();
  const c = await say(s, question, [
    { text: answer, detail: racing ? 'On camera · 40 sec' : 'On camera' },
    'Sorry, I’m running late!',
    { text: 'Oh, I’m just here to see the Arch.', detail: racing ? 'Bluff · 10 sec' : 'Bluff' },
  ]);
  if (c === 0) {
    if (h.raceActive()) h.spendRaceTime(40);
    const style = await say(s, 'We\'re live! Keep it real, or go big for the chat?', ['Let’s keep it real.', 'Okay, let’s go big!']);
    const today = dailyStats();
    if (style === 0) {
      await say(s, 'Love that. Wholesome content. My mom\'s gonna share this one.');
    } else if (!today.tiktokTip) {
      today.tiktokTip = true;
      await say(s, 'Chat is LOSING it. Someone just tipped $5 for you. It\'s yours, bestie!');
      addMoney(5);
      toast('📈 +$5 tip from Brayden\'s live chat', 'good');
    } else {
      await say(s, 'Iconic, but chat already saw you today. Come back tomorrow for round two!');
    }
  } else if (c === 1) {
    await say(s, 'Valid. Valid. Next time!');
  } else {
    await say(s, 'Oh! Uh... welcome to New York! ...Wait, you\'re wearing an NYU hoodie.');
    if (h.raceActive()) h.spendRaceTime(10);
  }
  endTalk();
}

async function touristTalk(h: GameHooks) {
  const s = SPEAKERS.tourist;
  // Once you've pointed them to the right street, the family moves on from the "Friends" question.
  if ((save.friendship.tourist ?? 0) > 0 && !h.raceActive()) {
    await say(s, pick(['Our favorite New Yorker! We found Bedford and Grove. The kids made me take forty pictures.', 'The local! Thanks again for the Friends tip. We\'re doing Little Italy next.']));
    bumpFriend('tourist'); // keeps the friendship growing, so a declined number gets offered again later
    if (hasNumber('tourist')) await say(s, pick(['Check your texts, the list is in there! Pictures or it didn\'t happen!', 'Did you get the bridge shot yet? DUMBO! Washington Street!']));
    else await offerNumber('tourist', s, 'Say, you know the city. Here\'s my number. I\'ll text you our sightseeing list. Five spots. I made a spreadsheet.');
    endTalk();
    return;
  }
  const c = await say(s, 'Excuse me! Is this the park from "Friends"? We\'re looking for their apartment!', [
    'You’re close! It’s over on Bedford and Grove.',
    'See that arch? They lived upstairs.',
    'Sorry, I’m late for class!',
  ]);
  if (c === 0) {
    await say(s, 'Wow, a real local! Kids, say thank you to the New Yorker!');
    bumpFriend('tourist');
    if (h.raceActive()) h.spendRaceTime(15);
    if (Math.random() < 0.4) { addMoney(2); toast('The tourist dad pressed $2 into your hand.', 'good'); }
  } else if (c === 1) {
    await say(s, 'In the ARCH? Honey, get the camera!');
    if (h.raceActive()) h.spendRaceTime(10);
  } else {
    await say(s, 'Oh! Go, go! Education!');
  }
  if (!h.raceActive()) {
    if (hasNumber('tourist')) {
      if (c !== 2) await say(s, pick(['Check your texts, the list is in there! Pictures or it didn\'t happen!', 'Did you get the bridge shot yet? DUMBO! Washington Street!']));
    } else {
      await offerNumber('tourist', s, 'Say, you know the city. Here\'s my number. I\'ll text you our sightseeing list. Five spots. I made a spreadsheet.');
    }
  }
  endTalk();
}

async function froshTalk(h: GameHooks) {
  const s = SPEAKERS.frosh;
  if (save.flags.froshHelped) {
    await say(s, pick([
      'Thanks again for the help! I found Silver. I also found out there\'s a Silver and a "Silver School." Different things. Why.',
      'I\'ve walked past the Kimmel escalators like nine times. I\'m basically a senior now.',
    ]));
    bumpFriend('frosh');
    if (!h.raceActive()) await offerNumber('frosh', s, 'Oh! Can I get your number? For emergencies. Like this one.');
    endTalk();
    return;
  }
  const c = await say(s, 'Hi, sorry—um, is "Silver" a building? My schedule says "SILV 207" and I\'ve been walking in circles for ten minutes.', [
    'Yeah, east side of the park. Look for the purple flags.',
    'Top floor of Bobst. Can’t miss it.',
    'See that building over there? That’s Silver.',
  ]);
  if (c === 1) {
    await say(s, 'Bobst? Oh okay, thank you!! ...wait, why are you laughing?');
    endTalk();
    return;
  }
  await say(s, c === 0 ? 'East side, purple flags. Got it! You\'re a lifesaver.' : 'Oh my gosh, thank you!');
  save.flags.froshHelped = true;
  addMoney(3);
  bumpFriend('frosh');
  persist();
  toast('Helped a lost first-year. Karma +1, and she Venmo\'d you $3.', 'good');
  if (h.raceActive()) h.spendRaceTime(10);
  else await offerNumber('frosh', s, 'Wait, can I get your number? In case I get lost again. Which is likely.');
  endTalk();
}

// ---------------------------------------------------------------- Orientation Week
/** Goddard Hall: check in first (needs your NYU ID), then it's where you sleep to end the day. */
async function dormTalk(h: GameHooks) {
  if (daysOn() && !save.flags.goddardCheckin) {
    const next = nextGoal();
    if (next && next.id !== 'checkin') {
      await say(SPEAKERS.you, `Before I unpack… ${next.text}. ${next.where}`);
      endTalk();
      return;
    }
    await say(SPEAKERS.dorm, 'Welcome to Goddard! NYU ID? ...Perfect. Room 4B. Your roommate Noor took the teal bed. The purple one is yours.');
    endTalk();
    setStoryFlag('goddardCheckin');
    toast('🧳 Room 4B · Enter Goddard again to go home.', 'good', 4000);
    return;
  }
  h.openStudy('Goddard Hall');
}

/** The NYU ID desk at Kimmel. */
async function idDeskTalk() {
  if (save.flags.nyuId) {
    await say(SPEAKERS.idDesk, "You've got your ID. Don't lose it: replacements are $25 and a very long line.");
    endTalk();
    return;
  }
  await say(SPEAKERS.idDesk, 'Welcome to NYU! Look at the camera... and smile. 📸');
  await say(SPEAKERS.idDesk, "Here's your NYU ID. Sami’s cart is just across the street if you’re hungry.");
  endTalk();
  setStoryFlag('nyuId');
  toast('🪪 Got your NYU ID', 'good', 3400);
}

/** Jess, the Welcome Week orientation leader near the fountain: hands you your checklist (the phone's To-do app). */
async function leaderTalk() {
  if (!save.flags.todoIntro) {
    await say(SPEAKERS.leader, 'Hey! You must be new. Welcome to NYU! 💜');
    await say(SPEAKERS.leader, "Here's your Welcome Week checklist. It's on your phone now.");
    endTalk();
    setStoryFlag('todoIntro');
    return;
  }
  const next = nextGoal();
  await say(SPEAKERS.leader, next ? `Next on your list: ${next.text}. ${next.where ?? ''}` : "You're all done for today! Go explore. 💜");
  endTalk();
}

async function bobstTalk(h: GameHooks) {
  if (h.raceActive()) {
    await say(SPEAKERS.you, 'If I log into Albert now, I’ll miss class.');
    endTalk();
    return;
  }
  const visit = save.advising;
  const booked = visit && visit.day === currentDay() && visitStatus(visit) === 'Confirmed';
  const early = booked && session.clock < visit.start;
  const choices: Choice[] = [
    { text: 'I should get my classes sorted.', detail: 'Log into Albert' },
    'I’ll come back later.',
  ];
  if (enrolledCourses().length) choices.splice(1, 0, { text: 'Study at Bobst', detail: 'Notes, homework & friends' });
  if (booked) choices.unshift({
    text: early ? 'Wait for Mr. Rivera' : 'Meet Mr. Rivera',
    detail: 'Study Room 2 · ' + fmtClock(visit.start) + ' – ' + fmtClock(visit.start + visitMinutes),
  });
  const c = await say(SPEAKERS.bobst, booked
    ? 'Academic Advising is upstairs in Study Room 2. The public computer is free, too.'
    : 'Welcome to Bobst. A public computer is open. It has a sticky keyboard and 9% of a semester\'s worth of crumbs.', choices);
  if (booked && c === 0) {
    const topic = await say(SPEAKERS.rivera, 'Come in! I saved us the table by the window. What’s on your mind?', [
      'Can we look at my classes?', 'How do I balance the workload?',
    ]);
    const note = finishVisit(visit, topic === 1);
    if (note) {
      const follow = await say(SPEAKERS.rivera, note, ['Thanks, I’ll take a look in Albert.', 'Thanks, see you around!']);
      endTalk();
      if (follow === 0) h.openAlbert();
      return;
    }
  }
  endTalk();
  if (c === (booked ? 1 : 0)) h.openAlbert();
  else if (c === (booked ? 2 : 1) && enrolledCourses().length) h.openStudy('Bobst');
}

// ---------------------------------------------------------------- definitions
export function npcDefs(anchors: {
  silverGuard: Pt; halalCart: Pt; chess: Pt[]; piano: Pt; arch: Pt; kimmel: Pt; bobst: Pt; fountain: Pt; pless: Pt; subway: Pt; archPhoto: Pt; goddard: Pt; idDesk: Pt; leader: Pt;
}): NpcDef[] {
  const defs: NpcDef[] = [
    {
      id: 'guard', name: 'Officer Reggie', behavior: 'static', at: () => anchors.silverGuard, speaker: SPEAKERS.guard, talk: guardTalk,
      art: { kind: 'image', key: 'npc_reggie' },
      look: { skin: 0x8d5524, hair: 0x111111, top: 0x1e2a44, bottom: 0x1e2a44, extra: 'cap' },
      barks: ['ID out, please.', 'Morning.', 'No scooters in the lobby.'],
    },
    {
      id: 'halal', name: 'Sami', game: '🥙 Lunch Rush', behavior: 'static', at: () => anchors.halalCart, speaker: SPEAKERS.halal, talk: halalTalk,
      art: { kind: 'image', key: 'npc_sami' },
      look: { skin: 0xc68642, hair: 0x222222, top: 0x444444, bottom: 0x333333, extra: 'apron' },
      barks: ['Chicken, lamb, combo!', 'White sauce, hot sauce!', 'My friend! Hungry?'],
    },
    {
      id: 'teddy', name: 'Teddy', game: '♟️ Chess $5', behavior: 'static', at: () => anchors.chess[0], speaker: SPEAKERS.teddy, talk: hustlerTalk('teddy'),
      art: { kind: 'image', key: 'npc_teddy' },
      look: { skin: 0x8d5524, hair: 0x111111, top: 0x2d6a4f, bottom: 0x333333, extra: 'beanie' },
      barks: ['Chess? Five bucks.', 'Sit down, I won\'t bite.'],
    },
    {
      id: 'vee', name: 'Miss Vee', game: '♟️ Chess $10', behavior: 'static', at: () => anchors.chess[1], speaker: SPEAKERS.vee, talk: hustlerTalk('vee'),
      art: { kind: 'image', key: 'npc_vee' },
      look: { skin: 0xe0ac69, hair: 0x5a2d0c, top: 0x7b2cbf, bottom: 0x222222, hairStyle: 'bun', extra: 'glasses' },
      barks: ['Ten dollars, time odds.', 'Don\'t be shy, NYU.'],
    },
    {
      id: 'prof', name: 'The Professor', game: '♟️ Chess $20', behavior: 'static', at: () => anchors.chess[2], speaker: SPEAKERS.prof, talk: hustlerTalk('prof'),
      art: { kind: 'image', key: 'npc_professor' },
      look: { skin: 0x5c3a21, hair: 0xdddddd, top: 0x3d405b, bottom: 0x2b2d42, extra: 'glasses', hairStyle: 'short' },
      barks: ['...', 'Hm.'],
    },
    {
      id: 'piano', name: 'Piano Guy', game: '🎹 Jazz Hands', behavior: 'static', at: () => anchors.piano, speaker: SPEAKERS.piano, talk: pianoTalk,
      art: { kind: 'image', key: 'npc_piano_guy', scale: 1.3 },
      look: { skin: 0xffdbac, hair: 0x6b4423, top: 0x222222, bottom: 0x444444, hairStyle: 'long' },
      barks: ['♪ ♫ ♪', '♫ Clair de Lune again ♫', '♪ ♪'],
    },
    {
      id: 'ivory', name: 'Prof. Ivory', game: '🎓 Piano 101', behavior: 'static', at: () => anchors.pless, speaker: SPEAKERS.ivory, talk: ivoryTalk,
      art: { kind: 'image', key: 'npc_ivory' },
      look: { skin: 0xc68642, hair: 0xd9d9d9, top: 0x6a4c93, bottom: 0x2e2a3a, hairStyle: 'long' },
      barks: ['Posture!', 'Curved fingers, people.', 'C is not a suggestion.'],
    },
    {
      id: 'tiktok', name: 'Brayden', behavior: 'chaser', at: () => [anchors.fountain[0] + 18, anchors.fountain[1] - 6], speaker: SPEAKERS.tiktok, talk: tiktokTalk,
      art: { kind: 'image', key: 'npc_brayden' },
      look: { skin: 0xf1c27d, hair: 0xf5d06f, top: 0xff006e, bottom: 0x2b2d42, extra: 'ringlight' },
      barks: ['Hiii! Quick question!', 'Can I ask you something for my series?'], speed: 3.0, wanderRadius: 20,
    },
    {
      id: 'host', name: 'Contest Host', game: '🎤 Look-alikes', behavior: 'static', at: () => [anchors.arch[0] - 7, anchors.arch[1] + 7], speaker: SPEAKERS.host, talk: hostTalk,
      art: { kind: 'image', key: 'npc_host' },
      look: { skin: 0xc68642, hair: 0x111111, top: 0xe76f51, bottom: 0x2e2a3a, extra: 'beanie' },
      barks: ['🎤 Look-alike contest! Judges needed!', '🎤 Who\'s the realest?!', '🎤 Bets are OPEN!'],
    },
    {
      id: 'ari', name: 'Ari', game: '🐿️ AirPod Heist', behavior: 'static', at: () => [anchors.fountain[0] + 16, anchors.fountain[1] + 14], speaker: SPEAKERS.ari, talk: ariTalk,
      art: { kind: 'image', key: 'npc_ari' },
      look: { skin: 0xe0ac69, hair: 0x3b2219, top: 0x2a9d8f, bottom: 0x264653, hairStyle: 'long' },
      get barks() {
        if (save.squirrel.carry) return ['Did you get it back?'];
        return stolenItem() === 'airpods' ? ['MY AIRPODS!', 'Has anyone seen a squirrel with AirPods?', 'It was a GRANOLA bar. Not even a good one.'] : ['That squirrel again!'];
      },
    },
    {
      id: 'hazel', name: 'Hazel', game: '🥜 Squirrel Whisperer', behavior: 'static', at: () => [anchors.fountain[0] - 20, anchors.fountain[1] + 6], speaker: SPEAKERS.hazel, talk: hazelTalk,
      art: { kind: 'image', key: 'npc_hazel' },
      look: { skin: 0xffdbac, hair: 0xdddddd, top: 0x8d6e4a, bottom: 0x5c4a3a, hairStyle: 'long' },
      barks: ['Here, little one...', 'Tch tch tch tch.', 'That one\'s Harold. Don\'t look him in the eye.'],
    },
    {
      id: 'tourist', name: 'Tourist Dad', behavior: 'tourist', at: () => [anchors.arch[0] + 4, anchors.arch[1] + 10], speaker: SPEAKERS.tourist, talk: touristTalk,
      art: { kind: 'sheet', key: 'npc_tourist_dad_walk' },
      look: { skin: 0xffcc99, hair: 0x8b5a2b, top: 0xe76f51, bottom: 0xd4b483, extra: 'camera' },
      barks: ['Get the arch in!', 'Everybody say "New York"!'], speed: 1.0, wanderRadius: 10,
    },
    {
      id: 'frosh', name: 'Maya', behavior: 'static', at: () => anchors.kimmel, speaker: SPEAKERS.frosh, talk: froshTalk,
      art: { kind: 'image', key: 'npc_maya' },
      look: { skin: 0xe0ac69, hair: 0x111111, top: 0x8900e1, bottom: 0x2c3e50, extra: 'backpack', hairStyle: 'long' },
      barks: ['Where is Silver...', 'Is this Kimmel or Bobst?'],
    },
    {
      id: 'bobst', name: 'Bobst computer', behavior: 'static', at: () => anchors.bobst, speaker: SPEAKERS.bobst, talk: bobstTalk,
      look: { skin: 0, hair: 0, top: 0, bottom: 0 }, prop: 'kiosk',
    },
    {
      id: 'subway', name: 'W 4 St station', behavior: 'static', at: () => anchors.subway, speaker: SPEAKERS.bobst, verb: 'Enter',
      talk: async (h) => {
        if (h.raceActive()) { await say(SPEAKERS.you, 'No time for the subway. I’ve got class!'); endTalk(); return; }
        if (save.flags.story && !save.flags.firstClass) {
          await say(SPEAKERS.you, 'My first class at Silver comes before my first trip to Brooklyn.');
          endTalk();
          return;
        }
        h.openSubway();
      },
      look: { skin: 0, hair: 0, top: 0, bottom: 0 }, prop: 'subway',
    },
    {
      id: 'archphoto', name: 'the Arch photo', game: '📸 Photo spot', behavior: 'static', at: () => anchors.archPhoto, speaker: SPEAKERS.bobst, verb: 'Take',
      talk: async (h) => { h.snapPhoto('arch'); },
      look: { skin: 0, hair: 0, top: 0, bottom: 0 }, prop: 'photo',
    },
    {
      id: 'goddard', name: 'Goddard Hall', behavior: 'static', at: () => anchors.goddard, speaker: SPEAKERS.dorm, talk: dormTalk,
      get verb() { return !daysOn() || save.flags.goddardCheckin ? 'Enter' : 'Check in at'; },
      look: { skin: 0, hair: 0, top: 0, bottom: 0 }, prop: 'desk', sign: '🛏️ GODDARD',
    },
    {
      id: 'iddesk', name: 'the NYU ID desk', behavior: 'static', at: () => anchors.idDesk, speaker: SPEAKERS.idDesk, verb: 'Visit', talk: idDeskTalk,
      look: { skin: 0, hair: 0, top: 0, bottom: 0 }, prop: 'desk', sign: '🪪 NYU ID',
    },
  ];
  if (daysOn()) defs.push(
    {
      id: 'leader', name: 'Jess', behavior: 'static', at: () => anchors.leader, speaker: SPEAKERS.leader, talk: leaderTalk,
      art: { kind: 'image', key: 'npc_jess' },
      look: { skin: 0x8d5524, hair: 0x2b1b12, top: 0x8900e1, bottom: 0x2c3e50, hairStyle: 'long' },
      barks: ['Welcome to NYU! 💜', 'New student? Come say hi!'],
    },
  );
  // Background students have no overhead labels or interaction prompts.
  for (const [id, dx, dy, skin, hair, top] of [
    ['priya', -12, 14, 0xb77049, 0x402638, 0xb35458],
    ['dev', 12, 11, 0xa5613e, 0x302d50, 0xd99432],
    ['marcus', -12, -11, 0x854626, 0xf3c76c, 0x3969ad],
    ['aaliyah', 9, -15, 0x874628, 0x322239, 0xaa3939],
  ] as const) {
    defs.push({
      id, name: '', behavior: 'wander', speed: 1.1, wanderRadius: 5,
      at: () => [anchors.fountain[0] + dx, anchors.fountain[1] + dy],
      speaker: { name: id, color: '#57068c' },
      art: { kind: 'image', key: 'npc_' + id },
      look: { skin, hair, top, bottom: 0x302c42 },
    });
  }
  return defs;
}
