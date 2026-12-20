import * as THREE from 'three';
import type Phaser from 'phaser';
import { S } from '../../config';
import type { WorldScene, Npc } from '../../scenes/WorldScene';
import type { Direction } from '../worldView';
import { CaptionLayout } from '../captions';
import { uiZoom } from '../../ui/uiScale';

interface ScreenPoint { x: number; y: number; scale: number }

/** Project a position and the pixel height of one meter at that depth.
 * Coordinates stay in logical screen pixels on both park and station cameras. */
export function projectPoint(point: THREE.Vector3, camera: THREE.PerspectiveCamera, size: Phaser.Scale.ScaleManager): ScreenPoint {
  const { width, height } = size;
  point.applyMatrix4(camera.matrixWorldInverse);
  const scale = -height * camera.projectionMatrix.elements[5] / (2 * point.z);
  point.applyMatrix4(camera.projectionMatrix);
  return { x: (1 + point.x) * width / 2, y: (1 - point.y) * height / 2, scale };
}

/** A screen-space pass for readable lettering, tap targets, and navigation.
 * Project the same foot anchor and size as the Three sprite shader. */
export class Overlay {
  readonly canvas = document.createElement('canvas');
  private g = this.canvas.getContext('2d')!;
  private point = new THREE.Vector3();
  private captions = new CaptionLayout();
  private hits = new Map<Npc, ScreenPoint>();

  constructor(private world: WorldScene, private camera: THREE.PerspectiveCamera) {}

  resize(view: HTMLCanvasElement) {
    // Match Three's integer buffer dimensions even at fractional pixel ratios.
    // Drawing and hit testing stay in the original logical screen coordinates.
    const { width, height } = this.world.scale;
    this.canvas.width = view.width;
    this.canvas.height = view.height;
    this.g.setTransform(view.width / width, 0, 0, view.height / height, 0, 0);
  }

  private project(x: number, z: number): ScreenPoint {
    return projectPoint(this.point.set(x, 0.04, z), this.camera, this.world.scale);
  }

  pick(x: number, y: number) {
    let best: Npc | null = null, distance = Infinity;
    for (const [npc, p] of this.hits) {
      const image = npc.prop ?? npc.ch.sprite;
      const h = image.displayHeight / S * p.scale * image.originY;
      const w = image.displayWidth / S * p.scale;
      const d = Math.hypot(p.x - x, p.y - h / 2 - y);
      if (Math.abs(p.x - x) > Math.max(18, w / 2) || y < p.y - h - 10 || y > p.y + 10 || d >= distance) continue;
      best = npc;
      distance = d;
    }
    return best;
  }

  private label(text: string, x: number, bottom: number, color: string, fg = '#2e2a3a') {
    const g = this.g, k = uiZoom();
    g.font = '600 13px "Fredoka Variable", sans-serif';
    const width = Math.ceil(g.measureText(text).width) + 14;
    x = THREE.MathUtils.clamp(x, width * k / 2 + 4, this.world.scale.width - width * k / 2 - 4);
    g.save();
    g.translate(x, bottom);
    g.scale(k, k);
    g.fillStyle = color;
    g.beginPath();
    g.roundRect(-width / 2, -21, width, 21, 9);
    g.strokeStyle = '#33213755';
    g.lineWidth = 2;
    g.stroke();
    g.fill();
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = fg;
    g.fillText(text, 0, -11);
    g.restore();
  }

  private character(npc: Npc, player: ScreenPoint) {
    const { ch, def, badge, prop } = npc;
    if (!def.talk && !ch.bubble) return;
    const p = this.project(ch.x, ch.y);
    const { width, height } = this.world.scale;
    const dist = Math.hypot(ch.x - this.world.player.x, ch.y - this.world.player.y);
    if (p.scale <= 0 || p.x < 0 || p.x > width || p.y < 0 || p.y > height + p.scale * 8) return;
    if (def.talk) this.hits.set(npc, p);
    if (dist > 30) return;
    const g = this.g, k = uiZoom();
    // Tuck the pianist's caption beside the instrument, out of the spray.
    const piano = def.id === 'piano' && p.x + 115 < width;
    const x = Math.round(p.x + (piano ? Math.min(72, 2.8 * p.scale) : 0));
    let bottom = Math.round(p.y - p.scale * (prop?.displayHeight ?? ch.height) / S - 5);
    if (piano) bottom += 18;
    // Raise nearby name tags clear of the chevron when walking up to someone.
    if (Math.abs(x - player.x) < 66 && dist < 5) {
      bottom = Math.min(bottom, player.y - player.scale * this.world.player.height / S - 26);
    }
    const name = def.prop === 'kiosk' || def.prop === 'desk' ? npc.sign?.text ?? 'ALBERT'
      : ch.tag?.visible && dist < 14 ? ch.tag.text : '';
    const activity = badge?.visible ? (dist < 14 ? badge.text : badge.text.split(' ')[0]) : '';
    const speech = ch.bubble?.visible ? ch.bubble : undefined;
    if (!name && !activity && !speech) return;
    g.font = '600 13px "Fredoka Variable", sans-serif';
    const measure = (text: string) => text ? Math.ceil(g.measureText(text).width) + 14 : 0;
    const w = Math.max(measure(name), measure(activity), speech?.displayWidth ?? 0) * k;
    const h = ((name ? 24 : 0) + (activity ? 24 : 0) + (speech ? speech.displayHeight + 3 : 0)) * k;
    const center = THREE.MathUtils.clamp(x, w / 2 + 4, width - w / 2 - 4);
    const y = this.captions.place(center, bottom, w, h, Math.min(bottom - h, (speech ? 140 : 54) * k), 4 * k);
    if (y === null) return;
    bottom = y;
    g.globalAlpha = 1 - THREE.MathUtils.smoothstep(dist, 22, 30);
    if (name) {
      if (def.prop) this.label(name, center, bottom, '#57068c', '#fff');
      else this.label(name, center, bottom, '#fffef5f5');
      bottom -= 24 * k;
    }
    if (speech) {
      const sw = speech.displayWidth * k, sh = speech.displayHeight * k;
      g.drawImage(speech.canvas, center - sw / 2, bottom - sh, sw, sh);
      bottom -= sh + 3;
    }
    if (activity) this.label(activity, center, bottom, '#ffd477');
    g.globalAlpha = 1;
  }

  private marker(p: ScreenPoint, direction: Direction | null) {
    const { player, time, saveData } = this.world;
    const g = this.g, k = uiZoom();
    const h = player.height / S * p.scale;
    if (player.bubble?.visible) {
      const { canvas } = player.bubble, w = player.bubble.displayWidth * k, h = player.bubble.displayHeight * k;
      g.drawImage(canvas, p.x - w / 2, p.y - player.height / S * p.scale - h - 26 * k, w, h);
    }
    const bob = saveData.settings.reduceFlashing ? 0 : Math.sin(time.now / 250) * 3;
    chevron(g, p.x, p.y - h - 8 + bob, k);
    if (!direction) return;
    const [x, z] = direction.target;
    const dx = x - player.x, dz = z - player.y;
    if (Math.hypot(dx, dz) < 5) return;
    g.save();
    g.translate(p.x, p.y - h / 2);
    g.rotate(Math.atan2(dz * -Math.sin(this.camera.rotation.x), dx));
    g.translate(h / 2 + 20, 0);
    g.fillStyle = direction.urgent ? '#e63946' : direction.main ? '#ffb825' : '#8900e1';
    g.beginPath();
    g.moveTo(11, 0);
    g.lineTo(-9, -9);
    g.lineTo(-9, 9);
    g.fill();
    g.restore();
  }

  private collectible(img: Phaser.GameObjects.Text) {
    const p = this.project(img.x / S, img.depth / S);
    if (p.scale < 0 || p.scale < this.world.scale.height / 75) return;
    const g = this.g;
    g.save();
    g.globalAlpha = img.alpha;
    g.translate(p.x, p.y + (img.y - img.depth) * p.scale / S);
    g.rotate(img.rotation);
    const w = img.displayWidth * p.scale / S, h = img.displayHeight * p.scale / S;
    g.drawImage(img.canvas, -w * img.originX, -h * img.originY, w, h);
    g.restore();
  }

  draw(direction: Direction | null, exterior = false) {
    const w = this.world, g = this.g;
    const { width, height } = w.scale;
    g.clearRect(0, 0, width, height);
    this.hits.clear();
    if (exterior) return;
    for (const item of w.lost.artwork) this.collectible(item);
    const player = this.project(w.player.x, w.player.y);
    this.captions.reset();
    const speech = w.player.bubble, k = uiZoom();
    if (speech?.visible) this.captions.place(player.x, player.y - w.player.height / S * player.scale - 26 * k,
      speech.displayWidth * k, speech.displayHeight * k, 0);
    // Register speech first. Hit testing still uses each character's feet.
    for (const npc of w.npcs) if (npc.ch.bubble) this.character(npc, player);
    for (const npc of w.npcs) if (!npc.ch.bubble) this.character(npc, player);
    const beep = w.ambient.busCallout;
    if (beep) {
      const p = this.project(beep.x / S, (beep.y + 90) / S);
      this.label(beep.text, p.x, p.y - 7.5 * p.scale, '#fff');
    }
    if (w.player.sprite.visible) this.marker(player, direction);
    if (w.flash.fillAlpha && w.flash.alpha) {
      g.globalAlpha = w.flash.fillAlpha * w.flash.alpha;
      g.fillStyle = '#' + w.flash.fillColor.toString(16).padStart(6, '0');
      g.fillRect(0, 0, width, height);
      g.globalAlpha = 1;
    }
    drawFade(g, w.cameras.main.fadeEffect, width, height);
  }
}

export function chevron(g: CanvasRenderingContext2D, x: number, y: number, scale = 1) {
  g.save();
  g.translate(x, y);
  g.scale(scale, scale);
  g.beginPath();
  g.moveTo(-9, -10);
  g.lineTo(9, -10);
  g.lineTo(0, 0);
  g.closePath();
  g.strokeStyle = '#30233d';
  g.lineWidth = 4;
  g.lineJoin = 'round';
  g.stroke();
  g.fillStyle = '#ffd166';
  g.fill();
  g.restore();
}

export function drawFade(g: CanvasRenderingContext2D, fade: Phaser.Cameras.Scene2D.Effects.Fade, width: number, height: number) {
  if (fade.isRunning) {
    g.globalAlpha = fade.direction ? fade.progress : 1 - fade.progress;
    g.fillStyle = '#2e2a3a';
    g.fillRect(0, 0, width, height);
    g.globalAlpha = 1;
  }
}
