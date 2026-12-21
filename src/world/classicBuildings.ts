import Phaser from 'phaser';
import { COLORS, S } from '../config';
import type { Building } from './mapData';
import { houseCount, northBrick, TWO_FIFTH, twoFifthUpper } from './northSide';
import { elevation, paintSquare, panels, sheetHeight, sheetWidth, type Panel } from './squareArt';

type Graphics = Phaser.GameObjects.Graphics;
const iron = COLORS.outline, sill = 0xf6e2be;
const key = 'square-elevations';

function ensureAtlas(scene: Phaser.Scene) {
  if (scene.textures.exists(key)) return;
  const sheet = document.createElement('canvas');
  sheet.width = sheetWidth;
  sheet.height = sheetHeight;
  paintSquare(sheet.getContext('2d')!);
  const texture = scene.textures.addCanvas(key, sheet)!;
  for (const [name, [x, y, w, h]] of Object.entries(panels)) texture.add(name, 0, x, y, w, h);
  texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.textures.remove(key));
}

// The vents, chimney stacks and skylights are visible from above in Classic.
function roofPlant(g: Graphics, left: number, top: number, width: number, skylight = false) {
  const count = Math.floor((width - 12) / 54);
  for (let i = 0; i < count; i++) {
    const x = left + (width - count * 54) / 2 + i * 54 + 6;
    g.fillStyle(0x544846).fillRect(x + 4, top + 5, 41, 37);
    g.fillStyle(0xbbae9d).fillRect(x, top, 40, 35);
    g.fillStyle(sill).fillRect(x, top, 40, 2);
    if (skylight) {
      g.fillStyle(0x394253).fillRect(x + 3, top + 4, 34, 27);
      for (let j = 0; j < 3; j++) {
        g.fillStyle(0x74929a).fillRect(x + 5 + j * 11, top + 6, 8, 22);
        g.fillStyle(0xa6c5c1).fillRect(x + 5 + j * 11, top + 6, 8, 5);
      }
    } else {
      g.fillStyle(iron).fillCircle(x + 20, top + 17, 14);
      for (let j = -9; j <= 9; j += 4) g.fillStyle(0x77818a).fillRect(x + 10, top + j + 17, 20, 2);
    }
  }
}

function pediment(g: Graphics, x: number, y: number, width: number, rise: number, trim: number) {
  const half = width / 2;
  g.fillStyle(iron).fillTriangle(x - half - 2, y, x, y - rise - 3, x + half + 2, y);
  g.fillStyle(trim).fillTriangle(x - half, y, x, y - rise, x + half, y);
  g.fillStyle(0xc9ac87).fillTriangle(x - half + 15, y - 3, x, y - rise + 6, x + half - 15, y - 3);
  g.fillStyle(trim).fillRect(x - half, y - 4, width, 5);
}

// The map looks north. Fold the elevations along the south walk into the
// building lots so the avenue and interactive doors stay visible. Elsewhere
// the bottom of each front follows the south edge of the survey footprint.
export function classicBuilding(scene: Phaser.Scene, g: Graphics, b: Building) {
  const north = !!northBrick(b.id), fifth = b.id === TWO_FIFTH;
  const panel = north ? 'row' : fifth ? 'wing' : elevation(b.id);
  if (b.id === '248166288') {
    // The low Judson loggia connects the church and the campanile.
    const x = b.b.minX * S, y = b.b.minY * S + 70, w = (b.b.maxX - b.b.minX) * S;
    g.fillStyle(iron).fillRect(x - 2, y - 3, w + 4, 176);
    g.fillStyle(0xbb855e).fillRect(x, y, w, 171);
    for (const z of [y, y + 32, y + 154]) {
      g.fillStyle(sill).fillRect(x, z, w, 6);
      g.fillStyle(0x986449).fillRect(x, z + 6, w, 3);
    }
    g.fillStyle(sill).fillCircle(x + w / 2, y + 82, 21).fillRect(x + w / 2 - 21, y + 82, 42, 72);
    g.fillStyle(iron).fillCircle(x + w / 2, y + 82, 17).fillRect(x + w / 2 - 17, y + 82, 34, 72);
    return { images: [], depth: y - 70, top: y, labelX: x + w / 2, labelY: y, width: w };
  }
  if (!panel) return;
  ensureAtlas(scene);
  const { minX, maxX, minY, maxY } = b.b;
  const south = minY > 215;
  const backdrop = south ? Math.round(minY * S) : Math.round(maxY * S);
  const depth = south ? backdrop - 1 : backdrop;
  const images: Phaser.GameObjects.Image[] = [];
  function front(name: Panel, x: number, y: number, w: number, h: number, count = 1) {
    g.fillStyle(iron).fillRect(x - 2, y - 2, w + 4, h + 4);
    for (let i = 0; i < count; i++) {
      const left = Math.round(x + i * w / count), right = Math.round(x + (i + 1) * w / count);
      const image = scene.add.image(left, y, key, name).setOrigin(0).setDisplaySize(right - left, h);
      images.push(image.setDepth(depth + 0.04));
    }
  }
  const roof = b.poly.map(([x, z]) => ({ x: x * S, y: z * S }));
  g.fillStyle(0x46353b, 0.32).fillPoints(roof.map(p => ({ x: p.x + 8, y: p.y + 9 })), true);
  g.fillStyle(0x867872).fillPoints(roof, true);
  g.lineStyle(5, iron).strokePoints(roof, true);
  g.lineStyle(2, 0xd2b593).strokePoints(roof, true);

  // Use the width of the front, excluding rear annexes and side courtyards.
  const edge = b.poly.filter(([, z]) => south ? z < minY + 1 : z > maxY - 1);
  let left = Math.min(...edge.map(p => p[0])), right = Math.max(...edge.map(p => p[0]));
  let bottom = backdrop;
  if (b.id === '248163468') { left = 156; right = maxX; bottom = Math.round(156 * S); } // Lipton
  if (panel === 'goddard' || panel === 'silver') { left = minX; right = maxX; }
  if (panel === 'kimmel') { left = 381; right = maxX; }
  if (panel === 'global') { left = 365; right = 381; }
  if (panel === 'stern') right = 555;
  const x = Math.round(left * S), w = Math.round(right * S) - x, mid = x + w / 2;
  const dining = b.id === '248163466';
  const height = {
    row: 152, mews: 145, wing: 132, tower: 236, west: 265, lipton: dining ? 132 : 260,
    silver: 314, pless: 220, goddard: 211, kimmel: 275, bobst: 310, judson: 191,
    global: 195, stern: 305, terrace: 222, base: 76,
  }[panel];
  const y = south ? backdrop + (panel === 'judson' ? 52 : 34) : bottom - height;
  const roofY = south ? backdrop : Math.min(y - 52, Math.round(minY * S));
  // Goddard has a narrow rear wing. Keep the courtyard to its east open.
  const roofWidth = panel === 'goddard' ? Math.round((535 - left) * S) : w;
  g.fillStyle(0x54434a).fillRect(x - 2, roofY - 2, roofWidth + 4, y - roofY + 3);
  g.fillStyle(north ? 0x766668 : 0x988980).fillRect(x, roofY, roofWidth, y - roofY);
  g.fillStyle(0xe7ccaa).fillRect(x, roofY, roofWidth, 4);
  for (let i = 15; i < roofWidth - 4; i += 22) g.fillStyle(0x584849, 0.33).fillRect(x + i, roofY + 5, 1, y - roofY - 6);
  g.fillStyle(0x594447).fillRect(x - 3, y - 7, w + 6, 7);
  g.fillStyle(sill).fillRect(x - 3, y - 7, w + 6, 3);
  if (south) {
    const rear = y + height + 16;
    if (rear + 46 < maxY * S) roofPlant(g, x + 8, rear, w - 16, panel === 'kimmel');
    if (rear + 140 < maxY * S) roofPlant(g, x + 24, maxY * S - 78, w - 48);
  } else if (!north && !fifth) {
    const plantW = Math.min(roofWidth * 0.4, 132);
    roofPlant(g, x + 5, y - 51, plantW, panel === 'silver' || panel === 'pless');
    if (y - roofY > 185) {
      roofPlant(g, x + 9, roofY + 23, roofWidth - 18);
      g.fillStyle(0x665958).fillRect(x + 33, roofY + 83, roofWidth - 63, y - roofY - 153);
      g.fillStyle(0xbbaa97).fillRect(x + 27, roofY + 76, roofWidth - 63, y - roofY - 154);
      roofPlant(g, x + 38, roofY + 88, roofWidth - 93, true);
    }
  }

  if (north) {
    const houses = houseCount(b.id, w / S) || 1;
    for (let i = 0; i < houses; i++) {
      const a = x + Math.round(w * i / houses), end = x + Math.round(w * (i + 1) / houses);
      const cx = end - 21;
      g.fillStyle(0x49373d).fillRect(cx + 3, y - 42, 20, 32);
      g.fillStyle(0xa65442).fillRect(cx, y - 47, 16, 28);
      g.fillStyle(sill).fillRect(cx - 2, y - 50, 20, 13);
      g.fillStyle(iron).fillRect(cx + 1, y - 47, 14, 7);
      front((i + Number(b.id)) % 2 ? 'row' : 'mews', a, y, end - a, height);
    }
  } else if (fifth) {
    const upper = twoFifthUpper(b.poly);
    const l = Math.round(Math.min(...upper.map(p => p[0])) * S);
    const r = Math.round(Math.max(...upper.map(p => p[0])) * S);
    const z = Math.round(Math.max(...upper.map(p => p[1])) * S);
    front('terrace', l, z - 252, r - l, 252, 2);
    front(panel, x, y, w, height, 2);
  } else if (panel === 'kimmel') {
    front(panel, x + 12, y, w - 24, height - 76);
    front('base', x, y + height - 76, w, 76);
  } else {
    if (panel === 'silver') {
      for (const center of [x + w / 8, x + w * 7 / 8]) {
        g.fillStyle(iron).fillRect(center - 1, y - 54, 2, 34);
        g.fillStyle(COLORS.violet).fillRect(center + 1, y - 54, 21, 14);
        pediment(g, center, y, w / 4, 22, 0x547a69);
      }
    } else if (panel === 'judson') {
      pediment(g, mid, y, w, 37, 0xe4bf91);
      g.fillStyle(sill).fillCircle(mid, y - 14, 8);
      g.fillStyle(iron).fillCircle(mid, y - 14, 5);
      g.fillStyle(iron).fillRect(mid - 1, y - 54, 3, 19).fillRect(mid - 7, y - 49, 15, 3);
    }
    const bays = panel === 'goddard' ? 5 : panel === 'mews' ? Math.max(1, Math.round(w / 108))
      : panel === 'west' && w > 310 ? 2 : 1;
    front(dining ? 'wing' : panel, x, y, w, height, bays);
  }
  return { images, depth, top: roofY - 2, labelX: mid, labelY: y - 24, width: w };
}

// One University Place has an arcaded rooftop pavilion.
export function classicRoof(g: Graphics, b: Building, height: number) {
  if (b.id !== '247858040') return false;
  const x = (b.b.minX + 6) * S, top = (b.b.maxY - 13) * S - height - 42, size = 8 * S;
  g.fillStyle(0x925541).fillRect(x, top, size, size + 42);
  for (const dy of [4, 36]) g.fillStyle(sill).fillRect(x - 3, top + size + dy, size + 6, 3);
  for (let i = 1; i <= 3; i++) {
    const cx = x + size * i / 4, cy = top + size + 17;
    g.fillStyle(iron).fillCircle(cx, cy, 6).fillRect(cx - 6, cy, 12, 14);
  }
  g.fillStyle(0x826b5f).fillRect(x, top, size, size);
  g.lineStyle(4, sill).strokeRect(x, top, size, size);
  return true;
}
