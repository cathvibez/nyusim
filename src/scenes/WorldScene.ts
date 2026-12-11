import Phaser from 'phaser';
import { BIKE_SPEED, S, WALK_SPEED, SPRINT_SPEED, PLAYER_RADIUS, INTERACT_RANGE, TIME_SCALE, COLORS, CHAR_SCALE } from '../config';
import { MapRenderer } from '../world/mapRenderer';
import { Character, Look } from '../world/character';
import { preloadSprites, postprocessSprites, STUDENT_SHEETS } from '../world/sprites';
import { Ambient } from '../world/ambient';
import { openPause } from '../ui/pause';
import {
  MAP_W, MAP_H, collision, findBuilding, chessTables, fountain, arch, parkBounds, parkCenter, Building,
} from '../world/mapData';
import { Pt, centroid } from '../world/geometry';
import { npcDefs, NpcDef, GameHooks, STUDENT_LOOKS, STUDENT_BARKS } from '../content/npcs';
import { session, save, persist, emit, Settings } from '../game/state';
import { Hud } from '../ui/hud';
import { openPhone } from '../ui/phone';
import { checkReminders } from '../game/reminders';
import { toast, uiRoot } from '../ui/dom';
import { RaceController } from '../game/race';
import { openChess } from '../minigames/chess/chessGame';
import { openAlbert } from '../minigames/albert/albert';
import { openLunchRush } from '../minigames/lunch/lunchRush';
import { openJazzHands } from '../minigames/piano/jazzHands';
import { openLookalike } from '../minigames/lookalike/lookalike';
import { openSquirrelWhisperer } from '../minigames/squirrel/whisperer';
import { SquirrelHeist } from '../minigames/squirrel/heist';

interface Npc {
  def: NpcDef;
  ch: Character;
  home: Pt;
  target?: Pt;
  wait: number;
  barkCd: number;
  chaseCd: number;
  prop?: Phaser.GameObjects.Graphics;
  badge?: Phaser.GameObjects.Text;
  temp?: boolean;
}

const PLAYER_LOOK: Look = { skin: 0xf1c27d, hair: 0x3b2314, top: COLORS.violet, bottom: 0x2c3e50, extra: 'hoodie' };

export class WorldScene extends Phaser.Scene {
  map!: MapRenderer;
  player!: Character;
  npcs: Npc[] = [];
  heist!: SquirrelHeist;
  hud!: Hud;
  race!: RaceController;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private nearest: Npc | null = null;
  private overview = false;
  private travelPins: Phaser.GameObjects.GameObject[] = [];
  private traveling = false;
  private zoomLevel = 1;
  private arrow!: Phaser.GameObjects.Graphics;
  private flash!: Phaser.GameObjects.Rectangle;
  hooks!: GameHooks;

  private ambient!: Ambient;

  constructor() {
    super('world');
  }

  preload() {
    preloadSprites(this);
  }

  create() {
    postprocessSprites(this);
    this.map = new MapRenderer(this);
    this.map.build();

    this.hooks = {
      openChess: (id) => this.runModal((done) => openChess(id, done)),
      openAlbert: () => this.runModal((done) => openAlbert(done)),
      openLunchRush: () => this.runModal((done) => openLunchRush(done)),
      openJazzHands: () => this.runModal((done) => openJazzHands(done)),
      openLookalike: () => this.runModal((done) => openLookalike(done)),
      openSquirrelWhisperer: () => this.runModal((done) => openSquirrelWhisperer(done)),
      startHeist: () => this.heist.start([this.player.x, this.player.y]),
      heistActive: () => this.heist.active,
      startRace: () => this.race.start(),
      flashScreen: (c) => this.flashScreen(c),
      playerHasHalalBuff: () => performance.now() < session.halalBuffUntil,
      raceActive: () => this.race.active,
      spendRaceTime: (sec) => this.race.spend(sec),
    };

    this.spawnProps();
    this.spawnNpcs();
    this.markTreesCoveringNpcs();
    this.spawnStudents(16);

    let start: Pt = [fountain[0] - 2, fountain[1] + 17];
    const spot = save.spot;
    if (spot && Number.isFinite(spot.x) && Number.isFinite(spot.y) && spot.x > 0 && spot.x < MAP_W && spot.y > 0 && spot.y < MAP_H
      && !collision.hitsCircle(spot.x, spot.y, PLAYER_RADIUS)) {
      start = [spot.x, spot.y];
      if (Number.isFinite(spot.clock)) session.clock = spot.clock;
    }
    this.player = new Character(this, 'player', PLAYER_LOOK, start[0], start[1], undefined, { kind: 'sheet', key: 'student' });
    this.ambient = new Ambient(this);

    const cam = this.cameras.main;
    cam.setBounds(0, 0, MAP_W * S, MAP_H * S);
    cam.setBackgroundColor('#d9d2c3');
    cam.startFollow(this.player.sprite, true, 0.12, 0.12, 0, 20);
    this.zoomLevel = this.defaultZoom() * save.settings.zoom;
    cam.setZoom(this.zoomLevel);
    this.scale.on('resize', () => !this.overview && cam.setZoom(this.zoomLevel));

    this.arrow = this.add.graphics().setDepth(1e7);
    this.flash = this.add.rectangle(0, 0, 10, 10, 0xff0000, 0).setScrollFactor(0).setOrigin(0).setDepth(1e8);

    this.hud = new Hud({
      onAction: () => this.interact(),
      onPhone: () => this.phone(),
      onZoom: (d) => this.zoom(d),
      onPause: () => this.pause(),
    });
    this.applySettings(save.settings);
    this.race = new RaceController(this);
    this.heist = new SquirrelHeist(this);

    const kb = this.input.keyboard!;
    this.keys = kb.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,SHIFT,E,P,M,ESC') as Record<string, Phaser.Input.Keyboard.Key>;
    kb.on('keydown-E', () => this.interact());
    kb.on('keydown-SPACE', () => this.interact());
    kb.on('keydown-P', () => this.phone());
    kb.on('keydown-R', () => !session.busy && this.hud.toggleRun());
    kb.on('keydown-M', () => this.toggleOverview());
    kb.on('keydown-ESC', () => (this.overview ? this.toggleOverview() : this.pause()));
    kb.on('keydown-PLUS', () => this.zoom(1));
    kb.on('keydown-MINUS', () => this.zoom(-1));
    this.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => this.zoom(dy < 0 ? 1 : -1, 0.08));
    // don't let Phaser swallow keys while typing in DOM inputs
    kb.disableGlobalCapture();

    // remember where we are so a refresh / tab discard / dev reload doesn't reset to the fountain
    this.time.addEvent({ delay: 4000, loop: true, callback: () => this.rememberSpot() });
    const onHide = () => { this.rememberSpot(); persist(); };
    window.addEventListener('pagehide', onHide);
    document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && onHide());

    emit('world-ready');
  }

  defaultZoom() {
    const w = this.scale.width, h = this.scale.height;
    return Phaser.Math.Clamp(Math.min(w / 1100, h / 700), 0.55, 1.25);
  }

  // ---------------------------------------------------------------- spawning
  private doorOutside(b: Building, d = 1.6): Pt {
    const c = centroid(b.poly);
    const dx = b.door[0] - c[0], dy = b.door[1] - c[1];
    const l = Math.hypot(dx, dy) || 1;
    return [b.door[0] + (dx / l) * d, b.door[1] + (dy / l) * d];
  }

  private anchors() {
    const silver = findBuilding('Silver Center for Arts and Science');
    const kimmel = findBuilding('Helen and Martin Kimmel Center for University Life');
    const bobst = findBuilding('Elmer Holmes Bobst Library');
    const tablesSorted = [...chessTables].sort((a, b) => a[1] - b[1] || a[0] - b[0]);
    const chessSeat = (i: number): Pt => {
      const t = tablesSorted[Math.min(i, tablesSorted.length - 1)] ?? [parkBounds.minX + 25, parkBounds.maxY - 25];
      return [t[0], t[1] + 1.1];
    };
    const ac = centroid(arch.poly);
    return {
      silverGuard: this.doorOutside(silver, 1.4),
      halalCart: [270, 199.8] as Pt,
      chess: [chessSeat(0), chessSeat(Math.floor(tablesSorted.length / 2)), chessSeat(tablesSorted.length - 1)],
      piano: [fountain[0] + 2, fountain[1] + 15.5] as Pt,
      arch: [ac[0], ac[1]] as Pt,
      kimmel: [this.doorOutside(kimmel, 2)[0], parkBounds.maxY - 1.6] as Pt, // park-side curb across from Kimmel
      bobst: this.doorOutside(bobst, 1.3),
      fountain,
    };
  }

  private spawnProps() {
    // halal cart (pixel sprite)
    const cx = 273.2 * S, cy = 201.4 * S;
    this.add.ellipse(cx, cy - 2, 46, 12, 0x000000, 0.18).setDepth(cy - 1);
    this.add.image(cx, cy, 'prop_halal_cart').setOrigin(0.5, 1).setScale(0.78).setDepth(cy);
    collision.add([[271.4, 199.9], [275, 199.9], [275, 201.4], [271.4, 201.4]]);

    // the piano is part of the piano guy's sprite; just block it
    collision.add([[fountain[0] + 0.2, fountain[1] + 14.6], [fountain[0] + 3.6, fountain[1] + 14.6], [fountain[0] + 3.6, fountain[1] + 15.3], [fountain[0] + 0.2, fountain[1] + 15.3]]);
  }

  private spawnNpcs() {
    for (const def of npcDefs(this.anchors())) {
      const [x, y] = def.at();
      const ch = new Character(this, `npc_${def.id}`, def.look, x, y, def.prop ? undefined : def.name, def.art);
      const npc: Npc = { def, ch, home: [x, y], wait: Math.random() * 3, barkCd: 2 + Math.random() * 6, chaseCd: 8 };
      if (def.game) {
        npc.badge = this.add.text(0, 0, def.game, {
          fontFamily: 'Fredoka Variable, sans-serif', fontSize: '13px', fontStyle: '700', color: '#2e2a3a',
          backgroundColor: '#ffd166', padding: { x: 6, y: 3 },
        }).setOrigin(0.5, 1).setDepth(1e6 + 5);
      }
      if (def.prop === 'kiosk') {
        ch.setVisible(false);
        const g = this.add.graphics().setDepth(y * S);
        const X = x * S, Y = y * S;
        g.fillStyle(0x000000, 0.18).fillEllipse(X, Y + 2, 34, 10);
        g.fillStyle(0x6b4a33).fillRect(X - 16, Y - 16, 32, 16);
        g.fillStyle(0x222831).fillRect(X - 11, Y - 34, 22, 16);
        g.fillStyle(0x7fd1ff).fillRect(X - 9, Y - 32, 18, 12);
        g.fillStyle(COLORS.violet).fillRect(X - 9, Y - 32, 18, 3);
        npc.prop = g;
        this.add.text(X, Y - 40, 'ALBERT', { fontFamily: 'Fredoka Variable, sans-serif', fontSize: '12px', color: '#fff', backgroundColor: '#57068c', padding: { x: 4, y: 1 }, fontStyle: '700' })
          .setOrigin(0.5, 1).setDepth(1e6);
      }
      this.npcs.push(npc);
    }
  }

  private markTreesCoveringNpcs() {
    for (const t of this.map.treeSprites) {
      const top = t.canopy.y - t.canopy.displayHeight;
      t.coversNpc = this.npcs.some((n) => {
        if (n.def.behavior !== 'static') return false;
        const nx = n.ch.x * S, ny = n.ch.y * S;
        return ny < t.y && ny > top + 8 && Math.abs(nx - t.x) < t.r * 0.8;
      });
    }
  }

  spawnStudents(n: number, near?: Pt, spread = 0) {
    const out: Npc[] = [];
    for (let i = 0; i < n; i++) {
      let p: Pt = [0, 0];
      for (let tries = 0; tries < 30; tries++) {
        p = near
          ? [near[0] + (Math.random() - 0.5) * spread, near[1] + (Math.random() - 0.5) * spread]
          : [parkBounds.minX + 8 + Math.random() * (parkBounds.maxX - parkBounds.minX - 16), parkBounds.minY + 8 + Math.random() * (parkBounds.maxY - parkBounds.minY - 16)];
        if (!collision.hitsCircle(p[0], p[1], 0.6)) break;
      }
      const look = STUDENT_LOOKS[Math.floor(Math.random() * STUDENT_LOOKS.length)];
      const sheet = STUDENT_SHEETS[1 + Math.floor(Math.random() * (STUDENT_SHEETS.length - 1))];
      const ch = new Character(this, sheet, look, p[0], p[1], undefined, { kind: 'sheet', key: sheet });
      const def: NpcDef = {
        id: `student${this.npcs.length}`, name: '', look, behavior: 'wander', at: () => p,
        speaker: { name: 'Student', color: '#57068c' }, barks: STUDENT_BARKS, wanderRadius: near ? 15 : 60, speed: 1.4 + Math.random() * 0.9,
      };
      const npc: Npc = { def, ch, home: p, wait: Math.random() * 4, barkCd: 4 + Math.random() * 20, chaseCd: 0, temp: !!near };
      this.npcs.push(npc);
      out.push(npc);
    }
    return out;
  }

  spawnTemp(def: NpcDef): Npc {
    const [x, y] = def.at();
    const ch = new Character(this, `npc_${def.id}`, def.look, x, y, def.name || undefined, def.art);
    const npc: Npc = { def, ch, home: [x, y], wait: 0, barkCd: 1, chaseCd: 0, temp: true };
    this.npcs.push(npc);
    return npc;
  }

  clearTemps() {
    this.npcs = this.npcs.filter((n) => {
      if (n.temp) n.ch.destroy();
      return !n.temp;
    });
  }

  // ---------------------------------------------------------------- loop
  update(_t: number, dms: number) {
    const dt = Math.min(dms / 1000, 0.05);
    if (!session.busy) {
      session.clock += (dt * TIME_SCALE) / 60;
      checkReminders();
      this.movePlayer(dt);
    } else {
      this.player.moving = false;
    }
    this.player.update(dt);
    this.updateNpcs(dt);
    this.ambient.update(dt, this.player);
    this.updateOcclusion();
    this.updateInteractPrompt();
    this.race.update(dt);
    if (!session.busy) this.heist.update(dt);
    this.updateBadges();
    this.drawArrow();
    this.hud.tick();
  }

  private movePlayer(dt: number) {
    const k = this.keys;
    let dx = (k.D.isDown || k.RIGHT.isDown ? 1 : 0) - (k.A.isDown || k.LEFT.isDown ? 1 : 0);
    let dy = (k.S.isDown || k.DOWN.isDown ? 1 : 0) - (k.W.isDown || k.UP.isDown ? 1 : 0);
    if (!dx && !dy && (this.hud.stick.x || this.hud.stick.y)) {
      dx = this.hud.stick.x;
      dy = this.hud.stick.y;
    }
    const mag = Math.hypot(dx, dy);
    const buff = performance.now() < session.halalBuffUntil;
    const wantSprint = (k.SHIFT.isDown || this.hud.stick.sprint || session.autoRun) && mag > 0.1;
    const sprinting = wantSprint && session.stamina > 0.02;
    session.stamina = Phaser.Math.Clamp(session.stamina + (sprinting ? -(buff ? 0.04 : 0.12) : buff ? 0.4 : 0.2) * dt, 0, 1);
    if (mag < 0.1) { this.player.moving = false; return; }
    const sp = (sprinting ? SPRINT_SPEED : WALK_SPEED) * Math.min(1, mag);
    const vx = (dx / mag) * sp * dt, vy = (dy / mag) * sp * dt;
    const p = this.player;
    if (!this.blocked(p.x + vx, p.y + vy)) { p.x += vx; p.y += vy; }
    else if (!this.blocked(p.x + vx, p.y)) p.x += vx;
    else if (!this.blocked(p.x, p.y + vy)) p.y += vy;
    p.x = Phaser.Math.Clamp(p.x, 1, MAP_W - 1);
    p.y = Phaser.Math.Clamp(p.y, 1, MAP_H - 1);
    p.moving = true;
    p.face(dx, dy);
  }

  private blocked(x: number, y: number) {
    if (collision.hitsCircle(x, y, PLAYER_RADIUS)) return true;
    for (const n of this.npcs) {
      if (n.def.behavior === 'wander' && !n.temp) continue; // ambient students let you squeeze by
      const r = n.def.behavior === 'tourist' ? 0.75 : 0.45;
      if ((n.ch.x - x) ** 2 + (n.ch.y - y) ** 2 < (r + PLAYER_RADIUS) ** 2) {
        // allow moving away from an overlapping NPC
        const cur = (n.ch.x - this.player.x) ** 2 + (n.ch.y - this.player.y) ** 2;
        const nxt = (n.ch.x - x) ** 2 + (n.ch.y - y) ** 2;
        if (nxt < cur) return true;
      }
    }
    return false;
  }

  private updateNpcs(dt: number) {
    const p = this.player;
    for (const n of this.npcs) {
      const { def, ch } = n;
      const dist = Math.hypot(ch.x - p.x, ch.y - p.y);
      n.barkCd -= dt;
      if (def.barks && n.barkCd <= 0 && dist < 5 && !session.busy) {
        ch.say(def.barks[Math.floor(Math.random() * def.barks.length)]);
        n.barkCd = 10 + Math.random() * 12;
      }
      if (session.busy && def.behavior !== 'wander') { ch.moving = false; ch.update(dt); continue; }
      if (def.behavior === 'static') {
        ch.facing = p.x < ch.x ? -1 : 1;
      } else if (def.behavior === 'chaser') {
        n.chaseCd -= dt;
        if (n.chaseCd <= 0 && dist < 9 && !session.busy) {
          this.walkToward(n, [p.x, p.y], def.speed ?? 3, dt);
          if (dist < 1.25) {
            n.chaseCd = 35;
            ch.moving = false;
            def.talk?.(this.hooks);
          }
        } else this.wander(n, dt);
      } else {
        this.wander(n, dt);
      }
      ch.update(dt);
    }
  }

  private wander(n: Npc, dt: number) {
    if (n.wait > 0) { n.wait -= dt; n.ch.moving = false; return; }
    if (!n.target) {
      const r = n.def.wanderRadius ?? 30;
      for (let i = 0; i < 8; i++) {
        const t: Pt = [n.home[0] + (Math.random() - 0.5) * 2 * r, n.home[1] + (Math.random() - 0.5) * 2 * r];
        if (t[0] > 2 && t[1] > 2 && t[0] < MAP_W - 2 && t[1] < MAP_H - 2 && !collision.hitsCircle(t[0], t[1], 0.6)) { n.target = t; break; }
      }
      if (!n.target) { n.wait = 1; return; }
    }
    const arrived = this.walkToward(n, n.target, n.def.speed ?? 1.4, dt);
    if (arrived) { n.target = undefined; n.wait = 1 + Math.random() * (n.def.behavior === 'tourist' ? 6 : 4); }
  }

  /** Returns true when arrived or stuck. */
  private walkToward(n: Npc, t: Pt, speed: number, dt: number): boolean {
    const ch = n.ch;
    const dx = t[0] - ch.x, dy = t[1] - ch.y;
    const d = Math.hypot(dx, dy);
    if (d < 0.3) { ch.moving = false; return true; }
    const step = Math.min(d, speed * dt);
    const nx = ch.x + (dx / d) * step, ny = ch.y + (dy / d) * step;
    if (collision.hitsCircle(nx, ny, 0.35)) { ch.moving = false; n.target = undefined; return true; }
    ch.x = nx;
    ch.y = ny;
    ch.moving = true;
    ch.face(dx, dy);
    return false;
  }

  private updateOcclusion() {
    const px = this.player.x * S, py = this.player.y * S;
    const headY = py - this.player.height;
    for (const s of this.map.buildingSprites) {
      const behind = py < s.depth && px > s.rect.x - 6 && px < s.rect.right + 6 && headY < s.rect.bottom && py > s.rect.y;
      const target = behind ? 0.28 : 1;
      s.g.alpha += (target - s.g.alpha) * 0.2;
      if (s.label) s.label.alpha = s.g.alpha;
    }
    for (const t of this.map.treeSprites) {
      const top = t.canopy.y - t.canopy.displayHeight;
      const behind = py < t.y && py > top + 8 && Math.abs(px - t.x) < t.r * 0.8;
      const target = behind ? 0.35 : t.coversNpc ? 0.55 : 1;
      t.canopy.alpha += (target - t.canopy.alpha) * 0.2;
    }
  }

  /** Bobbing "game here" badges over NPCs that host a mini-game. */
  private updateBadges() {
    const bob = Math.sin(this.time.now / 260) * 3;
    for (const n of this.npcs) {
      if (!n.badge) continue;
      const show = !session.busy && !this.overview && !(n.def.id === 'ari' && this.heist.active);
      const near = Math.hypot(n.ch.x - this.player.x, n.ch.y - this.player.y) < INTERACT_RANGE;
      n.badge.setVisible(show)
        .setPosition(n.ch.x * S, n.ch.y * S - n.ch.height - (Character.showTags ? 24 : 6) - 4 + bob)
        .setScale(near ? 1.12 : 1);
    }
  }

  private updateInteractPrompt() {
    if (session.busy) { this.hud.setPrompt(null); return; }
    let best: Npc | null = null;
    let bd = INTERACT_RANGE;
    for (const n of this.npcs) {
      if (!n.def.talk) continue;
      const d = Math.hypot(n.ch.x - this.player.x, n.ch.y - this.player.y);
      if (d < bd) { bd = d; best = n; }
    }
    this.nearest = best;
    const r = this.race.promptOverride();
    if (r) { this.hud.setPrompt(r); return; }
    this.hud.setPrompt(best ? (best.def.prop ? `Use ${best.def.name}` : `Talk to ${best.def.name}`) : null);
  }

  interact() {
    if (session.busy || this.overview) return;
    if (this.race.tryInteract()) return;
    const n = this.nearest;
    if (!n?.def.talk) return;
    n.ch.facing = this.player.x < n.ch.x ? -1 : 1;
    this.player.face(n.ch.x - this.player.x, n.ch.y - this.player.y);
    this.player.moving = false;
    n.def.talk(this.hooks);
  }

  private drawArrow() {
    this.arrow.clear();
    const t = this.race.targetPoint() ?? this.heist.targetPoint();
    if (!t) return;
    const px = this.player.x * S, py = this.player.y * S - this.player.height / 2;
    const ang = Math.atan2(t[1] * S - py, t[0] * S - px);
    const d = Math.hypot(t[0] * S - px, t[1] * S - py);
    if (d < 60) return;
    const r = 1.6 * CHAR_SCALE * S;
    const ax = px + Math.cos(ang) * r, ay = py + Math.sin(ang) * r;
    this.arrow.fillStyle(0xe63946, 0.95);
    this.arrow.fillTriangle(
      ax + Math.cos(ang) * 14, ay + Math.sin(ang) * 14,
      ax + Math.cos(ang + 2.4) * 10, ay + Math.sin(ang + 2.4) * 10,
      ax + Math.cos(ang - 2.4) * 10, ay + Math.sin(ang - 2.4) * 10,
    );
  }

  // ---------------------------------------------------------------- camera + misc
  zoom(dir: 1 | -1, step = 0.15) {
    if (this.overview) return;
    this.zoomLevel = Phaser.Math.Clamp(this.zoomLevel * (1 + dir * step), 0.4, 2.2);
    save.settings.zoom = Phaser.Math.Clamp(this.zoomLevel / this.defaultZoom(), 0.6, 1.6);
    this.cameras.main.zoomTo(this.zoomLevel, 120);
  }

  toggleOverview() {
    if (session.busy && !this.overview) return;
    const cam = this.cameras.main;
    this.overview = !this.overview;
    if (this.overview) {
      cam.stopFollow();
      const fit = Math.min(this.scale.width / (MAP_W * S), this.scale.height / (MAP_H * S));
      cam.zoomTo(fit, 400, 'Sine.easeInOut', true);
      cam.pan((MAP_W * S) / 2, (MAP_H * S) / 2, 400, 'Sine.easeInOut', true);
      this.showTravelPins(fit);
      toast(this.race.active ? 'No bikes mid-race. Tap or press M to go back.' : '🚲 Tap a place to Citi Bike there · M / Esc to go back', 'info', 3200);
      this.input.once('pointerdown', (_p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
        const pin = over.find((o) => o.getData('travelTo'));
        if (pin && !this.race.active) this.fastTravel(pin.getData('travelTo') as Pt, pin.getData('label') as string);
        else if (this.overview) this.toggleOverview();
      });
    } else {
      this.clearTravelPins();
      cam.zoomTo(this.zoomLevel, 300, 'Sine.easeInOut', true);
      cam.pan(this.player.sprite.x, this.player.sprite.y, 300, 'Sine.easeInOut', true, (_c, prog) => {
        if (prog === 1) cam.startFollow(this.player.sprite, true, 0.12, 0.12, 0, 20);
      });
    }
  }

  /** Records the player's spot (skipped mid-race: the race start point is temporary). */
  private rememberSpot() {
    if (this.race.active) return;
    save.spot = { x: Math.round(this.player.x * 10) / 10, y: Math.round(this.player.y * 10) / 10, clock: session.clock };
    try { localStorage.setItem('nyusim.save.v1', JSON.stringify(save)); } catch { /* ignore */ }
  }

  // ---------------------------------------------------------------- pause
  private pausedAt = 0;

  pause() {
    if (session.busy || session.paused || this.overview) return;
    session.paused = true;
    session.busy = true;
    this.pausedAt = performance.now();
    this.player.moving = false;
    this.hud.setVisible(false);
    this.scene.pause(); // stops update, tweens, timers and particles
    openPause({
      onResume: () => {
        // don't let the halal buff tick down while paused
        if (session.halalBuffUntil > this.pausedAt) session.halalBuffUntil += performance.now() - this.pausedAt;
        this.input.keyboard?.resetKeys(); // keys released during the pause would otherwise stay "down"
        this.hud.stick.x = this.hud.stick.y = 0;
        this.scene.resume();
        this.hud.setVisible(true);
        session.paused = false;
        session.busy = false;
      },
      onSettings: (s) => this.applySettings(s),
    });
  }

  applySettings(s: Settings) {
    Character.showTags = s.nameTags;
    uiRoot.classList.toggle('no-hints', !s.hints);
    const z = Phaser.Math.Clamp(this.defaultZoom() * s.zoom, 0.4, 2.2);
    if (Math.abs(z - this.zoomLevel) > 0.001) {
      this.zoomLevel = z;
      if (!this.overview) this.cameras.main.setZoom(z);
    }
    // refresh tag visibility right away (the scene may be paused)
    for (const n of this.npcs) n.ch.sync();
  }

  // ---------------------------------------------------------------- fast travel
  private destinations(): { label: string; icon: string; p: Pt; below?: boolean }[] {
    const a = this.anchors();
    return [
      { label: "Sami's cart", icon: '🥙', p: [a.halalCart[0] - 2, a.halalCart[1] + 0.6] },
      { label: 'Chess corner', icon: '♟️', p: [a.chess[1][0] + 2, a.chess[1][1] + 1] },
      { label: 'Fountain', icon: '⛲', p: [fountain[0] - 2, fountain[1] + 17] },
      { label: 'Arch · Look-alikes', icon: '🏛️', p: [a.arch[0], a.arch[1] + 8] },
      { label: 'Silver', icon: '🏫', p: a.silverGuard },
      { label: 'Bobst', icon: '📚', p: a.bobst },
      { label: 'Kimmel', icon: '🎓', p: a.kimmel, below: true },
    ];
  }

  /** Nearest walkable point to p (searches outward in rings). */
  private freeSpotNear(p: Pt): Pt {
    for (let r = 0; r <= 6; r += 0.5) {
      for (let i = 0; i < 12; i++) {
        const q: Pt = [p[0] + Math.cos((i / 12) * Math.PI * 2) * r, p[1] + Math.sin((i / 12) * Math.PI * 2) * r];
        if (!collision.hitsCircle(q[0], q[1], PLAYER_RADIUS + 0.1)) return q;
      }
    }
    return p;
  }

  private showTravelPins(zoom: number) {
    this.clearTravelPins();
    if (this.race.active) return;
    const k = 1 / zoom;
    for (const d of this.destinations()) {
      const pin = this.add.text(d.p[0] * S, d.p[1] * S + (d.below ? 12 : -20) * k, `${d.icon} ${d.label}`, {
        fontFamily: 'Fredoka Variable, system-ui, sans-serif', fontSize: '15px', fontStyle: '600', color: '#ffffff',
        backgroundColor: '#57068c', padding: { x: 8, y: 5 },
      }).setOrigin(0.5, d.below ? 0 : 1).setScale(k).setDepth(1e9).setInteractive({ useHandCursor: true });
      pin.setData('travelTo', d.p).setData('label', d.label);
      pin.on('pointerover', () => pin.setBackgroundColor('#8900e1'));
      pin.on('pointerout', () => pin.setBackgroundColor('#57068c'));
      const dot = this.add.circle(d.p[0] * S, d.p[1] * S, 6 * k, 0x57068c).setStrokeStyle(2 * k, 0xffffff).setDepth(1e9);
      this.travelPins.push(pin, dot);
    }
    const me = this.add.circle(this.player.sprite.x, this.player.sprite.y, 7 * k, 0xffd166).setStrokeStyle(3 * k, 0x2e2a3a).setDepth(1e9);
    this.tweens.add({ targets: me, scale: 1.4, yoyo: true, repeat: -1, duration: 500 });
    this.travelPins.push(me);
  }

  private clearTravelPins() {
    for (const o of this.travelPins) o.destroy();
    this.travelPins = [];
  }

  fastTravel(to: Pt, label: string) {
    if (this.traveling) return;
    this.traveling = true;
    const dest = this.freeSpotNear(to);
    const dist = Math.hypot(dest[0] - this.player.x, dest[1] - this.player.y);
    const minutes = Math.max(1, Math.round(dist / BIKE_SPEED / 60)); // real meters at real bike speed
    session.busy = true;
    this.clearTravelPins();
    const cam = this.cameras.main;
    cam.fadeOut(220, 46, 42, 58);
    cam.once('camerafadeoutcomplete', () => {
      this.overview = false;
      cam.setZoom(this.zoomLevel);
      this.teleportPlayer(dest);
      cam.startFollow(this.player.sprite, true, 0.12, 0.12, 0, 20);
      session.clock += minutes;
      cam.fadeIn(260, 46, 42, 58);
      session.busy = false;
      this.traveling = false;
      this.rememberSpot();
      toast(`🚲 Biked to ${label} · ${minutes} min`, 'good');
    });
  }

  private phone() {
    if (session.busy || this.overview) return;
    openPhone({
      albert: () => this.hooks.openAlbert(),
      race: () => this.hooks.startRace(),
      map: () => this.toggleOverview(),
    });
  }

  runModal(open: (done: () => void) => void) {
    session.busy = true;
    this.hud.setVisible(false);
    open(() => {
      session.busy = false;
      this.hud.setVisible(true);
      persist();
    });
  }

  flashScreen(color: number) {
    const soft = save.settings.reduceFlashing;
    this.flash.setSize(this.scale.width, this.scale.height).setFillStyle(color, soft ? 0.16 : 0.45);
    this.tweens.add({ targets: this.flash, alpha: { from: 1, to: 0 }, duration: soft ? 1800 : 1200 });
  }

  teleportPlayer(p: Pt) {
    this.player.x = p[0];
    this.player.y = p[1];
    this.player.sync();
    this.cameras.main.centerOn(this.player.sprite.x, this.player.sprite.y);
  }

  doorOf(b: Building, d = 1.6) { return this.doorOutside(b, d); }

  get saveData() { return save; }
  get parkCenter() { return parkCenter; }
}
