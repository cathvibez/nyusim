import type { Poly } from '../geometry';
import { HOUSE_BRICK, WING_BRICK } from '../northSide';
import type { Masonry, Wall } from './masonry';

const limestone = 0xffebc9, shadow = 0xad8d76, iron = 0x34303b;
const doors = [0x253e3d, 0x5e302b, 0x35303a];

// Break up the rows of lights at dusk without flicker or per-frame updates.
function glazing(bay: number, floor: number, seed: number) {
  const n = Math.sin(bay * 21.8 + floor * 37.7 + seed * 3.1) * 43758.5;
  const light = n - Math.floor(n);
  return light < 0.42 ? 1 : light < 0.75 ? 2 : 3;
}

// A raised entrance, two pale columns, stone steps and iron railings. Keep
// the steps shallow so the sidewalk is still clear on the playable map.
function portico({ panel, box, at, face }: Wall, mid: number, door: number) {
  const left = mid - 1.13, right = mid + 1.13;
  panel(left, right, 0, 4.72, shadow, 0.1);
  panel(mid - 0.78, mid + 0.78, 1, 4.37, iron, 0.13);
  for (const s of [mid - 0.67, mid + 0.04]) panel(s, s + 0.63, 1, 3.77, door, 0.16);
  panel(mid - 0.63, mid + 0.63, 3.84, 4.27, 0x93a3a5, 0.16);
  for (const s of [mid - 0.54, mid + 0.15]) {
    for (const y of [1.27, 2.48]) panel(s, s + 0.4, y, y + 0.97, 0x251f29, 0.18);
  }
  panel(mid - 0.14, mid + 0.14, 2.25, 2.42, 0xf3bd71, 0.2);
  for (const s of [left, right - 0.28]) {
    box(s, s + 0.28, 1, 4.47, 0.52, 0.84, limestone);
    box(s - 0.07, s + 0.35, 4.27, 4.52, 0.44, 0.91, limestone);
    const rail = s + 0.14;
    face(iron, at(rail, 1.95, 0.79), at(rail, 2.04, 0.79), at(rail, 1.03, 1.95), at(rail, 0.94, 1.95));
    box(rail - 0.06, rail + 0.06, 0, 1.07, 1.85, 1.97, iron);
  }
  box(left - 0.17, right + 0.17, 4.5, 4.92, 0, 1.03, limestone);
  for (let step = 0; step < 5; step++) {
    const h = step / 5, out = 2 - step * 0.27;
    panel(left, right, h, h + 0.2, shadow, out);
    panel(left, right, h + 0.2, h + 0.2, limestone, out, step === 4 ? 0 : out - 0.27);
  }
}

/** Three bays per house, with small attic lights set directly
 * into the continuous Greek Revival frieze. Coordinates run from east to west. */
export function townhouses(wall: Wall, h: number, count: number, firstBrick = HOUSE_BRICK[0]) {
  const { length, panel, box } = wall;
  const unit = length / count;
  const attic = h - 2.13;
  for (let i = 0; i < count; i++) {
    const start = unit * i, end = start + unit;
    const brick = i ? HOUSE_BRICK[i % HOUSE_BRICK.length] : firstBrick;
    const entrance = i % 2 === 0 ? 2 : 0;
    wall.elevation(entrance ? 'row' : 'mews', 0, h, start, end);
    portico(wall, start + unit * (entrance + 0.5) / 3, doors[i % doors.length]);
    // Project the pale lintels just far enough to cast a thin shadow.
    for (let col = 0; col < 3; col++) {
      const x = start + unit * (col + 0.5) / 3;
      for (const j of [0, 1, 2]) {
        if (j === 2 && col === entrance) continue;
        const y = h * (1 - (39 + j * 51) / 225);
        box(x - unit * 0.11, x + unit * 0.11, y, y + 0.17, 0, 0.2, limestone);
      }
    }
    const left = start + (entrance ? 0.25 : unit / 3 + 0.18);
    const right = end - (entrance ? unit / 3 + 0.18 : 0.25);
    panel(left, right, 1.24, 1.35, iron, 0.49);
    panel(left, right, 2.03, 2.13, iron, 0.49);
    for (let s = left; s < right; s += 0.29) panel(s, s + 0.07, 1.3, 2.06, iron, 0.49);

    // Paired chimneys rise above the party walls.
    const chimney = start + 0.7;
    box(chimney - 0.48, chimney + 0.48, h - 0.1, h + 1.64, -4.8, -3.4, brick);
    box(chimney - 0.57, chimney + 0.57, h + 1.57, h + 1.81, -4.9, -3.3, shadow);
  }
  panel(0, length, attic - 0.25, attic, shadow, 0.15);
  box(0, length, attic - 0.1, attic + 0.13, 0, 0.31, limestone);
  panel(0, length, h - 0.59, h - 0.29, shadow, 0.18);
  box(0, length, h - 0.32, h + 0.08, -0.31, 0.52, limestone);
}

/** The low, red-brick wing on the park side of Two Fifth. */
export function parkWing(wall: Wall, h: number) {
  const { length, panel, box } = wall;
  const bays = Math.round(length / 3.05), unit = length / bays;
  for (let i = 0; i < bays; i++) {
    const mid = (i + 0.5) * unit;
    if (i % 3 === 0) panel(i * unit, Math.min(length, (i + 3) * unit), 0, h, WING_BRICK, 0.02, 0.02, 7);
    for (let j = 0; j < 4; j++) {
      const y = 0.56 + j * (h - 0.68) / 4;
      if (i % 4 === 1 && !j) {
        panel(mid - 0.86, mid + 0.86, 0, 2.6, iron, 0.08);
        box(mid - 1.1, mid + 1.1, 2.6, 2.87, 0, 0.58, limestone);
      } else {
        panel(mid - 0.82, mid + 0.82, y, y + 1.98, 0xffffff, 0.08, 0.08, glazing(i, j, wall.x));
        panel(mid - 0.91, mid + 0.91, y - 0.12, y, limestone, 0.15);
        panel(mid - 0.91, mid + 0.91, y + 1.98, y + 2.17, limestone, 0.15);
      }
    }
  }
  panel(0, length, h - 0.9, h - 0.25, 0x623f36, 0.08);
  box(0, length, h - 0.39, h + 0.12, -0.27, 0.36, limestone);
}

/** Two Fifth Avenue's white-brick slab has long banks of picture windows
 * and projecting stacks of balconies at its park-facing corners. */
export function twoFifth(mesh: Masonry, upper: Poly, bottom: number, height: number) {
  const floors = 11, story = (height - bottom) / floors;
  mesh.volume(upper, bottom, height, 0xe5ddca, 0x968a81, ({ panel, box, length, index, dx }) => {
    const bays = Math.floor(length / 2.9);
    if (!bays) return;
    const bay = length / bays;
    for (let col = 0; col < bays; col++) {
      const s = col * bay;
      const balcony = dx < -0.85 && length > 8 && (col === 0 || col === bays - 1);
      if (balcony) panel(s, s + bay, bottom, height, 0x776860, 0.02);
      for (let f = 0; f < floors; f++) {
        const y = bottom + story * f;
        const tile = 3 + glazing(col, f, index);
        const margin = balcony ? 0.12 : 0.37;
        panel(s + margin, s + bay - margin, y + story * 0.23, y + story * 0.86, 0xf2f2f0, 0.06, 0.06, tile);
        panel(s + margin - 0.08, s + bay - margin + 0.08, y + story * 0.18, y + story * 0.23, 0xc7b7a4, 0.14);
        if (balcony) {
          box(s - 0.07, s + bay + 0.07, y, y + 0.17, -0.04, 1.42, 0xf5e8d6);
          panel(s, s + bay, y + 0.16, y + 0.56, 0xf4eadb, 1.39);
          panel(s, s + bay, y + 0.63, y + 0.71, iron, 1.39);
          for (const p of [s, s + bay * 0.5, s + bay - 0.08]) panel(p, p + 0.08, y + 0.16, y + 0.66, iron, 1.4);
        }
      }
    }
    panel(0, length, height - 0.22, height + 0.17, limestone, 0.18);
  });
}

/** One Fifth, on the east side of the avenue just beyond Washington Mews.
 * Stepped terraces, chamfered corners, shadow stripes and a single lantern.
 * Like the rest of the park, tall stories are compressed for the camera. */
export function oneFifth(mesh: Masonry, x: number, z: number) {
  let base = 0;
  function tier(w: number, depth: number, h: number, floors: number, corner: number) {
    const l = x - w / 2, r = x + w / 2, b = z - depth / 2, f = z + depth / 2;
    const ring: Poly = [[l + corner, b], [r - corner, b], [r, b + corner], [r, f - corner],
      [r - corner, f], [l + corner, f], [l, f - corner], [l, b + corner]];
    mesh.volume(ring, base, h, 0xaa886a, 0x806656, ({ panel, length, index }) => {
      if (length < 2.5) return;
      const n = Math.max(1, Math.round(length / 2.13)), bay = length / n;
      const story = (h - base) / floors;
      for (let i = 0; i < n; i++) {
        const s = i * bay;
        panel(s, s + bay * 0.28, base, h, 0xd4b997, 0.11);
        if (i % 3 === 0) panel(s, s + bay * 0.11, base, h + 0.34, 0xefca99, 0.16);
        panel(s + bay * 0.28, s + bay * 0.42, base, h, 0x775340, 0.05);
        panel(s + bay * 0.42, s + bay * 0.89, base, h, 0x90644d, 0.03);
        for (let j = 0; j < floors; j++) {
          const y = base + j * story;
          const tile = 3 + glazing(i, j, index + base);
          panel(s + bay * 0.43, s + bay * 0.87, y + 0.22, y + story * 0.82, 0xe6cfb9, 0.09, 0.09, tile);
        }
      }
      panel(0, length, h - 0.15, h + 0.12, 0xf4d3a0, 0.2);
    });
    base = h;
  }
  tier(31, 36, 27, 15, 1.7);
  tier(25, 30, 31, 2, 2.2);
  tier(21, 26, 33, 1, 2.2);
  tier(17, 19, 39, 3, 1.6);
  tier(12, 13, 41, 1, 1.5);
  tier(8, 9, 47, 3, 1.1);
  const cap: Poly = [[x - 4, z - 4.5], [x + 4, z - 4.5], [x + 4, z + 4.5], [x - 4, z + 4.5]];
  cap.forEach(([a, b], i) => {
    const [c, d] = cap[(i + 1) % cap.length];
    mesh.face(0x50746a, [a, base, b], [x, base + 2.3, z], [c, base, d]);
  });
}

// Lower brick apartment houses behind the landmark buildings.
const brick = [0x915244, 0xb57152, 0xcca981, 0xad795d, 0xd6bf9b, 0x83534a];
export function villageBlock(mesh: Masonry, x: number, z: number, w: number, h: number) {
  const color = brick[Math.abs(Math.floor(x * 7 + z * 11)) % brick.length];
  const floors = Math.round(h / 3);
  mesh.volume([[x, z - 28], [x + w, z - 28], [x + w, z], [x, z]], 0, h, color, 0x70665f, wall => {
    if (wall.dx > 0.9 && z < 0) return;
    const n = Math.floor(wall.length / 3.4);
    wall.panel(0, wall.length, h - 0.64, h - 0.18, 0x744f43, 0.07);
    wall.panel(0, wall.length, h - 0.24, h + 0.07, 0xf1d7b3, 0.24);
    for (let col = 0; col < n; col++) {
      const s = wall.length * (col + 0.5) / n;
      for (let f = 0; f < floors; f++) {
        const y = (f + 0.2) * h / floors;
        const tile = glazing(col, f, x + z);
        wall.panel(s - 0.82, s + 0.82, y, y + 1.8, 0xffffff, 0.08, 0.08, tile);
      }
    }
  });
  mesh.box(x + 3, x + 8, h, h + 1.8, z - 10, z - 5, color);
}
