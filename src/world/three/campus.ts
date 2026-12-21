import * as THREE from 'three';
import type { Building } from '../mapData';
import { campusName, facesWest } from '../campusArt';
import { Masonry, Wall } from './masonry';
import { hash } from '../mapRenderer';

const limestone = 0xe4d6bb, highlight = 0xf3e4c9, shadow = 0x998778;
const iron = 0x373341, bronze = 0x786453, glass = 0x486774, violet = 0x601b91;

function windowBay(w: Wall, mid: number, width: number, y: number, top: number, modern = true) {
  const seed = hash([w.x, w.z, mid, y].join(','));
  const tile = (modern ? 4 : 1) + (seed < 0.55 ? 0 : seed < 0.84 ? 1 : 2);
  w.panel(mid - width / 2, mid + width / 2, y, top, 0xffffff, 0.09, 0.09, tile);
}

// Street-facing walls in the map are split at property and party lines.
// Span those edges once so an arch or window never restarts halfway along.
export function goddardWall(w: Wall, h: number, b: Building) {
  const { minX, maxX, minY, maxY } = b.b;
  const west = w.dz < -0.99 && w.x < minX + 0.2;
  const south = w.dx < -0.99 && w.z > maxY - 0.3;
  if (west) {
    if (w.z < maxY - 0.2) return;
    w = new Wall(w.face, w.index, minX, maxY, 0, -1, maxY - minY);
  } else if (south) {
    if (w.x < maxX - 0.2) return;
    w = new Wall(w.face, w.index, maxX, maxY, -1, 0, maxX - minX);
  }
  if (w.length < 2) return;
  const bays = west ? 3 : south ? 5 : Math.max(1, Math.round(w.length / 7));
  const unit = w.length / bays;
  for (let i = 0; i < bays; i++) {
    const start = unit * i;
    w.elevation('goddard', 0, h, start, start + unit);
    w.box(start, start + 0.25, h * 0.31, h * 0.83, 0, 0.24, limestone);
    for (const j of [0.27, 0.39, 0.52]) {
      const y = h * (1 - j);
      w.box(start + unit * 0.1, start + unit * 0.9, y - 0.14, y, 0, 0.21, limestone);
    }
    if (i === 0 && west || i === bays - 1 && south) {
      // The dark green corner canopy wraps onto West Fourth Street.
      const l = start + 0.14 * unit, r = start + 0.86 * unit;
      w.panel(l, r, 3.05, 3.74, 0x215545, 1.2, 0.12);
      w.panel(l, r, 2.85, 3.05, 0x143d37, 1.2);
    }
  }
  for (const y of [0.2, 0.30 * h, 0.84 * h, h - 0.44]) {
    w.box(0, w.length, y, y + 0.24, 0, 0.43, limestone);
  }
  w.box(0, w.length, h - 0.2, h + 0.18, -0.3, 0.69, highlight);
}

// The low, glazed stair hall projects toward the park. The upper block sits
// behind it, with exposed glass corners and two receding roof levels.
export function kimmel(mesh: Masonry, b: Building, h: number) {
  const { minX, maxX, minY, maxY } = b.b;
  const block = (inset: number, bottom: number, top: number, rows: number, crown: boolean) => {
    const l = minX + 2.7 + inset, r = maxX - 2.1 - inset;
    const front = minY + 5 + inset, back = maxY - 6 - inset;
    mesh.volume([[l, front], [r, front], [r, back], [l, back]], bottom, top, 0xd6b993, 0x897c70, w => {
      if (w.dx > 0.98 && !crown) {
        w.elevation('kimmel', bottom, top);
        for (const s of [0, w.length * 0.92]) {
          w.box(s, s + 0.15, bottom, top, 0, 0.35, bronze);
        }
        w.box(0, w.length, top - 0.25, top + 0.08, 0, 0.48, limestone);
        // Segmented glass balcony above the stair hall.
        for (let i = 0; i < 10; i++) {
          const x = w.length * (0.27 + i * 0.046), next = x + w.length * 0.046;
          const bow = (s: number) => 2.75 - 0.032 * (s - w.length / 2) ** 2;
          for (const [y, h, color] of [[8, 0.34, bronze], [8.34, 3.6, i % 2 ? 0x73969b : 0x779fa8], [11.94, 0.24, bronze]]) {
            w.face(color, w.at(x, y, bow(x)), w.at(x, y + h, bow(x)), w.at(next, y + h, bow(next)), w.at(next, y, bow(next)));
          }
          w.box(x, x + 0.075, 8.3, 12, bow(x), bow(x) + 0.075, bronze);
        }
        return;
      }
      const bays = Math.round(w.length / 4);
      const bay = w.length / bays, story = (top - bottom) / rows;
      for (let i = 0; i < bays; i++) {
        const curtain = crown || !i || i === bays - 1;
        const mid = (i + 0.5) * bay;
        for (let j = 0; j < rows; j++) {
          const y = bottom + j * story;
          windowBay(w, mid, bay * (curtain ? 1 : 0.69), y + (curtain ? 0 : 0.56), y + story - (curtain ? 0 : 0.6));
          if (!curtain) w.box(mid - bay * 0.36, mid + bay * 0.36, y + 0.42, y + 0.57, 0, 0.22, limestone);
        }
      }
      w.box(0, w.length, top - 0.22, top + 0.05, 0, 0.33, crown ? bronze : limestone);
    });
  };
  mesh.volume(b.poly, 0, 7, 0xc7ac87, shadow, w => {
    if (w.dx > 0.95 && w.length > 20) {
      w.elevation('base', 0, 7);
      for (const s of [0, w.length - 1.15]) w.box(s, s + 1.15, 0, 7, 0, 0.36, limestone);
      w.box(0, w.length, 6.75, 7.14, 0, 0.44, limestone);
      return;
    }
    const count = Math.floor(w.length / 3);
    for (let i = 0; i < count; i++) windowBay(w, (i + 0.5) * w.length / count, w.length / count - 0.3, 0.25, 6.5);
    w.box(0, w.length, 6.6, 7, 0, 0.37, limestone);
  });
  block(0, 7, h - 11, 7, false);
  block(0.9, h - 11, h - 7, 1, true);
  block(2.2, h - 7, h - 3, 1, true);
  mesh.box(minX + 9, maxX - 6, h - 3, h, minY + 15, maxY - 12, 0xc5a886);
  const [x, z] = b.door;
  // Curved blue-green glass canopy and narrow bronze ribs.
  for (let i = 0; i < 16; i++) {
    const a = x - 9 + i * 1.125, c = a + 1.125;
    const y = (u: number) => 6.7 - 0.028 * (u - x) ** 2;
    mesh.face(i % 2 ? 0x55838a : 0x638f94, [a, y(a), z - 2.2], [a, y(a), z + 1], [c, y(c), z + 1], [c, y(c), z - 2.2]);
    mesh.face(iron, [a, y(a), z - 2.2], [c, y(c), z - 2.2], [c, y(c) - 0.17, z - 2.2], [a, y(a) - 0.17, z - 2.2]);
  }
}

export function entrance(mesh: Masonry, b: Building) {
  const [x, z] = b.door;
  // For west-facing walls the edge runs north. For north-facing walls it runs east.
  const west = facesWest(b);
  const w = new Wall(mesh.face, 0, x, z, west ? 0 : 1, west ? -1 : 0, 0);
  const name = campusName(b);
  const silver = name === 'Silver', dorm = name === 'Goddard Hall';
  const n = dorm ? 1 : silver ? 2 : 4;
  const span = n * 1.45;
  w.box(-span - 0.45, span + 0.45, 0, 4.28, 0, 0.55, iron);
  for (let i = -n; i < n; i++) {
    const u = i * 1.45;
    w.panel(u, u + 1.45, 0.05, 3.42, limestone, 0.58);
    w.panel(u + 0.09, u + 1.36, 0.14, 3.31, glass, 0.6);
    w.panel(u + 0.09, u + 1.36, 2.46, 2.54, bronze, 0.61);
    const handle = u + (i % 2 ? 0.23 : 1.14);
    w.box(handle, handle + 0.09, 0.86, 1.69, 0.6, 0.71, 0xe8c18b);
  }
  if (silver) {
    for (const s of [-5, -3.5, 3.5, 5]) {
      w.box(s - 0.38, s + 0.38, 0, 5.9, 0, 0.85, limestone);
      for (const y of [0.1, 5.5]) w.box(s - 0.53, s + 0.53, y, y + 0.42, 0, 1, highlight);
    }
    w.box(-5.7, 5.7, 5.92, 6.6, 0, 1.16, highlight);
  }
  if (dorm) {
    w.panel(-3.3, -2.05, 1.54, 2.28, iron, 0.31);
    for (const s of [-2, 1.55]) w.box(s, s + 0.45, 0, 7.48, 0, 0.54, limestone);
  }
  // Projecting banner reads down the sidewalk even from the walking camera.
  const s = span + 1.1;
  w.box(s, s + 0.09, 6.2, 6.32, 0, 2.4, bronze);
  w.box(s, s + 0.075, 3.95, 6.2, 0.52, 2.32, violet);
  for (const side of [s - 0.015, s + 0.09]) {
    const mark = (a: number, c: number, y: number, top: number) =>
      w.box(side, side + 0.012, y, top, a, c, highlight);
    mark(1.32, 1.51, 4.54, 5.2);
    mark(1.04, 1.79, 5.12, 5.26);
    for (let i = 0; i < 3; i++) mark(1.13 + i * 0.22, 1.3 + i * 0.22, 5.32, 5.72 + i * 0.12);
  }
}

export function nameplate(b: Building) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 64;
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#292738';
  g.fillRect(0, 0, 512, 64);
  g.fillStyle = '#fff0c9';
  g.font = 'bold 37px Georgia, serif';
  g.textAlign = 'center';
  g.fillText(campusName(b).toUpperCase(), 256, 46);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(facesWest(b) ? 4 : 10, 0.78),
    new THREE.MeshBasicMaterial({ map }));
  sign.position.set(b.door[0], 3.89, b.door[1]);
  sign.rotation.y = facesWest(b) ? -Math.PI / 2 : Math.PI;
  sign.translateZ(0.74);
  return sign;
}

// Keep the roof edge and mechanical setbacks readable when the south
// buildings lower between the player and the walking camera.
export function campusRoof(mesh: Masonry, b: Building, top: number) {
  const library = b.id === '248166208';
  const { minX, maxX, minY, maxY } = b.b;
  const l = minX + (library ? 0.5 : 9), r = maxX - (library ? 0.5 : 6);
  const front = minY + (library ? 0.5 : 15), back = maxY - (library ? 0.5 : 12);
  const trim = library ? 0x9d533f : limestone;
  for (const u of [l, r - 0.42]) mesh.box(u, u + 0.42, top, top + 0.72, front, back, trim);
  for (const v of [front, back - 0.42]) mesh.box(l, r, top, top + 0.72, v, v + 0.42, trim);
  for (let u = l + 2; u < r - 3; u += 3) {
    mesh.box(u, u + 0.11, top, top + 0.11, front + 0.5, back - 0.5, 0x716562);
  }
  for (const v of [front + 3, back - 7]) {
    for (let u = l + 2; u < r - 5; u += 6) {
      mesh.box(u, u + 4, top, top + 1.12, v, v + 3.8, 0xafa59a);
      mesh.box(u + 0.4, u + 3.6, top + 1.12, top + 1.2, v + 0.4, v + 3.4, iron);
      for (let j = 1; j < 6; j++) {
        mesh.box(u + 0.54, u + 3.46, top + 1.2, top + 1.26, v + j * 0.5, v + j * 0.5 + 0.14, 0x858384);
      }
    }
  }
}
