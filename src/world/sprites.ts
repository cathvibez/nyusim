// Pixel-art sprite pack (Nano Banana set, see public/sprites). Loading + post-processing.
import Phaser from 'phaser';

const BASE = 'sprites/';

import { IMAGES, SHEETS } from './spriteFiles';

export type SpriteKey = (typeof IMAGES)[number];

/** Upscaled art stays crisp; downscaled art (people) is smoothed so outlines don't drop out. */
const NEAREST: SpriteKey[] = [
  'tree_london_plane', 'tree_oak', 'tree_autumn_maple', 'landmark_fountain',
  'landmark_arch_lower_piers', 'landmark_arch_upper_canopy', 'prop_nyu_lamppost', 'prop_bench', 'prop_trash_can', 'vehicle_nyu_shuttle',
];

export const WALK_FRAME = 64;
/** Rows in the walk sheet. */
export const DIR_ROW = { south: 0, west: 1, east: 2, north: 3 } as const;
export type Dir = keyof typeof DIR_ROW;

/** Hoodie recolors for ambient students (degrees of hue rotation applied to the violet hoodie). */
const STUDENT_VARIANTS: { key: string; hue: number; sat?: number; light?: number }[] = [
  { key: 'student_v1', hue: 180 }, // teal
  { key: 'student_v2', hue: 95 }, // red
  { key: 'student_v3', hue: -130 }, // green
  { key: 'student_v4', hue: 140 }, // orange-ish
  { key: 'student_v5', hue: 0, sat: 0, light: 0.35 }, // charcoal
  { key: 'student_v6', hue: -50 }, // blue
];
export const STUDENT_SHEETS = ['student', ...STUDENT_VARIANTS.map((v) => v.key)];

export function preloadSprites(scene: Phaser.Scene) {
  for (const [key, file] of Object.entries(SHEETS)) {
    const size = key === 'player_walk' ? 128 : WALK_FRAME;
    scene.load.spritesheet(key, `${BASE}${file}.png`, { frameWidth: size, frameHeight: size });
  }
  for (const k of IMAGES) scene.load.image(k, `${BASE}${k}.png`);
}

export function postprocessSprites(scene: Phaser.Scene) {
  for (const k of NEAREST) scene.textures.get(k).setFilter(Phaser.Textures.FilterMode.NEAREST);
  scrubLampBanner(scene);
  makeStudentVariants(scene);
}

/** People and the tourist dad's walk: drawn close to 1:1 in Classic, so smoothing them only blurs. */
const PEOPLE = [...Object.keys(SHEETS), ...IMAGES.filter((k) => k.startsWith('npc_')), ...STUDENT_VARIANTS.map((v) => v.key)];
let peopleCrisp: boolean | undefined;

/** Nearest-pixel people while they show at about their own size or bigger. Zoomed far out,
 *  smoothing keeps their thin outlines from dropping out. */
export function setPeopleCrisp(scene: Phaser.Scene, crisp: boolean) {
  if (crisp === peopleCrisp) return;
  peopleCrisp = crisp;
  const mode = crisp ? Phaser.Textures.FilterMode.NEAREST : Phaser.Textures.FilterMode.LINEAR;
  for (const k of PEOPLE) if (scene.textures.exists(k)) scene.textures.get(k).setFilter(mode);
}

/** Paint over the emblem on the lamppost banner (we keep university logos out of the game). */
function scrubLampBanner(scene: Phaser.Scene) {
  const src = scene.textures.get('prop_nyu_lamppost').getSourceImage() as HTMLImageElement;
  const c = document.createElement('canvas');
  c.width = src.width;
  c.height = src.height;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(src, 0, 0);
  const img = ctx.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  const at = (x: number, y: number) => (y * c.width + x) * 4;
  // find the banner's violet color, then recolor light pixels inside the banner's bounding box
  let minX = c.width, maxX = 0, minY = c.height, maxY = 0, vr = 0, vg = 0, vb = 0, n = 0;
  for (let y = 0; y < c.height; y++)
    for (let x = 0; x < c.width; x++) {
      const i = at(x, y);
      const [r, g, b, a] = [d[i], d[i + 1], d[i + 2], d[i + 3]];
      if (a > 200 && b > 90 && r > 60 && g < r * 0.75 && b > g * 1.4) {
        minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
        vr += r; vg += g; vb += b; n++;
      }
    }
  if (!n) return;
  vr /= n; vg /= n; vb /= n;
  for (let y = minY; y <= maxY; y++)
    for (let x = minX; x <= maxX; x++) {
      const i = at(x, y);
      if (d[i + 3] > 100 && d[i] + d[i + 1] + d[i + 2] > 420) { d[i] = vr; d[i + 1] = vg; d[i + 2] = vb; }
    }
  ctx.putImageData(img, 0, 0);
  scene.textures.remove('prop_nyu_lamppost');
  scene.textures.addCanvas('prop_nyu_lamppost', c);
  scene.textures.get('prop_nyu_lamppost').setFilter(Phaser.Textures.FilterMode.NEAREST);
}

function makeStudentVariants(scene: Phaser.Scene) {
  const src = scene.textures.get('student').getSourceImage() as HTMLImageElement;
  for (const v of STUDENT_VARIANTS) {
    const c = document.createElement('canvas');
    c.width = src.width;
    c.height = src.height;
    const ctx = c.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(src, 0, 0);
    const img = ctx.getImageData(0, 0, c.width, c.height);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 10) continue;
      const [h, s, l] = rgbToHsl(d[i], d[i + 1], d[i + 2]);
      if (s > 0.28 && h > 250 && h < 310) {
        const [r, g, b] = hslToRgb((h + v.hue + 360) % 360, v.sat ?? s, v.light !== undefined ? Math.min(0.9, l * (v.light / 0.35) * 0.9) : l);
        d[i] = r; d[i + 1] = g; d[i + 2] = b;
      }
    }
    ctx.putImageData(img, 0, 0);
    const tex = scene.textures.addCanvas(v.key, c)!;
    const cols = Math.floor(c.width / WALK_FRAME), rows = Math.floor(c.height / WALK_FRAME);
    for (let r = 0; r < rows; r++)
      for (let col = 0; col < cols; col++) tex.add(r * cols + col, 0, col * WALK_FRAME, r * WALK_FRAME, WALK_FRAME, WALK_FRAME);
  }
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60;
  return [h, s, l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)];
}
