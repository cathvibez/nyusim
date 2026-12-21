import { localizeLabel } from '../ui/language';
// Procedurally drawn characters (no image assets). Positions are in meters.
import Phaser from 'phaser';
import { S, CHAR_SCALE } from '../config';
import { DIR_ROW, Dir, WALK_FRAME } from './sprites';

export interface Look {
  skin: number;
  hair: number;
  top: number;
  bottom: number;
  extra?: 'cap' | 'apron' | 'hoodie' | 'camera' | 'ringlight' | 'chefhat' | 'beanie' | 'backpack' | 'glasses' | 'leash' | 'bag';
  hairStyle?: 'short' | 'long' | 'bald' | 'bun';
}

const TEX_W = 48, TEX_H = 76; // drawn at 2x, displayed at half

export function makeCharacterTextures(scene: Phaser.Scene, key: string, look: Look) {
  if (scene.textures.exists(`${key}_0`)) return;
  for (let frame = 0; frame < 3; frame++) {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    const cx = TEX_W / 2;
    const step = frame === 0 ? 0 : frame === 1 ? 4 : -4;
    // legs
    g.fillStyle(look.bottom, 1);
    g.fillRoundedRect(cx - 9, 50 + Math.max(0, step) * 0.5, 7, 20 - Math.max(0, step), 3);
    g.fillRoundedRect(cx + 2, 50 + Math.max(0, -step) * 0.5, 7, 20 - Math.max(0, -step), 3);
    g.fillStyle(0x2b2b33, 1);
    g.fillRoundedRect(cx - 10, 68 - Math.max(0, step), 9, 5, 2);
    g.fillRoundedRect(cx + 1, 68 - Math.max(0, -step), 9, 5, 2);
    // backpack peeking out
    if (look.extra === 'backpack') {
      g.fillStyle(0x3b4a6b, 1);
      g.fillRoundedRect(cx - 15, 26, 30, 22, 6);
    }
    // torso
    g.fillStyle(look.top, 1);
    g.fillRoundedRect(cx - 13, 28, 26, 26, 8);
    // arms swing
    g.fillRoundedRect(cx - 18, 30 + step * 0.6, 7, 20, 3);
    g.fillRoundedRect(cx + 11, 30 - step * 0.6, 7, 20, 3);
    g.fillStyle(look.skin, 1);
    g.fillCircle(cx - 14.5, 51 + step * 0.6, 3.5);
    g.fillCircle(cx + 14.5, 51 - step * 0.6, 3.5);
    if (look.extra === 'apron') {
      g.fillStyle(0xffffff, 1);
      g.fillRoundedRect(cx - 10, 33, 20, 22, 3);
    }
    if (look.extra === 'hoodie') {
      g.fillStyle(0xffffff, 0.9);
      g.fillRect(cx - 2, 33, 1.5, 7);
      g.fillRect(cx + 1, 33, 1.5, 7);
    }
    if (look.extra === 'camera') {
      g.fillStyle(0x222222, 1);
      g.fillRoundedRect(cx - 6, 36, 12, 8, 2);
      g.fillStyle(0x88aacc, 1);
      g.fillCircle(cx, 40, 2.5);
    }
    if (look.extra === 'bag') {
      g.fillStyle(0xd9b36c, 1);
      g.fillRoundedRect(cx + 10, 40, 10, 12, 2);
    }
    // head
    g.fillStyle(look.skin, 1);
    g.fillCircle(cx, 18, 12);
    // hair
    const hs = look.hairStyle ?? 'short';
    g.fillStyle(look.hair, 1);
    if (hs === 'short') g.slice(cx, 16, 12.5, Math.PI, 0, false), g.fillPath();
    if (hs === 'long') {
      g.slice(cx, 16, 13, Math.PI, 0, false);
      g.fillPath();
      g.fillRect(cx - 13, 14, 5, 18);
      g.fillRect(cx + 8, 14, 5, 18);
    }
    if (hs === 'bun') {
      g.slice(cx, 16, 12.5, Math.PI, 0, false);
      g.fillPath();
      g.fillCircle(cx, 3, 6);
    }
    // eyes
    g.fillStyle(0x1d1d24, 1);
    g.fillCircle(cx - 4.5, 19, 1.8);
    g.fillCircle(cx + 4.5, 19, 1.8);
    g.fillStyle(0xe58f8f, 0.5);
    g.fillCircle(cx - 7.5, 23, 2);
    g.fillCircle(cx + 7.5, 23, 2);
    if (look.extra === 'glasses') {
      g.lineStyle(1.5, 0x1d1d24, 1);
      g.strokeCircle(cx - 4.5, 19, 3.5);
      g.strokeCircle(cx + 4.5, 19, 3.5);
    }
    if (look.extra === 'cap') {
      g.fillStyle(0x1e2a44, 1);
      g.slice(cx, 12, 13, Math.PI, 0, false);
      g.fillPath();
      g.fillRect(cx - 14, 10, 28, 4);
      g.fillStyle(0xf2c94c, 1);
      g.fillRect(cx - 3, 4, 6, 4);
    }
    if (look.extra === 'beanie') {
      g.fillStyle(look.top === 0x57068c ? 0xffffff : 0xc0392b, 1);
      g.slice(cx, 13, 13, Math.PI, 0, false);
      g.fillPath();
      g.fillCircle(cx, 1, 3.5);
    }
    if (look.extra === 'chefhat') {
      g.fillStyle(0xffffff, 1);
      g.fillRoundedRect(cx - 10, 0, 20, 10, 4);
    }
    if (look.extra === 'ringlight') {
      g.lineStyle(3, 0xfff6c8, 1);
      g.strokeCircle(cx + 16, 10, 8);
      g.fillStyle(0x333333, 1);
      g.fillRect(cx + 15, 18, 2, 18);
    }
    g.generateTexture(`${key}_${frame}`, TEX_W, TEX_H);
    g.destroy();
  }
}

/** Optional pixel-art for a character: a 4-direction walk sheet, or a single standing image. */
export type Art = { kind: 'sheet'; key: string } | { kind: 'image'; key: string; scale?: number };

const SHEET_CONTENT_H = 114; // both walk sheets share the standing sprites’ height
const SHEET_PIVOT_Y = 122 / WALK_FRAME;

export class Character {
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Ellipse;
  tag?: Phaser.GameObjects.Text;
  bubble?: Phaser.GameObjects.Text;
  private bubbleTimer?: Phaser.Time.TimerEvent;
  private animT = 0;
  private sheetCols = 4;
  private contentH: number;
  moving = false;
  seated = false;
  seatDepth?: number;
  facing = 1;
  dir: Dir = 'south';

  constructor(private scene: Phaser.Scene, public key: string, look: Look, public x: number, public y: number, name?: string, public art?: Art) {
    const h = 1.7 * CHAR_SCALE * S;
    this.shadow = scene.add.ellipse(0, 0, 0.9 * CHAR_SCALE * S, 0.32 * CHAR_SCALE * S, 0x000000, 0.22);
    if (art?.kind === 'sheet') {
      this.sprite = scene.add.sprite(0, 0, art.key, 0).setOrigin(0.5, SHEET_PIVOT_Y);
      const frame = this.sprite.frame;
      this.sheetCols = frame.source.width / frame.width;
      this.sprite.setScale(h / SHEET_CONTENT_H);
      this.contentH = h;
    } else if (art?.kind === 'image') {
      this.sprite = scene.add.sprite(0, 0, art.key).setOrigin(0.5, 1);
      const tex = scene.textures.get(art.key).getSourceImage();
      this.sprite.setScale((h / tex.height) * (art.scale ?? 1));
      this.contentH = this.sprite.displayHeight;
    } else {
      makeCharacterTextures(scene, key, look);
      this.sprite = scene.add.sprite(0, 0, `${key}_0`).setOrigin(0.5, 1);
      this.sprite.setDisplaySize((h * TEX_W) / TEX_H, h);
      this.contentH = h;
    }
    if (name) {
      this.tag = scene.add
        .text(0, 0, name, {
          resolution: Math.min(3, Math.ceil(window.devicePixelRatio)),
          fontFamily: 'Fredoka Variable, system-ui, sans-serif', fontSize: '13px', color: '#2e2a3a', fontStyle: '600',
          backgroundColor: '#ffffffd9', padding: { x: 5, y: 2 },
        })
        .setOrigin(0.5, 1);
      localizeLabel(this.tag);
    }
    this.sync();
  }

  get height() { return this.contentH; }

  /** Turn toward a movement/look direction. */
  face(dx: number, dy: number) {
    if (Math.abs(dx) > 0.05) this.facing = dx > 0 ? 1 : -1;
    if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) return;
    this.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'east' : 'west') : dy > 0 ? 'south' : 'north';
  }

  update(dt: number) {
    if (this.moving) this.animT += dt;
    else this.animT = 0;
    if (this.art?.kind === 'sheet') {
      const frameDuration = this.sheetCols === 8 ? 0.08 : 0.13;
      const col = this.moving ? Math.floor(this.animT / frameDuration) % this.sheetCols : 0;
      this.sprite.setFrame(DIR_ROW[this.dir] * this.sheetCols + col);
    } else if (this.art?.kind === 'image') {
      this.sprite.setFlipX(this.facing < 0);
    } else {
      const f = Math.floor(this.animT / 0.14) % 4;
      this.sprite.setTexture(`${this.key}_${this.moving ? (f === 1 ? 1 : f === 3 ? 2 : 0) : 0}`);
      this.sprite.setFlipX(this.facing < 0);
    }
    this.sync();
  }

  /** Global toggle from Settings → Name tags. */
  static showTags = true;

  sync() {
    const px = this.x * S, py = this.y * S;
    const bob = this.moving && this.art?.kind !== 'sheet' ? Math.abs(Math.sin(this.animT * 22)) * 1.5 : 0;
    const seatDrop = this.seated ? 3 : 0;
    const depth = this.seated && this.seatDepth !== undefined ? this.seatDepth : py;
    this.sprite.setPosition(px, py - bob + seatDrop).setDepth(depth);
    this.shadow.setPosition(px, py).setDepth(py - 0.5).setVisible(!this.seated && this.sprite.visible);
    this.tag?.setPosition(px, py - this.height - 4 + seatDrop).setDepth(depth + 1000).setVisible(Character.showTags && this.sprite.visible);
    this.bubble?.setPosition(px, py - this.height - (this.tag && Character.showTags ? 24 : 6) + seatDrop).setDepth(depth + 2000);
  }

  /** World-pixel y of the top of the speech bubble, or null when not speaking. */
  get bubbleTop(): number | null {
    return this.bubble ? this.bubble.y - this.bubble.displayHeight : null;
  }

  say(text: string, ms = 2600) {
    this.bubble?.destroy();
    this.bubbleTimer?.remove();
    this.bubble = this.scene.add
      .text(0, 0, text, {
        resolution: Math.min(3, Math.ceil(window.devicePixelRatio)),
        fontFamily: 'Fredoka Variable, system-ui, sans-serif', fontSize: '15px', color: '#2e2a3a',
        backgroundColor: '#ffffff', padding: { x: 8, y: 5 }, wordWrap: { width: 220 }, align: 'center',
      })
      .setOrigin(0.5, 1);
    localizeLabel(this.bubble);
    this.sync();
    this.bubbleTimer = this.scene.time.delayedCall(ms, () => {
      this.bubble?.destroy();
      this.bubble = undefined;
    });
  }

  setVisible(v: boolean) {
    this.sprite.setVisible(v);
    this.shadow.setVisible(v);
    this.tag?.setVisible(v);
    this.bubble?.setVisible(v);
  }

  destroy() {
    this.sprite.destroy();
    this.shadow.destroy();
    this.tag?.destroy();
    this.bubble?.destroy();
    this.bubbleTimer?.remove();
  }
}
