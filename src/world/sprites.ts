// Pixel-art sprite pack (Nano Banana set, see public/sprites). Loading + post-processing.
import { dressed } from './outfit';
import { save } from '../game/state';
import Phaser from 'phaser';

const BASE = 'sprites/';

import { IMAGES, SHEETS } from './spriteFiles';

export type SpriteKey = (typeof IMAGES)[number];

/** Upscaled art stays crisp; downscaled art (people) is smoothed so outlines don't drop out. */
const NEAREST: SpriteKey[] = [
  'tree_london_plane', 'tree_oak', 'tree_autumn_maple', 'landmark_fountain',
  'landmark_arch_lower_piers', 'landmark_arch_upper_canopy', 'prop_nyu_lamppost', 'prop_bench', 'prop_trash_can', 'vehicle_nyu_shuttle',
];

export const WALK_FRAME = 128;
/** Rows in the walk sheet. */
export const DIR_ROW = { south: 0, west: 1, east: 2, north: 3 } as const;
export type Dir = keyof typeof DIR_ROW;

export function preloadSprites(scene: Phaser.Scene) {
  for (const [key, file] of Object.entries(SHEETS)) {
    scene.load.spritesheet(key, `${BASE}${file}.png`, { frameWidth: WALK_FRAME, frameHeight: WALK_FRAME });
  }
  for (const k of IMAGES) scene.load.image(k, `${BASE}${k}.png`);
}

export function postprocessSprites(scene: Phaser.Scene) {
  for (const k of NEAREST) scene.textures.get(k).setFilter(Phaser.Textures.FilterMode.NEAREST);
  scrubLampBanner(scene);
}

/** People and the tourist dad's walk: drawn close to 1:1 in Classic, so smoothing them only blurs. */
const PEOPLE = [...Object.keys(SHEETS), ...IMAGES.filter((k) => k.startsWith('npc_'))];
export function playerSheet(scene: Phaser.Scene) {
  if (!save.outfit) return 'player_walk';
  const key = 'player_walk_' + save.outfit;
  if (!scene.textures.exists(key)) {
    const source = scene.textures.get('player_walk').getSourceImage() as HTMLImageElement;
    const sheet = dressed(source);
    if (!(sheet instanceof HTMLCanvasElement)) return 'player_walk';
    const texture = scene.textures.addCanvas(key, sheet)!;
    scene.textures.addSpriteSheet(key, texture, { frameWidth: WALK_FRAME, frameHeight: WALK_FRAME });
    if (peopleCrisp) texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
    if (!PEOPLE.includes(key)) PEOPLE.push(key);
  }
  return key;
}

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
