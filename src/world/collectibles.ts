// Lost & Found: places the hidden items in the world, sparkles the findable ones, and picks them up.
import Phaser from 'phaser';
import { S, PLAYER_RADIUS } from '../config';
import { COLLECTIBLES, Collectible, collect, isFound, SET_TITLE } from '../content/collectibles';
import { save, session, on } from '../game/state';
import { toast, modal, el } from '../ui/dom';
import { giveCard, FOUND_BALANCE } from '../game/subway';
import { Pt, centroid } from './geometry';
import { arch, areas, chessTables, collision, findBuilding, fountain, park, parkBounds, pois, trees } from './mapData';

const PICKUP_RANGE = 0.9; // m

const bounds = (poly: Pt[]) => ({
  minX: Math.min(...poly.map((p) => p[0])), maxX: Math.max(...poly.map((p) => p[0])),
  minY: Math.min(...poly.map((p) => p[1])), maxY: Math.max(...poly.map((p) => p[1])),
});

function inPoly([x, y]: Pt, poly: Pt[]) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Nearest spot to p the player can stand on (spiral search). */
function standable(p: Pt): Pt {
  const ok = (x: number, y: number) => !collision.hitsCircle(x, y, PLAYER_RADIUS + 0.1);
  if (ok(p[0], p[1])) return p;
  for (let r = 0.5; r < 12; r += 0.5) {
    for (let a = 0; a < 16; a++) {
      const x = p[0] + Math.cos((a / 16) * Math.PI * 2) * r, y = p[1] + Math.sin((a / 16) * Math.PI * 2) * r;
      if (ok(x, y)) return [x, y];
    }
  }
  return p;
}

/** Where each item hides, worked out from the real map so it survives map tweaks. */
export function collectibleSpots(): Record<string, Pt> {
  const nw: Pt = [parkBounds.minX + 4, parkBounds.minY + 4];
  const elm = [...trees].filter((t) => inPoly(t as Pt, park.poly))
    .sort((a, b) => Math.hypot(a[0] - nw[0], a[1] - nw[1]) - Math.hypot(b[0] - nw[0], b[1] - nw[1]))[0] as Pt | undefined;
  const gari = pois.find((p) => p.name.includes('Garibaldi'))?.p as Pt | undefined;
  const water = areas.find((a) => a.kind === 'water');
  const wb = water ? bounds(water.poly as Pt[]) : null;
  const ab = bounds(arch.poly as Pt[]);
  const chessLast = [...chessTables].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0];
  const bobst = bounds(findBuilding('Elmer Holmes Bobst Library').poly as Pt[]);
  const judson = bounds(findBuilding('Judson Memorial Church').poly as Pt[]);
  // the biggest lawn inside the park, well away from the paths
  const lawn = areas.filter((a) => a.kind === 'grass' && inPoly(centroid(a.poly as Pt[]), park.poly))
    .map((a) => ({ c: centroid(a.poly as Pt[]), b: bounds(a.poly as Pt[]) }))
    .sort((a, b) => (b.b.maxX - b.b.minX) * (b.b.maxY - b.b.minY) - (a.b.maxX - a.b.minX) * (a.b.maxY - a.b.minY))[0];

  const raw: Record<string, Pt> = {
    elm_acorn: elm ? [elm[0] + 0.9, elm[1] + 0.5] : nw,
    garibaldi_button: gari ? [gari[0] + 0.3, gari[1] - 1.3] : [fountain[0] + 50, fountain[1]],
    metrocard: wb ? [fountain[0] + 7.5, wb.maxY + 2.2] : [fountain[0], fountain[1] + 12],
    arch_key: [(ab.minX + ab.maxX) / 2 + 2.5, ab.minY - 1.2], // under the Arch's canopy, Fifth Ave side
    chess_pawn: chessLast ? [chessLast[0] - 1.1, chessLast[1] + 0.9] : [parkBounds.minX + 25, parkBounds.maxY - 20],
    bobst_bookmark: [bobst.minX + (bobst.maxX - bobst.minX) * 0.62, bobst.minY - 1.0], // tucked behind Bobst
    judson_rope: [(judson.minX + judson.maxX) / 2 - 3, judson.minY - 1.0], // behind the church
    potters_bone: lawn ? lawn.c : [parkCenter()[0], parkCenter()[1]],
  };
  const out: Record<string, Pt> = {};
  for (const [id, p] of Object.entries(raw)) out[id] = standable(p);
  return out;
}
const parkCenter = (): Pt => [(parkBounds.minX + parkBounds.maxX) / 2, (parkBounds.minY + parkBounds.maxY) / 2];

let audio: AudioContext | null = null;
function chime(big: boolean) {
  try {
    audio ??= new AudioContext();
    const notes = big ? [784, 988, 1175, 1568] : [988, 1319];
    notes.forEach((f, i) => {
      const t = audio!.currentTime + i * 0.09;
      const o = audio!.createOscillator(), g = audio!.createGain();
      o.type = 'triangle'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.18, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
      o.connect(g).connect(audio!.destination); o.start(t); o.stop(t + 0.4);
    });
  } catch { /* no audio, no problem */ }
}

interface Placed { c: Collectible; p: Pt; img: Phaser.GameObjects.Text; tween?: Phaser.Tweens.Tween }

export class Collectibles {
  private items: Placed[] = [];
  // Includes glints and items still animating after pickup.
  readonly artwork = new Set<Phaser.GameObjects.Text>();
  private sparkleTimer?: Phaser.Time.TimerEvent;

  private spots: Record<string, Pt>;

  constructor(private scene: Phaser.Scene) {
    this.spots = collectibleSpots();
    this.spawnMissing();
    on('day-redo', () => this.spawnMissing());
    // findable ones glint now and then, so a corner poking out from behind a building gives them away
    this.sparkleTimer = scene.time.addEvent({ delay: 2600, loop: true, callback: () => this.sparkle() });
    if (import.meta.env.DEV) (window as unknown as { __lost: unknown }).__lost = { spots: this.spots, items: this.items, self: this };
  }

  private spawnMissing() {
    for (const c of COLLECTIBLES) {
      if (isFound(c.id) || this.items.some((it) => it.c.id === c.id)) continue;
      const p = this.spots[c.id];
      const hard = c.tier === 'hard';
      const img = this.scene.add.text(p[0] * S, p[1] * S + 4, c.emoji, { fontSize: hard ? '15px' : '19px', resolution: 2 })
        .setOrigin(0.5, 1).setDepth(p[1] * S).setAlpha(hard ? 0.92 : 1);
      this.track(img);
      this.items.push({ c, p, img });
    }
  }

  private track(img: Phaser.GameObjects.Text) {
    this.artwork.add(img);
    img.once('destroy', () => this.artwork.delete(img));
  }

  private sparkle() {
    if (save.settings.reduceFlashing) return;
    for (const it of this.items) {
      if (it.c.tier === 'hard' || Math.random() < 0.35) continue;
      const star = this.scene.add.text(it.img.x + 6, it.img.y - 18, '✦', { fontSize: '13px', color: '#fff6a8', resolution: 2 })
        .setOrigin(0.5).setDepth(it.img.depth + 0.1).setScale(0.3);
      this.track(star);
      this.scene.tweens.add({ targets: star, scale: 1.1, alpha: { from: 1, to: 0 }, angle: 90, duration: 700, ease: 'Sine.easeOut', onComplete: () => star.destroy() });
      this.scene.tweens.add({ targets: it.img, scale: 1.18, duration: 160, yoyo: true, ease: 'Sine.easeInOut' });
    }
  }

  /** Call every frame with the player's position (m). */
  update(x: number, y: number) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      if (Math.hypot(it.p[0] - x, it.p[1] - y) > PICKUP_RANGE) continue;
      this.items.splice(i, 1);
      this.pickUp(it);
    }
  }

  private pickUp(it: Placed) {
    const r = collect(it.c.id);
    this.scene.tweens.add({ targets: it.img, y: it.img.y - 26, scale: 1.6, alpha: 0, duration: 450, ease: 'Back.easeOut', onComplete: () => it.img.destroy() });
    if (!r) return;
    chime(r.complete);
    toast(`${it.c.emoji} Found ${r.count} / ${COLLECTIBLES.length} · ${it.c.name}  +$${r.reward}`, 'good', 3600);
    setTimeout(() => toast(it.c.fact, 'info', 6000), 500);
    if (it.c.id === 'metrocard') {
      giveCard('found', FOUND_BALANCE);
      if (save.flags.story) toast('MetroCard saved · $' + FOUND_BALANCE.toFixed(2) + ' for the subway', 'good');
      else setTimeout(() => subwayUnlockedModal(this.scene), 900);
    }
    if (r.complete) setTimeout(() => toast(`🏅 Full set! You're officially a ${SET_TITLE}. Check 🧳 Lost & Found on your phone.`, 'good', 6000), 1200);
  }

  destroy() { this.sparkleTimer?.remove(); this.items.forEach((it) => it.img.destroy()); this.items = []; }
}

function subwayUnlockedModal(scene: Phaser.Scene) {
  session.busy = true;
  let goMap = false;
  const m = modal('subway unlock', () => { session.busy = false; if (goMap) scene.events.emit('show-on-map', 'W 4 St station'); });
  const cards: { icon: string; title: string; line: string; btn: string }[] = [
    { icon: '🚇', title: 'Subway unlocked!', line: 'This old MetroCard still works.', btn: 'Nice →' },
    { icon: '💳', title: `$${FOUND_BALANCE.toFixed(2)} left on it`, line: 'Enough for one ride. Maybe two, if you’re lucky.', btn: 'Where do I ride? →' },
    { icon: '📍', title: 'W 4 St station', line: 'A short walk west of the park.', btn: 'Show me on the map' },
  ];
  const show = (i: number) => {
    const c = cards[i];
    m.card.replaceChildren(
      el('div', { className: 'unlock-badge', text: c.icon }),
      el('h2', { text: c.title }),
      el('p', { text: c.line }),
      el('div', { className: 'unlock-dots' }, cards.map((_, j) => el('i', { className: j === i ? 'on' : '' }))),
      el('div', { className: 'btn-row' }, [el('button', { className: 'primary', text: c.btn, onClick: () => {
        if (i < cards.length - 1) return show(i + 1);
        goMap = true;
        m.close();
      } })]),
    );
  };
  show(0);
}
