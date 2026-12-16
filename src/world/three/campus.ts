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

// Goddard’s broad round heads sit below a much smaller arcaded attic.
function arch(w: Wall, x: number, y: number, r: number) {
  const point = (i: number, radius: number) =>
    w.at(x - Math.cos(i * Math.PI / 12) * radius, y + Math.sin(i * Math.PI / 12) * radius, 0.16);
  for (let i = 0; i < 12; i++) {
    w.face(i < 3 || i >= 9 ? 0x404454 : 0x4a5361, w.at(x, y, 0.16), point(i, r), point(i + 1, r));
    w.face(i % 2 ? highlight : limestone, point(i, r), point(i, r + 0.21),
      point(i + 1, r + 0.21), point(i + 1, r));
  }
}

// Each street elevation spans several almost-collinear map edges. Lay out
// the bays across the entire street front, keeping the footprint unchanged.
export function goddardWall(w: Wall, h: number, b: Building) {
  const { minX, maxX, minY, maxY } = b.b;
  if (w.dz < -0.99 && w.x < minX + 0.2) {
    if (w.z < maxY - 0.2) return;
    dormBays(new Wall(w.face, w.index, minX, maxY, 0, -1, maxY - minY), h, 3, true);
  } else if (w.dx < -0.99 && w.z > maxY - 0.3) {
    if (w.x < maxX - 0.2) return;
    dormBays(new Wall(w.face, w.index, maxX, maxY, -1, 0, maxX - minX), h, 5, false);
  } else {
    dormBays(w, h, Math.max(1, Math.round(w.length / 6.5)), false);
  }
}

function dormBays(w: Wall, h: number, n: number, west: boolean) {
  const span = w.length / n;
  const cornice = h - 3.5;
  const radius = Math.min(4.26, span * 0.39);
  const spring = cornice - radius - 0.5;
  for (let i = 0; i < n; i++) {
    const l = i * span, r = l + span, x = (l + r) / 2;
    w.panel(l, r, 0, h, 0xe8cca3, 0.02, 0.02, 7);
    if (span < 3) continue;
    w.panel(x - radius, x + radius, 0.22, 7.32, iron, 0.055);
    for (let j = 1; j <= 5; j++) {
      const y = j * 1.28;
      w.panel(l, x - radius, y, y + 0.15, shadow, 0.14);
      w.panel(x + radius, r, y, y + 0.15, shadow, 0.14);
    }
    if (west && i === 0) {
      w.panel(x - radius, x + radius, 3.28, 4.21, 0x234b40, 1.23, 0.15);
      w.panel(x - radius, x + radius, 3.06, 3.28, 0x183c35, 1.23);
    }
    for (let j = -1; j <= 1; j++) {
      const u = x + j * radius * 2 / 3;
      windowBay(w, u, radius * 0.62, 0.36, 3.91);
      windowBay(w, u, radius * 0.62, 4.56, 7.15);
      for (let k = 0; k < 3; k++) {
        const y = 7.95 + k * (spring - 7.95) / 3;
        windowBay(w, u, radius * 0.62, y + 0.25, y + (spring - 7.95) / 3);
      }
      const attic = Math.min(0.86, radius * 0.26);
      arch(w, u, h - 1.94, attic);
      w.panel(u - attic, u + attic, cornice + 0.55, h - 1.94, iron, 0.12);
      w.panel(u - attic * 0.78, u + attic * 0.78, cornice + 0.68, h - 1.94, glass, 0.13);
    }
    arch(w, x, spring, radius);
    if (west) {
      if (i > 0) {
        // Round stone medallions in the spandrels between the big arches.
        const y = cornice - 1.6;
        for (const r of [0.71, 0.56, 0.42]) {
          const out = 0.31 - 0.1 * r;
          const edge = (k: number) => w.at(l - r * Math.cos(k * Math.PI / 6), y + r * Math.sin(k * Math.PI / 6), out);
          for (let k = 0; k < 12; k++) {
            w.face(r > 0.6 ? shadow : r > 0.5 ? highlight : limestone, w.at(l, y, out), edge(k), edge(k + 1));
          }
        }
      }
      // Pale stone imposts and the narrow bands between the three sashes.
      for (const s of [x - radius, x + radius]) {
        w.box(s - 0.23, s + 0.23, 7.9, spring, 0, 0.24, limestone);
        w.box(s - 0.47, s + 0.47, spring - 0.32, spring + 0.04, 0, 0.4, highlight);
      }
      for (let j = 1; j <= 2; j++) {
        const y = 7.95 + j * (spring - 7.95) / 3;
        w.box(x - radius, x + radius, y - 0.16, y + 0.25, 0, 0.22, limestone);
      }
    }
    for (const sign of [-1, 1]) {
      const u = x + sign * radius / 3;
      w.panel(u - 0.12, u + 0.12, spring, spring + radius * 0.94, bronze, 0.18);
    }
    w.box(l, l + 0.4, 7.8, spring, 0, 0.23, limestone);
    w.box(l, l + 0.66, spring - 0.29, spring + 0.09, 0, 0.37, highlight);
  }
  for (const y of [0.12, 7.46, cornice, h - 0.68]) {
    w.box(0, w.length, y, y + 0.27, 0, 0.34, shadow);
    w.box(0, w.length, y + 0.27, y + 0.46, 0, 0.49, highlight);
  }
  for (let s = 0.2; s < w.length - 0.25; s += 0.58) w.box(s, s + 0.22, h - 1, h - 0.66, 0, 0.35, bronze);
}

// The low, glazed stair hall projects toward the park. The upper block sits
// behind it, with exposed glass corners and two receding roof levels.
export function kimmel(mesh: Masonry, b: Building, h: number) {
  const { minX, maxX, minY, maxY } = b.b;
  const block = (inset: number, bottom: number, top: number, rows: number, crown: boolean) => {
    const l = minX + 2.7 + inset, r = maxX - 2.1 - inset;
    const front = minY + 5 + inset, back = maxY - 6 - inset;
    mesh.volume([[l, front], [r, front], [r, back], [l, back]], bottom, top, 0xd6b993, 0x897c70, w => {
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
