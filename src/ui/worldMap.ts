// The Map: a stylized, hand-drawn-looking overview of the Square (parchment, flat roofs, blob trees),
// drawn once from the real map data, with tappable pins for the places you can travel to.
import { MAP_W, MAP_H, areas, buildings, park, paths, roads, trees, arch } from '../world/mapData';
import { Pt } from '../world/geometry';
import { el, uiRoot } from './dom';

export interface MapPin { label: string; pin: string; p: Pt }
export interface WorldMapOpts {
  pins: MapPin[];
  player: Pt;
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
  const root = el('div', { className: 'world-map' });
  const canvas = el('canvas', { className: 'wm-canvas' }) as HTMLCanvasElement;
  const layer = el('div', { className: 'wm-pins' });
  const close = el('button', { className: 'wm-close', text: '✕ Close', onClick: () => o.onClose() });
  const title = el('div', { className: 'wm-title' }, [el('b', { text: 'Washington Square' }), el('small', { text: o.locked ?? 'Tap a place to see how long it takes' })]);
  root.append(canvas, layer, title, close);
  uiRoot.append(root);
  requestAnimationFrame(() => root.classList.add('in'));

  // fit the area around the pins (and the player) on screen
  const pts = [...o.pins.map((p) => p.p), o.player];
  const pad = 26;
  const bx0 = Math.max(0, Math.min(...pts.map((p) => p[0])) - pad), bx1 = Math.min(MAP_W, Math.max(...pts.map((p) => p[0])) + pad);
  const by0 = Math.max(0, Math.min(...pts.map((p) => p[1])) - pad), by1 = Math.min(MAP_H, Math.max(...pts.map((p) => p[1])) + pad);

  let k = 1, ox = 0, oy = 0;
  const toScreen = (p: Pt): [number, number] => [ox + p[0] * k, oy + p[1] * k];

  const draw = () => {
    const w = root.clientWidth, h = root.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
    const top = 64, bottom = 12;
    k = Math.min((w - 16) / (bx1 - bx0), (h - top - bottom) / (by1 - by0));
    ox = (w - (bx1 - bx0) * k) / 2 - bx0 * k;
    oy = top + (h - top - bottom - (by1 - by0) * k) / 2 - by0 * k;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    const g = canvas.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    paint(g, w, h);
    placePins();
  };

  const poly = (g: CanvasRenderingContext2D, ps: Pt[], dx = 0, dy = 0) => {
    g.beginPath();
    ps.forEach((p, i) => { const [x, y] = toScreen(p); i ? g.lineTo(x + dx, y + dy) : g.moveTo(x + dx, y + dy); });
    g.closePath();
  };
  const line = (g: CanvasRenderingContext2D, ps: Pt[]) => {
    g.beginPath();
    ps.forEach((p, i) => { const [x, y] = toScreen(p); i ? g.lineTo(x, y) : g.moveTo(x, y); });
  };

  const paint = (g: CanvasRenderingContext2D, w: number, h: number) => {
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

    // a frame and a compass, like a paper map
    g.strokeStyle = C.paperEdge; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
    g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(11, 11, w - 22, h - 22);
    const cx = w - 34, cy = h - 40;
    g.fillStyle = C.ink; g.beginPath(); g.moveTo(cx, cy - 16); g.lineTo(cx + 6, cy); g.lineTo(cx, cy - 4); g.lineTo(cx - 6, cy); g.closePath(); g.fill();
    g.font = '700 12px Fredoka Variable, system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('N', cx, cy + 12);
  };

  const pinEls: HTMLElement[] = [];
  const placePins = () => {
    layer.replaceChildren();
    pinEls.length = 0;
    for (const p of o.pins) {
      const [x, y] = toScreen(p.p);
      const b = el('button', { className: 'wm-pin', attrs: { 'aria-label': p.label }, onClick: (e) => { e.stopPropagation(); if (!o.locked) o.onPick(p); } }, [
        el('img', { attrs: { src: `sprites/${p.pin}.png`, alt: '' } }),
        el('span', { text: p.label }),
      ]);
      if (o.locked) b.classList.add('off');
      b.style.left = `${x}px`; b.style.top = `${y}px`;
      layer.append(b);
      pinEls.push(b);
    }
    const [px, py] = toScreen(o.player);
    const me = el('div', { className: 'wm-me' }, [el('span', { text: 'You' })]);
    me.style.left = `${px}px`; me.style.top = `${py}px`;
    layer.append(me);
    // nudge labels that overlap a previous one below their dot instead
    requestAnimationFrame(() => {
      const placed: DOMRect[] = [];
      for (const b of pinEls) {
        const lab = b.querySelector('span')!;
        let r = lab.getBoundingClientRect();
        if (placed.some((q) => !(r.right < q.left || r.left > q.right || r.bottom < q.top || r.top > q.bottom))) {
          b.classList.add('below');
          r = lab.getBoundingClientRect();
        }
        // keep labels inside the screen
        const vw = root.clientWidth;
        if (r.left < 14) lab.style.transform = `translateX(${14 - r.left}px)`;
        else if (r.right > vw - 14) lab.style.transform = `translateX(${vw - 14 - r.right}px)`;
        placed.push(lab.getBoundingClientRect());
      }
    });
  };

  const ro = new ResizeObserver(() => draw());
  ro.observe(root);
  draw();

  return {
    close() {
      ro.disconnect();
      root.classList.remove('in');
      setTimeout(() => root.remove(), 200);
    },
  };
}
