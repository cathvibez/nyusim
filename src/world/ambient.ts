import { localize } from '../ui/language';
// Ambient life: pigeons that scatter, squirrels that dart, and the NYU shuttle on Washington Sq South.
import Phaser from 'phaser';
import { S } from '../config';
import { Pt } from './geometry';
import { collision, fountain, trees, parkBounds, MAP_W, roads } from './mapData';
import type { Character } from './character';

interface Critter {
  img: Phaser.GameObjects.Image;
  kind: 'pigeon' | 'squirrel';
  x: number;
  y: number;
  lift: number;
  vx: number;
  vy: number;
  t: number; // time left in current action
  mode: 'idle' | 'move' | 'flee';
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);

export class Ambient {
  private critters: Critter[] = [];
  private bus: Phaser.GameObjects.Image;
  private busX = -12;
  private busWait = 3;
  private busY: number;
  private beep?: Phaser.GameObjects.Text;

  /** Pass ground position and altitude separately for the perspective camera. */
  forEachSprite(draw: (image: Phaser.GameObjects.Image, x: number, z: number, lift: number) => void) {
    for (const c of this.critters) draw(c.img, c.x, c.y, c.lift);
    draw(this.bus, this.busX, this.busY, 0);
  }

  get busCallout() { return this.beep; }

  constructor(private scene: Phaser.Scene) {
    // pigeons gather on the fountain plaza
    for (let i = 0; i < 10; i++) {
      const p = this.freeSpot(() => [fountain[0] + rand(-22, 22), fountain[1] + rand(14, 26)]);
      this.add('pigeon', p);
    }
    // squirrels live near trees inside the park
    const parkTrees = trees.filter(([x, y]) => x > parkBounds.minX && x < parkBounds.maxX && y > parkBounds.minY && y < parkBounds.maxY);
    for (let i = 0; i < 6; i++) {
      const t = parkTrees[Math.floor(Math.random() * parkTrees.length)];
      this.add('squirrel', this.freeSpot(() => [t[0] + rand(-2, 2), t[1] + rand(0.5, 2)]));
    }
    // shuttle: eastbound lane of Washington Square South
    const wss = roads.find((r) => r.name === 'Washington Square South');
    this.busY = (wss ? wss.line[0][1] : parkBounds.maxY + 5) + 2.6;
    this.bus = scene.add.image(-200, this.busY * S, 'vehicle_nyu_shuttle').setOrigin(0.5, 0.92).setScale(1.35).setFlipX(true);
  }

  private freeSpot(gen: () => Pt): Pt {
    for (let i = 0; i < 20; i++) {
      const p = gen();
      if (!collision.hitsCircle(p[0], p[1], 0.3)) return p;
    }
    return gen();
  }

  private add(kind: Critter['kind'], [x, y]: Pt) {
    const img = this.scene.add.image(x * S, y * S, kind === 'pigeon' ? 'critter_pigeon' : 'critter_squirrel')
      .setOrigin(0.5, 1).setScale(kind === 'pigeon' ? 0.55 : 0.6).setFlipX(Math.random() < 0.5);
    this.critters.push({ img, kind, x, y, lift: 0, vx: 0, vy: 0, t: rand(0, 3), mode: 'idle' });
  }

  update(dt: number, player: Character) {
    for (const c of this.critters) {
      const d = Math.hypot(c.x - player.x, c.y - player.y);
      if (c.mode !== 'flee' && d < (c.kind === 'pigeon' ? 2.6 : 3.2) && player.moving) {
        const ax = (c.x - player.x) / (d || 1), ay = (c.y - player.y) / (d || 1);
        const sp = c.kind === 'pigeon' ? rand(6, 9) : rand(5, 7);
        c.vx = ax * sp + rand(-1, 1);
        c.vy = ay * sp + rand(-1, 1);
        c.mode = 'flee';
        c.t = c.kind === 'pigeon' ? rand(0.9, 1.5) : rand(0.5, 0.9);
      }
      c.t -= dt;
      if (c.mode === 'flee') {
        this.step(c, dt, c.kind === 'pigeon');
        c.lift = c.kind === 'pigeon' ? Math.sin(Math.max(0, c.t) * 2.4) * 2.2 + 0.4 : 0;
        if (c.t <= 0) { c.mode = 'idle'; c.lift = 0; c.t = rand(1, 4); }
      } else if (c.mode === 'move') {
        this.step(c, dt, false);
        if (c.t <= 0) { c.mode = 'idle'; c.t = rand(0.6, 3.5); }
      } else if (c.t <= 0) {
        // little hop (pigeon) or dash (squirrel)
        const ang = rand(0, Math.PI * 2);
        const sp = c.kind === 'pigeon' ? 0.9 : 4.5;
        c.vx = Math.cos(ang) * sp;
        c.vy = Math.sin(ang) * sp;
        c.mode = 'move';
        c.t = c.kind === 'pigeon' ? rand(0.2, 0.5) : rand(0.25, 0.6);
      }
      if (Math.abs(c.vx) > 0.1) c.img.setFlipX(c.vx > 0);
      const peck = c.kind === 'pigeon' && c.mode === 'idle' ? Math.max(0, Math.sin(performance.now() / 160 + c.x)) * 1.2 : 0;
      c.img.setPosition(c.x * S, c.y * S - c.lift * S + peck).setDepth(c.lift > 0.3 ? 1e5 : c.y * S);
    }
    this.updateBus(dt, player);
  }

  private step(c: Critter, dt: number, flying: boolean) {
    const nx = c.x + c.vx * dt, ny = c.y + c.vy * dt;
    if (flying || !collision.hitsCircle(nx, ny, 0.2)) {
      c.x = Phaser.Math.Clamp(nx, 1, MAP_W - 1);
      c.y = ny;
    } else c.t = 0;
  }

  private updateBus(dt: number, player: Character) {
    if (this.busWait > 0) {
      this.busWait -= dt;
      this.bus.setVisible(false);
      return;
    }
    this.bus.setVisible(true);
    // brake for pedestrians in front of the bus
    const ahead = player.x > this.busX + 3 && player.x < this.busX + 9 && Math.abs(player.y - this.busY) < 3;
    if (ahead) {
      if (!this.beep) {
        this.beep = this.scene.add.text(this.busX * S, this.busY * S - 90, localize('BEEP BEEP 🚌'), {
          fontFamily: 'Fredoka Variable, sans-serif', fontSize: '15px', color: '#57068c', backgroundColor: '#ffffff', padding: { x: 6, y: 3 },
        }).setOrigin(0.5).setDepth(1e6);
        this.scene.time.delayedCall(1400, () => { this.beep?.destroy(); this.beep = undefined; });
      }
    } else {
      this.busX += 8 * dt;
    }
    this.bus.setPosition(this.busX * S, this.busY * S).setDepth(this.busY * S);
    this.beep?.setPosition(this.busX * S, this.busY * S - 90);
    if (this.busX > MAP_W + 12) {
      this.busX = -12;
      this.busWait = rand(10, 25);
    }
  }
}
