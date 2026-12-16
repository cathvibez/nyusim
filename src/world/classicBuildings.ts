import type Phaser from 'phaser';
import { COLORS, S } from '../config';
import type { Pt } from './geometry';
import type { Building } from './mapData';
import { houseCount, northBrick, TWO_FIFTH, twoFifthUpper } from './northSide';

type Graphics = Phaser.GameObjects.Graphics;
const iron = COLORS.outline, sill = 0xf6e2be, trim = 0xc6a589;
const panes = [0x384051, 0x556779, 0x425367, 0x6e8187];

/** Draw the recognizable south elevations at Classic's much smaller scale.
 * Keep details square to the screen but follow the slope of the actual street. */
export function classicFacade(g: Graphics, b: Building, a: Pt, c: Pt, H: number) {
  const width = a[0] - c[0];
  if (width < 3 * S || Math.abs(a[1] - c[1]) > width * 0.1) return false;
  const bottom = (x: number) => Math.round(c[1] + (a[1] - c[1]) * x / width);
  const rect = (color: number, x: number, y: number, w: number, h: number) =>
    g.fillStyle(color).fillRect(Math.round(c[0] + x), bottom(x + w / 2) - Math.round(y + h), Math.round(w), Math.round(h));
  const streetFront = (a[1] + c[1]) / 2 >= (b.b.maxY - 1) * S;
  const houses = streetFront ? houseCount(b.id, width / S) : 0;
  if (houses) {
    const unit = width / houses;
    for (let i = 0; i < houses; i++) {
      const start = i * unit, door = (houses - i) % 2 ? 0 : 2;
      rect(northBrick(b.id, houses - i - 1)!, start, 1, unit, H - 1);
      rect(0x6c3f38, start, 0, 2, H);
      rect(trim, start, 0, unit, 5);
      rect(sill, start, H - 11, unit, 12);
      rect(0x8b6956, start, H - 4, unit, 2);
      rect(0x673c38, start, H - 13, unit, 2);
      for (let col = 0; col < 3; col++) {
        const mid = start + (col + 0.5) * unit / 3;
        rect(iron, mid - 5, H - 10, 10, 5);
        for (let j = 0; j < 3; j++) {
          const y = 6 + j * (H - 19) / 3;
          if (j === 0 && col === door) {
            rect(iron, mid - 10, 0, 20, 17);
            rect(0x5e3931, mid - 6, 3, 12, 10);
            rect(0x90a3a2, mid - 6, 14, 12, 2);
            for (const s of [mid - 11, mid + 8]) rect(sill, s, 0, 3, 17);
            rect(sill, mid - 13, 17, 26, 3);
            for (let n = 0; n < 3; n++) rect(trim, mid - 11 - n, -n * 3, 22 + n * 2, 2);
            continue;
          }
          rect(iron, mid - 7, y, 14, 10);
          rect(panes[(i + col + j * 3) % 4], mid - 6, y + 1, 12, 8);
          rect(trim, mid - 1, y, 2, 10);
          rect(sill, mid - 9, y + 10, 18, 2);
          rect(trim, mid - 8, y - 1, 16, 1);
          if (j === 0) {
            rect(iron, mid - 13, y + 2, 26, 2);
            for (let n = -12; n <= 12; n += 4) rect(iron, mid + n, y - 2, 1, 5);
          }
        }
      }
    }
    return true;
  }

  if (b.id === TWO_FIFTH) {
    const bays = Math.round(width / (3 * S));
    for (let i = 0; i < bays; i++) {
      const x = width * (i + 0.5) / bays;
      for (let j = 0; j < 4; j++) {
        const y = j * (H - 5) / 4;
        if (streetFront && !j && (bays - i - 1) % 4 === 1) {
          rect(iron, x - 10, 0, 20, 14);
          rect(sill, x - 13, 13, 26, 3);
          continue;
        }
        rect(iron, x - 8, y + 2, 16, 9);
        rect(panes[(i + j) % 4], x - 7, y + 3, 14, 7);
        rect(trim, x - 1, y + 2, 2, 9);
        rect(sill, x - 10, y + 11, 20, 2);
      }
    }
    rect(sill, 0, H - 4, width, 5);
    return true;
  }

  if (b.id === '248166266') {
    const bays = Math.max(1, Math.round(width / (7 * S)));
    for (let i = 0; i < bays; i++) {
      const x = width * (i + 0.5) / bays;
      const r = Math.floor(width / bays * 0.34);
      g.fillStyle(iron).fillCircle(c[0] + x, bottom(x) - H * 0.57, r);
      rect(iron, x - r, 2, r * 2, H * 0.57);
      for (let j = -1; j <= 1; j++) {
        const u = x + j * r * 0.66;
        for (let k = 0; k < 4; k++) rect(panes[(k + i) % 4], u - r * 0.28, k * H * 0.14 + 3, r * 0.56, H * 0.14 - 3);
        rect(iron, u - 4, H - 13, 8, 8);
      }
    }
    rect(sill, 0, H - 4, width, 4);
    return true;
  }

  if (b.id === '248166208') { // Bobst Library
    const groups = Math.round(width / (15 * S));
    for (let i = 0; i < groups; i++) {
      const x = width * (i + 0.5) / groups;
      for (const s of [-25, 0, 25]) {
        rect(iron, x + s - 10, 1, 20, H - 3);
        for (let j = 0; j < 6; j++) rect(panes[(i + j) % 4], x + s - 8, j * H / 6 + 3, 16, H / 6 - 5);
      }
    }
    return true;
  }

  const silver = b.id === '248166211';
  if (!silver && b.id !== '155075464') return false;
  const bays = Math.round(width / (3.3 * S));
  const bay = width / bays, story = H / 8;
  for (let i = 0; i < bays; i++) {
    const x = (i + 0.5) * bay;
    for (let j = 0; j < 8; j++) {
      const glass = !silver && (!i || i === bays - 1 || j >= 6 || !j);
      const w = glass ? bay : bay * 0.55;
      rect(iron, x - w / 2, j * story + 1, w, story - 2);
      rect(panes[(j * 3 + i) % 4], x - w / 2 + 2, j * story + 2, w - 4, story - 4);
      rect(trim, x - 1, j * story, 2, story);
    }
    if (silver && i) rect(sill, i * bay - 3, 3, 6, story * 6);
    for (const j of [0, 6, 8]) rect(sill, i * bay, Math.max(0, story * j - 3), bay, 3);
  }
  return true;
}

// Include the north ends of the gable and bell tower in the occlusion test.
export function classicRoofRise(b: Building) {
  if (b.id === '248166257') return 42;
  if (b.id === '248166298') return 15;
  return 0;
}

/** Roof features use the same graphics object as the walls so they fade
 * with the building when the student walks behind it. */
export function classicRoof(g: Graphics, b: Building, height: number, fullHeight: number) {
  const { minX, maxX, minY, maxY } = b.b;
  const y = maxY * S - height;
  if (b.id === TWO_FIFTH) {
    const upper = twoFifthUpper(b.poly);
    const h = fullHeight - height;
    for (let i = 0; i < upper.length; i++) {
      const [x, z] = upper[i], [u, v] = upper[(i + 1) % upper.length];
      if (u >= x) continue;
      const w = (x - u) * S, bottom = (z + v) * S / 2 - height;
      g.fillStyle(0xe4d5bb).fillRect(u * S, bottom - h - S, w, h + S);
      const bays = Math.floor(w / (3 * S));
      for (let j = 0; j < bays; j++) {
        const left = u * S + j * w / bays;
        for (let f = 0; f < 6; f++) {
          const top = bottom - (f + 1) * h / 6;
          g.fillStyle(panes[(j + f) % 4]).fillRect(left + 2, top + 1, w / bays - 4, h / 6 - 3);
          if (!j || j === bays - 1) g.fillStyle(iron).fillRect(left - 1, top + h / 6 - 4, w / bays + 2, 3);
        }
      }
    }
    const cap = upper.map(([x, z]) => ({ x: x * S, y: z * S - fullHeight }));
    g.fillStyle(0x938783).fillPoints(cap, true);
    g.lineStyle(3, sill).strokePoints(cap, true);
    return true;
  }

  if (b.id === '248166208' || b.id === '248166266' || b.id === '248166211') {
    // Set the rooftop equipment back from the parapet. The library has a
    // broad central roof over its atrium, the east buildings are narrower.
    const library = b.id === '248166208';
    const left = minX * S + 17, top = minY * S - height + 16;
    const w = library ? (maxX - minX) * S - 34 : b.id === '248166266' ? 83 : 236;
    const h = (maxY - minY) * S - 32;
    g.fillStyle(0x887b73).fillRect(left, top, w, h);
    g.lineStyle(3, 0x574d4c).strokeRect(left, top, w, h);
    for (let i = 20; i < w; i += 26) {
      g.lineStyle(1, 0x746761).lineBetween(left + i, top, left + i, top + h);
    }
    for (const y of [top + 52, top + h - 116]) {
      for (let x = left + 12; x + 54 < left + w; x += 76) {
        g.fillStyle(0x50494a).fillRect(x, y, 54, 54);
        g.fillStyle(0xb9aba0).fillRect(x, y - 6, 50, 51);
        g.fillStyle(iron).fillCircle(x + 25, y + 19, 18);
        for (let j = -12; j <= 12; j += 5) g.fillStyle(0x77818a).fillRect(x + 12, y + j + 18, 26, 2);
      }
    }
    return true;
  }

  if (b.id === '155075464') {
    // Glazed stair hall along Washington Square South and a stepped glass crown.
    const x = b.door[0] * S, z = b.door[1] * S - height;
    g.fillStyle(0x578289).fillRect(x - 110, z, 220, 62);
    for (let i = -5; i <= 5; i++) g.fillStyle(0xa8c7bf).fillRect(x + i * 20, z, 2, 62);
    for (let j = 0; j < 3; j++) {
      const inset = 40 + j * 16;
      const w = (maxX - minX) * S - inset * 2, h = (maxY - minY) * S - 175 - 30 * j;
      const top = z + 65 + j * 15;
      g.fillStyle(0x675d59).fillRect(x - w / 2, top, w, h);
      g.fillStyle(0xb7a793).fillRect(x - w / 2 + 4, top + 4, w - 8, h - 9);
      for (let i = 6; i < w - 16; i += 16) g.fillStyle(panes[i % 3]).fillRect(x - w / 2 + i, top + h - 12, 14, 10);
    }
    return true;
  }

  if (northBrick(b.id)) {
    const houses = houseCount(b.id, maxX - minX);
    const width = (maxX - minX) * S;
    for (let i = 0; i < houses; i++) {
      const x = maxX * S - (i + 0.1) * width / houses;
      g.fillStyle(0x67473f).fillRect(x - 6, y - 54, 12, 23);
      g.fillStyle(0xab6046).fillRect(x - 6, y - 42, 12, 9);
      g.fillStyle(trim).fillRect(x - 8, y - 57, 16, 14);
      g.fillStyle(iron).fillRect(x - 5, y - 54, 10, 8);
    }
    return true;
  }

  if (b.id === '248166288') return true; // Low porch beside the campanile.
  if (b.id === '248166257' || b.id === '247858040') {
    const church = b.id === '248166257';
    const x = (minX + (church ? 0.45 : 6)) * S;
    const top = (church ? minY + 0.2 : maxY - 13) * S - height - 42;
    const size = (church ? 6 : 8) * S;
    g.fillStyle(church ? 0xd5a373 : 0x925541).fillRect(x, top, size, size + 42);
    for (const dy of [4, 36]) g.fillStyle(sill).fillRect(x - 3, top + size + dy, size + 6, 3);
    for (let i = 1; i <= 3; i++) {
      const cx = x + size * i / 4, cy = top + size + 17;
      g.fillStyle(iron).fillCircle(cx, cy, 6).fillRect(cx - 6, cy, 12, 14);
    }
    g.fillStyle(0x826b5f).fillRect(x, top, size, size);
    g.lineStyle(4, sill).strokeRect(x, top, size, size);
    return true;
  }

  if (b.id === '248166298') {
    const mid = (minX + maxX) * S / 2;
    const len = (maxY - minY) * S, ridge = y - classicRoofRise(b);
    for (const side of [-1, 1]) {
      const x = (side < 0 ? minX : maxX) * S;
      g.fillStyle(side < 0 ? 0xc57b54 : 0x985339).fillPoints([
        { x, y }, { x, y: y - len }, { x: mid, y: ridge - len }, { x: mid, y: ridge },
      ], true);
    }
    g.lineStyle(5, 0xe39e71).lineBetween(mid, ridge, mid, ridge - len);
    return true;
  }
  return false;
}
