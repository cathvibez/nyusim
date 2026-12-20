import { localize } from '../../ui/language';
// Mini-game: Next Class, the arcade dash.
// A 30–40 second lane runner up a Washington Square path to your building, then the
// door gauntlet: ID tap (Reggie at Silver / Bobst turnstile) and elevator vs. stairs.
import { assignment } from '../../content/days';
import { attend, firstSession, nextMeeting } from '../../game/schedule';
import { finishActivity, minutes, bedtime } from '../../game/activities';
import { save, session, addMoney, persist, fmtClock, bumpFriend } from '../../game/state';
import { el, modal, isTouch } from '../../ui/dom';

interface Route { to: string; short: string; course: string; room: string; floor: number; gate: 'reggie' | 'turnstile' | 'none' }

const ROUTES: Route[] = [
  { to: 'Silver Center', short: 'Silver', course: 'EXPOS-UA 1 · Writing as Exploration', room: 'Silver 405', floor: 4, gate: 'reggie' },
  { to: 'Silver Center', short: 'Silver', course: 'MATH-UA 121 · Calculus I', room: 'Silver 207', floor: 2, gate: 'reggie' },
  { to: 'Silver Center', short: 'Silver', course: 'CORE-UA 400 · Texts & Ideas', room: 'Silver 703', floor: 7, gate: 'reggie' },
  { to: 'Bobst Library', short: 'Bobst', course: 'Group project (the one guy never shows)', room: 'Bobst 5th floor', floor: 5, gate: 'turnstile' },
  { to: 'Kaufman Management Center', short: 'KMC', course: 'ECON-UA 1 · Intro to Macro', room: 'KMC 2-60', floor: 2, gate: 'none' },
  { to: 'Waverly Building', short: 'Waverly', course: 'PSYCH-UA 1 · Intro to Psych', room: 'Waverly 435', floor: 4, gate: 'none' },
  { to: 'Brown Building', short: 'Brown', course: 'CHEM-UA 125 · General Chem Lab', room: 'Brown 6th floor', floor: 6, gate: 'none' },
  { to: 'Tisch Hall', short: 'Tisch', course: 'MKTG-UB 1 · Intro to Marketing', room: 'Tisch Hall LC-19', floor: 0, gate: 'none' },
  { to: 'GCASL', short: 'GCASL', course: 'CSCI-UA 101 · Intro to CS', room: 'GCASL 275', floor: 2, gate: 'none' },
];

// ---------------------------------------------------------------- tuning
const TRACK = 1050; // units to the door
const BASE_SPEED = 34; // units per real second
const SPRINT_SPEED = 60;
const BOOST_SPEED = 68;
const GAME_PER_REAL = 3; // game seconds per real second (independent arcade timer)
const PX = 6; // pixels per unit on screen

type ObKind = 'tourist' | 'tiktok' | 'pigeons' | 'bike' | 'steam' | 'coffee' | 'halal';
export interface Ob { kind: ObKind; tourist?: 'dad' | 'mom'; d: number; lane: number; x?: number; vx?: number; hit?: boolean; t?: number }

const SPRITES = {
  player: 'sprites/player_walk_2x.png',
  brayden: 'sprites/npc_brayden.png',
  pigeon: 'sprites/critter_pigeon.png',
  coffee: 'sprites/item_iced_coffee.png',
  halal: 'sprites/item_halal_platter.png',
  plane: 'sprites/tree_london_plane.png',
  oak: 'sprites/tree_oak.png',
  maple: 'sprites/tree_autumn_maple.png',
  dad: 'sprites/npc_tourist_dad.png',
  mom: 'sprites/npc_tourist_mom.png',
  bike: 'sprites/vehicle_citibike.png',
  puff: 'sprites/fx_speed_puff.png',
  cart: 'sprites/prop_halal_cart.png',
};
export type SpriteKey = keyof typeof SPRITES;
let cache: Record<SpriteKey, HTMLImageElement> | null = null;
function loadSprites(): Promise<Record<SpriteKey, HTMLImageElement>> {
  if (cache) return Promise.resolve(cache);
  const entries = Object.entries(SPRITES) as [SpriteKey, string][];
  return Promise.all(entries.map(([k, src]) => new Promise<[SpriteKey, HTMLImageElement]>((res) => {
    const img = new Image();
    img.onload = () => res([k, img]);
    img.onerror = () => res([k, img]);
    img.src = src;
  }))).then((pairs) => (cache = Object.fromEntries(pairs) as Record<SpriteKey, HTMLImageElement>));
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];

/** Obstacle course with at least one open lane per row. */
function buildCourse(): Ob[] {
  const obs: Ob[] = [];
  let d = 70;
  while (d < TRACK - 50) {
    const progress = d / TRACK;
    const kind = pick<ObKind>(progress < 0.25 ? ['tourist', 'pigeons', 'steam', 'tourist'] : ['tourist', 'tiktok', 'pigeons', 'bike', 'steam', 'tourist', 'tiktok', 'bike']);
    const free = Math.floor(Math.random() * 3);
    const blocked = [0, 1, 2].filter((l) => l !== free);
    if (kind === 'tourist') {
      // a tour group fills two lanes
      blocked.forEach((lane, i) => obs.push({ kind, tourist: i === 0 ? 'dad' : 'mom', d: d + rand(-1, 1), lane }));
    } else if (kind === 'bike') {
      const dir = Math.random() < 0.5 ? 1 : -1;
      obs.push({ kind, d, lane: 1, x: dir > 0 ? -0.8 : 2.8, vx: dir * rand(1.1, 1.6) });
    } else {
      obs.push({ kind, d, lane: pick(blocked) });
      if (progress > 0.5 && Math.random() < 0.45) obs.push({ kind: pick<ObKind>(['steam', 'pigeons']), d: d + 1, lane: blocked.find((l) => l !== obs[obs.length - 1].lane)! });
    }
    // pickups sit in the open lane sometimes
    if (Math.random() < 0.2) obs.push({ kind: Math.random() < 0.6 ? 'coffee' : 'halal', d: d + rand(-2, 2), lane: free });
    d += rand(26, 38) - progress * 8;
  }
  return obs;
}

/** onDone gets the place you ran to (a CLASS_PLACES key) when you finished the run, so the world can put you there. */
export function openClassDash(onDone: (arrivedAt?: string) => void) {
  const meeting = nextMeeting();
  const course = meeting?.offset === 0 ? meeting.course : undefined;
  const building = course?.room.split(' ')[0] ?? '';
  const route: Route = course ? {
    short: building, course: course.title + ' · ' + course.professor, room: course.room,
    to: building === 'Silver' ? 'Silver Center' : building === 'La' ? course.room : building,
    floor: Number(course.room.match(/ (\d)(?:\d\d|-)/)?.[1] ?? 0),
    gate: building === 'Silver' ? 'reggie' : 'none',
  } : pick(ROUTES);
  // allotted game seconds: the run itself plus an allowance for the door gauntlet
  const runAllot = (TRACK / BASE_SPEED) * GAME_PER_REAL; // beatable without sprinting if you dodge well
  const gateAllot = (route.gate !== 'none' ? 12 : 0) + route.floor * 7;
  const allotted = Math.round(runAllot + gateAllot + 12);
  const classStart = course?.start ?? session.clock + allotted / 60;
  const startClock = Math.max(session.clock, classStart - allotted / 60);
  let gameSec = 0; // game seconds elapsed
  let arrivedAt: string | undefined; // set once the run is finished

  let raf = 0;
  let running = false;
  const keys = { left: false, right: false, sprint: false };
  const { card, close } = modal('dash', () => {
    running = false;
    cancelAnimationFrame(raf);
    document.removeEventListener('keydown', onKeyDown);
    document.removeEventListener('keyup', onKeyUp);
    closed = true;
    for (const d of disposers.splice(0)) d();
    onDone(arrivedAt);
  }, { inPlay: () => inPlay, confirmText: () => 'Skip class? Tap again' });
  let inPlay = false;
  let closed = false;
  /** Timers/listeners of the gate and stairs steps, torn down if the player quits mid-way. */
  const disposers: (() => void)[] = [];
  card.classList.add('dash-card');

  const timeLeft = () => Math.round((classStart - startClock) * 60) - gameSec;
  const fmtLeft = (s: number) => s >= 0 ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : `-${Math.floor(-s / 60)}:${String(Math.floor(-s % 60)).padStart(2, '0')}`;
  const clockNow = () => fmtClock(startClock + gameSec / 60);
  const leftLabel = (): string => (timeLeft() >= 0 ? `${fmtLeft(timeLeft())} left` : `${fmtLeft(-timeLeft())} LATE`);

  // ---------------------------------------------------------------- intro
  const intro = () => {
    card.replaceChildren(
      el('div', { className: 'dash-alert' }, [
        el('div', { className: 'dash-notif' }, [
          el('b', { text: course ? '📅 Albert · Today' : meeting ? `Bonus run · Next class ${meeting.weekday} ${fmtClock(meeting.course.start)}` : '📅 Calendar · now' }),
          el('div', { text: `${route.course}` }),
          el('div', { className: 'fine', text: `${route.room} · starts ${fmtClock(classStart)} · ${course ? 'ends ' + fmtClock(course.end) : minutes.class + ' min'}` }),
        ]),
        el('h2', { text: `${startClock > session.clock ? 'Leave at' : 'It’s'} ${fmtClock(startClock)}. RUN.` }),
        el('p', { html: `${timeLeft() < 0 ? 'Running late! Head to' : 'You have <b>' + fmtLeft(timeLeft()) + '</b> to get to'} <b>${route.to}</b>${route.floor ? `, floor ${route.floor}` : ''}.` }),
      ]),
      el('div', { className: 'dash-guide', html: '<b>↔ Dodge</b><b>🏃 Hold to run</b><b>☕ Boost</b><b>🥙 Refuel</b>' }),
      el('div', { className: 'btn-row' }, [
        el('button', { className: 'primary', text: course ? 'Attend until ' + fmtClock(course.end) : 'GO 🏃', onClick: () => void run() }),
        el('button', { text: 'Skip class (it\'s fine)', onClick: close }),
      ]),
    );
  };

  // ---------------------------------------------------------------- run
  const canvas = el('canvas', { className: 'dash-canvas' });
  const hudTime = el('div', { className: 'dash-time' });
  const hudDist = el('div', { className: 'dash-dist' });
  const stamFill = el('div', { className: 'dash-stam-fill' });
  const toastEl = el('div', { className: 'dash-toast' });

  const run = async () => {
    inPlay = true;
    card.querySelector('button')?.setAttribute('disabled', '');
    const img = await loadSprites();
    if (closed) return;
    const course = buildCourse();
    let dist = 0, lane = 1, laneX = 1, stamina = 1, stumble = 0, boost = 0, animT = 0;
    let hits = 0;
    const scenery = Array.from({ length: 40 }, (_, i) => ({ d: i * 30 + rand(0, 12), side: i % 2 ? 1 : -1, kind: pick(['plane', 'plane', 'oak', 'maple'] as const), s: rand(0.9, 1.25) }));

    const sprintBtn = el('div', { className: 'dash-touch' }, [el('div', { className: 'dash-zone', text: '◀' }), el('div', { className: 'dash-zone mid', text: 'HOLD TO RUN' }), el('div', { className: 'dash-zone', text: '▶' })]);
    card.replaceChildren(
      el('div', { className: 'dash-top' }, [hudTime, el('div', { className: 'dash-stam' }, [stamFill]), hudDist]),
      el('div', { className: 'dash-stage' }, [canvas, toastEl, ...(isTouch() ? [sprintBtn] : [])]),
    );
    const zones = sprintBtn.querySelectorAll('.dash-zone');
    zones[0].addEventListener('pointerdown', (e) => { e.preventDefault(); lane = Math.max(0, lane - 1); });
    zones[2].addEventListener('pointerdown', (e) => { e.preventDefault(); lane = Math.min(2, lane + 1); });
    zones[1].addEventListener('pointerdown', (e) => { e.preventDefault(); keys.sprint = true; });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) zones[1].addEventListener(ev, () => (keys.sprint = false));

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    const c = canvas.getContext('2d')!;
    c.scale(dpr, dpr);
    c.imageSmoothingEnabled = false;
    const W = rect.width, H = rect.height;
    const pathL = W * 0.18, pathR = W * 0.82;
    const laneXpx = (l: number) => pathL + ((l + 0.5) / 3) * (pathR - pathL);
    const playerY = H * 0.8;
    const depth = !!card.closest('.diorama');
    const street = depth ? await import('../../world/three/DashStreet')
      .then(({dashStreet}) => closed ? undefined : dashStreet(canvas.parentElement!, img, course, TRACK, localize(route.to)))
      .catch(() => undefined) : undefined;
    if (closed) return;
    if (street) disposers.push(street.dispose);
    const perspective = depth ? .61 : 0;
    const yOf = (d: number) => {
      const ahead = (d - dist) * PX;
      return playerY - ahead / (1 + Math.max(0, ahead) * perspective / playerY);
    };

    const say = (text: string, kind: 'bad' | 'good' = 'bad') => {
      toastEl.textContent = text;
      toastEl.className = `dash-toast show ${kind}`;
      clearTimeout((toastEl as unknown as { _t: number })._t);
      (toastEl as unknown as { _t: number })._t = window.setTimeout(() => toastEl.classList.remove('show'), 1100);
    };

    let last = performance.now();
    running = true;
    lanePress = (dir: -1 | 1) => { lane = Math.max(0, Math.min(2, lane + dir)); };

    const frame = (now: number) => {
      if (!running) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      animT += dt;
      // movement
      const sprinting = keys.sprint && stamina > 0.02 && stumble <= 0;
      stamina = Math.max(0, Math.min(1, stamina + (sprinting ? -0.38 : 0.2) * dt));
      boost = Math.max(0, boost - dt);
      const speed = stumble > 0 ? 6 : boost > 0 ? BOOST_SPEED : sprinting ? SPRINT_SPEED : BASE_SPEED;
      stumble = Math.max(0, stumble - dt);
      dist += speed * dt;
      gameSec += dt * GAME_PER_REAL;
      laneX += (lane - laneX) * Math.min(1, dt * 14);

      // obstacles
      for (const o of course) {
        if (o.kind === 'bike' && o.vx && Math.abs(o.d - dist) < 60) o.x! += o.vx * dt;
        if (o.kind === 'tiktok' && !o.hit && o.d - dist < 45 && o.d - dist > 4) {
          o.lane += Math.sign(laneX - o.lane) * Math.min(Math.abs(laneX - o.lane), 0.75 * dt); // drifts toward you
        }
        if (o.hit) continue;
        const dy = o.d - dist;
        if (dy > 2.2 || dy < -1.8) continue;
        const ox = o.kind === 'bike' ? o.x! : o.lane;
        if (Math.abs(ox - laneX) > (o.kind === 'tourist' ? 0.55 : 0.48)) continue;
        o.hit = true;
        o.t = now;
        if (o.kind === 'coffee') { boost = 2.8; say('☕ Iced coffee! ZOOM', 'good'); continue; }
        if (o.kind === 'halal') { stamina = 1; say('🥙 Sami provides. Full stamina!', 'good'); continue; }
        hits++;
        if (o.kind === 'tourist') { stumble = 0.7; gameSec += 4; say('📸 "Can you take our picture?" −4s'); }
        if (o.kind === 'tiktok') { stumble = 1.2; gameSec += 12; say('📱 "Quick question for my series!" −12s'); }
        if (o.kind === 'pigeons') { stumble = 0.35; gameSec += 2; say('🐦 PIGEONS. −2s'); }
        if (o.kind === 'bike') { stumble = 0.9; gameSec += 6; say('🚲 Citi Bike! −6s'); }
        if (o.kind === 'steam') { stumble = 0.6; gameSec += 4; say('♨️ ConEd steam to the face. −4s'); }
      }

      const col = stumble > 0 ? 0 : Math.floor(animT / (keys.sprint ? .055 : .075)) % 8;
      if (!street?.draw(dist, laneX, col, boost > 0, now)) draw(now);
      hudTime.textContent = `⏱ ${fmtLeft(timeLeft())}`;
      hudTime.classList.toggle('urgent', timeLeft() < 25);
      hudDist.textContent = `${route.short} ${Math.max(0, Math.round((TRACK - dist) / 10) * 10)}m`;
      stamFill.style.width = `${stamina * 100}%`;
      stamFill.classList.toggle('boost', boost > 0);

      if (dist >= TRACK) {
        running = false;
        const timer = window.setTimeout(() => { street?.dispose(); void gauntlet(hits); }, 350);
        disposers.push(() => clearTimeout(timer));
        return;
      }
      raf = requestAnimationFrame(frame);
    };

    const draw = (now: number) => {
      const silver = route.short === 'Silver', stern = ['KMC','Tisch'].includes(route.short);
      const brick = route.short === 'Bobst' ? '#9f4938' : silver ? '#d7bb91' : stern ? '#687780' : '#ad6351';
      // Project the ground around the runner. At the collision line scale is 1.
      const size = (y: number) => 1 + perspective * (y / playerY - 1);
      const screenX = (x: number, y: number) => W / 2 + (x - W / 2) * size(y);
      const strip = (x: number, right: number, y: number, bottom: number, color: string) => {
        c.fillStyle = color;
        c.beginPath();
        c.moveTo(screenX(x, y), y);
        c.lineTo(screenX(right, y), y);
        c.lineTo(screenX(right, bottom), bottom);
        c.lineTo(screenX(x, bottom), bottom);
        c.fill();
      };
      const stand = (x: number, y: number) => {
        c.save();
        c.translate(screenX(x, y), y);
        c.scale(size(y), size(y));
        c.translate(-x, -y);
      };
      if (!depth) {
        // grass + path
        c.fillStyle = '#9ccc7a';
        c.fillRect(0, 0, W, H);
        c.fillStyle = '#f3e9d2';
        c.fillRect(pathL - 8, 0, pathR - pathL + 16, H);
        c.fillStyle = 'rgba(0,0,0,0.05)';
        for (let i = 0; i < 3; i++) {
          const off = (dist * PX) % 60;
          for (let y = -60 + off; y < H; y += 60) c.fillRect(pathL + ((i + 1) / 3) * (pathR - pathL) - 1, y, 2, 26);
        }
        // paving speckle
        c.fillStyle = 'rgba(120,100,70,0.08)';
        for (let i = 0; i < 30; i++) {
          const y = ((i * 97 + dist * PX) % (H + 40)) - 20;
          c.fillRect(pathL + ((i * 53) % (pathR - pathL)), y, 4, 3);
        }
      } else {
        const lawn = c.createLinearGradient(0, 0, 0, H);
        lawn.addColorStop(0, '#efd996');
        lawn.addColorStop(.34, '#b5c371');
        lawn.addColorStop(1, '#75934f');
        c.fillStyle = lawn;
        c.fillRect(0, 0, W, H);
        strip(pathL - 13, pathR + 15, 0, H, '#72634e');
        strip(pathL - 11, pathR + 10, 0, H, '#ffefc8');
        strip(pathL - 6, pathR + 6, 0, H, '#e5cda6');
        for (let i = 1; i < 3; i++) {
          const x = pathL + i * (pathR - pathL) / 3;
          strip(x - 1, x + 1, 0, H, '#b998765e');
        }
        for (let d = Math.floor(dist / 10) * 10 - Math.ceil(H / PX / 10) * 10; d < dist + 3 * H / PX; d += 10) {
          const y = yOf(d);
          if (y < 0 || y > H) continue;
          strip(pathL - 6, pathR + 6, y, y + size(y) * 2, '#b9987688');
          strip(pathL - 6, pathR + 6, y + size(y) * 2, y + size(y) * 4, '#fff0c088');
        }
      }
      // Cross streets, curb ramps, and scaffold walkways.
      for (let block = 0; block < 7; block++) {
        const y = yOf(54 + 150 * block);
        if (y < -110 || y > H + 100) continue;
        const bottom = yOf(54 + 150 * block - 76 / PX);
        const step = (bottom - y) / 76;
        c.fillStyle = '#aaa198'; c.fillRect(0,y-6*step,W,88*step);
        c.fillStyle = '#656071'; c.fillRect(0,y,W,76*step);
        for (let j=0;j<6;j++) strip(pathL+4,pathR-4,y+(5+12*j)*step,y+(11+12*j)*step,'#ffefca');
        c.fillStyle = '#edb554';
        c.fillRect(0,y+36*step,screenX(pathL-8,y+36*step),4*step);
        c.fillRect(screenX(pathR+8,y+36*step),y+36*step,W,4*step);
        for (const x of [0,pathR+8]) {
          stand(x+21,y);
          c.fillStyle = '#354441'; c.fillRect(x+21,y-62,5,62);
          c.fillStyle = '#25715d'; c.fillRect(x,y-58,pathL-8,19);
          c.fillStyle = '#fff'; c.font = 'bold 10px system-ui'; c.textAlign='center';
          c.fillText(localize(silver ? 'WSP E' : stern ? 'W 4 ST' : 'WSP S'),x+(pathL-8)/2,y-45);
          c.restore();
        }
      }
      // finish: the building
      const fy = yOf(TRACK);
      if (fy > (depth ? 0 : -200)) {
        stand(W/2,fy);
        c.fillStyle = brick; c.fillRect(0,fy-200,W,200);
        for (let x=5; x<W; x+=32) {
          c.fillStyle = silver ? '#f6dcb4' : '#422e41'; c.fillRect(x,fy-200,5,200);
          for (let y=fy-188; y<fy-65; y+=37) {
            c.fillStyle = '#2e2a3a'; c.fillRect(x+8,y,20,28);
            c.fillStyle = stern ? '#89bac9' : '#ffda87'; c.fillRect(x+11,y+3,14,18);
            c.fillStyle = '#554954'; c.fillRect(x+16,y+2,2,21);
          }
        }
        c.fillStyle = '#382e44'; c.fillRect(W/2-48,fy-47,96,47);
        c.fillStyle = '#a8d2ce';
        for(const dx of [-40,3]) c.fillRect(W/2+dx,fy-40,37,36);
        c.fillStyle = '#57068c'; c.fillRect(0,fy-76,W,30);
        c.fillStyle = '#fff'; c.font = 'bold 15px system-ui'; c.textAlign = 'center';
        c.fillText(localize(route.to), W / 2, fy-55, W-20);
        c.restore();
      }
      // side trees (behind)
      const drawImg = (im: HTMLImageElement, x: number, y: number, scale: number, flip = false, alpha = 1) => {
        if (!im.width) return;
        c.save();
        c.globalAlpha = alpha;
        c.translate(x, y);
        if (flip) c.scale(-1, 1);
        c.drawImage(im, -im.width * scale / 2, -im.height * scale, im.width * scale, im.height * scale);
        c.restore();
      };
      for (let d = 27; d < TRACK - 40; d+=150) {
        const y = yOf(d);
        if (y < -50 || y > H + 200) continue;
        stand(pathL/2, y);
        drawImg(img.cart, pathL/2, y, pathL / img.cart.width);
        c.restore();
        stand(W-pathL/2, y);
        c.fillStyle = '#284b47'; c.fillRect(pathR+9, y-126, pathL-9, 125);
        c.fillStyle = '#f0bf60';
        for (let i=0;i<4;i++) c.fillRect(pathR+12,y-120+i*31,pathL-15,3);
        drawImg(stern ? img.coffee : img.bike, W-pathL/2, y-12, 0.75);
        c.restore();
      }
      for (const t of scenery) {
        if (t.d % 150 < 80 || t.d > TRACK-25) continue;
        const y = yOf(t.d) + 40;
        if (y < -20 || y > H + 160) continue;
        const x = t.side < 0 ? pathL - 40 : pathR + 40;
        stand(x, y);
        if (depth) {
          c.fillStyle = '#44304b30';
          c.beginPath(); c.ellipse(x+24, y, 56, 11, .17, 0, Math.PI*2); c.fill();
        }
        drawImg(img[t.kind], x, y, 1.5 * t.s, t.side > 0);
        c.restore();
      }
      // obstacles, back to front
      const vis = course.filter((o) => { const y = yOf(o.d); return y > -60 && y < H + 60; }).sort((a, b) => a.d > b.d ? -1 : 1);
      for (const o of vis) {
        const y = yOf(o.d);
        const x = laneXpx(o.kind === 'bike' ? o.x! : o.lane);
        const gone = o.hit && (o.kind === 'coffee' || o.kind === 'halal');
        if (gone) continue;
        stand(x,y);
        if (depth) {
          c.fillStyle = '#43324642';
          c.beginPath(); c.ellipse(x+5,y,18,5,.12,0,Math.PI*2); c.fill();
        }
        const age = o.hit && o.t ? (now - o.t) / 400 : 0;
        if (o.kind === 'tourist') {
          const tourist = img[o.tourist ?? 'dad'];
          drawImg(tourist, x, y, 68 / tourist.height);
        } else if (o.kind === 'tiktok') {
          drawImg(img.brayden, x, y + 4, 75 / img.brayden.height);
          c.font = '18px system-ui';
          c.textAlign = 'center';
          if (!o.hit) c.fillText(localize('🔴 LIVE'), x, y - 74);
        } else if (o.kind === 'pigeons') {
          for (let i = 0; i < 3; i++) {
            const fly = o.hit ? age * 60 : 0;
            drawImg(img.pigeon, x - 18 + i * 18 + (o.hit ? (i - 1) * age * 40 : 0), y + (i % 2) * 6 - fly, 0.7, i === 1, o.hit ? Math.max(0, 1 - age) : 1);
          }
        } else if (o.kind === 'bike') {
          drawImg(img.bike, x, y, 0.85, (o.vx ?? 0) < 0);
        } else if (o.kind === 'steam') {
          // the orange-and-white ConEd stack
          for (let i = 0; i < 4; i++) { c.fillStyle = i % 2 ? '#ffffff' : '#f77f00'; c.fillRect(x - 11, y - 44 + i * 11, 22, 11); }
          c.fillStyle = 'rgba(255,255,255,0.8)';
          for (let i = 0; i < 4; i++) {
            const k = ((now / 600 + i / 4) % 1);
            c.beginPath();
            c.arc(x + Math.sin(k * 6 + i) * 6, y - 50 - k * 50, 9 + k * 12, 0, Math.PI * 2);
            c.globalAlpha = 0.7 * (1 - k);
            c.fill();
            c.globalAlpha = 1;
          }
        } else if (o.kind === 'coffee' || o.kind === 'halal') {
          const bob = Math.sin(now / 200 + o.d) * 3;
          c.fillStyle = 'rgba(255,209,102,0.35)';
          c.beginPath();
          c.arc(x, y - 18 + bob, 20, 0, Math.PI * 2);
          c.fill();
          drawImg(img[o.kind], x, y + bob - 2, o.kind === 'coffee' ? 0.75 : 0.6);
        }
        c.restore();
      }
      // player (north-facing row of the walk sheet)
      const px = laneXpx(laneX);
      c.fillStyle = 'rgba(0,0,0,0.18)';
      c.beginPath();
      c.ellipse(px, playerY, 16, 6, 0, 0, Math.PI * 2);
      c.fill();
      const frameCol = stumble > 0 ? 0 : Math.floor(animT / (keys.sprint ? 0.055 : 0.075)) % 8;
      const wobble = stumble > 0 ? Math.sin(now / 30) * 4 : 0;
      drawStudent(c, img.player, px + wobble, playerY, 3, frameCol, 1.35);
      if (boost > 0) drawImg(img.puff, px, playerY + 14, 0.5, Math.floor(now / 120) % 2 === 0);
    };

    raf = requestAnimationFrame(frame);
  };

  let lanePress: ((dir: -1 | 1) => void) | null = null;

  // ---------------------------------------------------------------- door gauntlet
  const lobby = (phase: string) => card.closest('.diorama')
    ? [el('div', { className: 'dash-lobby ' + phase })] : [];
  const gauntlet = async (hits: number) => {
    if (route.gate !== 'none') await idTap();
    if (!closed && route.floor > 0) await goUp();
    finish(hits);
  };

  const idTap = () => new Promise<void>((resolve) => {
    const f = save.friendship.guard ?? 0;
    const reggie = route.gate === 'reggie';
    if (reggie && f >= 6) {
      card.replaceChildren(el('h2', { text: '🛡️ Reggie waves you through' }), el('p', { text: '"Go, go, go! I know your face!"' }));
      setTimeout(resolve, 1100);
      return;
    }
    const zone = Math.min(0.34, 0.18 + f * 0.025); // friendlier Reggie = bigger green zone
    const needle = el('div', { className: 'tap-needle' });
    const green = el('div', { className: 'tap-green' });
    green.style.left = `${(0.5 - zone / 2) * 100}%`;
    green.style.width = `${zone * 100}%`;
    const msg = el('p', { className: 'tap-msg', text: isTouch() ? 'Tap when the card is over the green!' : 'Press Space when the card is over the green!' });
    const btn = el('button', { className: 'primary tap-btn', text: '🪪 TAP' });
    card.replaceChildren(
      el('h2', { text: reggie ? '🛡️ "ID, please."' : '🚧 Bobst turnstile' }),
      el('p', { className: 'fine', text: `${clockNow()} · ${leftLabel()}` }),
      ...lobby('gate'),
      el('div', { className: 'tap-track' }, [green, needle]),
      msg, btn,
    );
    let pos = 0, dir = 1, t0 = performance.now(), live = true, tries = 0;
    const tick = (now: number) => {
      if (!live) return;
      const dt = (now - t0) / 1000;
      t0 = now;
      pos += dir * dt * (1.1 + tries * 0.15);
      if (pos > 1) { pos = 1; dir = -1; }
      if (pos < 0) { pos = 0; dir = 1; }
      needle.style.left = `${pos * 100}%`;
      gameSec += dt * GAME_PER_REAL;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    const attempt = () => {
      if (!live) return;
      if (Math.abs(pos - 0.5) <= zone / 2) {
        live = false;
        cleanup();
        msg.textContent = reggie ? '✅ Green light. "Have a good class."' : '✅ *clunk* You\'re in.';
        if (reggie) bumpFriend('guard');
        setTimeout(resolve, 650);
      } else {
        tries++;
        gameSec += 6;
        msg.textContent = reggie ? pick(['🔴 "...Again. Wipe it on your shirt." −6s', '🔴 "Is this a library card from 2019?" −6s', '🔴 *beep* "Try the other side." −6s']) : '🔴 *angry beep* −6s';
      }
    };
    const onKey = (e: KeyboardEvent) => { if ((e.code === 'Space' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); attempt(); } };
    btn.addEventListener('pointerdown', (e) => { e.preventDefault(); attempt(); });
    document.addEventListener('keydown', onKey);
    const cleanup = () => document.removeEventListener('keydown', onKey);
    disposers.push(() => { live = false; cleanup(); });
  });

  const goUp = () => new Promise<void>((resolve) => {
    const tip = save.flags.stairsTip && route.gate === 'reggie';
    card.replaceChildren(
      el('h2', { text: `Floor ${route.floor}.` }),
      ...lobby('bank'),
      el('p', { text: `${clockNow()} · ${leftLabel()}. The elevator bank is PACKED.${tip ? ' (Reggie said: stairs.)' : ''}` }),
      el('div', { className: 'btn-row' }, [
        el('button', { text: '🛗 Wait for the elevator (gamble)', onClick: () => elevator(resolve) }),
        el('button', { className: 'primary', text: '🪜 Take the stairs (mash)', onClick: () => stairs(resolve) }),
      ]),
    );
  });

  const elevator = (resolve: () => void) => {
    const wait = Math.round((route.gate === 'reggie' ? rand(8, 110) : rand(8, 60)) + route.floor * 3);
    const disp = el('div', { className: 'elevator-display', text: 'L' });
    const msg = el('p', { text: pick(['Someone pressed every floor.', 'A guy is holding the door for his friend who is "right there".', 'It\'s going DOWN. Why is it going down.']) });
    card.replaceChildren(el('h2', { text: '🛗 Elevator' }), ...lobby('bank'), disp, msg);
    let t = 0;
    const iv = setInterval(() => {
      t += 3;
      gameSec += 3;
      disp.textContent = t < wait ? ['L', '2', '3', '4', '5', '6', '5', '4', '3', '2'][Math.floor(t / 3) % 10] : String(Math.min(route.floor, Math.ceil((t - wait) / 3)));
      if (t >= wait) msg.textContent = 'Doors open! Going up...';
      if (t >= wait + route.floor * 3) { clearInterval(iv); setTimeout(resolve, 400); }
    }, 90);
    disposers.push(() => clearInterval(iv));
  };

  const stairs = (resolve: () => void) => {
    const need = route.floor * 5;
    let n = 0;
    const bar = el('div', { className: 'qte-fill' });
    const label = el('div', { className: 'qte-label', text: `Floor 0 / ${route.floor}` });
    const btn = el('button', { className: 'qte-btn', text: isTouch() ? 'CLIMB! (tap fast)' : 'CLIMB! (mash Space)' });
    card.replaceChildren(el('h2', { text: '🪜 Stairs' }), ...lobby('stairs'), el('div', { className: 'qte-bar' }, [bar]), label, btn);
    const started = performance.now();
    const step = () => {
      n++;
      bar.style.width = `${(n / need) * 100}%`;
      label.textContent = `Floor ${Math.floor(n / 5)} / ${route.floor}`;
      if (n >= need) {
        document.removeEventListener('keydown', onKey);
        gameSec += ((performance.now() - started) / 1000) * GAME_PER_REAL * 1.1;
        setTimeout(resolve, 250);
      }
    };
    const onKey = (e: KeyboardEvent) => { if (e.code === 'Space' && !e.repeat) { e.preventDefault(); step(); } };
    btn.addEventListener('pointerdown', (e) => { e.preventDefault(); step(); });
    document.addEventListener('keydown', onKey);
    disposers.push(() => document.removeEventListener('keydown', onKey));
  };

  // ---------------------------------------------------------------- result
  const finish = (hits: number) => {
    if (closed) return;
    inPlay = false;
    arrivedAt = route.short;
    const spare = timeLeft();
    const onTime = spare >= 0;
    if (!course) finishActivity('class');
    save.race.runs++;
    let reward = 0;
    if (onTime) {
      save.race.onTime++;
      save.race.best[route.short] = Math.max(save.race.best[route.short] ?? -Infinity, spare);
      reward = 3 + Math.min(5, Math.floor(spare / 10)) + (hits === 0 ? 2 : 0);
      addMoney(reward);
    }
    const grade = !onTime ? (spare > -20 ? 'C' : spare > -60 ? 'D' : 'F') : hits === 0 && spare > 15 ? 'S' : spare > 20 ? 'A' : 'B';
    const welcome = !!firstSession();
    if (course) attend(course, grade, onTime);
    persist();
    const verdict = onTime
      ? spare > 25 ? 'Early?! Who are you? You got the seat by the outlet.' : 'Made it! You slid into your seat as the slides went up.'
      : spare > -20 ? 'You slipped in during attendance. The TA gave you a Look.' : spare > -60 ? 'You walked in mid-lecture. Everyone turned around. Everyone.' : 'At this point, just go to office hours.';
    card.replaceChildren(
      el('div', { className: 'dash-result' }, [
        el('div', { className: `jz-grade g-${grade}`, text: grade }),
        el('div', {}, [
          el('h2', { text: onTime ? '✅ On time!' : '⏰ Late' }),
          el('p', { className: 'big', text: onTime ? `${Math.floor(spare)}s to spare` : `${Math.floor(-spare)}s late` }),
        ]),
      ]),
      el('p', { text: welcome ? assignment : verdict }),
      el('div', { className: 'lr-stats' }, [
        el('div', { className: 'lr-stat' }, [el('b', { text: route.short }), el('span', { text: route.room })]),
        el('div', { className: 'lr-stat' }, [el('b', { text: String(hits) }), el('span', { text: 'Collisions' })]),
        el('div', { className: 'lr-stat' }, [el('b', { text: onTime ? `+$${reward}` : '$0' }), el('span', { text: 'Reward' })]),
      ]),
      el('p', { className: 'fine', text: onTime ? (hits === 0 ? 'Flawless run bonus +$2.' : 'Fewer collisions and more spare time = more money.') : 'Tip: run in open stretches, save stamina for the end, grab ☕.' }),
      el('div', { className: 'btn-row' }, [
        el('button', { className: 'primary', attrs: bedtime() ? { disabled: '' } : undefined, text: 'Another class', onClick: () => { close(); setTimeout(() => window.dispatchEvent(new CustomEvent('nyusim:race')), 250); } }),
        el('button', { text: `Head out of ${route.short}`, onClick: close }),
      ]),
    );
  };

  // ---------------------------------------------------------------- input
  const onKeyDown = (e: KeyboardEvent) => {
    if (!running) return;
    const k = e.key;
    if ((k === 'ArrowLeft' || k === 'a' || k === 'A') && !e.repeat) { e.preventDefault(); lanePress?.(-1); }
    if ((k === 'ArrowRight' || k === 'd' || k === 'D') && !e.repeat) { e.preventDefault(); lanePress?.(1); }
    if (k === 'ArrowUp' || k === 'w' || k === 'W' || k === 'Shift') { e.preventDefault(); keys.sprint = true; }
  };
  const onKeyUp = (e: KeyboardEvent) => {
    const k = e.key;
    if (k === 'ArrowUp' || k === 'w' || k === 'W' || k === 'Shift') keys.sprint = false;
  };
  document.addEventListener('keydown', onKeyDown);
  document.addEventListener('keyup', onKeyUp);

  intro();
}

/** Draws one frame of the walk sheet (row: 0 south, 3 north), anchored at the feet. */
function drawStudent(c: CanvasRenderingContext2D, sheet: HTMLImageElement, x: number, y: number, row: number, col: number, scale: number) {
  if (!sheet.width) return;
  const f = sheet.height / 4, s = 64 * scale;
  c.drawImage(sheet, col * f, row * f, f, f, x - s / 2, y - s * 0.953, s, s);
}
