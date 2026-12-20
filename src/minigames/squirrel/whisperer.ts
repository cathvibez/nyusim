// Aim a peanut at a moving squirrel in the grove.
import { finishActivity, minutes, bedtime } from '../../game/activities';
import { save, persist, addMoney, bumpFriend } from '../../game/state';
import { el, modal } from '../../ui/dom';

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
  let timer = 0;
  const onKey = (e: KeyboardEvent) => {
    if (locked || !['ArrowLeft','ArrowRight','Space','Enter'].includes(e.code)) return;
    e.preventDefault();
    if (e.code === 'Space' || e.code === 'Enter') { if (!e.repeat) toss(); return; }
    aim = Math.min(.94,Math.max(.06,aim + (e.code === 'ArrowLeft' ? -.035 : .035)));
    preview();
  };
  const cleanup = () => { clearTimeout(timer); cancelAnimationFrame(raf); window.removeEventListener('keydown', onKey); };

  const pending = new Set<string>();
  let nuts = NUTS, tamed = 0, earned = 0;
  let breed = rollBreed();
  let locked = false;
  let center = 0.5;

  const dex = () => el('div', { className: 'sq-dex' }, BREEDS.map((b) => {
    const got = save.squirrel.dex.includes(b.id) || pending.has(b.id);
    return el('div', { className: `sq-dex-item ${got ? 'got' : ''}`, attrs: { title: got ? b.name : '???' } }, [
      el('img', { attrs: { src: 'sprites/critter_squirrel.png', alt: '', style: `filter:${got ? b.filter : 'brightness(0)'}` } }),
    ]);
  }));

  const intro = () => {
    card.replaceChildren(
      el('h2', { text: '🐿️ Squirrel Whisperer' }),
      el('p', { text: 'Hazel has a bag of peanuts and a dream: befriend every squirrel in Washington Square.' }),
      el('p', { text: '🥜 Pull back → Aim the dots → Release' }),
      el('h3', { text: `Your Squirrel Dex (${save.squirrel.dex.length}/${BREEDS.length})` }),
      dex(),
      el('div', { className: 'btn-row' }, [
        el('button', { className: 'btn', text: 'Maybe later', onClick: close }),
        el('button', { className: 'btn primary', text: `🥜 Grab the peanuts · ${minutes.squirrels} min`, onClick: start }),
      ]),
    );
  };

  const sq = el('img', { className: 'sq-critter', attrs: { src: 'sprites/critter_squirrel.png', alt: '' } });
  const msg = el('div', { className: 'sq-msg' });
  const head = el('div', { className: 'sq-head' });
  const field = el('div', { className: 'sq-grove' });
  // CSS custom-property URLs otherwise resolve against the bundled stylesheet in assets/.
  const tree = (name: string) => `url("${new URL('sprites/tree_' + name + '.png', document.baseURI).href}")`;
  field.style.setProperty('--maple', tree('autumn_maple'));
  field.style.setProperty('--oak', tree('oak'));
  const peanut = el('button', { className: 'sq-peanut', attrs: { 'aria-label': 'Throw peanut' } },
    [el('img', { attrs:{ src:'sprites/item_peanut.png', alt:'' } })]);
  const dots = Array.from({length:12}, () => el('i'));
  const depth = !!card.closest('.diorama');
  const shadow = el('span', { className: 'sq-shadow' });
  const landing = el('span', { className: 'sq-shadow nut' });
  field.append(...dots);
  if (depth) {
    const bench = el('img', { attrs: { src: 'sprites/prop_bench.png', alt: '' } });
    field.append(el('div', { className: 'sq-park' }, [bench]), shadow, landing);
  }
  field.append(sq, peanut);
  let aim = .5, pointer = -1, origin = 0, flight = 0, destination = .5;
  let target = .5, startAt = 0;
  const position = (node: HTMLElement, x: number, y: number) => {
    node.style.left = x * 100 + '%';
    node.style.top = y * 100 + '%';
  };
  function arc(node: HTMLElement, f: number) {
    if (depth) {
      node.style.scale = String(1 - .36 * f);
      if (node === peanut) position(landing, .5 + (aim - .5) * f, .82 - .38 * f);
    }
    position(node, .5 + (aim - .5) * f, .78 - .34 * f - 1.22 * f * (1 - f));
  }
  function preview() { dots.forEach((dot,i) => arc(dot,(i+1)/dots.length)); }
  function appear() {
    locked = false;
    pointer = -1;
    aim = .5;
    startAt = performance.now();
    breed = rollBreed();
    if (nuts === NUTS && (save.squirrel.dex.length === BREEDS.length)) breed = BREEDS[5];
    center = .28 + Math.random() * .44;
    sq.className = 'sq-critter';
    sq.style.filter = breed.filter;
    sq.style.setProperty('--s', String(breed.scale));
    head.replaceChildren(el('b', { text: breed.name }), el('span', { text: `🥜 × ${nuts} · ${tamed} friends` }));
    msg.textContent = 'Pull the peanut back to aim. Release to toss.';
    field.classList.remove('flying');
    peanut.hidden = false;
    preview();
  }
  function start() {
    inPlay = true;
    nuts = NUTS; tamed = earned = 0;
    card.replaceChildren(head,field,msg,dex());
    appear();
    window.addEventListener('keydown', onKey);
    loop();
  }
  function loop() {
    const now = performance.now();
    if (!locked) {
      const t = (now-startAt)/1000;
      target = center + .14 * Math.sin(t * breed.speed * 1.65);
      position(sq, target, .44);
      if (depth) position(shadow, target, .44);
      if (pointer < 0) arc(peanut,0);
    } else {
      const f = Math.min(1,(now-flight)/540);
      arc(peanut,f);
      if (f === 1) resolve();
    }
    if (inPlay && !closed) raf = requestAnimationFrame(loop);
  }
  field.onpointerdown = e => {
    if (locked || !inPlay || pointer >= 0) return;
    pointer = e.pointerId;
    origin = e.clientX;
    field.setPointerCapture(pointer);
    if (e.target !== peanut) {
      aim = Math.max(.06,Math.min(.94,(e.clientX-field.getBoundingClientRect().left)/field.clientWidth));
      preview();
    }
  };
  field.onpointermove = e => {
    if (pointer !== e.pointerId || locked) return;
    const dx = (e.clientX - origin) / field.clientWidth;
    if (Math.abs(dx) < .01) return;
    aim = Math.max(.06, Math.min(.94,.5 - dx * 1.6));
    position(peanut,.5 + dx * .45,.84);
    preview();
  };
  field.onpointerup = e => { if (pointer === e.pointerId) toss(); };
  field.onpointercancel = () => { pointer = -1; };
  peanut.onclick = e => { if (!e.detail) toss(); };
  function toss() {
    if (locked || !inPlay) return;
    pointer = -1;
    locked = true;
    field.classList.add('flying');
    flight = performance.now();
    destination = target;
    nuts--;
  }
  function resolve() {
    if (peanut.hidden) return;
    peanut.hidden = true;
    const off = Math.abs(aim-destination);
    const hit = off <= breed.zone/2;
    if (hit) {
      tamed++;
      earned += breed.reward;
      const fresh = !save.squirrel.dex.includes(breed.id) && !pending.has(breed.id);
      if (fresh) pending.add(breed.id);
      position(sq, aim, off < .032 ? .74 : .48);
      if (depth) {
        position(shadow, aim, off < .032 ? .74 : .48);
        if (off < .032) sq.style.setProperty('--s', String(breed.scale * 1.35));
      }
      sq.className = 'sq-critter happy';
      msg.textContent = (fresh ? '✨ New! ' : off < .032 ? 'Perfect! ' : '') + breed.blurb;
      card.querySelector('.sq-dex')?.replaceWith(dex());
    } else {
      sq.className = 'sq-critter flee';
      const stolen = breed.id === 'chonk' && nuts > 0;
      if (stolen) nuts--;
      msg.textContent = stolen ? 'He stole an extra peanut!' : aim < destination ? 'A little farther right!' : 'A little farther left!';
    }
    timer = window.setTimeout(() => nuts ? appear() : finish(), 1150);
  }

  function finish() {
    inPlay = false;
    cleanup();
    save.squirrel.dex.push(...pending);
    pending.clear();
    save.squirrel.whisperRuns += 1;
    save.squirrel.bestTamed = Math.max(save.squirrel.bestTamed, tamed);
    finishActivity('squirrels');
    earned = Math.min(10, Math.ceil(earned / 2));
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
        el('button', { className: 'btn primary', attrs: bedtime() ? { disabled: '' } : undefined, text: '🥜 Another bag · 15 min', onClick: start }),
      ]),
    );
  }

  intro();
}
