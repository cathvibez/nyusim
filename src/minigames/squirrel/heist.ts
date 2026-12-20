import { parkOpen } from '../../content/park';
import { SPEAKERS } from '../../content/speakers';
// Mini-game: AirPod Heist. A squirrel steals Ari's AirPods; chase it through the park.
// Runs in the open world: the squirrel darts tree to tree, and you have to sprint to catch it.
import { finishActivity } from '../../game/activities';
import Phaser from 'phaser';
import type { WorldScene } from '../../scenes/WorldScene';
import { S } from '../../config';
import { Pt } from '../../world/geometry';
import { trees, parkBounds } from '../../world/mapData';
import { save, persist, addMoney, bumpFriend } from '../../game/state';
import { say, endTalk } from '../../ui/dialogue';
import { toast } from '../../ui/dom';

const LIMIT = 45; // real seconds
const CATCH_R = 1.4; // m


export class SquirrelHeist {
  active = false;
  private x = 0;
  private y = 0;
  private target: Pt = [0, 0];
  private pause = 0;
  private t = 0;
  private img?: Phaser.GameObjects.Image;
  private pods?: Phaser.GameObjects.Image;
  private dust?: Phaser.GameObjects.Image;
  private glint?: Phaser.GameObjects.Image;
  private get loot() {
    return (['AirPods', 'camera', 'iced coffee'] as const)[save.squirrel.heistWins % 3];
  }
  private parkTrees: Pt[];

  constructor(private scene: WorldScene) {
    const b = parkBounds;
    this.parkTrees = trees.filter(([x, y]) => x > b.minX + 3 && x < b.maxX - 3 && y > b.minY + 3 && y < b.maxY - 3);
  }

  /** Where the HUD arrow should point. */
  targetPoint(): Pt | null {
    return this.active ? [this.x, this.y] : null;
  }

  forEachSprite(draw: (image: Phaser.GameObjects.Image, x: number, z: number, lift: number) => void) {
    if (this.dust?.visible) draw(this.dust, this.dust.x/S, this.dust.y/S, 0);
    for (const image of [this.img, this.pods, this.glint]) {
      if (image) draw(image, this.x, this.y, this.y - image.y / S);
    }
  }

  start(from: Pt) {
    if (this.active) return;
    this.active = true;
    this.t = 0;
    this.x = from[0] + 2;
    this.y = from[1] + 1;
    this.pause = 0.6;
    this.pickTarget();
    this.img = this.scene.add.image(this.x * S, this.y * S, 'critter_squirrel').setOrigin(0.5, 1).setScale(0.75);
    this.dust = this.scene.add.image(0,0,'fx_speed_puff').setVisible(false);
    this.glint = this.scene.add.image(0,0,'item_coin').setOrigin(.5);
    this.pods = this.scene.add.image(0, 0, this.loot === 'camera' ? 'item_camera' : this.loot === 'iced coffee' ? 'item_iced_coffee' : 'item_earbuds').setOrigin(0.5, 1).setScale(0.45);
    toast('🐿️ GET THAT SQUIRREL! Run to catch it.', 'bad', 2400);
  }

  private pickTarget() {
    const p = this.scene.player;
    const away = (q: Pt) => (q[0] - this.x) * (this.x - p.x) + (q[1] - this.y) * (this.y - p.y);
    const near = this.parkTrees.filter((q) => {
      const d = Math.hypot(q[0] - this.x, q[1] - this.y);
      return d > 10 && d < 30;
    });
    const good = near.filter((q) => away(q) > 0);
    const pool = good.length && this.loot !== 'camera' ? good : near.length ? near : this.parkTrees;
    this.target = pool[Math.floor(Math.random() * pool.length)];
  }

  update(dt: number) {
    if (!this.active || !this.img) return;
    this.t += dt;
    const p = this.scene.player;
    const dist = Math.hypot(p.x - this.x, p.y - this.y);
    if (dist < CATCH_R) { void this.win(); return; }
    if (this.t >= LIMIT) { void this.lose(); return; }

    if (this.pause > 0) {
      this.pause -= dt;
      // spooked early if you get close while it's catching its breath
      if (dist < 4.5 && this.pause > 0.25) this.pause = 0.25;
    } else {
      const dx = this.target[0] - this.x, dy = this.target[1] - this.y;
      const d = Math.hypot(dx, dy);
      const speed = dist < 7 ? 11 : 8.5; // walking (7.5) won't cut it; sprint (15) will
      if (d < 0.6) {
        this.dust?.setPosition(this.x*S, this.y*S).setDepth(this.y*S-1);
        this.pause = 0.7 + Math.random() * 0.8; // pauses at the tree: your chance
        this.pickTarget();
      } else {
        const step = Math.min(d, speed * dt);
        this.x += (dx / d) * step;
        this.y += (dy / d) * step;
        this.img.setFlipX(dx > 0);
      }
    }
    const hop = this.pause > 0 ? 0 : Math.abs(Math.sin(this.t * 18)) * 5;
    this.img.setPosition(this.x * S, this.y * S - hop).setDepth(this.y * S);
    this.pods?.setPosition(this.x * S, this.y * S - 32 - hop).setDepth(this.y * S + 1);

    this.dust?.setVisible(this.pause > .25 && this.t > .65).setScale(.33 + this.pause * .25);
    this.glint?.setPosition(this.x*S+10, this.y*S-48-hop).setDepth(this.y*S+2).setScale(save.settings.reduceFlashing ? .14 : .15 + .09 * Math.sin(this.t*7));
    const distance = Math.hypot(this.target[0]-this.x,this.target[1]-this.y);
    const hint = this.pause > 0 ? 'Stopped! Catch it!' : distance < 6 ? 'Slowing at the tree…' : 'Sprint toward the arrow';
    const left = Math.max(0, LIMIT - this.t);
    this.scene.hud.setObjective(
      `<div class="obj-title">🐿️ AirPod Heist</div><div>${this.loot} · ${hint}</div><div class="obj-time">${Math.ceil(left)}s · ${Math.round(dist)}m away</div>`,
      left < 10,
    );
  }

  cancel() {
    if (this.active) this.cleanup();
  }

  private cleanup() {
    this.active = false;
    this.dust?.destroy(); this.glint?.destroy();
    this.dust = this.glint = undefined;
    this.img?.destroy();
    this.pods?.destroy();
    this.img = undefined;
    this.pods = undefined;
    this.scene.hud.setObjective(null);
  }

  private async win() {
    const time = this.t, loot = this.loot;
    this.cleanup();
    finishActivity('squirrels');
    save.squirrel.heistWins += 1;
    save.squirrel.heistBest = save.squirrel.heistBest ? Math.min(save.squirrel.heistBest, time) : time;
    const reward = save.squirrel.heistWins === 1 ? 8 : 4;
    addMoney(reward);
    bumpFriend('ari');
    persist();
    this.scene.flashScreen(0x2a9d8f);
    await say(SPEAKERS.ari, `YOU GOT MY ${loot.toUpperCase()} BACK?! In ${time.toFixed(1)} seconds?! Here, $${reward}. ${parkOpen() && !save.park?.trial ? 'Wait, I have an idea. Talk to me again when you catch your breath.' : 'No more granola bars near trees.'}`, ['You’re welcome. I need to sit down.']);
    endTalk();
  }

  private async lose() {
    this.cleanup();
    finishActivity('squirrels');
    persist();
    await say(SPEAKERS.ari, `It went up the tree. It has my ${this.loot}. I think it’s building a dorm room.`, ['Sorry, Ari. I almost had it.']);
    endTalk();
  }
}
