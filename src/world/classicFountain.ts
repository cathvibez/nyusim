import Phaser from 'phaser';
import { S } from '../config';
import { fountainBasin } from './mapData';
import { pierRadius, piers, plume, poolRadius, steps, streams, waterLevel } from './fountainDesign';

type Context = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const ink = '#2e2a3a';
const width = 320, height = 216, waterY = 124;
const key = 'classic-fountain';
const frames = 16;
const rxPixels = 149, rzPixels = 84;
const unit = rxPixels / fountainBasin.rx, depth = rzPixels / fountainBasin.rx;
const lift = 11;

function oval(c: Context, x: number, y: number, rx: number, ry: number, fill: string | CanvasGradient, outline?: string) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, TAU);
  c.fillStyle = fill;
  c.fill();
  if (outline) {
    c.strokeStyle = outline;
    c.lineWidth = 1.25;
    c.stroke();
  }
}

function line(c: Context, x: number, y: number, dx: number, dy: number, color: string, weight = 1) {
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x + dx, y + dy);
  c.lineWidth = weight;
  c.strokeStyle = color;
  c.stroke();
}

function granite(c: Context, radius: number, y: number, rise: number) {
  const rx = radius * unit, ry = radius * depth;
  const face = c.createLinearGradient(-rx, 0, rx, 0);
  face.addColorStop(0, '#817476');
  face.addColorStop(0.28, '#b2a294');
  face.addColorStop(0.65, '#978782');
  face.addColorStop(1, '#63596a');
  oval(c, 0, y + rise, rx, ry, face, ink);
  for (let i = 1; i < 24; i++) {
    const a = i * TAU / 48;
    line(c, Math.cos(a) * rx, y + Math.sin(a) * ry, 0, rise, '#493f4bc9');
  }
}

// Clip each successive tread to the opening above it. The far risers
// show in full while the near ones disappear behind the coping.
function basin(c: Context) {
  const stone = ['#c4b9ae', '#ded2bc', '#d3c6b5', '#c6b9ad', '#dfcfb8', '#d1c3b4', '#cec0b2'];
  let seed = 351;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  granite(c, steps[0].outer, -4, 4);
  granite(c, steps[0].outer - 0.16, -11, 7);
  granite(c, steps[0].outer, -steps[0].top * lift, steps[0].top * lift - 11);
  c.save();
  for (const [row, { outer, inner, top }] of steps.entries()) {
    const y = -top * lift, rx = outer * unit, ry = outer * depth;
    oval(c, 0, y, rx, ry, stone[2], '#534a54');
    const count = 48 - 4 * row;
    for (let i = 0; i < count; i++) {
      const a = (i + row * 0.5) * TAU / count, b = a + TAU / count;
      c.beginPath();
      c.ellipse(0, y, rx - 0.7, ry - 0.7, 0, a, b);
      c.ellipse(0, y, inner * unit - 1, inner * depth - 1, 0, b, a, true);
      c.fillStyle = stone[Math.floor(rand() * stone.length)];
      c.fill();
      const dx = Math.cos(a), dy = Math.sin(a);
      line(c, rx * dx, y + ry * dy, (inner - outer) * unit * dx, (inner - outer) * depth * dy, '#6c6366cb');
      for (let j = 0; j < 6; j++) {
        const t = a + rand() * (b - a), r = inner + rand() * (outer - inner);
        c.fillStyle = j % 2 ? '#fff4de80' : '#584e633d';
        c.fillRect(Math.round(Math.cos(t) * unit * r), Math.round(y + Math.sin(t) * depth * r), 1 + j % 2, 1);
      }
    }
    c.beginPath();
    c.ellipse(-0.5, y - 0.25, rx - 0.5, ry - 0.5, 0, 0.28, Math.PI * 1.65);
    c.strokeStyle = '#fff0d4';
    c.lineWidth = 1.25;
    c.stroke();
    oval(c, 0, y, inner * unit, inner * depth, row === 0 ? '#726572' : '#635966', '#4a404e');
    c.clip();
  }
  const rx = poolRadius * unit, ry = poolRadius * depth;
  const pool = c.createLinearGradient(0, -ry, 0, ry);
  pool.addColorStop(0, '#304e5e');
  pool.addColorStop(0.18, '#44797d');
  pool.addColorStop(0.48, '#549e9c');
  pool.addColorStop(0.82, '#79c0ba');
  pool.addColorStop(1, '#427884');
  oval(c, 0, -waterLevel * lift, rx, ry, pool, '#324656');
  c.clip();
  // Narrow streaks of broken sky, reflected greenery and sunlit stone.
  for (let i = 0; i < 920; i++) {
    const x = Math.round((rand() * 2 - 1) * rx), y = Math.round((rand() * 2 - 1) * ry);
    const shade = Math.hypot(x / rx, y / ry) > 0.83;
    c.fillStyle = shade ? (i % 3 ? '#213e5666' : '#ffe4a880') : (i % 3 ? '#22587640' : '#c8ffed80');
    c.fillRect(x, y, 1 + Math.floor(rand() * 7), 1 + i % 2);
  }
  for (const { x, z } of piers) {
    for (let i = 0; i < 18; i++) {
      const r = poolRadius - rand() * 1.8;
      c.fillStyle = i % 4 ? '#2b414c70' : '#ffeac780';
      c.fillRect(Math.round(x * unit * r - 9 + rand() * 12), Math.round(z * depth * r + (rand() - 0.5) * 8), 7, 2);
    }
  }
  c.restore();
}

// Square granite piers with splayed bases, recessed panels and dark capstones.
function pier(c: Context, { x, z, angle }: typeof piers[number]) {
  c.save();
  c.translate(pierRadius * unit * x, pierRadius * depth * z);
  oval(c, 2, 0, 12, 5, '#372b4544');
  const block = (bottom: number, top: number, base: number, cap: number, face: string, shade: string, lid: string) => {
    const corners = (r: number, y: number) => Array.from({ length: 4 }, (_, i) => {
      const a = angle + (i + 0.5) * Math.PI / 2;
      return [Math.cos(a) * r * Math.SQRT2, Math.sin(a) * r * Math.SQRT2 * depth / unit - y];
    });
    const b = corners(base, bottom), t = corners(cap, top);
    const panel = (points: number[][], color: string) => {
      c.beginPath();
      for (const [px, py] of points) c.lineTo(px, py);
      c.closePath();
      c.fillStyle = color;
      c.fill();
      c.lineWidth = 1;
      c.strokeStyle = ink;
      c.stroke();
    };
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      if (b[i][0] - b[j][0] < 0.1) continue;
      panel([b[i], b[j], t[j], t[i]], b[i][1] >= b[j][1] - 0.1 ? face : shade);
      if (top === 16) {
        // Inset the panel on the visible plane, including the diagonal posts.
        const inset = (u: number, v: number) => [0, 1].map(k =>
          (b[i][k] * (1 - u) + b[j][k] * u) * (1 - v) + (t[i][k] * (1 - u) + t[j][k] * u) * v);
        panel([inset(0.18, 0.22), inset(0.82, 0.22), inset(0.82, 0.78), inset(0.18, 0.78)], '#dfc8a5');
      }
    }
    panel(t, lid);
  };
  block(1, 6, 9, 8, '#968582', '#726572', '#c4b4a4');
  block(6, 16, 7.5, 6.4, '#ccbaa2', '#918181', '#dfcdac');
  block(16, 19, 8.8, 8.8, '#aa9990', '#82727a', '#e8d7bb');
  block(19, 22, 7.5, 4.8, '#999189', '#706873', '#c9bcb1');
  oval(c, 0, -22, 3.5, 1.9, '#574f57', ink);
  c.fillStyle = '#e3cfaa';
  c.fillRect(-2, -23, 3, 1);
  c.restore();
}

function ripples(c: Context, t: number) {
  for (let i = 0; i < 5; i++) {
    const u = (i + t) / 5, r = 16 + u * 92;
    c.globalAlpha = Math.sin(Math.PI * u) * 0.68;
    for (let j = 0; j < 16; j++) {
      const a = j * TAU / 16 + Math.sin(j * 7 + r / 45) * 0.12;
      c.beginPath();
      c.ellipse(0, -2, r, r * depth / unit, 0, a, a + 0.14 + 0.11 * Math.cos(j * 5 + r / 17));
      c.lineWidth = 1.2 + Math.cos(j * 3 + r * 0.1) * 0.5;
      c.strokeStyle = j % 4 ? '#d6fff1' : '#216179';
      c.stroke();
    }
  }
  c.globalAlpha = 1;
  for (let i = 0; i < 56; i++) {
    const a = i * 2.4, r = 24 + i * 23 % 82;
    const x = Math.round(r * Math.cos(a)), y = Math.round(r * Math.sin(a) * 0.5);
    const sparkle = Math.max(0, Math.sin(a + TAU * t));
    c.fillStyle = '#edfff9';
    c.fillRect(x, y, Math.round(6 * sparkle), 1);
    if (sparkle > 0.97) c.fillRect(x + 2, y - 2, 1, 5);
  }
}

function jet(c: Context, stream: typeof streams[number], t: number, i: number) {
  const { x, z, from, to, start, arc, central, end } = stream;
  const x0 = x * from * unit, x1 = x * to * unit;
  const y0 = z * from * depth - start * lift, y1 = z * to * depth - waterLevel * lift;
  const h = arc * lift + Math.sin(t * TAU + i) * (central ? 3 : 0.8);
  if (!central) {
    oval(c, x0, y0, 2.5, 2, '#bc9863', '#453946');
    const phase = (i * 0.38 + t) % 1;
    c.globalAlpha = 1 - phase;
    oval(c, x1, y1, 5 + 12 * phase, 2 + 6 * phase, '#b7f9ed3b', '#dcfff5');
    c.globalAlpha = 1;
    oval(c, x1, y1, 8, 3, '#c4fff1b0');
    for (let j = 0; j < 10; j++) {
      const u = (j / 10 + 2 * t) % 1;
      c.fillStyle = '#f4fffa';
      c.fillRect(Math.round(x1 + u * Math.sin(j * 8 + i) * 11), Math.round(y1 - 4 * u * (1 - u) * (2 + j * 0.6)), 2, 1);
    }
  }
  c.beginPath();
  c.moveTo(x0, y0);
  c.quadraticCurveTo(x0 + (x1 - x0) * end / 2, y0 + ((y1 - y0) / 2 - 2 * h) * end,
    x0 + (x1 - x0) * end, y0 + (y1 - y0) * end - 4 * h * end * (1 - end));
  c.strokeStyle = central ? '#c8fbff6b' : '#7dd7ecad';
  c.lineWidth = central ? 2.1 : 2.6;
  c.stroke();
  c.strokeStyle = central ? '#efffff88' : '#f9fff5';
  c.lineWidth = 1;
  c.stroke();
  const count = central ? 36 : 22;
  for (let j = 0; j < count; j++) {
    const u = (j / count + t + i * 0.37) % 1;
    const spread = u * (central ? 12 : 4);
    const px = x0 + (x1 - x0) * u + Math.sin(j * 13 + i) * spread;
    const py = y0 + (y1 - y0) * u - 4 * h * u * (1 - u) + Math.cos(j * 33 + i) * spread * 0.72;
    c.fillStyle = j % 3 ? '#fafffff2' : '#a1ddf2c9';
    c.fillRect(Math.round(px), Math.round(py), 1 + j % 2, central ? 1 + Math.round(7 * Math.abs(0.5 - u)) : 1 + j % 2);
  }
}

function spray(c: Context, t: number) {
  ripples(c, t);
  for (const [i, stream] of streams.entries()) if (stream.z < -0.1) jet(c, stream, t, i);
  oval(c, 1, 0, 24, 11, '#c3fff2a0');
  oval(c, 0, -2, 18, 9, '#514f59', ink);
  oval(c, 0, -5, 18, 9, '#b3aaa0', '#534d58');
  oval(c, 0, -5, 15, 7, '#627278', '#e7d7bf');
  const mist = c.createRadialGradient(0, -31, 0, 0, -31, 28);
  mist.addColorStop(0, '#f5ffffef');
  mist.addColorStop(1, '#d4ffff00');
  c.save();
  c.scale(1, 1.94);
  c.fillStyle = mist;
  c.fillRect(-28, -59, 56, 56);
  c.restore();
  for (const [i, stream] of plume.entries()) jet(c, stream, t, i);
  for (let i = 0; i < 95; i++) {
    const u = (i / 95 + t) % 1;
    const h = 101 + Math.cos(i * 4.3) * 14;
    const x = Math.round(Math.sin(i * 9.37) * (3 + u * 14)), y = Math.round(-5 - 4 * h * u * (1 - u));
    c.fillStyle = i % 3 ? '#c5f3fbd6' : '#ffffff';
    c.fillRect(x - 1, y, 2, Math.round(2 + 11 * Math.abs(u - 0.5)));
  }
  line(c, -1, -99, 0, 93, '#f4ffff', 2);
  for (const [i, stream] of streams.entries()) if (stream.z >= -0.1) jet(c, stream, t, i);
}

/** One sprite and a looping local animation. No per-frame canvas uploads. */
export function placeFountain(scene: Phaser.Scene) {
  const still = document.createElement('canvas');
  still.width = width;
  still.height = height;
  const base = still.getContext('2d')!;
  base.translate(width / 2, waterY);
  basin(base);
  for (const p of piers) pier(base, p);
  const sheet = document.createElement('canvas');
  sheet.width = width * 4;
  sheet.height = height * 4;
  const c = sheet.getContext('2d')!;
  for (let i = 0; i < frames; i++) {
    c.save();
    c.translate(i % 4 * width, Math.floor(i / 4) * height);
    c.drawImage(still, 0, 0);
    c.translate(width / 2, waterY);
    spray(c, i / frames);
    c.restore();
  }
  const texture = scene.textures.addCanvas(key, sheet)!;
  texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
  for (let i = 0; i < frames; i++) texture.add(i, 0, i % 4 * width, Math.floor(i / 4) * height, width, height);
  const { x, z, rx, rz } = fountainBasin;
  const front = (z + rz) * S;
  const sprite = scene.add.sprite(x * S, front, key, 0).setOrigin(0.5, (waterY + rzPixels) / height);
  sprite.setScale(rx * S / rxPixels, rz * S / rzPixels);
  sprite.anims.create({ key, frames: sprite.anims.generateFrameNumbers(key, { start: 0, end: frames - 1 }), frameRate: 16, repeat: -1 });
  sprite.setDepth(z * S).play(key);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.textures.remove(key));
  return sprite;
}
