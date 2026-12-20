// The Map: a stylized, hand-drawn-looking overview of the Square (parchment, flat roofs, blob trees),
// drawn once from the real map data, with tappable pins for the places you can travel to.
import { MAP_W, MAP_H, areas, buildings, park, paths, roads, trees, arch } from '../world/mapData';
import { Pt } from '../world/geometry';
import { el, uiRoot } from './dom';
import { subwayUnlocked } from '../game/subway';

export interface MapPin { label: string; pin: string; p: Pt; below?: boolean; pulse?: boolean }
export interface WorldMapOpts {
  pins: MapPin[];
  player: Pt;
  /** Open centered on this pin's label, with the pin pulsing. */
  focus?: string;
  /** Pins can't be used (e.g. mid-race); shown as a note. */
  locked?: string;
  onPick: (pin: MapPin) => void;
  onClose: () => void;
}

const C = {
  paper: '#f3e3bb', paperEdge: '#d9bf86', ink: '#4a3524',
  street: '#e9d6a6', streetEdge: '#c7ad78',
  grass: '#8fca6a', grassDark: '#5f9a45', lawn: '#9fd57a',
  path: '#f4e6bd', water: '#6cc6ea', waterRing: '#e8f8ff',
  roof: '#d39a68', roofEdge: '#7a4d31', nyu: '#9b7fd0', nyuEdge: '#4b2f7a', shadow: 'rgba(74,53,36,0.22)',
  tree: '#4f9a45', treeHi: '#6dbb5a', treeEdge: '#336b2f',
};

export function openWorldMap(o: WorldMapOpts) {
  const root = el('div', { className: 'world-map in' });
  const canvas = el('canvas', { className: 'wm-canvas' }) as HTMLCanvasElement;
  const layer = el('div', { className: 'wm-pins' });
  const close = el('button', { className: 'wm-close', text: '✕ Close', onClick: () => o.onClose() });
  const title = el('div', { className: 'wm-title' }, [el('b', { text: 'Washington Square' }), el('small', { text: o.locked ?? 'Tap a place to see how long it takes' })]);
  const zoomBtns = el('div', { className: 'wm-zoom' }, [
    el('button', { text: '+', attrs: { 'aria-label': 'Zoom in' }, onClick: () => zoomAt(1.35, root.clientWidth / 2, root.clientHeight / 2) }),
    el('button', { text: '−', attrs: { 'aria-label': 'Zoom out' }, onClick: () => zoomAt(1 / 1.35, root.clientWidth / 2, root.clientHeight / 2) }),
  ]);
  const nycBtn = el('button', { className: 'wm-nyc-btn', text: '🗽 NYC', onClick: () => openNyc(root) });
  root.append(canvas, layer, title, close, zoomBtns, nycBtn);
  uiRoot.append(root);

  // fit the area around the pins (and the player) on screen
  const pts = [...o.pins.map((p) => p.p), o.player];
  const pad = 26;
  const bx0 = Math.max(0, Math.min(...pts.map((p) => p[0])) - pad), bx1 = Math.min(MAP_W, Math.max(...pts.map((p) => p[0])) + pad);
  const by0 = Math.max(0, Math.min(...pts.map((p) => p[1])) - pad), by1 = Math.min(MAP_H, Math.max(...pts.map((p) => p[1])) + pad);

  // view: screen = offset + meters * k. Starts fitted to the places; drag to pan, pinch / wheel / +− to zoom.
  let k = 1, ox = 0, oy = 0, kMin = 1, kMax = 8;
  const toScreen = (p: Pt): [number, number] => [ox + p[0] * k, oy + p[1] * k];
  const TOP = 64;

  const fit = () => {
    const w = root.clientWidth, h = root.clientHeight;
    // Reserve screen pixels for pin art even when a metre is smaller than a pixel.
    const top = Math.max(TOP, title.offsetTop + title.offsetHeight + 8);
    const contain = Math.max(0.1, Math.min((w - 44) / (bx1 - bx0), (h - top - 80) / (by1 - by0)));
    kMin = contain * 0.9;
    kMax = Math.max(contain * 5, 7);
    const f = o.focus ? o.pins.find(p => p.label === o.focus) : undefined;
    k = f ? contain * 1.6 : contain;
    ox = w / 2 - (f ? f.p[0] : (bx0 + bx1) / 2) * k;
    oy = top + (h - top) / 2 - (f ? f.p[1] : (by0 + by1) / 2) * k;
    clampView();
  };

  /** Keep some of the map on screen: you can't fling it away. */
  const clampView = () => {
    const w = root.clientWidth, h = root.clientHeight, m = 60;
    ox = Math.min(w - m - bx0 * k, Math.max(m - bx1 * k, ox));
    oy = Math.min(h - m - by0 * k, Math.max(TOP + m - by1 * k, oy));
  };

  const zoomAt = (f: number, sx: number, sy: number) => {
    const nk = Math.min(kMax, Math.max(kMin, k * f));
    ox = sx - ((sx - ox) / k) * nk;
    oy = sy - ((sy - oy) / k) * nk;
    k = nk;
    clampView();
    schedule();
  };

  let size = '';
  const draw = () => {
    const w = root.clientWidth, h = root.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
    if (`${w}x${h}` !== size) {
      size = `${w}x${h}`;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      fit();
    }
    const g = canvas.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    paint(g, w, h);
    placePins();
  };
  let queued = false;
  const schedule = () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; draw(); }); };

  // ---- drag to pan, two fingers to pinch, wheel / trackpad to zoom
  const ptrs = new Map<number, { x: number; y: number }>();
  let pinch: { d: number; mx: number; my: number } | null = null;
  let moved = 0;
  root.addEventListener('pointerdown', (e) => {
    if ((e.target as HTMLElement).closest('.wm-close, .wm-zoom, .wm-nyc-btn, .wm-nyc')) return;
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 1) moved = 0;
    if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
    }
  });
  root.addEventListener('pointermove', (e) => {
    const prev = ptrs.get(e.pointerId);
    if (!prev) return;
    const cur = { x: e.clientX, y: e.clientY };
    ptrs.set(e.pointerId, cur);
    const rect = root.getBoundingClientRect();
    if (ptrs.size >= 2 && pinch) {
      const [a, b] = [...ptrs.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      ox += mx - pinch.mx; oy += my - pinch.my;
      zoomAt(d / Math.max(1, pinch.d), mx - rect.left, my - rect.top);
      pinch = { d, mx, my };
      moved += 99;
      return;
    }
    if (ptrs.size !== 1) return;
    const dx = cur.x - prev.x, dy = cur.y - prev.y;
    moved += Math.abs(dx) + Math.abs(dy);
    if (moved < 6) return; // still a tap
    root.classList.add('dragging');
    ox += dx; oy += dy;
    clampView();
    schedule();
  });
  const up = (e: PointerEvent) => {
    ptrs.delete(e.pointerId);
    if (ptrs.size < 2) pinch = null;
    if (!ptrs.size) root.classList.remove('dragging');
  };
  root.addEventListener('pointerup', up);
  root.addEventListener('pointercancel', up);
  // a drag that ends on a pin isn't a tap on it
  root.addEventListener('click', (e) => { if (moved >= 6 && (e.target as HTMLElement).closest('.wm-pin')) { e.stopPropagation(); e.preventDefault(); } }, true);
  root.addEventListener('wheel', (e) => {
    e.preventDefault();
    const rect = root.getBoundingClientRect();
    zoomAt(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * (e.ctrlKey ? 0.012 : 0.003)), e.clientX - rect.left, e.clientY - rect.top);
  }, { passive: false });

  const paint = (g: CanvasRenderingContext2D, w: number, h: number) => {
    paintSquare(g, w, h, k, toScreen);
    // a frame and a compass, like a paper map
    g.strokeStyle = C.paperEdge; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
    g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(11, 11, w - 22, h - 22);
    const cx = w - 34, cy = h - 40;
    g.fillStyle = C.ink; g.beginPath(); g.moveTo(cx, cy - 16); g.lineTo(cx + 6, cy); g.lineTo(cx, cy - 4); g.lineTo(cx - 6, cy); g.closePath(); g.fill();
    g.font = '700 12px Fredoka Variable, system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('N', cx, cy + 12);
  };

  // Keep buttons alive during drags so a moving map doesn't discard keyboard focus.
  const pins = o.pins.map(p => {
    const label = el('span', { text: p.label });
    const button = el('button', { className: 'wm-pin', attrs: { 'aria-label': p.label },
      onClick: e => { e.stopPropagation(); if (!o.locked) o.onPick(p); } }, [
      p.pin.startsWith('emoji:') ? el('i', { className: 'wm-emoji', text: p.pin.slice(6) }) : el('img', { attrs: { src: `sprites/${p.pin}.png`, alt: '' } }),
      label,
    ]);
    if (o.locked) button.classList.add('off');
    if (p.pulse || p.label === o.focus) button.classList.add('pulse');
    layer.append(button);
    return { p, button, label };
  });
  const me = el('div', { className: 'wm-me' }, [el('span', { text: 'You' })]);
  layer.append(me);
  const placePins = () => {
    const w = root.clientWidth, h = root.clientHeight;
    const [px, py] = toScreen(o.player);
    me.style.left = `${px}px`; me.style.top = `${py}px`;
    const occupied = [title, close, zoomBtns, nycBtn].map(e =>
      new DOMRect(e.offsetLeft, e.offsetTop, e.offsetWidth, e.offsetHeight));
    occupied.push(new DOMRect(px - 18, py - 10, 36, 46));
    const free = (r: DOMRect) => r.left >= 4 && r.right <= w - 4 && r.top >= 4 && r.bottom <= h - 6 &&
      !occupied.some(q => r.right + 3 > q.left && r.left < q.right + 3 && r.bottom + 3 > q.top && r.top < q.bottom + 3);
    const g = canvas.getContext('2d')!;
    g.strokeStyle = '#57068c'; g.fillStyle = '#57068c'; g.lineWidth = 1.5;
    const visible = [];
    for (const { p, button, label } of pins) {
      const [x, y] = toScreen(p.p);
      const outside = x < 0 || x > w || y < 0 || y > h;
      button.hidden = outside;
      if (outside) continue;
      let left = Math.max(4, Math.min(w - 34, x - 15));
      let top = Math.max(4, Math.min(h - 36, y - 30));
      // Separate adjacent destinations such as Kimmel and the ID desk at low zoom.
      let distance = free(new DOMRect(left, top, 30, 30)) ? 0 : Infinity, offsetX = 0, offsetY = 0;
      for (let dy = -36; dy <= 36 && distance !== 0; dy += 6) {
        for (let dx = -36; dx <= 36; dx += 6) {
          const d = dx * dx + dy * dy;
          if (d >= distance || !free(new DOMRect(left + dx, top + dy, 30, 30))) continue;
          distance = d; offsetX = dx; offsetY = dy;
        }
      }
      left += offsetX; top += offsetY;
      if (offsetX || offsetY) {
        // Preserve the actual street location when two icons need separating.
        g.beginPath(); g.moveTo(x, y); g.lineTo(left + 15, top + 15); g.stroke();
        g.beginPath(); g.arc(x, y, 3, 0, 2 * Math.PI); g.fill();
      }
      occupied.push(new DOMRect(left, top, 30, 30));
      button.style.left = `${left}px`; button.style.top = `${top}px`;
      visible.push({ p, label, left, top });
    }
    // Prefer attached labels. Route crowded labels to the nearest available space.
    // Edge pins have fewer options, so place their captions first.
    visible.sort((a, b) => Math.abs(b.left + 15 - w / 2) - Math.abs(a.left + 15 - w / 2));
    for (const { p, label, left, top } of visible) {
      const lw = label.offsetWidth, lh = label.offsetHeight;
      const x = left + 15, y = top + 15;
      let best = Infinity, tx = 0, ty = 0;
      for (let row = -7; row <= 7; row++) {
        const dy = row === 0 ? -lh / 2 : row < 0 ? -19 + row * (lh + 4) : 19 + (row - 1) * (lh + 4);
        for (const dx of [-lw / 2, -lw + 15, -15, -lw - 19, 19, -lw - 50, 50, -lw - 85, 85]) {
          const lx = Math.min(w - lw - 7, Math.max(7, x + dx));
          const score = Math.hypot(lx + lw / 2 - x, dy + lh / 2) + ((row > 0) === !!p.below ? 0 : 5);
          if (score >= best || !free(new DOMRect(lx, y + dy, lw, lh))) continue;
          best = score; tx = lx; ty = y + dy;
        }
      }
      label.style.visibility = best === Infinity ? 'hidden' : '';
      if (best === Infinity) continue;
      label.style.left = `${tx - left}px`; label.style.top = `${ty - top}px`;
      occupied.push(new DOMRect(tx, ty, lw, lh));
      g.beginPath(); g.moveTo(x, y); g.lineTo(tx + lw / 2, ty + lh / 2); g.stroke();
    }
  };

  const ro = new ResizeObserver(() => schedule());
  ro.observe(root);
  draw();

  return {
    depart() {
      // Keep the map opaque over the old location until the camera moves.
      root.inert = true;
    },
    close() {
      ro.disconnect();
      root.classList.remove('in');
      setTimeout(() => root.remove(), 200);
    },
  };
}

// ---------------------------------------------------------------- the NYC teaser
// A simple drawn Manhattan + Brooklyn. Washington Square is the only area for now; the rest are "coming soon".
const NYC_SPOTS: { name: string; x: number; y: number; here?: boolean }[] = [
  { name: 'Washington Square', x: 150, y: 322, here: true },
  { name: 'Union Square', x: 168, y: 298 },
  { name: 'Chinatown', x: 140, y: 352 },
  { name: 'DUMBO', x: 196, y: 372 },
  { name: 'Central Park', x: 204, y: 129 },
];

function openNyc(host: HTMLElement) {
  if (host.querySelector('.wm-nyc')) return;
  const svg = `
    <svg viewBox="0 0 320 420" class="nyc-svg" aria-hidden="true">
      <rect width="320" height="420" fill="#7cc8e8"/>
      <path d="M0 0 H92 L108 120 L94 260 L86 420 H0 Z" fill="#e7d3a2" stroke="#4a3524" stroke-width="2"/>
      <path d="M258 36 L320 26 V298 L242 318 L224 326 L234 250 L250 170 L262 100 Z" fill="#e7d3a2" stroke="#4a3524" stroke-width="2"/>
      <path d="M176 420 L182 372 L198 346 L216 332 L242 322 L320 302 V420 Z" fill="#e7d3a2" stroke="#4a3524" stroke-width="2"/>
      <path d="M118 394 L104 370 L108 330 L122 280 L140 230 L160 180 L182 130 L204 80 L222 40 L236 14 L250 20 L248 50 L238 90 L226 140 L212 190 L196 240 L178 290 L164 330 L152 366 L136 394 Z" fill="#f3e3bb" stroke="#4a3524" stroke-width="2.5"/>
      <path d="M190 146 L206 106 L218 112 L203 152 Z" fill="#8fca6a" stroke="#4a3524" stroke-width="1.5"/>
      ${subwayUnlocked() ? '<path d="M146 326 L150 340 L166 350 L184 360 L196 372" fill="none" stroke="#ff6319" stroke-width="4" stroke-linecap="round" stroke-dasharray="1 7"/><circle cx="140" cy="326" r="4" fill="#fff" stroke="#4a3524" stroke-width="2"/><text x="96" y="318" class="nyc-stn">W 4 St 🚇</text>' : ''}
      <text x="40" y="200" class="nyc-water">Hudson</text>
      <text x="214" y="249" class="nyc-water" text-anchor="middle" transform="rotate(-75 214 245)">East River</text>
      <text x="160" y="250" class="nyc-land" transform="rotate(-64 160 250)">MANHATTAN</text>
      <text x="236" y="400" class="nyc-land">BROOKLYN</text>
      <text x="262" y="150" class="nyc-land">QUEENS</text>
      <text x="22" y="380" class="nyc-land">NJ</text>
    </svg>`;
  const panel = el('div', { className: 'wm-nyc' });
  const mapBox = el('div', { className: 'nyc-map', html: svg });
  const stage = el('div', { className: 'nyc-stage' }, [mapBox]);
  // keep the drawing's exact proportions so the pins sit on the right spots
  const fitBox = () => {
    const w = stage.clientWidth, h = stage.clientHeight;
    const s = Math.min(w / 320, h / 420);
    mapBox.style.width = `${320 * s}px`; mapBox.style.height = `${420 * s}px`;
  };
  const ro = new ResizeObserver(fitBox);
  ro.observe(stage);
  for (const sp of NYC_SPOTS) {
    const b = el('button', { className: `nyc-pin${sp.here ? ' here' : ''}`, onClick: () => {
      if (sp.here) { ro.disconnect(); panel.remove(); return; }
      if (sp.name === 'DUMBO') {
        note.textContent = subwayUnlocked()
          ? '🚇 DUMBO: take the subway from W 4 St station (west end of W 4th St). Which train? That’s on you.'
          : '🚇 DUMBO is a subway ride away. Find a way through the turnstile at W 4 St station first.';
        return;
      }
      note.textContent = `🚧 ${sp.name} is coming soon. For now, the Square is the whole world.`;
    } }, [el('i'), sp.here ? el('span', {}, [el('b', { text: sp.name }), el('small', { text: 'you are here' })]) : el('span', { text: sp.name })]);
    b.style.left = `${(sp.x / 320) * 100}%`; b.style.top = `${(sp.y / 420) * 100}%`;
    mapBox.append(b);
  }
  const note = el('p', { className: 'nyc-note', text: 'More of the city is on the way. Tap a pin.' });
  panel.append(
    el('div', { className: 'nyc-head' }, [
      el('b', { text: 'New York City' }),
      el('button', { className: 'wm-close nyc-back', text: '← Washington Square', onClick: () => { ro.disconnect(); panel.remove(); } }),
    ]),
    stage, note,
  );
  host.append(panel);
}

function paintSquare(g: CanvasRenderingContext2D, w: number, h: number, k: number, toScreen: (p: Pt) => Pt) {
  const poly = (g: CanvasRenderingContext2D, ps: Pt[], dx = 0, dy = 0) => {
    g.beginPath();
    ps.forEach((p, i) => { const [x, y] = toScreen(p); i ? g.lineTo(x + dx, y + dy) : g.moveTo(x + dx, y + dy); });
    g.closePath();
  };
  const line = (g: CanvasRenderingContext2D, ps: Pt[]) => {
    g.beginPath();
    ps.forEach((p, i) => { const [x, y] = toScreen(p); i ? g.lineTo(x, y) : g.moveTo(x, y); });
  };

  // parchment
  g.fillStyle = C.paper; g.fillRect(0, 0, w, h);
  g.lineJoin = 'round'; g.lineCap = 'round';

  // streets: a soft band with a darker edge
  for (const r of roads) { line(g, r.line); g.strokeStyle = C.streetEdge; g.lineWidth = (r.w + 1.6) * k; g.stroke(); }
  for (const r of roads) { line(g, r.line); g.strokeStyle = C.street; g.lineWidth = r.w * k; g.stroke(); }

  // the park
  poly(g, park.poly as Pt[]); g.fillStyle = C.grass; g.fill(); g.strokeStyle = C.grassDark; g.lineWidth = Math.max(2, 1.2 * k); g.stroke();
  for (const a of areas) {
    if (a.kind === 'grass') { poly(g, a.poly as Pt[]); g.fillStyle = C.lawn; g.fill(); }
  }
  // paths
  for (const p of paths) { line(g, p.line); g.strokeStyle = C.path; g.lineWidth = Math.max(1.5, Math.min(p.w, 6) * k); g.stroke(); }
  // fountain
  for (const a of areas) {
    if (a.kind !== 'water') continue;
    poly(g, a.poly as Pt[]); g.fillStyle = C.water; g.fill(); g.strokeStyle = C.waterRing; g.lineWidth = Math.max(2, 1.2 * k); g.stroke();
  }
  // trees: chunky blobs, only every other one so it stays readable
  trees.forEach((t, i) => {
    if (i % 2) return;
    const [x, y] = toScreen(t as Pt), r = Math.max(2.5, 2.6 * k);
    g.fillStyle = C.treeEdge; g.beginPath(); g.arc(x, y + r * 0.25, r, 0, Math.PI * 2); g.fill();
    g.fillStyle = C.tree; g.beginPath(); g.arc(x, y, r * 0.92, 0, Math.PI * 2); g.fill();
    g.fillStyle = C.treeHi; g.beginPath(); g.arc(x - r * 0.3, y - r * 0.3, r * 0.4, 0, Math.PI * 2); g.fill();
  });
  // buildings: flat roofs with a drop shadow; NYU ones in violet
  for (const b of buildings) {
    if (b.kind === 'arch') continue;
    const s = Math.max(2, 1.2 * k);
    poly(g, b.poly, s, s); g.fillStyle = C.shadow; g.fill();
    poly(g, b.poly); g.fillStyle = b.isNYU ? C.nyu : C.roof; g.fill();
    g.strokeStyle = b.isNYU ? C.nyuEdge : C.roofEdge; g.lineWidth = Math.max(1.5, 0.5 * k); g.stroke();
  }
  // the Arch, as a little white landmark
  poly(g, arch.poly, 2, 2); g.fillStyle = C.shadow; g.fill();
  poly(g, arch.poly); g.fillStyle = '#fbf6ea'; g.fill(); g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
}

/** A static crop of the park, with the walking route in world meters. */
export function classMap(route: Pt[]) {
  const canvas = el('canvas', { className: 'cal-map', attrs: { 'aria-label': 'Walking route to class' } });
  const w = canvas.width = 540, h = canvas.height = 196;
  const g = canvas.getContext('2d')!;
  const xs = route.map(p => p[0]), ys = route.map(p => p[1]);
  const x = Math.min(...xs), y = Math.min(...ys);
  const dx = Math.max(...xs) - x, dy = Math.max(...ys) - y;
  const k = Math.min(4, (w - 70) / dx, (h - 55) / dy);
  const project = ([px, py]: Pt): Pt => [w / 2 + (px - x - dx / 2) * k, h / 2 + (py - y - dy / 2) * k];
  paintSquare(g, w, h, k, project);
  g.beginPath();
  for (const p of route) g.lineTo(...project(p));
  g.lineWidth = 11; g.strokeStyle = 'white'; g.stroke();
  g.lineWidth = 6; g.strokeStyle = '#68179b'; g.stroke();
  for (const p of [route[0], route[route.length - 1]]) {
    g.beginPath(); g.arc(...project(p), 11, 0, Math.PI * 2);
    g.fillStyle = p === route[0] ? '#0876d7' : '#68179b';
    g.fill(); g.strokeStyle = 'white'; g.lineWidth = 4; g.stroke();
  }
  return canvas;
}
