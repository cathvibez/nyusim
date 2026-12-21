import type { Building } from '../mapData';
import { hash } from '../mapRenderer';
import { elevation } from '../squareArt';
import { type Masonry, Wall } from './masonry';

const stone = 0xe7cfab, clay = 0xb5734f;

// A recessed opening and a narrow ring of voussoirs, in wall coordinates.
function arch(w: Wall, x: number, y: number, spring: number, r: number, trim: number) {
  const dark = 0x393542;
  const point = (i: number, radius: number) =>
    w.at(x - radius * Math.cos(i * Math.PI / 8), spring + radius * Math.sin(i * Math.PI / 8), 0.1);
  w.panel(x - r, x + r, y, spring, dark, 0.1);
  for (let i = 0; i < 8; i++) {
    w.face(dark, w.at(x, spring, 0.1), point(i, r), point(i + 1, r));
    w.face(trim, point(i, r), point(i, r + 0.16), point(i + 1, r + 0.16), point(i + 1, r));
  }
  for (const s of [x - r - 0.16, x + r]) w.panel(s, s + 0.16, y, spring, trim, 0.1);
}

function glass(w: Wall, x: number, width: number, y: number, top: number, modern = false) {
  const light = hash(`${Math.round(x * 10)}:${Math.round(y * 10)}:${w.x}:${w.z}`);
  const tile = (modern ? 4 : 1) + (light < 0.45 ? 0 : light < 0.78 ? 1 : 2);
  w.panel(x - width / 2, x + width / 2, y, top, 0xffffff, 0.14, 0.14, tile);
}

function libraryWall(w: Wall, b: Building, h: number) {
  const { minX, maxX, minY } = b.b;
  if (w.dx > 0.98 && w.z < minY + 0.35) {
    if (w.x > minX + 0.4) return;
    // Set the whole facade in front of both halves of the survey line.
    w = new Wall(w.face, w.index, minX, minY - 0.02, 1, 0, maxX - minX);
  }
  if (w.length < 1) return;
  const n = Math.max(1, Math.round(w.length / 5.7));
  const bay = w.length / n;
  if (w.dx > 0.98 || w.dx < -0.98) w.elevation('bobst', 0, h);
  else {
    // Broad, nearly solid side walls. In the photographs it is the cut
    // of the stone rather than an all-over grid of windows that catches sun.
    for (let i = 0; i < n; i++) {
      const x = i * bay;
      for (let j = 0; j < 3; j++) {
        w.panel(x + j * bay / 3, x + (j + 1) * bay / 3, 0, h,
          [0xaa5146, 0x9f493c, 0xb25f50][(i + j) % 3], 0.025);
      }
      w.panel(x + 0.16 * bay, x + 0.84 * bay, h - 3.5, h - 1.7, 0xffffff, 0.09, 0.09, 4 + i % 3);
      if (i === 0 || i === n - 1) {
        w.panel(x + bay * 0.33, x + bay * 0.67, 0, h - 4.5, 0x582d32, 0.08);
        for (let j = 0; j < 10; j++) {
          const y = j * (h - 4.6) / 10;
          w.panel(x + bay * 0.36, x + bay * 0.64, y, y + 3.3, 0xffffff, 0.11, 0.11, 4 + j % 3);
        }
      }
    }
  }
  for (let i = 0; i <= n; i++) {
    const x = i * bay;
    w.box(x - 0.3, x + 0.3, 0, h, 0, 0.39, 0xac5445);
    w.panel(x + 0.3, x + 0.57, 0, h, 0x804034, 0.39, 0.06);
  }
  w.box(0, w.length, h * 0.147, h * 0.165, 0, 0.25, 0x9a443a);
  w.box(0, w.length, h - 0.44, h + 0.08, 0, 0.33, 0x994634);
  if (w.dx > 0.98) {
    for (const x of [2, 4, 6, 8]) {
      const mid = x * bay;
      w.box(mid - 0.6, mid + 0.6, 0, 0.85, 0.44, 1.5, 0x965044);
      w.box(mid - 0.45, mid + 0.45, 0.85, 2.35, 0.55, 1.4, 0x3c663e);
      w.box(mid - 0.29, mid + 0.29, 2.35, 3.1, 0.68, 1.28, 0x50794a);
    }
  }
}

function silver(w: Wall, b: Building, h: number) {
  const { minX, minY, maxY } = b.b;
  const front = w.dz < -0.99 && w.x < minX + 0.5;
  if (front) {
    if (w.z < maxY - 0.2) return;
    w = new Wall(w.face, w.index, minX, maxY, 0, -1, maxY - minY);
  }
  if (w.length < 3.5) return;
  const n = front ? 9 : Math.max(1, Math.round(w.length / 5.9));
  const bay = w.length / n;
  w.elevation(front ? 'silver' : 'terrace', 0, h, 0, w.length, 0.07);
  for (const y of [h * 0.12, h * 0.21, h * 0.72, h * 0.885]) {
    w.box(0, w.length, y, y + 0.34, -0.05, 0.47, 0xe2d7c5);
    w.panel(0, w.length, y - 0.19, y, 0x998471, 0.12);
  }
  if (front) {
    for (let i = 1; i < n; i++) {
      for (const dx of [-0.38, 0.38]) {
        const s = i * bay + dx;
        w.box(s - 0.24, s + 0.24, h * 0.729, h * 0.884, 0, 0.37, 0xe2d7c6);
        for (const y of [h * 0.73, h * 0.87]) w.box(s - 0.36, s + 0.36, y, y + 0.57, 0, 0.59, stone);
      }
    }
    for (const x of [0, w.length - 2 * bay]) {
      const mid = x + bay, end = x + 2 * bay;
      w.face(0xccbfac, w.at(x, h, 0.32), w.at(mid, h + 2.8, 0.32), w.at(end, h, 0.32));
      for (const [l, r, y, top] of [[x, mid, h, h + 2.8], [mid, end, h + 2.8, h]]) {
        w.face(0x417e6e, w.at(l, y, 0.6), w.at(l, y + 0.48, 0.6), w.at(r, top + 0.48, 0.6), w.at(r, top, 0.6));
      }
      w.box(mid - 0.05, mid + 0.05, h + 2.5, h + 6, 0, 0.2, 0x54525c);
      w.panel(mid, mid + 1.5, h + 4.92, h + 6, 0x61218a, 0.18);
    }
  }
  w.box(0, w.length, h - 0.7, h + 0.08, -0.2, 0.7, 0x4c8374);
}

export function perimeterWall(w: Wall, b: Building, h: number, hasDoor: boolean): boolean {
  const key = elevation(b.id);
  if (key === 'bobst') { libraryWall(w, b, h); return true; }
  if (key === 'silver') { silver(w, b, h); return true; }
  if (b.id === '248166288') {
    if (w.dx > 0.9 && w.length > 3.7) arch(w, w.length / 2, 0, 4, 1.68, clay);
    return true;
  }
  if (!key && b.id !== '247858040') return false;
  if (w.length < 3.3) return true;
  const panel = key ?? 'west';
  const historic = panel === 'lipton' || panel === 'west';
  const count = Math.max(1, Math.round(w.length / (panel === 'judson' ? 21 : historic ? 26 : 34)));
  for (let j = 0; j < count; j++) {
    w.elevation(panel === 'tower' ? 'mews' : panel, 0, h, j * w.length / count, (j + 1) * w.length / count);
  }
  if (historic) {
    const n = Math.max(1, Math.round(w.length / 5.4));
    for (let j = 0; j <= n; j++) {
      const x = w.length * j / n;
      w.box(x - 0.19, x + 0.19, h * 0.74, h + 0.43, 0, 0.33, 0xb66f54);
      w.box(x - 0.25, x + 0.25, h + 0.42, h + 0.67, 0, 0.36, stone);
    }
    for (const y of [h * 0.09, h * 0.75]) w.box(0, w.length, y, y + 0.23, 0, 0.35, stone);
  }
  if (panel === 'judson') {
    for (let i = 0; i <= 5; i++) {
      const mid = w.length * i / 5;
      w.box(mid - 0.17, mid + 0.17, h * 0.31, h * 0.82, 0, 0.26, 0xe3b481);
    }
    w.box(0, w.length, h * 0.31, h * 0.33, 0, 0.45, 0xce9e6e);
  }
  w.box(0, w.length, h - 0.23, h + 0.05, 0, 0.41, historic ? 0xa76c55 : stone);
  if (hasDoor && panel !== 'judson') {
    const x = w.length / 2;
    w.panel(x - 1.42, x + 1.42, 0, 2.85, 0x342c36, 0.39);
    for (const s of [x - 1.22, x + 0.12]) w.panel(s, s + 1.1, 0.15, 2.6, 0x59707a, 0.42);
    w.box(x - 1.8, x + 1.8, 2.85, 3.07, 0, 1.04, stone);
  }
  return true;
}

export function perimeterRoof(mesh: Masonry, b: Building, h: number): boolean {
  const { minX, maxX, minY: north, maxY: south } = b.b;
  if (b.id === '248166211') {
    mesh.box(minX + 8, minX + 17, h, h + 3.2, north + 18, south - 18, 0x625f60);
    for (let z = north + 18; z < south - 18; z += 1.4) {
      mesh.box(minX + 7.87, minX + 8.1, h, h + 3.4, z, z + 0.12, 0x969895);
    }
    return true;
  }
  if (b.id === '248166298') {
    const x = (minX + maxX) / 2;
    const peak = h + 3.25;
    for (const [l, r, z] of [[minX, maxX, north], [maxX, minX, south]]) {
      mesh.face(0xe2b680, [l, h, z], [x, peak, z], [r, h, z]);
    }
    for (const [edge, a, c] of [[minX, south, north], [maxX, north, south]]) {
      mesh.face(0xa5533d, [edge, h, a], [x, peak, a], [x, peak, c], [edge, h, c]);
    }
    const gable = new Wall(mesh.face, 0, minX, north - 0.2, 1, 0, maxX - minX);
    const mid = gable.length / 2;
    for (const [dx, r] of [[0, 1.22], [-4.5, 0.5], [4.5, 0.5]]) {
      for (const k of [1, 0.72, 0.55]) {
        const point = (t: number) => gable.at(mid + dx + r * k * Math.cos(t), h + (dx ? 0.8 : 1.37) + r * k * Math.sin(t), 0.45 - k * 0.15);
        for (let i = 0; i < 18; i++) {
          gable.face(k === 1 ? 0xe6ceaa : k > 0.6 ? 0x905f43 : 0xffedd1,
            gable.at(mid + dx, h + (dx ? 0.8 : 1.37), 0.45 - k * 0.15), point((i + 1) * Math.PI / 9), point(i * Math.PI / 9));
        }
      }
    }
    mesh.box(x - 0.09, x + 0.09, peak, peak + 2.51, north, north + 0.19, 0x567460);
    mesh.box(x - 0.79, x + 0.79, peak + 1.5, peak + 1.7, north, north + 0.19, 0x567460);
    return true;
  }
  // The campanile shares a footprint with the former Judson Hall. Across
  // the park, One University Place encloses its water tank in a similar tower.
  const church = b.id === '248166257';
  if (!church && b.id !== '247858040') return b.id === '248166288';
  const x = minX + (church ? 0.45 : 6), z = church ? north + 0.2 : south - 13;
  const size = church ? 6 : 8;
  const top = h + (church ? 13 : 8);
  mesh.volume([[x, z], [x + size, z], [x + size, z + size], [x, z + size]], h, top,
    church ? 0xd5a373 : 0x925541, 0x69504d, w => {
      for (const y of [h + 0.3, top - 4.5, top - 0.52]) w.box(0, size, y, y + 0.42, 0, 0.35, stone);
      for (let i = 1; i <= 3; i++) arch(w, size * i / 4, top - 4, top - 1.7, size * 0.09, stone);
      for (const i of [1, 2]) glass(w, size * i / 3, 1.25, h + 1, top - 5);
    });
  return true;
}
