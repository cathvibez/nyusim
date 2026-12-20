import { kitchenLead } from '../../content/park';
import { speechCard, scriptedLine } from '../../ui/speech';
import { SPEAKERS } from '../../content/speakers';
// Mini-game: Lunch Rush at Sami's Halal Cart (unified diegetic counter + live customer queue + coin/bill till).
// Customers arrive at intervals and visibly queue up at the window.
// Scoop sizzling food from recessed hotel pans (Chicken + Lamb = Combo), squeeze countertop bottles,
// grab drinks from the ice chest, and count bills & quarters right in the integrated counter drawer.
import { finishActivity, minutes, bedtime } from '../../game/activities';
import { save, addMoney, persist, bumpFriend } from '../../game/state';
import { lunchOrders } from '../../game/lunchOrders';
import { el, modal } from '../../ui/dom';

const SHIFT_SEC = 60;
const MAX_QUEUE = 4;

/** Prices in integer cents (all end in .00, .25, .50, or .75 for snappy $5 / $1 / 25¢ counting). */
const ITEMS = [
  { id: 'chicken', label: 'Chicken', cents: 850 },
  { id: 'lamb', label: 'Lamb', cents: 950 },
  { id: 'combo', label: 'Combo', cents: 1050 },
  { id: 'falafel', label: 'Falafel', cents: 750 },
] as const;
type ItemId = (typeof ITEMS)[number]['id'];
type PanId = 'chicken' | 'lamb' | 'falafel';
type DrinkId = 'none' | 'water' | 'soda';
type CoinKind = '500' | '100' | '25';

const DRINK_CENTS: Record<DrinkId, number> = { none: 0, water: 125, soda: 175 };

interface Order { item: ItemId; white: number; hot: number; drink: DrinkId }
interface Customer {
  id: number;
  name: string;
  face: string;
  order: Order;
  friend?: Order;
  packed?: boolean;
  quip?: string;
  pays: number | 'venmo' | 'card'; // Cash is in cents.
  patience: number;
  waited: number;
  quirk?: 'regular' | 'tourist' | 'dining';
  diningPending?: boolean;
}

const customers = [
  ['Priya', 'priya'], ['Marcus', 'marcus'], ['Jess', 'jess'], ['Luca', 'skater'],
  ['Aaliyah', 'aaliyah'], ['Sam', 'sam'], ['June', 'june'], ['Dev', 'dev'],
  ['Noor', 'grad'], ['Ines', 'ines'], ['Maya', 'maya'], ['Brayden', 'brayden'],
].map(([name, sprite]) => ({ name, face: 'sprites/portrait_' + sprite + '.png' }));

/** Dan the regular's order: Lamb, NO white, Extra hot, Soda. */
const DAN: Order = { item: 'lamb', white: 0, hot: 2, drink: 'soda' };

const pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];
const centsOf = (o: Order) => ITEMS.find((i) => i.id === o.item)!.cents + DRINK_CENTS[o.drink];
const totalOf = (c: Pick<Customer, 'order' | 'friend'>) => centsOf(c.order) + (c.friend ? centsOf(c.friend) : 0);
const currentPlate = (c: Customer) => c.packed && c.friend ? c.friend : c.order;
const fmtCents = (c: number) => `$${(c / 100).toFixed(2)}`;
const same = (a: Order, b: Order) => a.item === b.item && a.white === b.white && a.hot === b.hot && a.drink === b.drink;

// ---------------------------------------------------------------- Tiny tactile Web Audio foley
let actx: AudioContext | null = null;
function playSfx(kind: 'scoop' | 'squirt' | 'clink' | 'coin' | 'bill' | 'serve' | 'ding' | 'oops' | 'arrive') {
  try {
    actx ??= new AudioContext();
    const now = actx.currentTime;
    const o = actx.createOscillator();
    const g = actx.createGain();
    if (kind === 'scoop') {
      o.type = 'triangle'; o.frequency.setValueAtTime(220, now); o.frequency.exponentialRampToValueAtTime(340, now + 0.08);
      g.gain.setValueAtTime(0.09, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      o.connect(g).connect(actx.destination); o.start(now); o.stop(now + 0.1);
    } else if (kind === 'squirt') {
      o.type = 'sine'; o.frequency.setValueAtTime(480, now); o.frequency.exponentialRampToValueAtTime(240, now + 0.07);
      g.gain.setValueAtTime(0.07, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      o.connect(g).connect(actx.destination); o.start(now); o.stop(now + 0.09);
    } else if (kind === 'clink' || kind === 'coin') {
      o.type = 'sine';
      o.frequency.setValueAtTime(kind === 'coin' ? 1480 : 980, now);
      o.frequency.exponentialRampToValueAtTime(kind === 'coin' ? 2100 : 1240, now + 0.05);
      g.gain.setValueAtTime(0.06, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      o.connect(g).connect(actx.destination); o.start(now); o.stop(now + 0.1);
    } else if (kind === 'bill') {
      o.type = 'triangle'; o.frequency.setValueAtTime(340, now); o.frequency.exponentialRampToValueAtTime(440, now + 0.05);
      g.gain.setValueAtTime(0.07, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      o.connect(g).connect(actx.destination); o.start(now); o.stop(now + 0.07);
    } else if (kind === 'arrive') {
      o.type = 'sine'; o.frequency.setValueAtTime(520, now); o.frequency.setValueAtTime(660, now + 0.05);
      g.gain.setValueAtTime(0.04, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      o.connect(g).connect(actx.destination); o.start(now); o.stop(now + 0.13);
    } else if (kind === 'serve' || kind === 'ding') {
      o.type = 'triangle'; o.frequency.setValueAtTime(kind === 'ding' ? 880 : 520, now); o.frequency.setValueAtTime(kind === 'ding' ? 1175 : 680, now + 0.06);
      g.gain.setValueAtTime(0.09, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      o.connect(g).connect(actx.destination); o.start(now); o.stop(now + 0.19);
    } else {
      o.type = 'sawtooth'; o.frequency.setValueAtTime(190, now); o.frequency.linearRampToValueAtTime(135, now + 0.16);
      g.gain.setValueAtTime(0.06, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      o.connect(g).connect(actx.destination); o.start(now); o.stop(now + 0.19);
    }
  } catch { /* ignore audio errors */ }
}

const shifts = ['First shift', 'Lunch rush', 'After class', 'Midnight rush', 'Sami’s day off'];
const shiftLevel = () => Math.min(4, Math.floor(save.lunch.served / 4));
function makeCustomer(id: number, elapsed: number, level: number, orders: ReturnType<typeof lunchOrders>, practicePair: boolean, queue: readonly Customer[]): Customer {
  const nextGuest = () => pick(customers.filter(guest => !queue.some(q => q.face === guest.face)));
  const patience = Math.max(16, 29 - level * 2 - elapsed / 10);
  if (level >= 2 && (id === 4 || (id > 6 && Math.random() < 0.15))) {
    return {
      id, name: 'Dan (regular)', face: 'sprites/portrait_dan.png', order: { ...DAN },
      quip: '“The usual!”', pays: orders.payment(centsOf(DAN)), patience: patience + 3, waited: 0, quirk: 'regular',
    };
  }
  const meal = level === 0 ? orders.firstShiftMeal() : {
    item: id === 1 ? pick(['chicken', 'lamb', 'falafel'] as ItemId[]) : pick(ITEMS).id,
    white: pick([0, 1, 1, 2]),
    hot: pick([0, 0, 1, 2]),
  };
  const order: Order = { ...meal, drink: orders.drink() };
  if (practicePair || orders.forTwo()) {
    const friend: Order = {
      item: pick(ITEMS.filter(i => i.id !== order.item)).id,
      white: pick([0, 1, 1, 2]), hot: pick([0, 0, 1, 2]), drink: orders.drink(),
    };
    return {
      id, ...nextGuest(), order, friend,
      pays: orders.payment(totalOf({ order, friend })), patience: patience + 8, waited: 0,
    };
  }
  const total = centsOf(order);
  if (id > 2 && Math.random() < 0.13) {
    return { id, name: 'Tourist', face: 'sprites/portrait_tourist_mom.png', order, quip: '“From Ohio!”', pays: orders.payment(total), patience: patience + 3, waited: 0, quirk: 'tourist' };
  }
  if (level >= 2 && id > 3 && Math.random() < 0.13) {
    return { id, name: 'Frosh', face: 'sprites/portrait_frosh_customer.png', order, quip: '“Dining Dollars?”', pays: orders.payment(total, true), patience: patience + 2, waited: 0, quirk: 'dining', diningPending: true };
  }
  return { id, ...nextGuest(), order, pays: orders.payment(total), patience, waited: 0 };
}

// ---------------------------------------------------------------- Big Diegetic Food & Tool SVGs

// Irregular cut edges, caramelized grill marks, parsley and a warm rim of light.
function grill(lamb: boolean) {
  const cols = lamb ? 4 : 5;
  return Array.from({ length: cols * 3 }, (_, i) => {
    const x = 13 + i % cols * (123 / cols), y = 17 + Math.floor(i / cols) * 18 + i % 3;
    return `<g transform="translate(${x} ${y}) rotate(${i * 19 % 25 - 12} 13 10) scale(${lamb ? 1.22 : 1} 1)">
      <path d="M0 6H4V2H16V0H22V4H26V15H21V20H5V17H0Z" stroke="#432630" stroke-width="2" fill="${lamb ? '#a65136' : '#ea8934'}"/>
      <path d="M2 7H6V4H18V2H21" fill="none" stroke="${lamb ? '#ec9971' : '#ffcf65'}" stroke-width="3"/>
      <path d="M3 14H10V16H19V13H24M10 7l-3 4M18 6l-4 6" fill="none" stroke="${lamb ? '#602d28' : '#ac471d'}" stroke-width="3"/>
      <path fill="${i%2 ? '#a4c356' : '#ffe89e'}" d="M20 8h4v3h-4ZM9 12h3v3H9Z"/>
    </g>`;
  }).join('');
}

function steamPanSvg(id: PanId): string {
  if (id === 'chicken') {
    return `<svg viewBox="0 0 150 90" class="lr-pan-svg" aria-hidden="true">
      <rect x="4" y="8" width="142" height="76" rx="12" fill="#8b96a6" stroke="#2e2a3a" stroke-width="3"/>
      <rect x="10" y="14" width="130" height="64" rx="8" fill="#523620" stroke="#2e2a3a" stroke-width="2.2"/>
      ${grill(false)}
      <g class="lr-steam" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity="0.72">
        <path d="M40 16 Q36 8 42 3"/><path d="M78 14 Q74 7 80 2"/><path d="M112 17 Q108 9 114 4"/>
      </g>
      <g class="lr-utensil">
        <path d="M118 43 Q132 51 126 65 Q114 71 104 61 Q102 47 118 43 Z" fill="#dce4ee" stroke="#2e2a3a" stroke-width="2.2"/>
        <path d="M122 45 L142 11" stroke="#2e2a3a" stroke-width="6.5" stroke-linecap="round"/>
        <path d="M122 45 L142 11" stroke="#eef3f9" stroke-width="3" stroke-linecap="round"/>
      </g>
    </svg>`;
  }

  if (id === 'lamb') {
    return `<svg viewBox="0 0 150 90" class="lr-pan-svg" aria-hidden="true">
      <rect x="4" y="8" width="142" height="76" rx="12" fill="#8b96a6" stroke="#2e2a3a" stroke-width="3"/>
      <rect x="10" y="14" width="130" height="64" rx="8" fill="#3a2216" stroke="#2e2a3a" stroke-width="2.2"/>
      ${grill(true)}
      <g class="lr-steam" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity="0.72">
        <path d="M44 16 Q40 8 46 3"/><path d="M82 14 Q78 7 84 2"/>
      </g>
      <g class="lr-utensil">
        <path d="M112 57 L138 13 L124 63" fill="none" stroke="#2e2a3a" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M112 57 L138 13 L124 63" fill="none" stroke="#eef3f9" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
      </g>
    </svg>`;
  }

  return `<svg viewBox="0 0 150 90" class="lr-pan-svg" aria-hidden="true">
    <rect x="4" y="8" width="142" height="76" rx="12" fill="#8b96a6" stroke="#2e2a3a" stroke-width="3"/>
    <rect x="10" y="14" width="130" height="64" rx="8" fill="#e2d4b7" stroke="#2e2a3a" stroke-width="2.2"/>
    <path d="M18 66 L34 23 Q60 13 82 27 L88 68 Q52 78 18 66 Z" fill="#f3d49b" stroke="#2e2a3a" stroke-width="2.4"/>
    <path d="M21 49 L85 49 L83 68 Q52 77 22 67 Z" fill="#d0d8e2" stroke="#2e2a3a" stroke-width="2.2"/>
    <g stroke="#2e2a3a" stroke-width="2.2">
      <circle cx="40" cy="37" r="11" fill="#4ea847"/>
      <circle cx="64" cy="35" r="10" fill="#5ec256"/>
      <circle cx="48" cy="33" r="11.5" fill="#8c5425"/>
      <circle cx="68" cy="39" r="11" fill="#79461d"/>
      <circle cx="52" cy="43" r="10.5" fill="#9a5e2b"/>
      <circle cx="106" cy="33" r="12" fill="#8c5425"/>
      <circle cx="124" cy="43" r="12" fill="#7a471e"/>
      <circle cx="104" cy="55" r="12" fill="#9a5e2b"/>
      <circle cx="122" cy="62" r="11" fill="#844e22"/>
    </g>
    <g fill="#f5d799" opacity="0.55">
      <circle cx="45" cy="30" r="2.2"/><circle cx="103" cy="30" r="2.2"/><circle cx="121" cy="40" r="2.2"/>
    </g>
    <g class="lr-utensil">
      <path d="M116 53 L140 13 L126 59" fill="none" stroke="#2e2a3a" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M116 53 L140 13 L126 59" fill="none" stroke="#eef3f9" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
    </g>
  </svg>`;
}

function orderFoodSvg(id: ItemId, size = 34): string {
  if (id === 'falafel') {
    return `<svg viewBox="0 0 56 44" width="${size}" height="${Math.round(size * 0.78)}" aria-hidden="true">
      <path d="M10 34 L20 10 Q32 4 44 12 L48 34 Q29 42 10 34 Z" fill="#f3d49b" stroke="#2e2a3a" stroke-width="2.5"/>
      <path d="M12 24 L46 24 L44 35 Q28 41 13 35 Z" fill="#cfd6df" stroke="#2e2a3a" stroke-width="2.5"/>
      <circle cx="23" cy="17" r="5" fill="#7c4a21" stroke="#2e2a3a" stroke-width="2"/>
      <circle cx="33" cy="15" r="5" fill="#8f5626" stroke="#2e2a3a" stroke-width="2"/>
      <circle cx="29" cy="21" r="4.5" fill="#6f401b" stroke="#2e2a3a" stroke-width="2"/>
      <circle cx="38" cy="21" r="2.2" fill="#e63946"/>
    </svg>`;
  }
  const meat = id === 'chicken'
    ? `<g fill="#d97b29" stroke="#2e2a3a" stroke-width="1.8">
        <rect x="13" y="13" width="11" height="7" rx="3"/><rect x="25" y="11" width="11" height="7" rx="3"/>
        <rect x="18" y="19" width="11" height="7" rx="3"/><rect x="30" y="17" width="11" height="7" rx="3"/>
       </g>`
    : id === 'lamb'
      ? `<g fill="#7a3e24" stroke="#2e2a3a" stroke-width="1.8">
          <path d="M13 17 q8 -5 16 -1 q-6 5 -16 1 Z"/><path d="M22 13 q9 -4 17 0 q-7 5 -17 0 Z"/>
          <path d="M17 23 q9 -4 18 0 q-7 5 -18 0 Z"/><path d="M27 21 q7 -3 14 1 q-6 4 -14 -1 Z"/>
         </g>`
      : `<g stroke="#2e2a3a" stroke-width="1.8">
          <rect x="12" y="14" width="11" height="7" rx="3" fill="#d97b29"/><rect x="15" y="20" width="11" height="6" rx="3" fill="#e58c34"/>
          <path d="M27 14 q8 -4 15 0 q-6 5 -15 0 Z" fill="#7a3e24"/><path d="M28 21 q8 -4 14 1 q-6 4 -14 -1 Z" fill="#6a331c"/>
         </g>`;

  return `<svg viewBox="0 0 56 44" width="${size}" height="${Math.round(size * 0.78)}" aria-hidden="true">
    <ellipse cx="28" cy="26" rx="24" ry="14" fill="#a8b4c4" stroke="#2e2a3a" stroke-width="2.5"/>
    <ellipse cx="28" cy="22" rx="22" ry="12" fill="#e5ecf4" stroke="#2e2a3a" stroke-width="2.2"/>
    <ellipse cx="28" cy="22" rx="18" ry="9.5" fill="#f7c948"/>
    <circle cx="40" cy="24" r="4" fill="#52b755"/>
    ${meat}
  </svg>`;
}

function drinkSvg(id: 'water' | 'soda', size = 30): string {
  if (id === 'water') {
    return `<svg viewBox="0 0 30 46" width="${size}" height="${Math.round(size * 1.48)}" aria-hidden="true">
      <rect x="10" y="2" width="10" height="6" rx="1.8" fill="#1d84d6" stroke="#2e2a3a" stroke-width="2.2"/>
      <path d="M9 8 L21 8 L24 16 V39 Q24 43 20 43 H10 Q6 43 6 39 V16 Z" fill="#bde8fc" stroke="#2e2a3a" stroke-width="2.4"/>
      <rect x="7.5" y="20" width="15" height="10" fill="#2f9de3"/>
      <line x1="11" y1="25" x2="19" y2="25" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>
      <line x1="10.5" y1="13" x2="10.5" y2="18" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>
    </svg>`;
  }
  return `<svg viewBox="0 0 30 44" width="${size}" height="${Math.round(size * 1.42)}" aria-hidden="true">
    <rect x="6" y="7" width="18" height="33" rx="4.5" fill="#e63946" stroke="#2e2a3a" stroke-width="2.4"/>
    <ellipse cx="15" cy="8" rx="8" ry="2.5" fill="#d5dde8" stroke="#2e2a3a" stroke-width="2"/>
    <path d="M7.5 24 Q15 17 22.5 24" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round"/>
    <line x1="10.5" y1="13" x2="10.5" y2="18" stroke="#ff9aa2" stroke-width="2.2" stroke-linecap="round"/>
  </svg>`;
}

function bottleSvg(kind: 'white' | 'hot', level: number): string {
  const fill = kind === 'white' ? '#fffaf0' : '#e63946';
  const shade = kind === 'white' ? '#ebe0ca' : '#b8222e';
  const cap = kind === 'white' ? '#f3e5c8' : '#a81b27';
  const drop = level > 0
    ? `<circle cx="20" cy="3" r="2.8" fill="${kind === 'white' ? '#fff' : '#ff4d4d'}" stroke="#2e2a3a" stroke-width="1.2"/>`
    : '';
  return `<svg viewBox="0 0 40 66" class="lr-bottle-svg" aria-hidden="true">
    <ellipse cx="20" cy="61" rx="13" ry="3.5" fill="rgba(46,42,58,0.22)"/>
    ${drop}
    <path d="M17 7 L23 7 L25 18 H15 Z" fill="${cap}" stroke="#2e2a3a" stroke-width="2.2" stroke-linejoin="round"/>
    <rect x="10" y="18" width="20" height="6" rx="2.5" fill="${shade}" stroke="#2e2a3a" stroke-width="2.2"/>
    <rect x="9" y="24" width="22" height="35" rx="6" fill="${fill}" stroke="#2e2a3a" stroke-width="2.5"/>
    <rect x="22" y="27" width="6" height="29" rx="2.5" fill="${shade}" opacity="0.5"/>
    <circle cx="20" cy="41" r="6" fill="${kind === 'white' ? '#f4d35e' : '#ffd166'}" stroke="#2e2a3a" stroke-width="1.6"/>
  </svg>`;
}

/** Crisp visual money pieces for the integrated cash & coin till! */
function billSvg(denom: '$5' | '$1'): string {
  const bg = denom === '$5' ? '#9fd9b5' : '#b7e4c7';
  const dark = denom === '$5' ? '#1f5c3a' : '#266945';
  return `<svg viewBox="0 0 64 34" class="lr-money-svg" aria-hidden="true">
    <rect x="2" y="2" width="60" height="30" rx="5" fill="${bg}" stroke="#1b4332" stroke-width="2.4"/>
    <rect x="6" y="6" width="52" height="22" rx="3" fill="none" stroke="${dark}" stroke-width="1.4" stroke-dasharray="3 2"/>
    <circle cx="32" cy="17" r="9.5" fill="#e6f7ec" stroke="${dark}" stroke-width="1.5"/>
    <text x="32" y="21.5" text-anchor="middle" font-family="Fredoka Variable, sans-serif" font-size="13" font-weight="700" fill="#1b4332">${denom}</text>
  </svg>`;
}

function quarterSvg(): string {
  return `<svg viewBox="0 0 40 40" class="lr-coin-svg" aria-hidden="true">
    <circle cx="20" cy="21" r="17" fill="#9ca6b8"/>
    <circle cx="20" cy="19" r="17" fill="#dde4ee" stroke="#2e2a3a" stroke-width="2.4"/>
    <circle cx="20" cy="19" r="13" fill="none" stroke="#96a1b5" stroke-width="1.5" stroke-dasharray="3 2"/>
    <text x="20" y="23.5" text-anchor="middle" font-family="Fredoka Variable, sans-serif" font-size="13" font-weight="700" fill="#2e2a3a">25¢</text>
  </svg>`;
}

function livePlatterSvg(o: Order, picked: boolean): string {
  const base = !picked
    ? `<g>
        <ellipse cx="96" cy="82" rx="72" ry="25" fill="rgba(0,0,0,0.14)"/>
        <ellipse cx="96" cy="70" rx="70" ry="34" fill="#9ea9b8" stroke="#2e2a3a" stroke-width="3"/>
        <ellipse cx="96" cy="60" rx="68" ry="32" fill="#e6edf5" stroke="#2e2a3a" stroke-width="2.8"/>
        <ellipse cx="96" cy="60" rx="58" ry="25" fill="#f7c948"/>
        <path d="M114 33 L144 23 L152 47 L124 47 Z" fill="#f2d59c" stroke="#2e2a3a" stroke-width="2.4" stroke-linejoin="round"/>
        <circle cx="138" cy="65" r="10" fill="#52b755" stroke="#2e2a3a" stroke-width="2"/>
        <circle cx="144" cy="60" r="5" fill="#e63946" stroke="#2e2a3a" stroke-width="1.8"/>
        <ellipse cx="86" cy="60" rx="37" ry="15" fill="rgba(255,255,255,0.28)" stroke="#c79518" stroke-width="2" stroke-dasharray="5 5"/>
      </g>`
    : o.item === 'falafel'
      ? `<g class="lr-drop-in">
          <ellipse cx="96" cy="84" rx="62" ry="17" fill="rgba(0,0,0,0.15)"/>
          <path d="M36 76 L60 25 Q96 13 134 27 L152 76 Q96 96 36 76 Z" fill="#f3d49b" stroke="#2e2a3a" stroke-width="3" stroke-linejoin="round"/>
          <path d="M40 55 L148 55 L144 80 Q96 96 46 80 Z" fill="#cfd6df" stroke="#2e2a3a" stroke-width="3"/>
          <path d="M46 64 L144 64" stroke="#9aa6b5" stroke-width="2"/>
          <circle cx="74" cy="41" r="12" fill="#7c4a21" stroke="#2e2a3a" stroke-width="2.5"/>
          <circle cx="98" cy="36" r="12.5" fill="#8f5626" stroke="#2e2a3a" stroke-width="2.5"/>
          <circle cx="118" cy="43" r="11.5" fill="#6f401b" stroke="#2e2a3a" stroke-width="2.5"/>
          <path d="M58 45 q10 -12 18 -3 M120 43 q10 -10 16 1" stroke="#4ea847" stroke-width="6" stroke-linecap="round" fill="none"/>
          <circle cx="68" cy="49" r="4.8" fill="#e63946" stroke="#2e2a3a" stroke-width="1.6"/>
          <circle cx="126" cy="48" r="4.8" fill="#e63946" stroke="#2e2a3a" stroke-width="1.6"/>
        </g>`
      : (() => {
          const meat = o.item === 'combo'
            ? `<g class="lr-drop-in"><g transform="translate(42 30) scale(.32 .6)">${grill(false)}</g><g transform="translate(84 30) scale(.32 .6)">${grill(true)}</g></g>`
            : `<g class="lr-drop-in"><g transform="translate(36 29) scale(.67 .62)">${grill(o.item === 'lamb')}</g></g>`;
          return `<g>
            <ellipse cx="96" cy="82" rx="72" ry="25" fill="rgba(0,0,0,0.16)"/>
            <ellipse cx="96" cy="70" rx="70" ry="34" fill="#9ea9b8" stroke="#2e2a3a" stroke-width="3"/>
            <ellipse cx="96" cy="60" rx="68" ry="32" fill="#e6edf5" stroke="#2e2a3a" stroke-width="2.8"/>
            <ellipse cx="96" cy="60" rx="58" ry="25" fill="#f7c948"/>
            <path d="M114 33 L144 23 L152 47 L124 47 Z" fill="#f2d59c" stroke="#2e2a3a" stroke-width="2.4" stroke-linejoin="round"/>
            <circle cx="138" cy="65" r="10" fill="#52b755" stroke="#2e2a3a" stroke-width="2"/>
            <circle cx="144" cy="60" r="5" fill="#e63946" stroke="#2e2a3a" stroke-width="1.8"/>
            ${meat}
          </g>`;
        })();

  const whiteSauce = !picked || o.white === 0 ? ''
    : o.white === 1
      ? `<path class="lr-drizzle" d="M52 52 Q68 36 84 54 T116 52 T138 54" fill="none" stroke="#fffdf7" stroke-width="6.5" stroke-linecap="round"/>
         <path class="lr-drizzle" d="M52 52 Q68 36 84 54 T116 52 T138 54" fill="none" stroke="#d8ccb4" stroke-width="1.5" stroke-linecap="round"/>`
      : `<path class="lr-drizzle" d="M48 45 Q66 30 84 47 T118 45 T142 47" fill="none" stroke="#fffdf7" stroke-width="7.8" stroke-linecap="round"/>
         <path class="lr-drizzle" d="M50 62 Q70 47 88 64 T120 62 T140 64" fill="none" stroke="#fffdf7" stroke-width="7.8" stroke-linecap="round"/>`;

  const hotSauce = !picked || o.hot === 0 ? ''
    : o.hot === 1
      ? `<path class="lr-drizzle" d="M58 56 Q76 44 94 58 T130 56" fill="none" stroke="#e63946" stroke-width="5" stroke-linecap="round"/>`
      : `<path class="lr-drizzle" d="M50 49 Q70 36 90 51 T132 49" fill="none" stroke="#e63946" stroke-width="5.8" stroke-linecap="round"/>
         <path class="lr-drizzle" d="M56 66 Q76 53 96 68 T134 64" fill="none" stroke="#d62828" stroke-width="5.8" stroke-linecap="round"/>
         <text x="154" y="33" font-size="18">🔥</text>`;

  const sideDrink = o.drink === 'none'
    ? ''
    : `<g class="lr-drop-in" transform="translate(166, 24)">${drinkSvg(o.drink, 34)}</g>`;

  return `<svg viewBox="0 0 218 114" class="lr-tray-svg" aria-hidden="true">${base}${whiteSauce}${hotSauce}${sideDrink}</svg>`;
}

function orderChipsHtml(o: Order): string {
  const item = ITEMS.find((i) => i.id === o.item)!;
  const comboHint = o.item === 'combo' ? ' <small>(both)</small>' : '';
  const chips: string[] = [
    `<span class="lr-chip food">${orderFoodSvg(o.item, 32)}<b>${item.label}${comboHint}</b></span>`,
  ];
  if (o.white > 0) {
    chips.push(`<span class="lr-chip white">${'💧'.repeat(o.white)}<b>${o.white === 2 ? 'Extra white' : 'White'}</b></span>`);
  }
  if (o.hot > 0) {
    chips.push(`<span class="lr-chip hot">${'🔥'.repeat(o.hot)}<b>${o.hot === 2 ? 'Extra hot' : 'Little hot'}</b></span>`);
  }
  if (o.drink !== 'none') {
    chips.push(`<span class="lr-chip drink">${drinkSvg(o.drink, 17)}<b>${o.drink === 'water' ? 'Water' : 'Soda'}</b></span>`);
  }
  return chips.join('');
}

export function openLunchRush(onDone: () => void, practicePair = false) {
  let orders: ReturnType<typeof lunchOrders>;
  const currentLevel = () => Math.max(practicePair ? 1 : 0, shiftLevel());
  let level = currentLevel();
  let reaction = 0;
  let t = 0;
  let running = false;
  let nextId = 0;
  let queue: Customer[] = [];
  let spawnTimer = 0;

  let phase: 'build' | 'card' | 'pay' | 'react' = 'build';
  const ticket: Order = { item: 'chicken', white: 0, hot: 0, drink: 'none' };
  let picked = false;
  let lastScoopedPan: PanId | null = null;
  let lastSquirted: 'white' | 'hot' | null = null;

  // Integrated cash/coin register state (in integer cents)
  let changePieces: CoinKind[] = [];
  let cashCountedOnce = false;

  let tips = 0, served = 0, wrong = 0, walked = 0, combo = 0, bestCombo = 0;
  let last = performance.now();
  let raf = 0;
  const patienceBars = new Map<number, HTMLElement>();

  const { card, close } = modal('lunch', () => {
    running = false;
    clearTimeout(reaction);
    void actx?.close(); actx = null;
    cancelAnimationFrame(raf);
    document.removeEventListener('keydown', onKey);
    onDone();
  }, { inPlay: () => running });
  card.classList.add('lunch-card');

  const front = (): Customer | null => queue[0] ?? null;
  const givenCents = () => changePieces.reduce((sum, p) => sum + Number(p), 0);

  // ---------------------------------------------------------------- Pure Visual Briefing (NO key-codes!)
  const briefing = () => {
    card.replaceChildren(
      el('div', { className: 'lr-awning' }),
      el('div', { className: 'lr-brief' }, [
        el('div', {}, [
          el('h2', { text: 'Sami’s Halal Cart · ' + shifts[level] }),
          scriptedLine(SPEAKERS.halal, 'Watch the cart 60s — keep the tips!'),
        ]),
      ]),
      el('div', { className: 'lr-steps-vis' }, [
        el('div', { className: 'lr-step-card', html: `${orderFoodSvg('chicken', 46)}<b>1. Scoop</b>` }),
        el('span', { className: 'lr-step-arrow', text: '→' }),
        el('div', { className: 'lr-step-card', html: `<div class="lr-step-bottles">${bottleSvg('white', 1)}${bottleSvg('hot', 1)}</div><b>2. Sauce</b>` }),
        el('span', { className: 'lr-step-arrow', text: '→' }),
        el('div', { className: 'lr-step-card', html: `<div class="lr-step-pay">${quarterSvg()}</div><b>3. Checkout</b>` }),
      ]),
      el('div', { className: 'lr-dan-card' }, [
        el('img', { attrs: { src: 'sprites/portrait_dan.png', alt: 'Dan' } }),
        el('div', { className: 'lr-dan-info' }, [
          el('b', { text: 'Dan’s “Usual”' }),
          el('div', { className: 'lr-chips', html: `${orderChipsHtml(DAN)}<span class="lr-chip no-white">🚫 White</span>` }),
        ]),
      ]),
      el('div', { className: 'lr-badges-row' }, [
        el('span', { className: 'lr-mini-badge', text: '🍗 + 🥩 Scoop both = Combo' }),
        el('span', { className: 'lr-mini-badge', text: '🚫 No Dining Dollars' }),
      ]),
      el('div', { className: 'btn-row' }, [
        el('button', { className: 'primary', text: `Open the window · ${minutes.shift} min`, onClick: start }),
        el('button', { text: 'Not today', onClick: close }),
      ]),
    );
  };

  // ---------------------------------------------------------------- Unified Cart Counter Layout
  const timerEl = el('div', { className: 'lr-timer' });
  const tipsEl = el('div', { className: 'lr-tips' });
  const comboEl = el('div', { className: 'lr-combo' });
  const windowEl = el('div', { className: 'lr-window' });
  const counterHost = el('div', { className: 'lr-work' });
  const flashEl = el('div', { className: 'lr-flash' });

  const start = () => {
    level = currentLevel();
    orders = lunchOrders(level);
    resetTicket();
    running = true;
    queue = [];
    nextId = 0;
    phase = 'build';
    picked = false;
    changePieces = [];
    cashCountedOnce = false;
    card.replaceChildren(
      el('div', { className: 'lr-awning' }),
      el('div', { className: 'lr-top' }, [timerEl, tipsEl, comboEl]),
      windowEl,
      counterHost,
      flashEl,
    );
    spawnCustomer(false);
    // Second customer walks up shortly after so the queue feels alive!
    spawnTimer = 6.5;
    renderAll();
    last = performance.now();
    raf = requestAnimationFrame(loop);
  };

  const spawnInterval = () => Math.max(3.2, 9 - level * 0.95 - t * 0.045);

  const spawnCustomer = (audible = true) => {
    if (queue.length >= MAX_QUEUE) return;
    nextId += 1;
    queue.push(makeCustomer(nextId, t, level, orders, practicePair && nextId === 1, queue));
    if (audible) playSfx('arrive');
    renderWindow();
    renderCounter();
  };

  const resetTicket = () => {
    picked = false;
    lastScoopedPan = null;
    lastSquirted = null;
    changePieces = [];
    Object.assign(ticket, { item: 'chicken', white: 0, hot: 0, drink: 'none' });
  };

  const advanceLine = () => {
    queue.shift();
    resetTicket();
    phase = 'build';
    if (queue.length === 0) {
      // Keep the shift lively: next customer walks up quickly if you cleared the line!
      spawnTimer = Math.min(spawnTimer, 1.0);
    }
    renderAll();
  };

  // ---------------------------------------------------------------- Customer Window + Live Queue Strip
  const renderWindow = () => {
    patienceBars.clear();
    const cur = front();

    if (!cur) {
      windowEl.replaceChildren(
        el('div', { className: 'lr-empty-win', text: '👀 Next customer walking up…' }),
      );
      return;
    }

    const activeFill = el('div', { className: 'lr-patience-fill' });
    const frac = Math.max(0, 1 - cur.waited / cur.patience);
    activeFill.style.width = `${frac * 100}%`;
    activeFill.classList.toggle('low', frac < 0.3);
    patienceBars.set(cur.id, activeFill);

    // Speech bubble (order chips, or Dining Dollars inline reply, or cash bill handed over!)
    const bubble = el('div', { className: 'lr-bubble' });
    if (cur.diningPending) {
      bubble.replaceChildren(
        el('div', { className: 'lr-dd-inline' }, [
          el('span', { className: 'lr-dd-pill', text: '💳 “Dining Dollars?”' }),
          el('div', { className: 'lr-dd-btns' }, [
            el('button', {
              className: 'lr-dd-btn no',
              text: 'Cash, card or Venmo',
              onClick: () => {
                playSfx('ding');
                tips += 0.5;
                cur.diningPending = false;
                cur.quip = '“Fine, cash!”';
                flash('good', '+$0.50 · Sami nods 👍');
                renderAll();
              },
            }),
            el('button', {
              className: 'lr-dd-btn yes',
              text: 'Sure',
              onClick: () => reactFail('Sami: “NO DINING DOLLARS!”'),
            }),
          ]),
        ]),
      );
    } else if (phase === 'card' || phase === 'pay') {
      const paid = cur.pays;
      const total = totalOf(cur);
      bubble.replaceChildren(
        el('div', { className: 'lr-pay-bubble' }, [
          el('span', { className: 'lr-pay-tag', html: `🍽️ <b>Total ${fmtCents(total)}</b>` }),
          el('span', { className: 'lr-pay-hand', html: typeof paid === 'number' ? `Hands you <b>${fmtCents(paid)}</b> ↓` : '💳 Credit / debit' }),
        ]),
      );
    } else if (cur.friend) {
      bubble.replaceChildren(
        el('div', { className: 'lr-quip', text: cur.packed ? '✓ Mine’s packed! This one’s for my friend.' : 'Two, please! Mine first, then my friend’s.' }),
        el('div', { className: 'lr-chips', html: orderChipsHtml(currentPlate(cur)) }),
      );
    } else if (cur.quirk === 'regular') {
      bubble.innerHTML = `<div class="lr-usual-tag">🧢 <b>“The usual!”</b></div>`;
    } else {
      const quipHtml = cur.quip ? `<div class="lr-quip">${cur.quip}</div>` : '';
      bubble.innerHTML = `${quipHtml}<div class="lr-chips">${orderChipsHtml(cur.order)}</div>`;
    }

    // Live Sidewalk Queue (up to 3 waiting customers visibly lined up behind the front customer!)
    const waiting = queue.slice(1);
    const lineEl = el('div', { className: 'lr-line-strip' });
    if (waiting.length === 0) {
      lineEl.append(el('span', { className: 'lr-line-empty', text: 'Line clear' }));
    } else {
      for (const q of waiting) {
        const qFill = el('div', { className: 'lr-patience-fill' });
        const qf = Math.max(0, 1 - q.waited / q.patience);
        qFill.style.width = `${qf * 100}%`;
        qFill.classList.toggle('low', qf < 0.3);
        patienceBars.set(q.id, qFill);
        lineEl.append(el('div', { className: 'lr-q-person', attrs: { title: `${q.name} waiting in line` } }, [
          el('img', { attrs: { src: q.face, alt: q.name } }),
          el('div', { className: 'lr-q-bar' }, [qFill]),
        ]));
      }
    }

    const order = speechCard({ name: cur.name, portrait: cur.face, color: '#f1e3c8' }, bubble,
      el('span', { className: 'lr-patience' }, [activeFill]));
    windowEl.replaceChildren(order, lineEl);
  };

  // ---------------------------------------------------------------- Unified Counter + Integrated Cash/Coin Till
  const scoopFrom = (pan: PanId) => {
    const cur = front();
    if (!cur || phase !== 'build' || cur.diningPending) return;
    playSfx('scoop');
    lastScoopedPan = pan;
    lastSquirted = null;
    if (pan === 'falafel') {
      ticket.item = 'falafel';
      picked = true;
    } else if (!picked || ticket.item === 'falafel') {
      ticket.item = pan;
      picked = true;
    } else if ((ticket.item === 'chicken' && pan === 'lamb') || (ticket.item === 'lamb' && pan === 'chicken')) {
      ticket.item = 'combo';
    } else {
      ticket.item = pan;
    }
    renderCounter();
  };

  const squeeze = (kind: 'white' | 'hot') => {
    const cur = front();
    if (!cur || phase !== 'build' || cur.diningPending) return;
    playSfx('squirt');
    lastScoopedPan = null;
    lastSquirted = kind;
    if (kind === 'white') ticket.white = (ticket.white + 1) % 3;
    else ticket.hot = (ticket.hot + 1) % 3;
    renderCounter();
  };

  const toggleDrink = (d: 'water' | 'soda') => {
    const cur = front();
    if (!cur || phase !== 'build' || cur.diningPending) return;
    playSfx('clink');
    lastScoopedPan = null;
    lastSquirted = null;
    ticket.drink = ticket.drink === d ? 'none' : d;
    renderCounter();
  };

  const clearTray = () => {
    if (phase !== 'build') return;
    resetTicket();
    renderCounter();
  };

  const addMoneyPiece = (piece: CoinKind) => {
    if (phase !== 'pay') return;
    if (changePieces.length >= 14) return;
    playSfx(piece === '25' ? 'coin' : 'bill');
    changePieces.push(piece);
    renderCounter();
  };

  const removeMoneyPiece = (kind: CoinKind) => {
    const at = changePieces.lastIndexOf(kind);
    if (phase !== 'pay' || at < 0) return;
    playSfx('clink');
    changePieces.splice(at, 1);
    renderCounter();
  };

  const clearMoney = () => {
    if (phase !== 'pay' || changePieces.length === 0) return;
    changePieces = [];
    renderCounter();
  };

  const dots = (lvl: number, kind: 'white' | 'hot') =>
    `<span class="lr-dots ${kind}">${[1, 2].map((i) => `<i class="${lvl >= i ? 'on' : ''}"></i>`).join('')}</span>`;

  const guideTarget = (): string | null => {
    const cur = front();
    if (!cur || cur.diningPending) return null;
    if (phase === 'pay') return !cashCountedOnce ? 'till' : null;
    if (served > 0 || phase !== 'build') return null;
    const want = currentPlate(cur);
    if (!picked) return want.item === 'combo' ? 'chicken' : want.item;
    if (want.item === 'combo' && ticket.item === 'chicken') return 'lamb';
    if (want.item === 'combo' && ticket.item === 'lamb') return 'chicken';
    if (ticket.white !== want.white) return 'white';
    if (ticket.hot !== want.hot) return 'hot';
    if (ticket.drink !== want.drink && want.drink !== 'none') return want.drink;
    return 'serve';
  };

  const renderCounter = () => {
    const cur = front();
    const cookingActive = !!cur && phase === 'build' && !cur.diningPending;
    const payingActive = !!cur && phase === 'pay';
    const guide = guideTarget();
    const pointer = (id: string) => (guide === id ? '<span class="lr-hand" aria-hidden="true">👇</span>' : '');

    // 1. Recessed Steam Table (3 big hotel pans: Chicken, Lamb, Falafel)
    const panDefs: { id: PanId; name: string }[] = [
      { id: 'chicken', name: 'CHICKEN' },
      { id: 'lamb', name: 'LAMB' },
      { id: 'falafel', name: 'FALAFEL' },
    ];
    const steamTable = el('div', { className: `lr-steam-table${cookingActive ? '' : ' dim'}` }, panDefs.map((p) => {
      const active = picked && (ticket.item === p.id || (ticket.item === 'combo' && (p.id === 'chicken' || p.id === 'lamb')));
      const scooping = lastScoopedPan === p.id;
      return el('div', {
        className: `lr-well${active ? ' on' : ''}${scooping ? ' scoop' : ''}${guide === p.id ? ' guided' : ''}`,
        attrs: { role: 'button', tabindex: '0', 'aria-label': `Scoop ${p.name}` },
        html: `${pointer(p.id)}${steamPanSvg(p.id)}<span class="lr-well-tag">${p.name}</span>`,
        onClick: () => scoopFrom(p.id),
      });
    }));

    // 2. Countertop Squeeze Bottles
    const whiteBottle = el('div', {
      className: `lr-bottle white${ticket.white > 0 ? ' on' : ''}${lastSquirted === 'white' ? ' squirt' : ''}${guide === 'white' ? ' guided' : ''}`,
      attrs: { role: 'button', tabindex: '0', 'aria-label': 'White sauce' },
      html: `${pointer('white')}${bottleSvg('white', ticket.white)}<span class="lr-bottle-lbl">WHITE</span>${dots(ticket.white, 'white')}`,
      onClick: () => squeeze('white'),
    });
    const hotBottle = el('div', {
      className: `lr-bottle hot${ticket.hot > 0 ? ' on' : ''}${lastSquirted === 'hot' ? ' squirt' : ''}${guide === 'hot' ? ' guided' : ''}`,
      attrs: { role: 'button', tabindex: '0', 'aria-label': 'Hot sauce' },
      html: `${pointer('hot')}${bottleSvg('hot', ticket.hot)}<span class="lr-bottle-lbl">HOT</span>${dots(ticket.hot, 'hot')}`,
      onClick: () => squeeze('hot'),
    });

    // 3. Center Aluminum Platter Prep Station
    const trayLabel = !cur
      ? 'Waiting for next order…'
      : phase === 'card' ? 'Tap the reader ↓'
      : payingActive
        ? 'Served! Count change below ↓'
        : !picked
          ? 'Scoop from a pan ↑'
          : cur.friend && !cur.packed ? 'Pack first platter 🥡'
          : `${ITEMS.find((i) => i.id === ticket.item)!.label} · Tap to Serve 🍽️`;
    const platter = el('div', {
      className: `lr-platter-mat${picked && cookingActive ? ' ready' : ''}${payingActive || phase === 'card' ? ' served' : ''}${guide === 'serve' ? ' guided' : ''}`,
      attrs: picked && cookingActive ? { role: 'button', tabindex: '0', 'aria-label': cur.friend && !cur.packed ? 'Pack first platter' : 'Serve platter' } : {},
      onClick: () => { if (picked && cookingActive) serve(); },
    }, [
      el('div', { html: `${pointer('serve')}${livePlatterSvg(ticket, picked)}` }),
      el('div', { className: `lr-serve-strip${picked && cookingActive ? ' ready' : ''}`, text: trayLabel }),
    ]);
    platter.dataset.item = picked ? ticket.item : '';
    platter.dataset.white = String(ticket.white);
    platter.dataset.hot = String(ticket.hot);
    if (picked && cookingActive) {
      platter.append(el('button', {
        className: 'lr-trash',
        text: '🗑️',
        attrs: { title: 'Clear tray', 'aria-label': 'Clear tray' },
        onClick: (e) => { e.stopPropagation(); clearTray(); },
      }));
    }

    // 4. Recessed Ice-Filled Drink Chest
    const cooler = el('div', { className: 'lr-ice-chest' }, [
      el('div', { className: 'lr-ice-cubes' }),
      ...(['water', 'soda'] as const).map((d) => el('div', {
        className: `lr-ice-item${ticket.drink === d ? ' on' : ''}${guide === d ? ' guided' : ''}`,
        attrs: { role: 'button', tabindex: '0', 'aria-label': d === 'water' ? 'Water' : 'Soda' },
        html: `${pointer(d)}${drinkSvg(d, 28)}<span>${d === 'water' ? 'WATER' : 'SODA'}</span>`,
        onClick: () => toggleDrink(d),
      })),
    ]);

    // 5. Integrated Countertop Cash & Coin Drawer (ALWAYS part of the same counter — never a second screen!)
    const totalCents = cur ? totalOf(cur) : 0;
    const paidCents = cur && typeof cur.pays === 'number' ? cur.pays : 0;
    const giving = givenCents();

    const tillReadout = el('div', { className: 'lr-till-readout' }, payingActive
      ? [
          el('span', { html: `<small>TOTAL</small><b>${fmtCents(totalCents)}</b>` }),
          el('span', { html: `<small>PAID</small><b class="in">${fmtCents(paidCents)}</b>` }),
          el('span', { html: `<small>GIVEN</small><b class="out">${fmtCents(giving)}</b>` }),
        ]
      : [
          el('span', { className: 'lr-till-idle', text: 'Cash · Credit / debit · Venmo' }),
        ]);

    const moneySlots = el('div', { className: 'lr-till-slots' }, [
      el('div', {
        className: 'lr-till-slot bill',
        attrs: { role: 'button', tabindex: '0', 'aria-label': 'Add $5 bill' },
        html: billSvg('$5'),
        onClick: () => addMoneyPiece('500'),
      }),
      el('div', {
        className: 'lr-till-slot bill',
        attrs: { role: 'button', tabindex: '0', 'aria-label': 'Add $1 bill' },
        html: billSvg('$1'),
        onClick: () => addMoneyPiece('100'),
      }),
      el('div', {
        className: 'lr-till-slot coin',
        attrs: { role: 'button', tabindex: '0', 'aria-label': 'Add 25¢ quarter' },
        html: quarterSvg(),
        onClick: () => addMoneyPiece('25'),
      }),
    ]);

    // The change dish: one stack per denomination, with a count, so the total reads at a glance.
    // Tap a stack to take one back.
    const stacks = (['500', '100', '25'] as CoinKind[])
      .map((kind) => ({ kind, count: changePieces.filter((p) => p === kind).length }))
      .filter((st) => st.count > 0);
    const dishPile = el('div', { className: 'lr-change-dish' }, stacks.length === 0
      ? [el('span', { className: 'lr-dish-empty', text: payingActive ? 'Tap bills & 25¢' : '—' })]
      : stacks.map(({ kind, count }) => {
          const label = kind === '500' ? '$5' : kind === '100' ? '$1' : '25¢';
          const chips = Array.from({ length: Math.min(count, 6) }, (_, i) => el('span', {
            className: `lr-pile-chip ${kind === '25' ? 'coin' : 'bill'}`,
            text: label,
            attrs: { style: `--i:${i}` },
          }));
          return el('button', {
            className: `lr-stack ${kind === '25' ? 'coin' : 'bill'}`,
            attrs: { 'aria-label': `Take back one ${label} (${count} given)`, style: `--n:${Math.min(count, 6)}` },
            onClick: () => removeMoneyPiece(kind),
          }, [...chips, el('span', { className: 'lr-stack-count', text: `×${count}` })]);
        }));

    const handOverBtn = el('button', {
      className: `lr-give-btn${payingActive ? ' ready' : ''}`,
      text: 'Give ✓',
      attrs: payingActive ? {} : { disabled: '' },
      onClick: () => submitChange(),
    });
    const undoBtn = el('button', {
      className: 'lr-till-clear',
      text: '↩',
      attrs: { title: 'Clear change', 'aria-label': 'Clear change', ...(payingActive && changePieces.length ? {} : { disabled: '' }) },
      onClick: () => clearMoney(),
    });

    const tillDrawer = el('div', { className: `lr-till${payingActive ? ' active' : ''}${guide === 'till' ? ' guided' : ''}` }, [
      el('div', { className: 'lr-till-top' }, [tillReadout, el('div', { className: 'lr-till-actions' }, [undoBtn, handOverBtn])]),
      el('div', { className: 'lr-till-body' }, [moneySlots, dishPile]),
    ]);
    if (guide === 'till') tillDrawer.insertAdjacentHTML('afterbegin', '<span class="lr-hand" aria-hidden="true">👇</span>');

    counterHost.replaceChildren(
      el('div', { className: 'lr-steel-counter' }, [
        steamTable,
        el('div', { className: `lr-prep-deck${cookingActive ? '' : ' dim'}` }, [
          el('div', { className: 'lr-bottle-shelf' }, [whiteBottle, hotBottle]),
          platter,
          cooler,
        ]),
        phase === 'card' ? el('div', { className: 'lr-till active' }, [
          el('button', {
            className: 'lr-reader',
            attrs: { 'aria-label': 'Hand over card reader' },
            html: `<svg viewBox="0 0 42 40" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true">
              <path d="M8 16q3 4 0 8M15 12q6 8 0 16M22 8q9 12 0 24M29 4q12 16 0 32"/></svg>
              <b>${fmtCents(totalCents)}</b><i aria-hidden="true"></i>`,
            onClick: handReader,
          }),
        ]) : tillDrawer,
      ]),
    );
  };

  const renderAll = () => {
    renderWindow();
    renderCounter();
  };

  // ---------------------------------------------------------------- Serving & Change Check
  const serve = () => {
    const cur = front();
    if (!cur || phase !== 'build' || !picked || cur.diningPending) return;
    const want = currentPlate(cur);
    if (!same(ticket, want)) {
      playSfx('oops');
      const why = ticket.item !== want.item ? `Wanted ${ITEMS.find((i) => i.id === want.item)!.label}!`
        : ticket.white !== want.white ? (want.white === 0 ? 'No white sauce!' : want.white === 2 ? 'Wanted EXTRA white!' : 'Wrong white sauce!')
        : ticket.hot !== want.hot ? (want.hot > ticket.hot ? 'More hot sauce! 🔥' : 'Too spicy! 🥵')
        : want.drink === 'none' ? 'Didn’t order a drink!' : `Wanted ${want.drink}! 🥤`;
      counterHost.classList.add('shake');
      setTimeout(() => counterHost.classList.remove('shake'), 350);
      reactFail(`${cur.name}: “${why}”`);
      return;
    }
    playSfx('serve');
    if (cur.friend && !cur.packed) {
      cur.packed = true;
      resetTicket();
      renderAll();
      return;
    }
    if (cur.pays === 'venmo') {
      completeSale(true, 'Venmo’d exact 📱');
      return;
    }
    // Same UI! Activate the integrated cash/coin drawer right below the platter!
    phase = cur.pays === 'card' ? 'card' : 'pay';
    changePieces = [];
    renderAll();
  };

  const handReader = () => {
    if (phase !== 'card') return;
    counterHost.querySelector('.lr-reader')?.classList.add('approved');
    playSfx('ding');
    completeSale(true, 'Card approved ✓');
  };

  const submitChange = () => {
    const cur = front();
    if (!cur || phase !== 'pay' || typeof cur.pays !== 'number') return;
    cashCountedOnce = true;
    const expected = cur.pays - totalOf(cur);
    const given = givenCents();
    if (given === expected) {
      playSfx('ding');
      completeSale(true, expected === 0 ? 'Exact cash 🙌' : `Exact change (${fmtCents(expected)}) 🙌`);
    } else if (given > expected) {
      playSfx('oops');
      const diff = (given - expected) / 100;
      wrong++;
      tips -= diff;
      completeSale(false, `Overpaid by $${diff.toFixed(2)}!`);
    } else {
      playSfx('oops');
      const diff = (expected - given) / 100;
      reactFail(`${cur.name}: “Short $${diff.toFixed(2)}!”`);
    }
  };

  const completeSale = (clean: boolean, note: string) => {
    const cur = front();
    if (!cur) return;
    served += 1;
    if (clean) {
      combo += 1;
      bestCombo = Math.max(bestCombo, combo);
      const speed = Math.max(0, 1 - cur.waited / cur.patience);
      const tip = Math.round((0.75 + speed * 1.5 + Math.min(combo, 5) * 0.25 + (cur.quirk === 'regular' || cur.friend ? 1.5 : 0)) * 4) / 4;
      tips += tip;
      flash('good', `+$${tip.toFixed(2)} tip · ${note}`);
    } else {
      combo = 0;
      flash('meh', note);
    }
    phase = 'react';
    windowEl.querySelector('.portrait')?.classList.add(clean ? 'delighted' : 'upset');
    reaction = window.setTimeout(() => running && advanceLine(), 600);
  };

  const reactFail = (line: string) => {
    wrong += 1;
    combo = 0;
    flash('bad', line);
    phase = 'react';
    windowEl.querySelector('.portrait')?.classList.add('upset');
    reaction = window.setTimeout(() => running && advanceLine(), 780);
  };

  const flash = (kind: 'good' | 'bad' | 'meh', text: string) => {
    flashEl.className = `lr-flash show ${kind}`;
    flashEl.textContent = text;
    clearTimeout((flashEl as unknown as { _t: number })._t);
    (flashEl as unknown as { _t: number })._t = window.setTimeout(() => flashEl.classList.remove('show'), 1400);
  };

  // ---------------------------------------------------------------- 60fps Shift Loop (interval arrivals + live queue patience)
  const loop = (now: number) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!running) return;
    t += dt;

    // Interval customer arrivals into the queue!
    if (queue.length < MAX_QUEUE) {
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnCustomer(true);
        spawnTimer = spawnInterval();
      }
    }

    // Update every queued customer's patience bar smoothly
    let queueChanged = false;
    for (let i = queue.length - 1; i >= 0; i--) {
      const c = queue[i];
      if (i === 0 && phase === 'react') continue;
      // Waiting behind someone in line drains patience more gently than standing at the window
      c.waited += dt * (i === 0 ? 1.0 : 0.42);
      const frac = Math.max(0, 1 - c.waited / c.patience);
      const bar = patienceBars.get(c.id);
      if (bar) {
        bar.style.width = `${frac * 100}%`;
        bar.classList.toggle('low', frac < 0.3);
      }
      if (frac <= 0) {
        walked += 1;
        combo = 0;
        flash('bad', `${c.name} left the line! 💔`);
        queue.splice(i, 1);
        if (i === 0) {
          resetTicket();
          phase = 'build';
          if (queue.length === 0) spawnTimer = Math.min(spawnTimer, 1.0);
        }
        queueChanged = true;
      }
    }
    if (queueChanged) renderAll();

    const left = Math.max(0, SHIFT_SEC - t);
    timerEl.textContent = `⏱ ${Math.ceil(left)}s`;
    timerEl.classList.toggle('urgent', left < 10);
    tipsEl.textContent = `💵 $${Math.max(0, tips).toFixed(2)}`;
    comboEl.textContent = combo >= 2 ? `🔥 ×${combo}` : '';

    if (left <= 0) { finish(); return; }
    raf = requestAnimationFrame(loop);
  };

  const finish = () => {
    running = false;
    clearTimeout(reaction);
    const earned = Math.max(0, Math.round(tips * 100) / 100);
    finishActivity('shift');
    addMoney(earned);
    save.lunch.runs += 1;
    save.lunch.bestTips = Math.max(save.lunch.bestTips, earned);
    save.lunch.served += served;
    const lead = kitchenLead(served);
    if (served >= 5) bumpFriend('halal');
    persist();
    const title = earned >= 25 ? 'Honorary cousin 🏆' : earned >= 16 ? 'Cart royalty' : earned >= 8 ? 'Decent hustle' : served > 0 ? 'Rough lunch' : 'Sami is worried';
    card.replaceChildren(
      el('div', { className: 'lr-awning' }),
      el('div', { className: 'lr-brief' }, [
        el('div', {}, [el('h2', { text: title }), scriptedLine(SPEAKERS.halal, lead ?? `${earned >= 16 ? 'You are hired. Unofficially.' : earned >= 8 ? 'Not bad! Better than my cousin.' : 'First day — everybody burns the rice.'}`)]),
      ]),
      el('div', { className: 'lr-stats' }, [
        stat('Tips', `$${earned.toFixed(2)}`), stat('Served', String(served)), stat('Mistakes', String(wrong)), stat('Left line', String(walked)), stat('Streak', String(bestCombo)),
      ]),
      el('p', { className: 'fine', text: `Best $${save.lunch.bestTips.toFixed(2)} · ${shifts[shiftLevel()]} · ${save.lunch.served >= 20 ? 'Staff meals unlocked!' : (20 - save.lunch.served) + ' orders to staff meals'}` }),
      el('div', { className: 'btn-row' }, [
        el('button', { className: 'primary', attrs: bedtime() ? { disabled: '' } : undefined, text: shifts[shiftLevel()] + ' · 90 min', onClick: () => { reset(); start(); } }),
        el('button', { text: 'Back to park', onClick: close }),
      ]),
    );
  };

  const stat = (k: string, v: string) => el('div', { className: 'lr-stat' }, [el('b', { text: v }), el('span', { text: k })]);
  const reset = () => { t = 0; nextId = 0; queue = []; tips = 0; served = 0; wrong = 0; walked = 0; combo = 0; bestCombo = 0; };

  // Silent keyboard shortcuts (not cluttered onto the tutorial screen)
  const onKey = (e: KeyboardEvent) => {
    if (!running || !front() || e.repeat) return;
    const k = e.key.toLowerCase();
    if (phase === 'build') {
      if (k === '1') scoopFrom('chicken');
      else if (k === '2') scoopFrom('lamb');
      else if (k === '3') scoopFrom('falafel');
      else if (k === 'w') squeeze('white');
      else if (k === 'h') squeeze('hot');
      else if (k === 'd') {
        const order: DrinkId[] = ['none', 'water', 'soda'];
        const next = order[(order.indexOf(ticket.drink) + 1) % order.length];
        if (next === 'none') { ticket.drink = 'none'; renderCounter(); }
        else toggleDrink(next);
      } else if (k === 'backspace') clearTray();
      else if (k === 'enter') { e.preventDefault(); serve(); }
    } else if (phase === 'card' && k === 'enter') {
      e.preventDefault();
      handReader();
    } else if (phase === 'pay') {
      if (k === '5') addMoneyPiece('500');
      else if (k === '1') addMoneyPiece('100');
      else if (k === 'q' || k === '2') addMoneyPiece('25');
      else if (k === 'backspace' && changePieces.length) removeMoneyPiece(changePieces[changePieces.length - 1]);
      else if (k === 'enter') { e.preventDefault(); submitChange(); }
    }
  };
  document.addEventListener('keydown', onKey);

  briefing();
}
