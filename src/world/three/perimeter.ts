import type { Building } from '../mapData';
import { hash } from '../mapRenderer';
import type { Masonry, Wall } from './masonry';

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

// The narrow stacks end below a continuous sandstone crown with clerestory windows.
function libraryWall(w: Wall, h: number) {
  const n = Math.max(1, Math.round(w.length / 15));
  const bay = w.length / n, story = (h - 4.4) / 11;
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * bay;
    w.panel(x - 3.2, x + 3.2, 0.25, h - 4, 0x482f37, 0.06);
    for (const offset of [-2.2, 0, 2.2]) {
      for (let j = 0; j < 11; j++) glass(w, x + offset, 1.84, j * story + 0.3, (j + 1) * story, true);
    }
    for (const s of [x - 1.1, x + 1.1]) w.box(s - 0.18, s + 0.18, 0, h - 4, 0, 0.35, 0x995140);
    for (let j = -2; j <= 2; j++) {
      const u = x + j * bay / 5;
      glass(w, u, bay / 6, h - 3.42, h - 1.52, true);
      w.panel(u, u + 0.055, 0, h - 4, 0x854535, 0.03);
    }
  }
  for (let j = 1; j < 12; j++) w.panel(0, w.length, j * story, j * story + 0.05, 0x884936, 0.04);
  w.box(0, w.length, h - 0.34, h, 0, 0.24, 0x924f3b);
}

function judson(w: Wall, h: number) {
  const bays = w.length > 25 ? 7 : 3;
  const step = w.length / (bays + 1);
  for (const y of [0.5, 1.2, 2, h * 0.3, h - 1]) w.panel(0, w.length, y, y + 0.25, clay, 0.07);
  for (let i = 1; i <= bays; i++) {
    const x = step * i;
    arch(w, x, h * 0.34, h * 0.75, 1.2, clay);
    glass(w, x, 2.13, h * 0.35, h * 0.74);
    w.box(x - 1.42, x + 1.42, h * 0.32, h * 0.34, 0, 0.28, stone);
  }
  w.box(0, w.length, h - 0.45, h + 0.04, 0, 0.5, stone);
}

// The west-side prewar apartments and Silver Center both have strong stone
// belt courses. Silver's pale piers separate its tall upper window bays.
function masonryWall(w: Wall, h: number, door: boolean, silver: boolean, gothic: boolean) {
  const bays = Math.floor(w.length / (silver ? 3.45 : 2.9));
  const floors = silver ? 10 : Math.round(h / 3.15);
  const story = (h - 0.6) / floors;
  const upper = (floors - 2) * story;
  for (const y of [0, 2 * story, upper, h - 0.52]) {
    w.panel(0, w.length, y, y + 0.32, 0x876553, 0.04);
    w.panel(0, w.length, y + 0.13, y + 0.39, stone, 0.12, 0.36);
    w.panel(0, w.length, y + 0.39, y + 0.39, stone, 0.36, 0);
  }
  for (let i = 0; i < bays; i++) {
    const x = (i + 0.5) * w.length / bays;
    const entry = door && Math.abs(x - w.length / 2) < 2;
    for (let j = entry ? 1 : 0; j < floors; j++) {
      const y = (j + 0.22) * story, top = (j + 0.85) * story;
      if (gothic && j === floors - 1) arch(w, x, y, top - 0.45, 0.8, stone);
      glass(w, x, silver ? 2.06 : 1.52, y, top, silver);
      if (silver) w.panel(x - 1.15, x + 1.15, top, top + 0.2, 0xbca98e, 0.25);
      w.panel(x - 1.04, x + 1.04, y - 0.12, y, stone, 0.2);
    }
    if (silver && i > 0) {
      const s = i * w.length / bays;
      w.box(s - 0.22, s + 0.22, 0.4, upper, 0, 0.28, stone);
      w.box(s - 0.37, s + 0.37, upper - 0.45, upper, 0, 0.42, stone);
    }
  }
}

export function perimeterWall(w: Wall, b: Building, h: number, hasDoor: boolean): boolean {
  switch (b.id) {
    case '248166208':
      libraryWall(w, h);
      break;
    case '248166298':
      if (w.length > 15) judson(w, h);
      return true;
    case '248166288': // Arched porch between Judson's tower and nave.
      if (w.dx < 0.9 || w.length < 3.7) return true;
      arch(w, w.length / 2, 0, 4, 1.68, clay);
      break;
    case '248166211': case '247858040':
    case '248163465': case '248163466': case '248163467': case '248163468': case '248163469':
      masonryWall(w, h, hasDoor, b.id === '248166211', b.id === '248163467' || b.id === '248163469');
      break;
    default: return false;
  }
  if (hasDoor || b.id === '248166288') {
    const x = w.length / 2;
    w.panel(x - 1.42, x + 1.42, 0, 2.85, 0x342c36, 0.39);
    for (const s of [x - 1.22, x + 0.12]) w.panel(s, s + 1.1, 0.15, 2.6, 0x638391, 0.42);
    w.box(x - 1.8, x + 1.8, 2.85, 3.07, 0, 1.04, stone);
  }
  return true;
}

export function perimeterRoof(mesh: Masonry, b: Building, h: number): boolean {
  const { minX, maxX, minY: north, maxY: south } = b.b;
  if (b.id === '248166298') {
    const x = (minX + maxX) / 2;
    const peak = h + 3.25;
    for (const [l, r, z] of [[minX, maxX, north], [maxX, minX, south]]) {
      mesh.face(0xe2b680, [l, h, z], [x, peak, z], [r, h, z]);
    }
    for (const [edge, a, c] of [[minX, south, north], [maxX, north, south]]) {
      mesh.face(0xa5533d, [edge, h, a], [x, peak, a], [x, peak, c], [edge, h, c]);
    }
    return true;
  }
  // The campanile shares a footprint with the former Judson Hall. Across
  // the park, One University Place encloses its water tank in a similar tower.
  const church = b.id === '248166257';
  if (!church && b.id !== '247858040') return b.id === '248166288';
  const x = minX + (church ? 0.45 : 6), z = church ? north + 0.2 : south - 13;
  const size = church ? 6 : 8;
  const top = h + (church ? 10 : 8);
  mesh.volume([[x, z], [x + size, z], [x + size, z + size], [x, z + size]], h, top,
    church ? 0xd5a373 : 0x925541, 0x69504d, w => {
      for (const y of [h + 0.3, top - 4.5, top - 0.52]) w.box(0, size, y, y + 0.42, 0, 0.35, stone);
      for (let i = 1; i <= 3; i++) arch(w, size * i / 4, top - 4, top - 1.7, size * 0.09, stone);
      for (const i of [1, 2]) glass(w, size * i / 3, 1.25, h + 1, top - 5);
    });
  return true;
}
