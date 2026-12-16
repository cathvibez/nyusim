import type Phaser from 'phaser';
import { S } from '../config';
import { LINES } from '../minigames/subway/subwayData';
import { cornerSign, cage, cinemaArt, paintCourt, shopArt } from './village';

function texture(scene: Phaser.Scene, key: string, size: number, paint: (g: CanvasRenderingContext2D) => void) {
  if (!scene.textures.exists(key)) {
    const canvas = scene.textures.createCanvas(key, size, size)!;
    paint(canvas.getContext());
    canvas.refresh();
  }
  return key;
}

export function classicShop(scene: Phaser.Scene, i: number, x: number, y: number, width: number) {
  const key = texture(scene, 'village_shop_' + i, 128, g => {
    if (i < 0) return cinemaArt(g);
    shopArt(g, i);
    for (let j = 0; j < 13; j++) {
      g.fillStyle = j % 2 ? '#ffe3b6' : '#2e2a3a';
      g.fillRect(4 + j * 9, 36, 9, 10);
    }
  });
  return scene.add.image(x, y, key).setOrigin(0.5, 1).setDisplaySize(width, i < 0 ? 21 : 37);
}

export function classicCourt(scene: Phaser.Scene) {
  const poleX = 83.2 * S, poleY = 277 * S;
  const blade = texture(scene, 'village_corner', 192, cornerSign);
  const pole = scene.add.graphics().setPosition(poleX, poleY).setDepth(poleY);
  pole.fillStyle(0x313643).fillRect(-2, -59, 4, 59).fillRect(-4, -8, 8, 9);
  pole.fillStyle(0x96918a).fillRect(-1, -54, 1, 52);
  pole.fillStyle(0x342e39).fillRect(-7, -37, 14, 14);
  pole.fillStyle(0xffb747).fillRect(-6, -36, 12, 12);
  pole.fillStyle(0x292837).fillRect(-5, -35, 10, 10);
  pole.fillStyle(0xff8154).fillRect(-2, -33, 5, 6);
  scene.add.image(poleX, poleY - 62, blade).setOrigin(0.5, 0).setDisplaySize(38, 38).setDepth(poleY + 0.1);

  const key = texture(scene, 'cage_lines', 384, g => {
    g.translate(192, 192); g.scale(16, 16); paintCourt(g);
  });
  scene.add.image(cage.x * S, cage.z * S, key).setRotation(cage.angle).setDisplaySize(24 * S, 24 * S).setDepth(-40000);
  for (const side of [-1, 1]) {
    const x = (cage.x - side * 10.95 * Math.sin(cage.angle)) * S;
    const y = (cage.z + side * 10.95 * Math.cos(cage.angle)) * S;
    const g = scene.add.graphics().setPosition(x, y).setRotation(cage.angle).setDepth(y);
    g.lineStyle(1, 0x314447, 0.38);
    for (let i = -79; i <= 79; i += 6) g.lineBetween(i, 0, i, -24);
    for (let j = 0; j <= 24; j += 6) g.lineBetween(-79, -j, 79, -j);
    g.lineStyle(2, 0x314447);
    g.lineBetween(-79, -24, 79, -24);
    for (const i of [-79, -40, 0, 40, 79]) g.lineBetween(i, 0, i, -26);
    g.fillStyle(0x2e2a3a).fillRect(-2, -44, 4, 44);
    g.fillStyle(0xffedcc).fillRect(-13, -49, 26, 16);
    g.lineStyle(2, 0x2e2a3a).strokeRect(-13, -49, 26, 16);
    g.lineStyle(2, 0xc24e30).strokeRect(-5, -43, 10, 7).strokeEllipse(0, -34, 12, 5);
  }
}

export function classicEntrance(scene: Phaser.Scene, key: string) {
  texture(scene, key, 96, g => {
    const rect = (c: string, x: number, y: number, w: number, h: number) => {
      g.fillStyle = c; g.fillRect(x, y, w, h);
    };
    const ink = '#2e2a3a', green = '#17604b';
    rect('#2e2a3a55', 8, 52, 87, 43);
    rect(ink, 8, 31, 80, 59);
    for (let i = 0; i < 8; i++) {
      rect('rgb(' + (58 + i * 15) + ' ' + (55 + i * 14) + ' ' + (61 + i * 12) + ')', 15, 48 + i * 5, 66, 3);
    }
    rect('#ffc35d', 16, 87, 64, 4);
    for (let x = 17; x < 80; x += 5) rect('#ab6d38', x, 88, 2, 2);
    rect(ink, 46, 46, 4, 38);
    rect('#ebb96d', 47, 46, 2, 37);
    for (const x of [11, 85]) {
      rect(green, x - 4, 25, 8, 65);
      rect('#60a785', x - 3, 28, 2, 60);
      for (const y of [62, 80, 86]) rect('#d7ad6d', x - 5, y, 10, 2);
      for (const [r, color] of [[10, ink], [8, '#fff3c9']] as const) {
        g.fillStyle = color; g.beginPath(); g.arc(x, 54, r, 0, Math.PI * 2); g.fill();
      }
      g.fillStyle = '#30cb7a'; g.beginPath(); g.arc(x, 54, 8, Math.PI, Math.PI * 2); g.fill();
      rect('#fff', x - 4, 49, 3, 2);
    }
    rect(green, 4, 1, 88, 42);
    rect('#12151d', 6, 3, 84, 38);
    rect('#fff', 9, 5, 78, 1);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 16px Helvetica, Arial, sans-serif'; g.fillText('W 4 St', 48, 17);
    g.font = 'bold 9px Helvetica, Arial, sans-serif';
    LINES.forEach(({ id, color }, i) => {
      const x = 48 + (i - 3) * 11;
      g.fillStyle = color; g.beginPath(); g.arc(x, 33, 5.4, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff'; g.fillText(id, x, 34);
    });
  });
}
