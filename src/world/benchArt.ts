// Crisp front-on 3/4 oblique NYC park bench textures (horizontal + east/west vertical),
// proportioned for 40.8px chibi characters with top-left lighting, SE shadows, and #2e2a3a outlines.
import Phaser from 'phaser';

export const BENCH_TEX_H = 'nyc_bench_h';
export const BENCH_TEX_E = 'nyc_bench_e';
export const BENCH_TEX_W = 'nyc_bench_w';

const OUTLINE = 0x2e2a3a;
const IRON = 0x3b384a;
const IRON_HI = 0x625d75;
const WOOD_DARK = 0x285239;
const WOOD_MID = 0x3c7653;
const WOOD_SEAT = 0x4b8c64;
const WOOD_HI = 0x66ad80;

/** Ensures crisp NYC park bench textures exist in the scene's texture manager. */
export function ensureBenchTextures(scene: Phaser.Scene) {
  if (!scene.textures.exists(BENCH_TEX_H)) makeHorizontalBench(scene);
  if (!scene.textures.exists(BENCH_TEX_E)) makeVerticalBench(scene, 'east');
  if (!scene.textures.exists(BENCH_TEX_W)) makeVerticalBench(scene, 'west');
}

/** 46 x 30 px front-facing classic NYC green-slat & wrought-iron bench. */
function makeHorizontalBench(scene: Phaser.Scene) {
  const g = scene.make.graphics({ x: 0, y: 0 }, false);

  // Soft SE ground shadow
  g.fillStyle(0x000000, 0.22);
  g.fillEllipse(25, 26, 42, 8);

  // Back & front wrought-iron legs
  g.fillStyle(OUTLINE, 1);
  g.fillRect(6, 17, 4, 10);
  g.fillRect(36, 17, 4, 10);
  g.fillStyle(IRON, 1);
  g.fillRect(7, 18, 2, 8);
  g.fillRect(37, 18, 2, 8);

  // Backrest outer frame + 3 horizontal NYC green wood slats
  g.fillStyle(OUTLINE, 1).fillRoundedRect(4, 2, 38, 13, 2);
  const backYs = [3, 7, 11];
  for (let i = 0; i < backYs.length; i++) {
    const y = backYs[i];
    g.fillStyle(i === 0 ? WOOD_SEAT : WOOD_MID, 1).fillRect(6, y, 34, 3);
    g.fillStyle(WOOD_HI, 0.7).fillRect(6, y, 34, 1);
    if (i < 2) g.fillStyle(WOOD_DARK, 1).fillRect(6, y + 3, 34, 1);
  }

  // Seat deck protruding forward in 3/4 view (generous sit-able surface!)
  g.fillStyle(OUTLINE, 1).fillRoundedRect(3, 14, 40, 10, 2);
  g.fillStyle(WOOD_SEAT, 1).fillRect(5, 15, 36, 3);
  g.fillStyle(WOOD_HI, 0.85).fillRect(5, 15, 36, 1);
  g.fillStyle(WOOD_DARK, 1).fillRect(5, 18, 36, 1);
  g.fillStyle(WOOD_MID, 1).fillRect(5, 19, 36, 3);
  g.fillStyle(WOOD_DARK, 1).fillRect(5, 22, 36, 1);

  // Curved wrought-iron armrests on left & right ends
  for (const ax of [3, 39]) {
    g.fillStyle(OUTLINE, 1).fillRoundedRect(ax, 10, 4, 12, 2);
    g.fillStyle(IRON, 1).fillRect(ax + 1, 11, 2, 9);
    g.fillStyle(IRON_HI, 1).fillRect(ax + 1, 11, 1, 3);
  }

  // Subtle vertical iron support straps across the backrest slats
  g.fillStyle(OUTLINE, 0.75).fillRect(13, 3, 2, 11).fillRect(31, 3, 2, 11);

  g.generateTexture(BENCH_TEX_H, 46, 30);
  g.destroy();
  scene.textures.get(BENCH_TEX_H).setFilter(Phaser.Textures.FilterMode.NEAREST);
}

/** 26 x 44 px side-facing NYC green-slat bench for N/S walkways (faces east or west). */
function makeVerticalBench(scene: Phaser.Scene, facing: 'east' | 'west') {
  const key = facing === 'east' ? BENCH_TEX_E : BENCH_TEX_W;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  const backX = facing === 'east' ? 3 : 15;
  const seatX = facing === 'east' ? 9 : 4;

  // Soft SE ground shadow
  g.fillStyle(0x000000, 0.22);
  g.fillEllipse(15, 39, 20, 8);

  // Legs
  g.fillStyle(OUTLINE, 1);
  g.fillRect(6, 34, 4, 7);
  g.fillRect(16, 34, 4, 7);

  // Backrest slats (tall vertical plank strip on the back edge)
  g.fillStyle(OUTLINE, 1).fillRoundedRect(backX, 3, 8, 34, 2);
  g.fillStyle(WOOD_MID, 1).fillRect(backX + 1, 5, 6, 30);
  g.fillStyle(WOOD_HI, 0.65).fillRect(backX + 1, 5, 2, 30);
  g.fillStyle(WOOD_DARK, 1).fillRect(backX + 4, 5, 1, 30);

  // Seat slats protruding toward the walkway
  g.fillStyle(OUTLINE, 1).fillRoundedRect(seatX, 6, 13, 31, 2);
  g.fillStyle(WOOD_SEAT, 1).fillRect(seatX + 1, 8, 11, 27);
  g.fillStyle(WOOD_HI, 0.8).fillRect(seatX + 1, 8, 4, 27);
  g.fillStyle(WOOD_DARK, 1).fillRect(seatX + 6, 8, 1, 27);

  // Curved iron armrests at top & bottom ends
  for (const ay of [4, 33]) {
    g.fillStyle(OUTLINE, 1).fillRoundedRect(4, ay, 18, 4, 2);
    g.fillStyle(IRON, 1).fillRect(5, ay + 1, 16, 2);
    g.fillStyle(IRON_HI, 1).fillRect(5, ay + 1, 6, 1);
  }

  g.generateTexture(key, 26, 44);
  g.destroy();
  scene.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
}
