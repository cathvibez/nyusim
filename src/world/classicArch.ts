import Phaser from 'phaser';
import { S } from '../config';
import { arch } from './mapData';
import { archElevation, height, radius, spring, unit, width } from './archArt';

const key = 'classic-arch';

export function placeArch(scene: Phaser.Scene) {
  const texture = scene.textures.addCanvas(key, archElevation(true))!;
  texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.textures.remove(key));
  const front = arch.b.maxY * S, x = (arch.b.minX + arch.b.maxX) * S / 2;
  const scale = unit * S;
  scene.add.ellipse(x + 18, front + 2, 245 * scale, 22, 0x332238, 0.15).setDepth(-50000);
  const image = scene.add.image(x, front, key).setOrigin(0.5, 1).setDepth(front);
  image.setDisplaySize(width * scale, height * scale);
  return { image, radius: (radius - 13) * scale, clearance: (height - spring) * scale };
}
