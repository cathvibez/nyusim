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

const ARI = { name: 'Ari', color: '#e76f51', emoji: '🎧', portrait: 'sprites/portrait_ari.png' };

export class SquirrelHeist {
  active = false;
  private x = 0;
  private y = 0;
  private target: Pt = [0, 0];
  private pause = 0;
  private t = 0;
  private bait?: Phaser.GameObjects.Image;
  private usedBait = false;
  private still = 0;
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
    if (this.bait) draw(this.bait, this.bait.x / S, this.bait.y / S, 0);
    if (this.dust?.visible) draw(this.dust, this.dust.x/S, this.dust.y/S, 0);
    for (const image of [this.img, this.pods, this.glint]) {
      if (image) draw(image, this.x, this.y, this.y - image.y / S);
    }
  }

  start(from: Pt) {
    if (this.active) return;
    this.active = true;
    this.t = 0;
    this.still = 0;
    this.usedBait = false;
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

    // Holding still offers one alternative to sprinting. The lure stays where
    // it landed, so the player can also intercept the return path.
    const canLure = !this.usedBait && this.t >= 3 && (dist <= 14 || this.still > 0);
    this.still = canLure && !p.moving ? this.still + dt : 0;
    if (this.still >= 1.2) {
      this.usedBait = true;
      this.target = [p.x, p.y];
      this.bait = this.scene.add.image(p.x * S, p.y * S, 'item_peanut')
        .setOrigin(.5, 1).setDisplaySize(26, 26).setDepth(p.y * S + 1);
      this.pause = 0;
    }
    if (this.pause > 0) {
      this.pause -= dt;
      // spooked early if you get close while it's catching its breath
      if (dist < 4.5 && this.pause > 0.25) this.pause = 0.25;
    } else {
      const dx = this.target[0] - this.x, dy = this.target[1] - this.y;
      const d = Math.hypot(dx, dy);
      const speed = this.bait ? 6 : dist < 7 ? 11 : 8.5; // walking (7.5) won't cut it; sprint (15) will
      if (d < 0.6) {
        this.bait?.destroy();
        this.bait = undefined;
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
    const hint = this.bait ? 'Coming back for the peanut!' :
      canLure ? (this.still > 0 ? '🥜 Hold still… ' + Math.floor(this.still / 1.2 * 100) + '%' : '🥜 Stop to lure it back') :
      this.pause > 0 ? 'Stopped! Catch it!' : distance < 6 ? 'Slowing at the tree…' : 'Sprint toward the arrow';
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
    this.bait?.destroy();
    this.bait = undefined;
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
    await say(ARI, `YOU GOT MY ${loot.toUpperCase()} BACK?! In ${time.toFixed(1)} seconds?! Here, $${reward}. And I'm never eating a granola bar near a tree again.`, ['No problem 😎']);
    endTalk();
  }

  private async lose() {
    this.cleanup();
    finishActivity('squirrels');
    persist();
    await say(ARI, `It went up the tree. It has my ${this.loot}. I think it’s building a dorm room.`, ['Sorry, Ari...']);
    endTalk();
  }
}
