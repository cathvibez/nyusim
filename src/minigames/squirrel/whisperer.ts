// Mini-game: Squirrel Whisperer. Toss a nut when the squirrel's nerves are calm to tame it,
// and fill out the Squirrel Dex. Rarer squirrels are twitchier (faster meter, smaller sweet spot).
import { finishActivity, minutes, bedtime } from '../../game/activities';
import { save, persist, addMoney, bumpFriend } from '../../game/state';
import { el, modal, isTouch } from '../../ui/dom';

interface Breed { id: string; name: string; blurb: string; filter: string; scale: number; speed: number; zone: number; weight: number; reward: number }

export const BREEDS: Breed[] = [
  { id: 'gray', name: 'Regular Gray', blurb: 'Has seen everything. Unimpressed by you.', filter: 'none', scale: 1, speed: 0.9, zone: 0.26, weight: 40, reward: 1 },
  { id: 'chonk', name: 'The Chonky One', blurb: 'Eats exclusively from the Dominique Ansel trash.', filter: 'none', scale: 1.35, speed: 0.75, zone: 0.24, weight: 20, reward: 2 },
  { id: 'nub', name: 'Half-Tail Harold', blurb: 'Lost the rest in a turf war with a pigeon. Won, though.', filter: 'sepia(.5)', scale: 0.95, speed: 1.15, zone: 0.2, weight: 15, reward: 3 },
  { id: 'black', name: 'Black Squirrel', blurb: 'Rare. Mysterious. Probably a film student.', filter: 'brightness(.35) contrast(1.2)', scale: 1, speed: 1.4, zone: 0.16, weight: 12, reward: 5 },
  { id: 'red', name: 'Red Squirrel', blurb: 'Visiting from upstate. Hates the noise.', filter: 'hue-rotate(-25deg) saturate(2.2)', scale: 0.9, speed: 1.6, zone: 0.14, weight: 9, reward: 7 },
  { id: 'albino', name: 'The White Squirrel', blurb: 'Legend says touching it guarantees an A in Orgo.', filter: 'grayscale(1) brightness(1.9)', scale: 1, speed: 1.9, zone: 0.11, weight: 4, reward: 15 },
];

const NUTS = 8;

function rollBreed(): Breed {
  let r = Math.random() * BREEDS.reduce((a, b) => a + b.weight, 0);
  for (const b of BREEDS) if ((r -= b.weight) < 0) return b;
  return BREEDS[0];
}

export function openSquirrelWhisperer(done: () => void) {
  const { card, close } = modal('whisper', () => { closed = true; cleanup(); done(); }, { inPlay: () => inPlay });
  let inPlay = false;
  let closed = false;
  let raf = 0;
  const onKey = (e: KeyboardEvent) => { if (e.code === 'Space') { e.preventDefault(); toss(); } };
  const cleanup = () => { cancelAnimationFrame(raf); window.removeEventListener('keydown', onKey); };

  let nuts = NUTS, tamed = 0, earned = 0;
  let breed = rollBreed();
  let t = 0, last = 0, locked = false;
  let center = 0.5;

  const dex = () => el('div', { className: 'sq-dex' }, BREEDS.map((b) => {
    const got = save.squirrel.dex.includes(b.id);
    return el('div', { className: `sq-dex-item ${got ? 'got' : ''}`, attrs: { title: got ? b.name : '???' } }, [
      el('img', { attrs: { src: 'sprites/critter_squirrel.png', alt: '', style: `filter:${got ? b.filter : 'brightness(0)'}` } }),
    ]);
  }));

  const intro = () => {
    card.replaceChildren(
      el('h2', { text: '🐿️ Squirrel Whisperer' }),
      el('p', { text: 'Hazel has a bag of peanuts and a dream: befriend every squirrel in Washington Square.' }),
      el('ul', { className: 'rules' }, [
        el('li', { html: `The squirrel's <b>nerve meter</b> swings back and forth. Toss when it's in the <b style="color:var(--green)">calm zone</b>.` }),
        el('li', { html: isTouch() ? 'Tap <b>Toss</b> to throw.' : 'Press <kbd>Space</kbd> or click <b>Toss</b>.' }),
        el('li', { html: `You have ${NUTS} peanuts. Rare squirrels are twitchy, and the white one is a legend.` }),
      ]),
      el('h3', { text: `Your Squirrel Dex (${save.squirrel.dex.length}/${BREEDS.length})` }),
      dex(),
      el('div', { className: 'btn-row' }, [
        el('button', { className: 'btn', text: 'Maybe later', onClick: close }),
        el('button', { className: 'btn primary', text: `🥜 Grab the peanuts · ${minutes.squirrels} min`, onClick: start }),
      ]),
    );
  };

  const needle = el('div', { className: 'sq-needle' });
  const zone = el('div', { className: 'sq-zone' });
  const sq = el('img', { className: 'sq-critter', attrs: { src: 'sprites/critter_squirrel.png', alt: '' } });
  const msg = el('div', { className: 'sq-msg' });
  const head = el('div', { className: 'sq-head' });

  function paintSquirrel() {
    sq.style.filter = breed.filter;
    sq.style.setProperty('--s', String(breed.scale));
    zone.style.left = `${(center - breed.zone / 2) * 100}%`;
    zone.style.width = `${breed.zone * 100}%`;
    head.innerHTML = `<b>${breed.name}</b> appears! <span>🥜 × ${nuts} · tamed ${tamed}</span>`;
  }

  function start() {
    inPlay = true;
    nuts = NUTS; tamed = 0; earned = 0;
    breed = rollBreed();
    center = 0.3 + Math.random() * 0.4;
    msg.textContent = 'Steady...';
    sq.className = 'sq-critter';
    card.replaceChildren(
      head,
      el('div', { className: 'sq-stage' }, [sq]),
      el('div', { className: 'sq-meter' }, [zone, needle]),
      msg,
      el('div', { className: 'btn-row' }, [el('button', { className: 'btn primary', text: '🥜 Toss', onClick: toss })]),
    );
    paintSquirrel();
    window.addEventListener('keydown', onKey);
    last = performance.now();
    t = Math.random() * 3;
    locked = false;
    loop();
  }

  const pos = () => (Math.sin(t * Math.PI * breed.speed) + 1) / 2;

  function loop() {
    const now = performance.now();
    if (!locked) t += (now - last) / 1000;
    last = now;
    needle.style.left = `${pos() * 100}%`;
    raf = requestAnimationFrame(loop);
  }

  function toss() {
    if (locked || nuts <= 0) return;
    locked = true;
    nuts -= 1;
    const off = Math.abs(pos() - center);
    const hit = off <= breed.zone / 2;
    if (hit) {
      tamed += 1;
      earned += breed.reward;
      const isNew = !save.squirrel.dex.includes(breed.id);
      if (isNew) save.squirrel.dex.push(breed.id);
      msg.innerHTML = `${isNew ? '✨ NEW! ' : ''}<b>${breed.name}</b> takes the peanut. ${breed.blurb} <b>+$${breed.reward}</b>`;
      sq.className = 'sq-critter happy';
    } else {
      msg.textContent = off < breed.zone ? 'So close. It grabbed the peanut and bolted.' : 'Too twitchy! It ran up a tree.';
      sq.className = 'sq-critter flee';
    }
    head.innerHTML = `<b>${breed.name}</b> <span>🥜 × ${nuts} · tamed ${tamed}</span>`;
    setTimeout(() => {
      if (closed) return;
      if (nuts <= 0) { finish(); return; }
      breed = rollBreed();
      center = 0.25 + Math.random() * 0.5;
      sq.className = 'sq-critter';
      msg.textContent = 'Another one approaches...';
      paintSquirrel();
      locked = false;
    }, hit ? 1900 : 1200);
  }

  function finish() {
    inPlay = false;
    cleanup();
    save.squirrel.whisperRuns += 1;
    save.squirrel.bestTamed = Math.max(save.squirrel.bestTamed, tamed);
    finishActivity('squirrels');
    addMoney(earned);
    if (tamed >= 5) bumpFriend('hazel');
    persist();
    const title = tamed >= 7 ? 'Squirrel Royalty 👑' : tamed >= 5 ? 'Certified Whisperer' : tamed >= 3 ? 'Peanut Apprentice' : 'Squirrels fear you';
    card.replaceChildren(
      el('h2', { text: title }),
      el('p', { html: `Tamed <b>${tamed}/${NUTS}</b> · Hazel pays you <b>$${earned}</b> in "squirrel consulting fees".` }),
      el('h3', { text: `Squirrel Dex (${save.squirrel.dex.length}/${BREEDS.length})` }),
      dex(),
      el('div', { className: 'btn-row' }, [
        el('button', { className: 'btn', text: 'Done', onClick: close }),
        el('button', { className: 'btn primary', attrs: bedtime() ? { disabled: '' } : undefined, text: '🥜 Another bag ($0)', onClick: start }),
      ]),
    );
  }

  intro();
}
