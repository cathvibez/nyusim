// Mini-game: Lunch Rush at Sami's cart.
// You cover the cart for 60 seconds. Read each order (NYC cart-speak), build the ticket,
// then make change. Fast + correct = tips. Wrong order or short change = no tip.
import { save, addMoney, persist, bumpFriend } from '../../game/state';
import { el, modal } from '../../ui/dom';

const SHIFT_SEC = 60;

const ITEMS = [
  { id: 'chicken', label: 'Chicken over rice', short: 'Chicken', price: 9, say: ['chicken over rice', 'chicken rice', 'a chicken platter'] },
  { id: 'lamb', label: 'Lamb over rice', short: 'Lamb', price: 10, say: ['lamb over rice', 'lamb rice', 'a lamb platter'] },
  { id: 'combo', label: 'Combo over rice', short: 'Combo', price: 11, say: ['combo over rice', 'a combo', 'the mix, chicken and lamb'] },
  { id: 'falafel', label: 'Falafel wrap', short: 'Falafel', price: 7, say: ['falafel wrap', 'a falafel wrap', 'falafel sandwich'] },
] as const;
type ItemId = (typeof ITEMS)[number]['id'];

const DRINKS = [
  { id: 'none', label: 'No drink', price: 0 },
  { id: 'water', label: 'Water', price: 1 },
  { id: 'soda', label: 'Soda', price: 2 },
] as const;
type DrinkId = (typeof DRINKS)[number]['id'];

const WHITE = ['No white', 'White', 'Extra white'];
const HOT = ['No hot', 'A little hot', 'Extra hot'];

interface Order { item: ItemId; white: number; hot: number; drink: DrinkId }
interface Customer {
  name: string;
  face: string; // emoji or sprite path
  order: Order;
  text: string;
  pays: number | 'venmo';
  patience: number; // seconds
  quirk?: 'regular' | 'tourist' | 'dining';
}

const NAMES = ['Priya', 'Marcus', 'Jess', 'Leo', 'Aaliyah', 'Tomás', 'Hana', 'Dev', 'Chloe', 'Kwame', 'Sofia', 'Ben'];
const FACES = ['sprites/portrait_business.png', 'sprites/portrait_grad.png', 'sprites/portrait_skater.png'];

/** The regular's order, shown in the briefing so you can remember it. */
const DAN: Order = { item: 'lamb', white: 0, hot: 2, drink: 'soda' };

const pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];
const priceOf = (o: Order) => ITEMS.find((i) => i.id === o.item)!.price + DRINKS.find((d) => d.id === o.drink)!.price;
const same = (a: Order, b: Order) => a.item === b.item && a.white === b.white && a.hot === b.hot && a.drink === b.drink;

function orderText(o: Order): string {
  const it = pick(ITEMS.find((i) => i.id === o.item)!.say);
  const parts: string[] = [it];
  if (o.white === 1) parts.push(pick(['white sauce', 'regular white', 'with white sauce']));
  if (o.white === 2) parts.push(pick(['extra white', 'LOTS of white sauce', 'double white']));
  if (o.hot === 1) parts.push(pick(['a little hot', 'little bit of red', 'just a touch of hot']));
  if (o.hot === 2) parts.push(pick(['extra hot', 'make it really spicy', 'hot sauce, a lot']));
  let s = parts.join(', ');
  if (o.drink === 'water') s += pick([', and a water', '. Oh, and a water']);
  if (o.drink === 'soda') s += pick([', and a soda', ', plus a Coke']);
  return pick(['Can I get ', 'Lemme get ', 'Hi! Uh, ', '', 'One ']) + s + '.';
}

function makeCustomer(n: number, elapsed: number): Customer {
  const patience = Math.max(12, 20 - elapsed / 10);
  // every so often, a special guest
  if (n === 4 || (n > 6 && Math.random() < 0.12)) {
    return { name: 'Dan (regular)', face: 'sprites/portrait_dan.png', order: { ...DAN }, text: 'Hey Sami! The usual.', pays: 20, patience: patience + 2, quirk: 'regular' };
  }
  const order: Order = {
    item: pick(ITEMS).id,
    white: pick([0, 1, 1, 2]),
    hot: pick([0, 0, 1, 2]),
    drink: n <= 2 ? 'none' : pick(['none', 'none', 'none', 'water', 'soda'] as DrinkId[]),
  };
  // half the line pays by Venmo (no change); cash is always a $20, so the math stays simple
  const pays: Customer['pays'] = Math.random() < 0.5 ? 'venmo' : 20;
  if (n > 2 && Math.random() < 0.12) {
    return { name: 'Tourist', face: 'sprites/portrait_tourist_mom.png', order, text: `Hi, we're visiting from Ohio! Is this the famous one? Okay, okay: ${orderText(order).toLowerCase()}`, pays: 20, patience: patience + 3, quirk: 'tourist' };
  }
  if (n > 3 && Math.random() < 0.1) {
    return { name: 'Frosh', face: 'sprites/portrait_frosh_customer.png', order, text: `${orderText(order)} Can I pay with Dining Dollars?`, pays: 20, patience, quirk: 'dining' };
  }
  return { name: pick(NAMES), face: pick(FACES), order, text: orderText(order), pays, patience };
}

/** Four change options including the right one; distractors are plausible slips. */
function changeOptions(correct: number): number[] {
  const set = new Set<number>([correct]);
  const slips = [correct + 1, correct - 1, correct + 2, correct - 2, correct + 5, correct - 5, correct + 10];
  for (const s of slips.sort(() => Math.random() - 0.5)) {
    if (set.size >= 4) break;
    if (s >= 0) set.add(s);
  }
  return [...set].sort((a, b) => a - b);
}

export function openLunchRush(onDone: () => void) {
  let t = 0; // seconds into the shift
  let running = false;
  let n = 0;
  let cust: Customer | null = null;
  let custT = 0; // seconds the current customer has waited
  let phase: 'build' | 'pay' | 'dining' | 'react' = 'build';
  const ticket: Order = { item: 'chicken', white: 0, hot: 0, drink: 'none' };
  let picked = false; // has an item been chosen for this ticket
  let tips = 0, served = 0, wrong = 0, walked = 0, combo = 0, bestCombo = 0;
  let last = performance.now();
  let raf = 0;

  const { card, close } = modal('lunch', () => {
    running = false;
    cancelAnimationFrame(raf);
    document.removeEventListener('keydown', onKey);
    onDone();
  }, { inPlay: () => running });
  card.classList.add('lunch-card');

  // ---------------------------------------------------------------- briefing
  const briefing = () => {
    card.replaceChildren(
      el('div', { className: 'lr-brief' }, [
        el('img', { className: 'lr-sami', attrs: { src: 'sprites/portrait_sami.png', alt: 'Sami' } }),
        el('div', {}, [
          el('h2', { text: 'Lunch Rush 🥙' }),
          el('p', { html: '<b>Sami:</b> "My cousin is late <i>again</i>. You watch the cart one minute? You keep the tips, my friend."' }),
        ]),
      ]),
      el('div', { className: 'lr-menu' }, [
        ...ITEMS.map((i) => el('div', { className: 'lr-menu-row' }, [el('span', { text: i.label }), el('b', { text: `$${i.price}` })])),
        el('div', { className: 'lr-menu-row' }, [el('span', { text: 'Water / Soda' }), el('b', { text: '$1 / $2' })]),
      ]),
      el('ul', { className: 'lr-rules' }, [
        el('li', { html: 'Build the order exactly. <b>Sauce not mentioned = leave it off.</b>' }),
        el('li', { html: 'Then make change. Short-change someone and the tip is gone.' }),
        el('li', { html: '🧢 <b>Dan</b> always says "the usual": <b>lamb, NO white, extra hot, and a soda.</b> Remember it.' }),
        el('li', { html: 'We don\'t take Dining Dollars. Never have.' }),
      ]),
      el('p', { className: 'lr-keys', html: 'Keys: <kbd>1</kbd>–<kbd>4</kbd> food · <kbd>W</kbd> white · <kbd>H</kbd> hot · <kbd>D</kbd> drink · <kbd>Enter</kbd> serve' }),
      el('div', { className: 'btn-row' }, [
        el('button', { className: 'primary', text: 'Open the window ▶', onClick: start }),
        el('button', { text: 'Not today', onClick: close }),
      ]),
    );
  };

  // ---------------------------------------------------------------- shift UI
  const timerEl = el('div', { className: 'lr-timer' });
  const tipsEl = el('div', { className: 'lr-tips' });
  const comboEl = el('div', { className: 'lr-combo' });
  const faceEl = el('div', { className: 'lr-face' });
  const nameEl = el('div', { className: 'lr-name' });
  const bubble = el('div', { className: 'lr-bubble' });
  const patienceFill = el('div', { className: 'lr-patience-fill' });
  const queueEl = el('div', { className: 'lr-queue' });
  const workArea = el('div', { className: 'lr-work' });
  const flashEl = el('div', { className: 'lr-flash' });

  const start = () => {
    running = true;
    card.replaceChildren(
      el('div', { className: 'lr-top' }, [timerEl, tipsEl, comboEl]),
      el('div', { className: 'lr-counter' }, [
        el('div', { className: 'lr-customer' }, [faceEl, el('div', {}, [nameEl, el('div', { className: 'lr-patience' }, [patienceFill])])]),
        bubble,
        queueEl,
      ]),
      workArea,
      flashEl,
    );
    nextCustomer();
    last = performance.now();
    raf = requestAnimationFrame(loop);
  };

  const nextCustomer = () => {
    n += 1;
    cust = makeCustomer(n, t);
    custT = 0;
    phase = cust.quirk === 'dining' ? 'dining' : 'build';
    picked = false;
    Object.assign(ticket, { item: 'chicken', white: 0, hot: 0, drink: 'none' });
    faceEl.replaceChildren(cust.face.endsWith('.png') ? el('img', { attrs: { src: cust.face, alt: '' } }) : cust.face);
    nameEl.textContent = cust.name;
    bubble.textContent = cust.text;
    queueEl.textContent = '🧍'.repeat(Math.min(5, 1 + Math.floor(t / 20)));
    render();
  };

  const optBtn = (label: string, on: boolean, fn: () => void, extra = '') =>
    el('button', { className: `lr-opt ${on ? 'on' : ''} ${extra}`, text: label, onClick: fn });

  const render = () => {
    if (!cust) return;
    if (phase === 'dining') {
      workArea.replaceChildren(
        el('p', { className: 'lr-q', text: 'Dining Dollars?' }),
        el('div', { className: 'lr-row' }, [
          optBtn('"Sure, why not"', false, () => react(false, 'Sami (from inside the cart): "MY FRIEND. NO."')),
          optBtn('"Cash or Venmo only, sorry!"', false, () => { tips += 0.5; flash('good', '+$0.50 · Sami nods'); phase = 'build'; bubble.textContent = cust!.text.replace(' Can I pay with Dining Dollars?', '') + ' (Fine, cash.)'; render(); }),
        ]),
      );
      return;
    }
    if (phase === 'build') {
      workArea.replaceChildren(
        el('div', { className: 'lr-row lr-items' }, ITEMS.map((it, i) =>
          optBtn(`${i + 1}. ${it.short} $${it.price}`, picked && ticket.item === it.id, () => { ticket.item = it.id; picked = true; render(); }))),
        el('div', { className: 'lr-row' }, [
          el('span', { className: 'lr-lbl', text: 'White (W)' }),
          ...WHITE.map((w, i) => optBtn(w, ticket.white === i, () => { ticket.white = i; render(); }, i ? 'white' : 'none')),
        ]),
        el('div', { className: 'lr-row' }, [
          el('span', { className: 'lr-lbl', text: 'Hot (H)' }),
          ...HOT.map((h, i) => optBtn(h, ticket.hot === i, () => { ticket.hot = i; render(); }, i ? 'hot' : 'none')),
        ]),
        el('div', { className: 'lr-row' }, [
          el('span', { className: 'lr-lbl', text: 'Drink (D)' }),
          ...DRINKS.map((d) => optBtn(d.price ? `${d.label} $${d.price}` : d.label, ticket.drink === d.id, () => { ticket.drink = d.id; render(); }, d.price ? '' : 'none')),
        ]),
        el('button', { className: 'primary lr-serve', text: picked ? 'Serve ↵' : 'Pick a food first', attrs: picked ? {} : { disabled: '' }, onClick: serve }),
      );
      return;
    }
    if (phase === 'pay') {
      const total = priceOf(cust.order);
      const paid = cust.pays as number;
      const opts = changeOptions(paid - total);
      workArea.replaceChildren(
        el('p', { className: 'lr-q', html: `Total <b>$${total}</b>. They hand you <b class="lr-bill">$${paid}</b>. Change?` }),
        el('div', { className: 'lr-row lr-change' }, opts.map((c, i) => optBtn(`${i + 1}. $${c}`, false, () => giveChange(c, paid - total)))),
      );
    }
  };

  const serve = () => {
    if (!cust || phase !== 'build' || !picked) return;
    if (!same(ticket, cust.order)) {
      const want = cust.order;
      const why = ticket.item !== want.item ? `I said ${ITEMS.find((i) => i.id === want.item)!.short.toUpperCase()}.`
        : ticket.white !== want.white ? `${WHITE[want.white]}, I said!`
        : ticket.hot !== want.hot ? (want.hot > ticket.hot ? 'Where\'s the hot sauce??' : 'Too spicy!! I\'m crying!')
        : 'You forgot my drink.';
      react(false, `${cust.name}: "${why}"`);
      return;
    }
    if (cust.pays === 'venmo') { pay(true, 'Venmo\'d exact. 📱'); return; }
    phase = 'pay';
    render();
  };

  const giveChange = (given: number, correct: number) => {
    if (given === correct) pay(true, 'Exact change. 🙌');
    else if (given > correct) { tips -= given - correct; pay(false, `Oops, you gave $${given - correct} too much. They're not complaining.`); }
    else react(false, `${cust!.name}: "Uh... I'm short $${correct - given}."`);
  };

  /** Successful sale: tip by speed + combo. */
  const pay = (clean: boolean, note: string) => {
    served += 1;
    if (clean) {
      combo += 1;
      bestCombo = Math.max(bestCombo, combo);
      const speed = Math.max(0, 1 - custT / cust!.patience);
      const tip = Math.round((0.5 + speed * 1.5 + Math.min(combo, 5) * 0.2 + (cust!.quirk === 'regular' ? 1.5 : 0)) * 4) / 4;
      tips += tip;
      flash('good', `+$${tip.toFixed(2)} tip · ${note}`);
    } else {
      combo = 0;
      flash('meh', note);
    }
    phase = 'react';
    setTimeout(() => running && nextCustomer(), 550);
  };

  const react = (_ok: boolean, line: string) => {
    wrong += 1;
    combo = 0;
    flash('bad', line);
    phase = 'react';
    setTimeout(() => running && nextCustomer(), 900);
  };

  const flash = (kind: 'good' | 'bad' | 'meh', text: string) => {
    flashEl.className = `lr-flash show ${kind}`;
    flashEl.textContent = text;
    clearTimeout((flashEl as unknown as { _t: number })._t);
    (flashEl as unknown as { _t: number })._t = window.setTimeout(() => flashEl.classList.remove('show'), 1400);
  };

  const loop = (now: number) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!running) return;
    t += dt;
    if (phase !== 'react') custT += dt;
    const left = Math.max(0, SHIFT_SEC - t);
    timerEl.textContent = `⏱ ${Math.ceil(left)}s`;
    timerEl.classList.toggle('urgent', left < 10);
    tipsEl.textContent = `💵 $${Math.max(0, tips).toFixed(2)}`;
    comboEl.textContent = combo >= 2 ? `🔥 ×${combo}` : '';
    if (cust) {
      const p = Math.max(0, 1 - custT / cust.patience);
      patienceFill.style.width = `${p * 100}%`;
      patienceFill.classList.toggle('low', p < 0.3);
      if (p <= 0 && phase !== 'react') {
        walked += 1;
        combo = 0;
        flash('bad', `${cust.name} gave up and went to the cart on the other corner. 💔`);
        phase = 'react';
        setTimeout(() => running && nextCustomer(), 900);
      }
    }
    if (left <= 0) { finish(); return; }
    raf = requestAnimationFrame(loop);
  };

  const finish = () => {
    running = false;
    const earned = Math.max(0, Math.round(tips * 100) / 100);
    addMoney(earned);
    save.lunch.runs += 1;
    save.lunch.bestTips = Math.max(save.lunch.bestTips, earned);
    save.lunch.served += served;
    if (served >= 6) bumpFriend('halal');
    persist();
    const title = earned >= 30 ? 'Honorary cousin 🏆' : earned >= 20 ? 'Cart royalty' : earned >= 10 ? 'Decent hustle' : served > 0 ? 'Rough lunch' : 'Sami is worried about you';
    card.replaceChildren(
      el('div', { className: 'lr-brief' }, [
        el('img', { className: 'lr-sami', attrs: { src: 'sprites/portrait_sami.png', alt: 'Sami' } }),
        el('div', {}, [el('h2', { text: title }), el('p', { html: `<b>Sami:</b> "${earned >= 20 ? 'You are hired. Unofficially. Don\'t tell the city.' : earned >= 10 ? 'Not bad! My cousin is worse, honestly.' : 'It\'s okay. First day, everybody burns the rice.'}"` })]),
      ]),
      el('div', { className: 'lr-stats' }, [
        stat('Tips', `$${earned.toFixed(2)}`), stat('Served', String(served)), stat('Mistakes', String(wrong)), stat('Walked off', String(walked)), stat('Best streak', String(bestCombo)),
      ]),
      el('p', { className: 'fine', text: `Best shift: $${save.lunch.bestTips.toFixed(2)}` }),
      el('div', { className: 'btn-row' }, [
        el('button', { className: 'primary', text: 'Another shift', onClick: () => { reset(); start(); } }),
        el('button', { text: 'Back to the park', onClick: close }),
      ]),
    );
  };

  const stat = (k: string, v: string) => el('div', { className: 'lr-stat' }, [el('b', { text: v }), el('span', { text: k })]);

  const reset = () => { t = 0; n = 0; tips = 0; served = 0; wrong = 0; walked = 0; combo = 0; bestCombo = 0; cust = null; };

  const onKey = (e: KeyboardEvent) => {
    if (!running || !cust || e.repeat) return;
    const k = e.key.toLowerCase();
    const num = parseInt(k, 10);
    if (phase === 'build') {
      if (num >= 1 && num <= ITEMS.length) { ticket.item = ITEMS[num - 1].id; picked = true; render(); }
      else if (k === 'w') { ticket.white = (ticket.white + 1) % 3; render(); }
      else if (k === 'h') { ticket.hot = (ticket.hot + 1) % 3; render(); }
      else if (k === 'd') { const i = DRINKS.findIndex((d) => d.id === ticket.drink); ticket.drink = DRINKS[(i + 1) % DRINKS.length].id; render(); }
      else if (k === 'enter') { e.preventDefault(); serve(); }
    } else if (phase === 'pay' && num >= 1 && num <= 4) {
      (workArea.querySelectorAll('.lr-change button')[num - 1] as HTMLButtonElement | undefined)?.click();
    }
  };
  document.addEventListener('keydown', onKey);

  briefing();
}
