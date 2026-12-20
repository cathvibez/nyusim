import { formatMoney } from '../../game/money';
import { scriptedLine } from '../../ui/speech';
import { SPEAKERS } from '../../content/speakers';
// Mini-game: the Washington Square Look-Alike Contest (judge mode, with betting).
// Each round: the "real" celebrity poster flashes for a few seconds, then hides. Five contestants
// step up; pick the true look-alike and bet on your call. Celebrities are fictional parodies,
// drawn as procedural pixel portraits (no real likenesses).
import { finishActivity, minutes, bedtime } from '../../game/activities';
import { save, addMoney } from '../../game/state';
import { el, modal } from '../../ui/dom';

// ---------------------------------------------------------------- traits
const SKIN = ['#f6d7c3', '#e8b796', '#c98e6b', '#9a6646', '#6b432c'];
const HAIR_COLOR = ['#1f1a17', '#4a2f1f', '#8a5a33', '#d9b36c', '#b23a1e'];
const HAIR = ['curly', 'slick', 'buzz', 'long', 'messy', 'bald'] as const;
const BROWS = ['thin', 'thick'] as const;
const FACIAL = ['none', 'stubble', 'mustache', 'beard'] as const;
const EYES = ['#3b2a1e', '#3a6ea5', '#4f7f3b'];
const ACC = ['none', 'glasses', 'earring', 'beanie', 'shades'] as const;
const OUTFIT = ['#2e2a3a', '#f1ede4', '#57068c', '#c0392b', '#2a9d8f', '#e9a23b'];
const TOP = ['tee', 'turtleneck', 'jacket'] as const;

interface Face {
  skin: number; hairColor: number; hair: (typeof HAIR)[number]; brows: (typeof BROWS)[number];
  facial: (typeof FACIAL)[number]; eyes: number; acc: (typeof ACC)[number]; outfit: number; top: (typeof TOP)[number];
}
type Key = keyof Face;
const CHOICES: Record<Key, readonly (string | number)[]> = {
  skin: SKIN.map((_, i) => i), hairColor: HAIR_COLOR.map((_, i) => i), hair: HAIR, brows: BROWS,
  facial: FACIAL, eyes: EYES.map((_, i) => i), acc: ACC, outfit: OUTFIT.map((_, i) => i), top: TOP,
};
/** Traits a judge can actually tell apart at a glance (eye color is a mean bonus for late rounds). */
const VISIBLE: Key[] = ['hair', 'hairColor', 'facial', 'acc', 'outfit', 'top', 'skin', 'brows'];

const CELEBS: { name: string; blurb: string; face: Face }[] = [
  { name: 'Timmy Chalamay', blurb: 'Cheekbones. Curls. Was in a sandy movie.', face: { skin: 0, hairColor: 1, hair: 'curly', brows: 'thin', facial: 'none', eyes: 2, acc: 'none', outfit: 0, top: 'turtleneck' } },
  { name: 'Pedro Pastrami', blurb: 'Everyone\'s internet dad. Mustache of the year.', face: { skin: 2, hairColor: 0, hair: 'messy', brows: 'thick', facial: 'mustache', eyes: 0, acc: 'none', outfit: 5, top: 'jacket' } },
  { name: 'Paul Mezcal', blurb: 'Short shorts. Chain. Irish yearning.', face: { skin: 1, hairColor: 2, hair: 'messy', brows: 'thick', facial: 'stubble', eyes: 1, acc: 'earring', outfit: 1, top: 'tee' } },
  { name: 'Zane Malikk', blurb: 'Boy band alum. Smolders professionally.', face: { skin: 2, hairColor: 0, hair: 'slick', brows: 'thick', facial: 'stubble', eyes: 0, acc: 'none', outfit: 0, top: 'jacket' } },
  { name: 'Jeremy Allen Wide', blurb: 'Yells "YES CHEF". Mostly wears white tees.', face: { skin: 1, hairColor: 3, hair: 'messy', brows: 'thin', facial: 'stubble', eyes: 1, acc: 'none', outfit: 1, top: 'tee' } },
  { name: 'Dua Leepa', blurb: 'New rules. Many of them.', face: { skin: 1, hairColor: 0, hair: 'long', brows: 'thick', facial: 'none', eyes: 0, acc: 'earring', outfit: 3, top: 'tee' } },
  { name: 'Zendayo', blurb: 'Has never had a bad red-carpet look.', face: { skin: 3, hairColor: 1, hair: 'long', brows: 'thin', facial: 'none', eyes: 0, acc: 'none', outfit: 2, top: 'turtleneck' } },
  { name: 'Bad Bunnie', blurb: 'Sunglasses indoors. Sunglasses outdoors.', face: { skin: 2, hairColor: 3, hair: 'buzz', brows: 'thin', facial: 'stubble', eyes: 0, acc: 'shades', outfit: 4, top: 'tee' } },
];

const CONTESTANT_FROM = ['Bushwick', 'Jersey City', 'Astoria', 'Long Island', 'the Tisch dorms', 'Ohio (visiting)', 'Hoboken', 'Ridgewood', 'Stern', 'a Hinge date that went badly'];

const pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];
const shuffle = <T,>(a: T[]) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

function mutate(f: Face, n: number, pool: Key[]): Face {
  const out = { ...f } as Record<Key, string | number>;
  for (const k of shuffle([...pool]).slice(0, n)) {
    const opts = CHOICES[k].filter((v) => v !== out[k]);
    out[k] = pick(opts);
  }
  return out as unknown as Face;
}

// ---------------------------------------------------------------- pixel portrait
/** Draws a 20x24-cell pixel portrait into a canvas. */
export function drawFace(cv: HTMLCanvasElement, f: Face, bg = '#ffe8a3') {
  const W = 20, H = 24, cell = Math.floor(cv.width / W);
  const c = cv.getContext('2d')!;
  c.imageSmoothingEnabled = false;
  const r = (x: number, y: number, w: number, h: number, col: string) => { c.fillStyle = col; c.fillRect(x * cell, y * cell, w * cell, h * cell); };
  const skin = SKIN[f.skin], hair = HAIR_COLOR[f.hairColor], shirt = OUTFIT[f.outfit];
  const shade = 'rgba(0,0,0,0.18)';
  r(0, 0, W, H, bg);
  const ink = '#2e2a3a';
  r(1.5,20,17,4,ink); r(4,19.5,12,1,ink);
  r(4.5,5,11,12,ink); r(5.5,4,9,14.5,ink);
  // long hair behind the head
  if (f.hair === 'long') r(4, 6, 12, 14, hair);
  // shoulders + top
  r(2, 20, 16, 4, shirt);
  if (f.top === 'turtleneck') r(7, 18, 6, 3, shirt);
  if (f.top === 'jacket') { r(2, 20, 5, 4, '#3b3346'); r(13, 20, 5, 4, '#3b3346'); r(7, 20, 1, 4, shade); r(12, 20, 1, 4, shade); }
  if (f.top === 'tee') r(8, 20, 4, 1, skin);
  // neck + head
  if (f.top !== 'turtleneck') r(8, 17, 4, 3, skin);
  r(5, 5, 10, 13, skin);
  r(6, 4, 8, 1, skin);
  r(6, 18, 8, 0.01, skin);
  r(4, 10, 1, 3, skin); r(15, 10, 1, 3, skin); // ears
  r(5, 15, 10, 3, shade.replace('0.18', '0.06'));
  // hair on top
  const top = () => { r(5, 3, 10, 3, hair); r(4, 5, 1, 4, hair); r(15, 5, 1, 4, hair); };
  if (f.hair === 'curly') { top(); for (let x = 4; x < 16; x += 2) r(x, 2 + ((x / 2) % 2), 2, 2, hair); r(6, 6, 2, 1, hair); r(11, 6, 2, 1, hair); }
  if (f.hair === 'slick') { r(5, 3, 10, 2, hair); r(4, 4, 2, 4, hair); r(14, 4, 2, 3, hair); r(8, 2, 7, 1, hair); }
  if (f.hair === 'buzz') { r(5, 4, 10, 2, hair); c.globalAlpha = 0.5; r(5, 6, 1, 2, hair); r(14, 6, 1, 2, hair); c.globalAlpha = 1; }
  if (f.hair === 'long') { top(); r(4, 5, 2, 13, hair); r(14, 5, 2, 13, hair); }
  if (f.hair === 'messy') { top(); r(6, 2, 2, 1, hair); r(10, 2, 3, 1, hair); r(13, 6, 2, 1, hair); r(5, 6, 1, 1, hair); }
  r(5,13,1,4,shade); r(14,8,1,8,shade); r(13,16,1,2,shade);
  r(6,7,2,.5,'#ffffff45'); r(6,13,1.5,.5,'#ed786575'); r(12.5,13,1.5,.5,'#ed786575');
  r(8.5,16.5,3,.5,shade);
  r(3,21,1,3,shade); r(15,21,1,3,shade);
  if (f.hair !== 'bald') {
    r(6,4,5,.5,'#ffffff45'); r(7,5,2,.5,'#ffffff36'); r(12,4,2,.5,'#ffffff26');
    r(13,5,1.5,1,shade);
  }
  if (f.hair === 'curly') for (let i=0;i<4;i++) {
    r(4+i*3,4+i%2,2,2.5,hair); r(4+i*3,4+i%2,1,.5,'#ffffff48');
  }
  // beanie overrides hairline
  if (f.acc === 'beanie') { r(4, 2, 12, 4, '#e63946'); r(4, 5, 12, 1, '#b71c2b'); r(9, 1, 2, 1, '#ffd166'); }
  // brows + eyes
  const bh = f.brows === 'thick' ? 1 : 0.5;
  r(6, 9, 3, bh, hair); r(11, 9, 3, bh, hair);
  r(6, 10.5, 3, 1.5, '#ffffff'); r(11, 10.5, 3, 1.5, '#ffffff');
  r(7, 10.5, 1.5, 1.5, EYES[f.eyes]); r(12, 10.5, 1.5, 1.5, EYES[f.eyes]);
  r(7,10.5,.5,.5,'white'); r(12,10.5,.5,.5,'white');
  r(6,10,3,.5,ink); r(11,10,3,.5,ink);
  // nose + mouth
  r(9.5, 12, 1, 2, shade);
  r(8, 15, 4, 1, '#a0453b');
  // facial hair
  if (f.facial === 'stubble') { c.globalAlpha = 0.35; r(5, 13, 10, 5, hair); c.globalAlpha = 1; r(8, 15, 4, 1, '#a0453b'); }
  if (f.facial === 'mustache') r(7, 14, 6, 1, hair);
  if (f.facial === 'beard') { r(5, 13, 1, 4, hair); r(14, 13, 1, 4, hair); r(6, 16, 8, 2, hair); r(7, 14, 6, 1, hair); r(8, 15, 4, 1, '#a0453b'); }
  // accessories
  if (f.acc === 'glasses') { c.strokeStyle = '#2e2a3a'; c.lineWidth = cell * 0.5; c.strokeRect(5.6 * cell, 10 * cell, 3.8 * cell, 2.5 * cell); c.strokeRect(10.6 * cell, 10 * cell, 3.8 * cell, 2.5 * cell); r(9.4, 10.8, 1.2, 0.5, '#2e2a3a'); }
  if (f.acc === 'shades') { r(5.5, 10, 4, 2.5, '#111'); r(10.5, 10, 4, 2.5, '#111'); r(9.5, 10.5, 1, 0.6, '#111'); r(6, 10.4, 1, 0.6, '#555'); }
  if (f.acc === 'earring') r(15, 13, 1, 1, '#ffd166');
}

/** True if two faces render to identical pixels (e.g. a hair change hidden under a beanie). */
function looksSame(a: Face, b: Face) {
  const px = (f: Face) => { const cv = document.createElement('canvas'); cv.width = 40; cv.height = 48; drawFace(cv, f); return cv.getContext('2d')!.getImageData(0, 0, 40, 48).data; };
  const da = px(a), db = px(b);
  for (let i = 0; i < da.length; i++) if (da[i] !== db[i]) return false;
  return true;
}

/** An impostor that differs from the real face in n traits and is visibly different. */
function impostor(f: Face, n: number, pool: Key[]): Face {
  for (let tries = 0; tries < 30; tries++) {
    const m = mutate(f, n, pool);
    if (!looksSame(m, f)) return m;
  }
  return mutate(f, n + 1, VISIBLE);
}

function faceCanvas(f: Face, size = 120, bg?: string) {
  const cv = el('canvas', { className: 'la-face' });
  const cell = Math.max(1, Math.floor(size / 20)); // whole pixels per cell so the face fills the canvas
  cv.width = cell * 20; cv.height = cell * 24;
  drawFace(cv, f, bg);
  return cv;
}

// ---------------------------------------------------------------- game
const ROUNDS = 5;

export function openLookalike(onDone: () => void) {
  let round = 0;
  let net = 0, correct = 0;
  const results: ('right' | 'wrong')[] = [];

  /** Segmented round tracker: green = right call, red = wrong, purple pulse = current. */
  const progress = () => el('div', { className: 'la-progress' }, [
    el('div', { className: 'la-steps' }, Array.from({ length: ROUNDS }, (_, i) =>
      el('div', { className: `la-step ${results[i] ?? (i === round - 1 ? 'current' : '')}`, text: results[i] === 'right' ? '✓' : results[i] === 'wrong' ? '✗' : String(i + 1) }))),
    el('div', { className: 'la-net', text: `Round ${round}/${ROUNDS} · ${net >= 0 ? '+' : '−'}$${Math.abs(net)}` }),
  ]);
  const used = new Set<number>();
  let timer = 0;

  const { card, close } = modal('lookalike', () => { clearInterval(timer); onDone(); }, { inPlay: () => inPlay });
  let inPlay = false;
  card.classList.add('la-card');

  const intro = () => {
    card.replaceChildren(
      el('div', { className: 'la-head' }, [el('div', {}, [
        el('h2', { text: save.flags.archFinal ? 'Arch Invitational' : 'Look-Alike Contest' }),
        scriptedLine(SPEAKERS.host, 'Under the Arch, the most prestigious contest in New York! You\'re a judge today. The bookies by the fountain are taking bets on your calls. No pressure.'),
      ])]),
      el('p', { text: '👀 Memorize → Pick a match → Optional bet' }),
      el('small', { text: 'Five rounds · 4 min each · Correct picks win your stake. Misses cost it.' }),
      el('p', { className: 'fine', text: 'All celebrities are fictional parodies. Any resemblance is the whole joke.' }),
      el('div', { className: 'btn-row' }, [
        el('button', { className: 'primary', text: `Take the judge’s chair · ${minutes.judging} min`, onClick: nextRound }),
        el('button', { text: 'Not today', onClick: close }),
      ]),
    );
  };

  const nextRound = () => {
    inPlay = true;
    round += 1;
    let ci: number;
    do ci = Math.floor(Math.random() * CELEBS.length); while (used.has(ci) && used.size < CELEBS.length);
    used.add(ci);
    const celeb = CELEBS[ci];
    const flashSec = [3.5, 3, 2.5, 2, 1.6][round - 1] * (save.flags.archFinal ? .8 : 1);
    // difficulty: how many traits the impostors get wrong
    const diffs = round <= 2 ? [2, 2, 3, 3] : round <= 4 ? [1, 1, 2, 2] : [1, 1, 1, 2];
    const pool: Key[] = round >= 5 ? [...VISIBLE, 'eyes'] : VISIBLE;
    const lineup = shuffle([
      { face: celeb.face, real: true },
      ...diffs.map((d) => ({ face: impostor(celeb.face, d, pool), real: false })),
    ]);

    // phase 1: the poster flash
    const timeFill = el('div', { className: 'la-time-fill' });
    const countdown = el('div', { className: 'la-count' }, [el('div', { className: 'la-time' }, [timeFill])]);
    const countText = el('div', {});
    countdown.append(countText);
    card.replaceChildren(
      progress(),
      el('div', { className: 'la-poster' }, [
        el('div', { className: 'la-poster-tag', text: '⭐ THE REAL ONE ⭐' }),
        faceCanvas(celeb.face, 200, '#ffd166'),
        el('div', { className: 'la-celeb', text: celeb.name }),
        el('div', { className: 'la-blurb', text: celeb.blurb }),
      ]),
      countdown,
    );
    const stage = el('div', { className: 'la-stage' });
    stage.append(el('img', { attrs: { src:'sprites/landmark_arch_upper_canopy.png', alt:'' } }), card.querySelector('.la-poster')!);
    countdown.before(stage);
    let left = flashSec;
    countText.textContent = `Memorize! ${left.toFixed(1)}s`;
    clearInterval(timer);
    timer = window.setInterval(() => {
      left -= 0.1;
      countText.textContent = `Memorize! ${Math.max(0, left).toFixed(1)}s`;
      timeFill.style.width = `${Math.max(0, left / flashSec) * 100}%`;
      if (left <= 0) { clearInterval(timer); judge(celeb, lineup); }
    }, 100);
  };

  const judge = (celeb: (typeof CELEBS)[number], lineup: { face: Face; real: boolean }[]) => {
    let chosen = -1;
    const cards = lineup.map((c, i) => {
      const b = el('button', { className: 'la-contestant', attrs: { 'aria-label': `Contestant ${i + 1}` } }, [
        faceCanvas(c.face, 100),
        el('div', { className: 'la-num', text: `#${i + 1}` }),
        el('div', { className: 'la-from', text: `from ${pick(CONTESTANT_FROM)}` }),
      ]);
      b.addEventListener('click', () => {
        chosen = i;
        betRow.replaceChildren(...choices);
        cards.forEach((x, j) => x.classList.toggle('chosen', j === i));
        betRow.classList.remove('hidden');
        betHint.textContent = `You picked #${i + 1}. How confident are you?`;
      });
      return b;
    });
    const betHint = el('p', { className: 'la-q', text: `Who's the real ${celeb.name} look-alike?` });
    const bets = [0, 2, 5, 10].filter((b) => b <= save.money || b === 0);
    const betRow = el('div', { className: 'la-bets hidden' });
    const choices = bets.map(amt => el('button', {
      text: amt ? 'Bet $' + amt : 'No bet',
      onClick: () => {
        const commit = () => reveal(celeb, lineup, chosen, amt, cards);
        if (!amt) return commit();
        betRow.replaceChildren(
          el('span', { text: `Wallet $${formatMoney(save.money)} · If wrong, $${formatMoney(save.money - amt)} left` }),
          el('button', { className: 'primary', text: 'Confirm $' + amt, onClick: commit }),
          el('button', { text: 'Cancel', onClick: () => betRow.replaceChildren(...choices) }),
        );
      },
    }));
    betRow.append(...choices);
    card.replaceChildren(
      progress(),
      el('div', { className: 'la-poster small' }, [el('div', { className: 'la-hidden', text: '?' }), el('div', { className: 'la-celeb', text: celeb.name })]),
      betHint,
      el('div', { className: 'la-lineup' }, cards),
      betRow,
    );
  };

  const reveal = (celeb: (typeof CELEBS)[number], lineup: { face: Face; real: boolean }[], chosen: number, bet: number, cards: HTMLElement[]) => {
    const right = lineup[chosen].real;
    results.push(right ? 'right' : 'wrong');
    if (right) correct++;
    const delta = right ? bet : -bet;
    net += delta;
    // Settle each call immediately, including quits and reloads between rounds.
    if (round === 1) save.lookalike.runs++;
    save.lookalike.net += delta;
    save.lookalike.bestCorrect = Math.max(save.lookalike.bestCorrect, correct);
    finishActivity('judging', 1 / ROUNDS);
    if (round === ROUNDS && correct >= 4) save.flags.archFinal = true;
    addMoney(delta);
    cards.forEach((c, i) => {
      c.classList.add('revealed');
      c.classList.toggle('real', lineup[i].real);
      c.classList.toggle('wrong', i === chosen && !right);
      (c as HTMLButtonElement).disabled = true;
    });
    const realIdx = lineup.findIndex((c) => c.real);
    const traits: Record<Key,string> = { hair:'hairstyle', hairColor:'hair color', facial:'facial hair', acc:'accessory', outfit:'shirt color', top:'collar', skin:'complexion', brows:'eyebrows', eyes:'eyes' };
    const differences = (Object.keys(traits) as Key[]).filter(k => celeb.face[k] !== lineup[chosen].face[k]).map(k => traits[k]);
    const comparison = card.querySelector('.la-lineup')!;
    comparison.classList.add('comparison');
    comparison.replaceChildren(cards[chosen], right ? faceCanvas(celeb.face,100,'#ffd166') : cards[realIdx]);
    const lines = right
      ? [`The crowd goes WILD for #${chosen + 1}! ${bet ? `You win $${bet}.` : 'Free money left on the table, but the vibes are immaculate.'}`]
      : [`Booo! #${chosen + 1} was off. The real look-alike was #${realIdx + 1}. ${bet ? `You lose $${bet}.` : 'Good thing you didn\'t bet.'}`];
    card.querySelector('.la-poster')!.replaceWith(el('div', { className:'la-audience' + (right ? ' cheer' : '') },
      ['host','ari','maya','dan','student'].map(id => el('img', { attrs: { src:'sprites/portrait_'+id+'.png', alt:'' } }))));
    card.querySelector('.la-bets')!.replaceWith(
      el('div', { className: `la-result ${right ? 'good' : 'bad'}` }, [
        el('p', { text: lines[0] }),
        el('div', { className: 'btn-row' }, [
          el('button', { className: 'primary', text: round < ROUNDS ? 'Next contestant batch ▶' : 'See results', onClick: () => (round < ROUNDS ? nextRound() : finish()) }),
        ]),
      ]),
    );
    card.querySelector('.la-progress')?.replaceWith(progress());
    card.querySelector('.la-q')!.textContent = right ? '✓ Perfect match!' : 'Look again at the ' + differences.join(' and ') + '.';
    card.scrollTop = 0;
  };

  const finish = () => {
    inPlay = false;
    const title = correct === 5 ? 'Eagle-eyed judge 🦅' : correct >= 4 ? 'Head judge material' : correct >= 3 ? 'Respectable judge' : correct >= 1 ? 'The crowd questions you' : 'Banned from judging (for a day)';
    card.replaceChildren(
      el('div', { className: 'la-head' }, [el('div', {}, [
        el('h2', { text: title }),
        scriptedLine(SPEAKERS.host, `${correct >= 4 ? 'Incredible eye! Come back next weekend, we\'re doing a Pedro Pastrami special.' : correct >= 2 ? 'Thank you, judge! Same time next week?' : 'We\'ll... keep your number on file.'}`),
      ])]),
      el('div', { className: 'lr-stats' }, [
        stat('Correct', `${correct}/${ROUNDS}`), stat('Net winnings', `${net >= 0 ? '+' : '−'}$${Math.abs(net)}`), stat('Best ever', `${save.lookalike.bestCorrect}/${ROUNDS}`),
      ]),
      el('div', { className: 'btn-row' }, [
        el('button', { className: 'primary', attrs: bedtime() ? { disabled: '' } : undefined, text: save.flags.archFinal ? 'Arch Invitational · 20 min' : 'Judge again · 20 min', onClick: () => { round = 0; net = 0; correct = 0; results.length = 0; used.clear(); nextRound(); } }),
        el('button', { text: 'Back to the park', onClick: close }),
      ]),
    );
  };

  const stat = (k: string, v: string) => el('div', { className: 'lr-stat' }, [el('b', { text: v }), el('span', { text: k })]);

  intro();
}
