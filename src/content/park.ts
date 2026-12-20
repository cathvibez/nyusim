import { currentDay, persist, save } from '../game/state';
import { endTalk, say } from '../ui/dialogue';
import { parkBoard, type Board } from '../ui/parkBoards';
import type { GameHooks, NpcDef } from './npcs';

export interface ParkStory {
  art?: string; painted?: number; exhibit?: string;
  pitch?: number; interview?: string;
  shift?: number; special?: string;
  gig?: number; song?: string; booking?: string;
  trial?: number; pilot?: string;
}

export const parkOpen = () => currentDay() >= 19 && !!save.week?.prints?.edition;

// Only the first good shift or performance sets the invitation date.
export function kitchenLead(served: number) {
  if (!parkOpen() || !served || save.park?.shift) return;
  (save.park ??= {}).shift = currentDay();
  return 'You caught that order before I did. Maya at Kimmel needs a cook for her floor dinner. Find her tomorrow.';
}
export function bandLead(title: string, hits: number) {
  if (!parkOpen() || !hits || save.park?.gig) return;
  const story = save.park ??= {};
  story.gig = currentDay();
  story.song = title;
  return 'See that woman tapping her shoe? Professor Ivory. She books the student sets. Catch her at Pless tomorrow.';
}

type Invitation = {
  bark: string; line: string;
} & ({ board: Board; ask: string } | {
  options: [string,string]; key: 'special'|'booking'|'exhibit'|'pilot'|'interview';
  replies: [string,string];
});

function invitation(id: string): Invitation | undefined {
  if (!parkOpen()) return;
  const s = save.park ?? {};
  const later = (day?: number) => day !== undefined && day < currentDay();
  switch (id) {
    case 'hazel':
      if (!s.art) return {
        bark:'Hold my brushes a second?', board:'paint', ask:'Borrow a brush',
        line:'I come for the squirrels. My sister comes to paint. She left me a whole tin of colors and this half-finished view. Want the bench?',
      };
      break;
    case 'tourist':
      if (later(s.painted) && !s.exhibit) return {
        bark:'Hey, the painter!', key:'exhibit',
        line:'Hazel showed me your painting. My daughter wants it for the window of her café on Waverly. She asked what to put on the little card.',
        options:['Under the oak · For sale','My first New York painting · On loan'],
        replies:['She’ll leave a blank line for your price. You might want to paint a second one.','I’ll tell her to leave the nails up. You can swap it out whenever you like.'],
      };
      break;
    case 'vee':
      if (!s.pitch) return {
        bark:'Can you see a way out?', board:'desk', ask:'Move the pieces',
        line:'Forget the king. This rook is a truck. I run dispatch for a retail chain in New Jersey and my new analyst just called in sick. Can you get these deliveries out?',
      };
      break;
    case 'prof':
      if (later(s.pitch) && !s.interview) return {
        bark:'Vee sent me your moves.', key:'interview',
        line:'I used to run Vee’s division. Our New York office takes summer analysts. When I introduce you, which part of the problem should I mention?',
        options:['Working out the route','Deciding who could wait'],
        replies:['I’ll pair you with the operations team for a mock interview. Bring your scratch paper.','Account management, then. They’ll want to hear how you’d call a client with bad news.'],
      };
      break;
    case 'ari':
      if (!save.squirrel.carry && save.squirrel.heistWins && !s.trial) return {
        bark:'Another pair of AirPods!', board:'lost', ask:'Try the paper prototype',
        line:'Since you got my stuff back, everyone sends me lost-and-found posts. Three people want the same earbuds. I made a paper version of an app. Can you test it?',
      };
      break;
    case 'guard':
      if (later(s.trial) && !s.pilot) return {
        bark:'Ari said you’d stop by.', key:'pilot',
        line:'Your matching trick worked. I have a drawer full of lost keys at Silver. Ari wants to start a company with you. Where would you test this first?',
        options:['One desk at Silver','Student volunteers across campus'],
        replies:['Good. I can count the pickups and tell you which ones went wrong.','I’ll introduce you to the floor reps. You two will need a way to catch duplicate posts.'],
      };
      break;
    case 'frosh':
      if (later(s.shift) && !s.special) return {
        bark:'You cook with Sami, right?', key:'special',
        line:'I ate your lunch standing up on the way to class. I went back for seconds. Will you cook for my floor? We have one burner and twelve people.',
        options:['Crispy rice with scallions','Lemon chickpea stew'],
        replies:['I’ll bring my cast iron. You get the crunchy bits in the middle, too, right?','I’ll soak the chickpeas. My roommate wants to learn, so you’re head chef.'],
      };
      break;
    case 'ivory':
      if (later(s.gig) && !s.booking) return {
        bark:'I know that tune.', key:'booking',
        line:'I heard you play “'+s.song+'” by the fountain. My bassist kept playing along on her knees. We’ve got ten minutes open on Friday.',
        options:['Sit in with the bassist','Play a solo set'],
        replies:['You two get the practice room at six. She likes to change keys without warning.','I’ll leave the piano open. You choose the closer.'],
      };
  }
}

export function parkBark(id: string) {
  if (!parkOpen()) return;
  const s = save.park;
  if (id==='halal') return s?.special ? s.special+' for twelve!' : (!s?.shift ? 'Two hands short today!' : undefined);
  if (id==='vee' && s?.interview) return s.interview==='Working out the route' ? 'Ready for operations?' : 'How’s that client call?';
  if (id==='ari' && save.squirrel.carry) return 'Did you get it back?';
  if (id==='ari' && s?.pilot) return s.pilot==='One desk at Silver' ? 'First pickup at Silver!' : 'Two floor reps signed up!';
  if (id==='hazel' && s?.exhibit) return 'I saw your work on Waverly!';
  if (id==='piano') return s?.booking ? (s.booking==='Play a solo set' ? 'Friday’s soloist!' : 'How’s your bassist?') : 'Anyone want the bench?';
  if (id==='ari' && !save.squirrel.heistWins) return 'That squirrel has my AirPods!';
  return invitation(id)?.bark;
}

type Modal = (open: (done: () => void) => void) => void;
export function parkTalk(n: NpcDef, hooks: GameHooks, modal: Modal) {
  const offer = invitation(n.id);
  if (!offer) return false;
  void respond(n, hooks, modal, offer);
  return true;
}
async function respond(n: NpcDef, hooks: GameHooks, modal: Modal, offer: Invitation) {
  const options = 'board' in offer ? [{text:offer.ask,detail:'15 min'}] : offer.options;
  const answer = await say(n.speaker, offer.line, [...options,'I came about something else.']);
  endTalk();
  if (answer === options.length) return n.talk?.(hooks);
  if ('board' in offer) {
    modal(done => parkBoard(offer.board,done));
    return;
  }
  (save.park ??= {})[offer.key] = offer.options[answer];
  persist();
  await say(n.speaker, offer.replies[answer]);
  endTalk();
}
