import Phaser from 'phaser';
import { BIKE_SPEED, REAL_WALK_SPEED, REAL_RUN_SPEED, S, WALK_SPEED, SPRINT_SPEED, PLAYER_RADIUS, INTERACT_RANGE, TIME_SCALE, COLORS, CHAR_SCALE } from '../config';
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
import { toast, uiRoot, isTouch, modal, el } from '../ui/dom';
import { findPath } from '../world/pathfind';
import { RaceController } from '../game/race';
import { openChess } from '../minigames/chess/chessGame';
import { openAlbert } from '../minigames/albert/albert';
import { openLunchRush } from '../minigames/lunch/lunchRush';
import { openJazzHands } from '../minigames/piano/jazzHands';
import { openPianoClass } from '../minigames/piano/pianoClass';
import { questStep } from '../game/pianoQuest';
import { openLookalike } from '../minigames/lookalike/lookalike';
import { openSquirrelWhisperer } from '../minigames/squirrel/whisperer';
import { SquirrelHeist } from '../minigames/squirrel/heist';
import { Collectibles } from '../world/collectibles';

interface Npc {
  def: NpcDef;
  ch: Character;
  home: Pt;
  target?: Pt;
  wait: number;
  barkCd: number;
  chaseCd: number;
  prop?: Phaser.GameObjects.Image;
  badge?: Phaser.GameObjects.Text;
  temp?: boolean;
}

const PLAYER_LOOK: Look = { skin: 0xf1c27d, hair: 0x3b2314, top: COLORS.violet, bottom: 0x2c3e50, extra: 'hoodie' };


/** A map "Walk there" playing at fast-forward. */
type FastForward = {
  mult: number; // speed-up over normal walking
  secs: number; // the walk's length at normal speed, in seconds
  minutes: number; // game minutes the whole walk costs (secs at the game's time scale)
  charged: number; // game minutes already added to the clock
  started: number; // performance.now() when it began
  holdUntil: number; // stand still until then, while the camera zooms back in from the map
};

/** Fast-forward factor: 4x, raised for long walks so none takes more than ~4 s of real time. */
const ffMult = (normalSecs: number) => Math.max(4, normalSecs / 4);
/** Clock minutes a map trip costs, at real-world speed: walking (or running) vs Citi Bike. */
const tripMinutes = (meters: number, mode: 'walk' | 'run' | 'bike') =>
  meters / (mode === 'bike' ? BIKE_SPEED : mode === 'run' ? REAL_RUN_SPEED : REAL_WALK_SPEED) / 60;
/** "45 sec" under a minute, else "3 min". */
const fmtGameTime = (min: number) => (min < 1 ? `${Math.max(5, Math.round((min * 60) / 5) * 5)} sec` : `${Math.round(min)} min`);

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
  private locator!: Phaser.GameObjects.Graphics;
  private locatorRing!: Phaser.GameObjects.Graphics;
  private flash!: Phaser.GameObjects.Rectangle;
  hooks!: GameHooks;

  private ambient!: Ambient;
  private lost!: Collectibles;
  /** Auto-walk (tap an NPC, or pick "Walk" on the map): waypoints in meters. */
  private walk: { path: Pt[]; label: string; dest: Pt; npc?: Npc; stuck: number; retries: number; total: number; ff?: FastForward } | null = null;
  private pinch: { d0: number; z0: number } | null = null;
  private tapStart: { x: number; y: number; t: number; id: number } | null = null;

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
      openPianoClass: () => this.runModal((done) => openPianoClass(done)),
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
    this.lost = new Collectibles(this);

    const cam = this.cameras.main;
    cam.setBounds(0, 0, MAP_W * S, MAP_H * S);
    cam.setBackgroundColor('#d9d2c3');
    cam.startFollow(this.player.sprite, true, 0.12, 0.12, 0, 20);
    this.zoomLevel = this.defaultZoom() * save.settings.zoom;
    cam.setZoom(this.zoomLevel);
    this.scale.on('resize', () => {
      // phones rotate: re-derive the zoom for the new shape, keeping the player's zoom preference
      this.zoomLevel = Phaser.Math.Clamp(this.defaultZoom() * save.settings.zoom, 0.4, 2.2);
      if (!this.overview) cam.setZoom(this.zoomLevel);
    });

    this.arrow = this.add.graphics().setDepth(1e7);
    this.locator = this.add.graphics();
    this.locatorRing = this.add.graphics();
    this.flash = this.add.rectangle(0, 0, 10, 10, 0xff0000, 0).setScrollFactor(0).setOrigin(0).setDepth(1e8);

    this.hud = new Hud({
      onAction: () => this.interact(),
      onPhone: () => this.phone(),
      onZoom: (d) => this.zoom(d),
      onPause: () => this.pause(),
      onMap: () => this.toggleOverview(),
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
    // wheel / trackpad: proportional to how far it scrolled, so a trackpad's stream of tiny events glides
    // instead of each one jumping 8%; one mouse-wheel notch (~100) is about 11%
    // a trackpad pinch arrives as ctrl+wheel with small deltas, so it gets a stronger factor
    this.input.on('wheel', (p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) =>
      this.zoomBy(Math.exp(-Phaser.Math.Clamp(dy, -60, 60) * ((p.event as WheelEvent | undefined)?.ctrlKey ? 0.012 : 0.002))));
    this.keepUiSize();
    // don't let Phaser swallow keys while typing in DOM inputs
    kb.disableGlobalCapture();
    this.setupPointer();

    // remember where we are so a refresh / tab discard / dev reload doesn't reset to the fountain
    this.time.addEvent({ delay: 4000, loop: true, callback: () => this.rememberSpot() });
    const onHide = () => { this.rememberSpot(); persist(); };
    window.addEventListener('pagehide', onHide);
    document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && onHide());

    emit('world-ready');
  }

  defaultZoom() {
    const w = this.scale.width, h = this.scale.height;
    if (isTouch() && Math.min(w, h) < 600) {
      // phones: upright shows ~27 m across, sideways ~25 m top to bottom, so characters stay readable
      const span = w < h ? 27 : 25;
      return Phaser.Math.Clamp(Math.min(w, h) / (span * S), 0.7, 1.8);
    }
    return Phaser.Math.Clamp(Math.min(w / 1100, h / 700), 0.55, 1.25);
  }

  // ---------------------------------------------------------------- touch: pinch to zoom, tap an NPC to walk over
  private setupPointer() {
    this.input.addPointer(2);
    // iOS Safari: keep its own page pinch out of the way
    document.addEventListener('gesturestart', (e) => e.preventDefault());
    const down = () => this.input.manager.pointers.filter((p) => p.isDown);
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      const ps = down();
      if (ps.length >= 2 && !this.overview && !session.busy) {
        this.pinch = { d0: Math.max(60, Phaser.Math.Distance.Between(ps[0].x, ps[0].y, ps[1].x, ps[1].y)), z0: this.zoomLevel };
        this.tapStart = null;
        return;
      }
      // tapping the screen during a fast-forward walk skips to the end (not the tap that started it)
      if (this.walk?.ff && !this.overview && !session.busy && performance.now() - this.walk.ff.started > 250) {
        this.tapStart = null;
        this.skipWalk();
        return;
      }
      this.tapStart = this.overview || session.busy ? null : { x: p.x, y: p.y, t: performance.now(), id: p.id };
    });
    this.input.on('pointermove', () => {
      if (!this.pinch) return;
      const ps = down();
      if (ps.length < 2) return;
      const d = Phaser.Math.Distance.Between(ps[0].x, ps[0].y, ps[1].x, ps[1].y);
      // a little gentler than 1:1 with the fingers (spread them 2x → 1.7x zoom), and eased toward in update()
      this.zoomLevel = Phaser.Math.Clamp(this.pinch.z0 * Math.pow(Math.max(d, 1) / this.pinch.d0, 0.75), 0.4, 2.2);
    });
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (this.pinch) {
        if (down().length < 2) {
          this.pinch = null;
          save.settings.zoom = Phaser.Math.Clamp(this.zoomLevel / this.defaultZoom(), 0.6, 1.6);
          persist();
        }
        return;
      }
      const t = this.tapStart;
      this.tapStart = null;
      if (!t || t.id !== p.id || this.overview || session.busy) return;
      if (Math.hypot(p.x - t.x, p.y - t.y) > 14 || performance.now() - t.t > 450) return;
      if (isTouch()) this.tapAt(p.worldX / S, p.worldY / S);
    });
  }

  /** Tapped the world at (x, y) meters: if it's an NPC you can talk to, walk over to them. */
  private tapAt(x: number, y: number) {
    let best: Npc | null = null, bd = Infinity;
    for (const n of this.npcs) {
      if (!n.def.talk) continue;
      const h = n.prop ? 3 : n.ch.height / S;
      const top = n.ch.y - h - 0.4;
      if (y < top || y > n.ch.y + 0.6 || Math.abs(x - n.ch.x) > 1.1) continue;
      const d = Math.hypot(x - n.ch.x, y - (n.ch.y - h / 2));
      if (d < bd) { bd = d; best = n; }
    }
    if (!best) return;
    if (Math.hypot(best.ch.x - this.player.x, best.ch.y - this.player.y) < INTERACT_RANGE * 0.9) {
      this.player.face(best.ch.x - this.player.x, best.ch.y - this.player.y);
      return; // already close: the talk prompt is up
    }
    this.walkTo(this.approachPoint(best), best.def.name || 'them', best);
  }

  private approachPoint(n: Npc): Pt {
    const dx = this.player.x - n.ch.x, dy = this.player.y - n.ch.y;
    const l = Math.hypot(dx, dy) || 1;
    return this.freeSpotNear([n.ch.x + (dx / l) * 1.3, n.ch.y + (dy / l) * 1.3]);
  }

  // ---------------------------------------------------------------- auto-walk
  walkTo(dest: Pt, label: string, npc?: Npc, retries = 0) {
    const from: Pt = [this.player.x, this.player.y];
    // aim for a spot clear of people too (map pins sit right by the ALBERT kiosk, the Silver guard...)
    const free = this.pathFree(npc), wallsOnly = this.pathFree(npc, false);
    let goal = this.freeSpotNear(dest, free);
    // route around people standing still; if they box you in completely, ignore them (you can still squeeze away)
    let path = findPath(from, goal, free, MAP_W, MAP_H);
    if (!path) {
      // the spot may be tucked in by whoever the pin points at (Officer Reggie at Silver's door): avoid people
      // on the way, but not the ones standing right at the destination
      goal = this.freeSpotNear(dest);
      path = findPath(from, goal, this.pathFree(npc, true, goal), MAP_W, MAP_H) ?? findPath(from, goal, wallsOnly, MAP_W, MAP_H);
    }
    if (!path) { this.stopWalk(); toast('Can’t find a way there from here.', 'bad'); return; }
    // total route length, for the progress bar (keep the original total when re-aiming at a moving NPC)
    const total = Math.max(retries > 0 ? this.walk?.total ?? 0 : 0, this.routeLeft(path));
    const ff = retries > 0 ? this.walk?.ff : undefined; // a re-route keeps fast-forwarding
    const wasWalking = !!this.walk;
    this.walk = { path, label, dest: goal, npc, stuck: 0, retries, total, ff };
    if (!ff || !wasWalking) this.hud.setWalking(label, () => this.stopWalk(), ff ? () => this.skipWalk() : undefined);
    const left = this.routeLeft(path);
    this.hud.setWalkProgress(1 - left / Math.max(total, 0.01), left / this.walkSpeed() / (ff?.mult ?? 1));
  }

  /** Walkable test for auto-walk routes: walls and objects, plus people who stand their ground
   *  (the same ones movePlayer can't pass), so a route never runs straight through, say, Piano Guy.
   *  Skips the person being walked to, and anyone within 3 m of `except`. people = false: walls and objects only. */
  private pathFree(target?: Npc, people = true, except?: Pt) {
    const solid = !people ? [] : this.npcs
      .filter((n) => n !== target && !(n.def.behavior === 'wander' && !n.temp))
      .filter((n) => !except || Math.hypot(n.ch.x - except[0], n.ch.y - except[1]) > 3)
      .map((n) => ({ x: n.ch.x, y: n.ch.y, r: (n.def.behavior === 'tourist' ? 0.75 : 0.45) + PLAYER_RADIUS + 0.1 }));
    return (x: number, y: number) =>
      !collision.hitsCircle(x, y, PLAYER_RADIUS + 0.05) && !solid.some((c) => (c.x - x) ** 2 + (c.y - y) ** 2 < c.r ** 2);
  }

  stopWalk() {
    if (!this.walk) return;
    this.chargeFastForward(); // cancelled mid-way: the clock pays for the part actually walked
    this.walk = null;
    this.hud.setWalking(null);
    this.cameras.main.setLerp(0.12, 0.12);
  }

  private walkSpeed() {
    return session.autoRun ? SPRINT_SPEED : WALK_SPEED;
  }

  /** How far along the current walk is, 0..1. */
  private walkFrac() {
    const w = this.walk;
    return w ? Phaser.Math.Clamp(1 - this.routeLeft(w.path) / Math.max(w.total, 0.01), 0, 1) : 0;
  }

  /** Fast-forward walks don't tick the clock in real time: it's charged by distance covered,
   *  at real walking (or running) speed, so walking costs more clock time than biking. */
  private chargeFastForward(frac = this.walkFrac()) {
    const ff = this.walk?.ff;
    if (!ff) return;
    const due = ff.minutes * Phaser.Math.Clamp(frac, 0, 1);
    if (due > ff.charged) { session.clock += due - ff.charged; ff.charged = due; }
  }

  /** "Walk there" from the map: walk the real route at fast-forward (about 4x, never more than
   *  ~4 s of real time), camera following. The clock advances as if walked at normal speed. */
  fastForwardWalk(to: Pt, label: string) {
    const fromMap = this.overview;
    if (this.overview) this.toggleOverview();
    this.stopWalk();
    this.walkTo(to, label);
    const w = this.walk;
    if (!w) return; // no route
    const secs = w.total / this.walkSpeed(); // on-screen walking time; fast-forward plays it ~4x
    const minutes = tripMinutes(w.total, session.autoRun ? 'run' : 'walk'); // clock cost at real speed
    w.ff = { mult: ffMult(secs), minutes, charged: 0, secs, started: performance.now(), holdUntil: performance.now() + (fromMap ? 300 : 0) };
    this.hud.setWalking(label, () => this.stopWalk(), () => this.skipWalk());
    this.hud.setWalkProgress(0, secs / w.ff.mult);
    this.cameras.main.setLerp(0.35, 0.35); // keep up with the faster walker
  }

  /** Tapped the chip or the screen during a fast-forward walk: arrive now, same clock result. */
  skipWalk() {
    const w = this.walk;
    if (!w?.ff || this.traveling) return;
    const ff = w.ff;
    this.walk = null;
    this.hud.setWalking(null);
    this.arriveAt(w.dest, Math.max(0, ff.minutes - ff.charged), `🚶 Walked to ${w.label} · ${fmtGameTime(ff.minutes)}`, 120);
  }

  /** Meters still to walk along a path, from where the player stands. */
  private routeLeft(path: Pt[]) {
    let d = 0, x = this.player.x, y = this.player.y;
    for (const [px, py] of path) { d += Math.hypot(px - x, py - y); x = px; y = py; }
    return d;
  }

  /** Direction to the next waypoint, or null when there's nothing to follow. */
  private walkStep(): [number, number] | null {
    const w = this.walk;
    if (!w) return null;
    const p = this.player;
    // a wandering NPC moved away: re-aim at where they are now
    if (w.npc && Math.hypot(w.npc.ch.x - w.dest[0], w.npc.ch.y - w.dest[1]) > 3) {
      if (w.retries >= 6) { this.stopWalk(); return null; }
      this.walkTo(this.approachPoint(w.npc), w.label, w.npc, w.retries + 1);
      if (!this.walk) return null;
    }
    const cur = this.walk!;
    while (cur.path.length && Math.hypot(cur.path[0][0] - p.x, cur.path[0][1] - p.y) < 0.35) cur.path.shift();
    const arrivedNpc = cur.npc && Math.hypot(cur.npc.ch.x - p.x, cur.npc.ch.y - p.y) < INTERACT_RANGE * 0.8;
    if (!cur.path.length || arrivedNpc) {
      if (cur.npc) p.face(cur.npc.ch.x - p.x, cur.npc.ch.y - p.y);
      if (cur.ff) {
        this.chargeFastForward(1); // arrived: the rest of the walk's time
        this.rememberSpot();
        toast(`🚶 Walked to ${cur.label} · ${fmtGameTime(cur.ff.minutes)}`, 'good');
      }
      this.stopWalk();
      return null;
    }
    const left = this.routeLeft(cur.path);
    this.hud.setWalkProgress(1 - left / Math.max(cur.total, 0.01), left / this.walkSpeed() / (cur.ff?.mult ?? 1));
    return [cur.path[0][0] - p.x, cur.path[0][1] - p.y];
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
    const pless = findBuilding('Joseph and Violet Pless Building');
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
      pless: this.doorOutside(pless, 1.6),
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
        const X = x * S, Y = y * S;
        this.add.ellipse(X, Y - 1, 46, 12, 0x000000, 0.18).setDepth(Y - 1);
        const g = this.add.image(X, Y + 4, 'prop_bobst_computer').setOrigin(0.5, 1).setScale(0.62).setDepth(Y);
        npc.prop = g;
        this.add.text(X, Y - 36, 'ALBERT', { fontFamily: 'Fredoka Variable, sans-serif', fontSize: '12px', color: '#fff', backgroundColor: '#57068c', padding: { x: 4, y: 1 }, fontStyle: '700' })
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
      const ff = this.walk?.ff;
      if (!ff) session.clock += (dt * TIME_SCALE) / 60;
      checkReminders();
      if (ff) this.fastForwardStep(dt, ff);
      else this.movePlayer(dt);
      this.lost.update(this.player.x, this.player.y);
    } else {
      this.player.moving = false;
    }
    this.player.update(this.walk?.ff ? dt * 2 : dt); // fast-forward: legs move faster too
    this.updateNpcs(dt);
    this.ambient.update(dt, this.player);
    this.updateOcclusion();
    this.updateInteractPrompt();
    this.race.update(dt);
    if (!session.busy) this.heist.update(dt);
    this.updateBadges();
    this.drawArrow();
    this.smoothZoom(dms);
    this.drawLocator();
    this.hud.tick();
  }

  /** One frame of a fast-forward walk: the normal walk run several times over in sub-steps no bigger
   *  than a regular frame, so waypoints and collisions behave exactly as at normal speed. */
  private fastForwardStep(dt: number, ff: FastForward) {
    if (performance.now() < ff.holdUntil) { this.player.moving = false; return; }
    const simDt = dt * ff.mult;
    const n = Math.max(1, Math.ceil(simDt / (1 / 60)));
    const stamina = session.stamina; // the fast-forward doesn't tire you out any quicker
    for (let i = 0; i < n && this.walk?.ff === ff; i++) this.movePlayer(simDt / n);
    session.stamina = stamina;
    if (this.walk?.ff === ff) this.chargeFastForward();
  }

  private movePlayer(dt: number) {
    const k = this.keys;
    let dx = (k.D.isDown || k.RIGHT.isDown ? 1 : 0) - (k.A.isDown || k.LEFT.isDown ? 1 : 0);
    let dy = (k.S.isDown || k.DOWN.isDown ? 1 : 0) - (k.W.isDown || k.UP.isDown ? 1 : 0);
    if (!dx && !dy && (this.hud.stick.x || this.hud.stick.y)) {
      dx = this.hud.stick.x;
      dy = this.hud.stick.y;
    }
    let auto = false;
    if (Math.hypot(dx, dy) > 0.1) this.stopWalk(); // any manual input takes over
    else {
      const step = this.walkStep();
      if (step) {
        const l = Math.hypot(step[0], step[1]) || 1;
        dx = step[0] / l; dy = step[1] / l; auto = true;
      }
    }
    const mag = Math.hypot(dx, dy);
    const buff = performance.now() < session.halalBuffUntil;
    const wantSprint = (k.SHIFT.isDown || this.hud.stick.sprint || session.autoRun) && mag > 0.1;
    // a fast-forward walk keeps the pace it was priced at (run toggle on = running all the way)
    const sprinting = this.walk?.ff && auto ? session.autoRun : wantSprint && session.stamina > 0.02;
    session.stamina = Phaser.Math.Clamp(session.stamina + (sprinting ? -(buff ? 0.04 : 0.12) : buff ? 0.4 : 0.2) * dt, 0, 1);
    if (mag < 0.1) { this.player.moving = false; return; }
    const sp = (sprinting ? SPRINT_SPEED : WALK_SPEED) * Math.min(1, mag);
    const vx = (dx / mag) * sp * dt, vy = (dy / mag) * sp * dt;
    const p = this.player;
    const ox = p.x, oy = p.y;
    if (!this.blocked(p.x + vx, p.y + vy)) { p.x += vx; p.y += vy; }
    else if (!this.blocked(p.x + vx, p.y)) p.x += vx;
    else if (!this.blocked(p.x, p.y + vy)) p.y += vy;
    if (auto && this.walk) {
      // someone's in the way: wait a beat, then re-route; give up after a few tries
      const w = this.walk;
      w.stuck = Math.hypot(p.x - ox, p.y - oy) < sp * dt * 0.3 ? w.stuck + dt : 0;
      if (w.stuck > 0.8 && w.ff && Math.hypot(w.dest[0] - p.x, w.dest[1] - p.y) < 1.5) {
        // a map pin's spot can sit right by someone standing there (the ALBERT kiosk, the Silver guard): close enough
        w.path.length = 0;
      } else if (w.stuck > 0.8) {
        if (w.retries >= 6) { this.stopWalk(); toast('Path blocked. Try walking around.', 'info'); }
        else this.walkTo(w.npc ? this.approachPoint(w.npc) : w.dest, w.label, w.npc, w.retries + 1);
      }
    }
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
        // sit above the name tag, or above the speech bubble while they're talking
        .setPosition(n.ch.x * S, (n.ch.bubbleTop ?? n.ch.y * S - n.ch.height - (Character.showTags ? 24 : 6)) - 4 + bob)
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

  private anchorCache?: ReturnType<WorldScene['anchors']>;
  /** Side quest guidance: Piano 101 at Pless, then back to the piano to practice. */
  private questTarget(): Pt | null {
    if (session.busy || this.overview) return null;
    const step = questStep();
    if (step !== 'class' && step !== 'practice') return null;
    const a = (this.anchorCache ??= this.anchors());
    return step === 'class' ? a.pless : a.piano;
  }

  private drawArrow() {
    this.arrow.clear();
    const urgent = this.race.targetPoint() ?? this.heist.targetPoint();
    const t = urgent ?? this.questTarget();
    if (!t) return;
    const px = this.player.x * S, py = this.player.y * S - this.player.height / 2;
    const ang = Math.atan2(t[1] * S - py, t[0] * S - px);
    const d = Math.hypot(t[0] * S - px, t[1] * S - py);
    if (d < 60) return;
    const r = 1.6 * CHAR_SCALE * S;
    const ax = px + Math.cos(ang) * r, ay = py + Math.sin(ang) * r;
    this.arrow.fillStyle(urgent ? 0xe63946 : 0x8900e1, urgent ? 0.95 : 0.8); // red = timed, violet = side quest
    this.arrow.fillTriangle(
      ax + Math.cos(ang) * 14, ay + Math.sin(ang) * 14,
      ax + Math.cos(ang + 2.4) * 10, ay + Math.sin(ang + 2.4) * 10,
      ax + Math.cos(ang - 2.4) * 10, ay + Math.sin(ang - 2.4) * 10,
    );
  }

  // ---------------------------------------------------------------- camera + misc
  /** + / − buttons and keys: one even step (in = 1.15x, out = 1/1.15x, so in-then-out lands back). */
  zoom(dir: 1 | -1) {
    this.zoomBy(dir > 0 ? 1.15 : 1 / 1.15);
  }

  /** Browser zoom (Cmd/Ctrl + − / = / 0, trackpad pinch) would shrink the HUD and joystick along with
   *  the map. Take those over so only the map zooms and the controls stay the same size. */
  private keepUiSize() {
    window.addEventListener('keydown', (e) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
      const k = e.key, c = e.code;
      const out = k === '-' || k === '_' || c === 'Minus' || c === 'NumpadSubtract';
      const inn = k === '=' || k === '+' || c === 'Equal' || c === 'NumpadAdd';
      const reset = k === '0' || c === 'Digit0' || c === 'Numpad0';
      if (!out && !inn && !reset) return;
      e.preventDefault();
      e.stopPropagation();
      if (reset) { if (!this.overview) { this.zoomLevel = this.defaultZoom(); save.settings.zoom = 1; } }
      else this.zoom(inn ? 1 : -1);
    }, { capture: true });
    // pinch-to-zoom on a Mac trackpad: ctrl+wheel (Chrome/Firefox) or gesture events (Safari).
    // Phaser's own wheel handler (canvas only) does the map zoom; this just stops the page zooming.
    window.addEventListener('wheel', (e) => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
    for (const g of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(g, (e) => e.preventDefault(), { passive: false });
  }

  /** Multiply the target zoom; the camera eases there in smoothZoom(). */
  zoomBy(factor: number) {
    if (this.overview) return;
    this.zoomLevel = Phaser.Math.Clamp(this.zoomLevel * factor, 0.4, 2.2);
    save.settings.zoom = Phaser.Math.Clamp(this.zoomLevel / this.defaultZoom(), 0.6, 1.6);
  }

  /** Ease the camera toward zoomLevel in log space, so every step feels the same size at any zoom. */
  private smoothZoom(dms: number) {
    const cam = this.cameras.main;
    if (this.overview || cam.zoomEffect.isRunning) return; // the map's own zoom tween is in charge
    const z = cam.zoom, target = this.zoomLevel;
    if (Math.abs(z - target) < 0.0005) { if (z !== target) cam.setZoom(target); return; }
    const t = 1 - Math.exp(-Math.min(dms, 100) / 1000 * 14); // ~90% of the way in 160 ms
    cam.setZoom(z * Math.pow(target / z, t));
  }

  /** A bouncing marker over the player's head and a soft pulse at their feet, so you can spot yourself
   *  in a crowd or behind a building; an edge arrow if the camera ever loses them. */
  private drawLocator() {
    const g = this.locator, ring = this.locatorRing;
    g.clear();
    ring.clear();
    if (this.overview || !this.player.sprite.visible) return;
    const cam = this.cameras.main;
    const k = Phaser.Math.Clamp(1 / cam.zoom, 0.7, 2.5); // roughly constant size on screen
    const still = save.settings.reduceFlashing;
    const now = this.time.now / 1000;
    const px = this.player.x * S, py = this.player.y * S;
    const view = cam.worldView;
    const margin = 6 * k;

    if (px < view.x + margin || px > view.right - margin || py - this.player.height < view.y || py > view.bottom) {
      // off screen: arrow on the edge, pointing at them
      const cx = view.centerX, cy = view.centerY;
      const ang = Math.atan2(py - cy, px - cx);
      const inset = 22 * k;
      const sx = (view.width / 2 - inset) / Math.max(Math.abs(Math.cos(ang)), 1e-6);
      const sy = (view.height / 2 - inset) / Math.max(Math.abs(Math.sin(ang)), 1e-6);
      const r = Math.min(sx, sy);
      const ax = cx + Math.cos(ang) * r, ay = cy + Math.sin(ang) * r;
      g.setDepth(1e7);
      g.fillStyle(0x2e2a3a, 0.9).fillCircle(ax, ay, 15 * k);
      g.fillStyle(0xffd166, 1).fillTriangle(
        ax + Math.cos(ang) * 10 * k, ay + Math.sin(ang) * 10 * k,
        ax + Math.cos(ang + 2.4) * 8 * k, ay + Math.sin(ang + 2.4) * 8 * k,
        ax + Math.cos(ang - 2.4) * 8 * k, ay + Math.sin(ang - 2.4) * 8 * k,
      );
      return;
    }

    // above everything in the world (shows through a building you're behind), below the DOM HUD
    g.setDepth(1e6 + 10);
    // feet: a ring that grows and fades every 1.6 s
    const ph = still ? 0.35 : (now % 1.6) / 1.6;
    const rw = (0.55 + 0.45 * ph) * CHAR_SCALE * S, rh = rw * 0.36;
    ring.setDepth(py - 0.6); // on the ground, under the player's shadow and anyone standing in front
    ring.lineStyle(2.5 * Math.min(k, 1.4), 0xffd166, 0.75 * (1 - ph)).strokeEllipse(px, py, rw * 2, rh * 2);
    // head: a small chevron with a dark outline, bobbing 3 px
    const bob = still ? 0 : Math.sin(now * 4) * 3 * k;
    const tipY = py - this.player.height - 8 * k + bob;
    const w = 8 * k, h = 9 * k;
    g.fillStyle(0x2e2a3a, 0.95).fillTriangle(px - w - 2.5 * k, tipY - h - 2 * k, px + w + 2.5 * k, tipY - h - 2 * k, px, tipY + 2.5 * k);
    g.fillStyle(0xffd166, 1).fillTriangle(px - w, tipY - h, px + w, tipY - h, px, tipY);
  }

  toggleOverview() {
    if (session.busy && !this.overview) return;
    if (this.choosing) return; // the walk/bike chooser is open
    const cam = this.cameras.main;
    this.overview = !this.overview;
    if (this.overview) {
      cam.stopFollow();
      // Fit the area around the destinations (plus the player) into the screen below the HUD.
      // The edge clamp is lifted while the map is open, so a tall phone can center it.
      const pts = this.destinations().map((d) => d.p);
      const pad = 30; // m
      const minX = Math.max(0, Math.min(...pts.map((q) => q[0])) - pad), maxX = Math.min(MAP_W, Math.max(...pts.map((q) => q[0])) + pad);
      const minY = Math.max(0, Math.min(...pts.map((q) => q[1])) - pad), maxY = Math.min(MAP_H, Math.max(...pts.map((q) => q[1])) + pad);
      const top = 70, bottom = 16; // px kept clear for the HUD row and the credit line
      const fit = Math.min(this.scale.width / ((maxX - minX) * S), (this.scale.height - top - bottom) / ((maxY - minY) * S));
      cam.removeBounds();
      cam.zoomTo(fit, 400, 'Sine.easeInOut', true);
      cam.pan(((minX + maxX) / 2) * S, ((minY + maxY) / 2) * S - (top - bottom) / 2 / fit, 400, 'Sine.easeInOut', true);
      const cx = ((minX + maxX) / 2) * S, half = this.scale.width / 2 / fit;
      this.showTravelPins(fit, [cx - half, cx + half]);
      this.stopWalk();
      uiRoot.classList.add('map-mode');
      toast(this.race.active ? 'No travel mid-race. Tap or press M to go back.' : isTouch() ? '🗺️ Tap a place to go there' : '🗺️ Click a place to walk or bike there · M / Esc to go back', 'info', 3200);
      this.armOverviewTap();
    } else {
      this.clearTravelPins();
      uiRoot.classList.remove('map-mode');
      cam.zoomTo(this.zoomLevel, 300, 'Sine.easeInOut', true);
      cam.pan(this.player.sprite.x, this.player.sprite.y, 300, 'Sine.easeInOut', true, (_c, prog) => {
        if (prog === 1) {
          cam.setBounds(0, 0, MAP_W * S, MAP_H * S);
          const lerp = this.walk?.ff ? 0.35 : 0.12; // keep up with a fast-forward walk
          cam.startFollow(this.player.sprite, true, lerp, lerp, 0, 20);
        }
      });
    }
  }

  private armOverviewTap() {
    this.input.once('pointerdown', (_p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      if (!this.overview || this.choosing) return;
      const pin = over.find((o) => o.getData('travelTo'));
      if (pin && !this.race.active) this.chooseTravel(pin.getData('travelTo') as Pt, pin.getData('label') as string);
      else this.toggleOverview();
    });
  }

  private choosing = false;

  /** Picked a place on the map: walk there (free, more clock time) or Citi Bike (less clock time). */
  private chooseTravel(to: Pt, label: string) {
    const dist = Math.hypot(to[0] - this.player.x, to[1] - this.player.y);
    const bikeMin = tripMinutes(dist, 'bike');
    const walkMin = tripMinutes(dist * 1.15, session.autoRun ? 'run' : 'walk'); // paths aren't straight lines
    this.choosing = true;
    const m = modal('travel-pick');
    const go = (fn: () => void) => { this.choosing = false; m.close(); fn(); };
    m.card.append(
      el('h3', { text: label }),
      el('p', { className: 'fine', text: `${Math.round(dist)} m away` }),
      el('div', { className: 'btn-row' }, [
        el('button', { className: 'primary', text: `${session.autoRun ? '🏃 Run' : '🚶 Walk'} there · ~${fmtGameTime(walkMin)}`, onClick: () => go(() => this.fastForwardWalk(to, label)) }),
        el('button', { text: `🚲 Citi Bike · ~${fmtGameTime(bikeMin)}`, onClick: () => go(() => this.fastTravel(to, label)) }),
      ]),
      el('div', { className: 'btn-row' }, [el('button', { text: 'Back to map', onClick: () => go(() => this.armOverviewTap()) })]),
    );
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
  private destinations(): { label: string; pin: string; p: Pt; below?: boolean }[] {
    const a = this.anchors();
    return [
      { label: "Sami's cart", pin: 'pin_halal', p: [a.halalCart[0] - 2, a.halalCart[1] + 0.6] },
      { label: 'Chess corner', pin: 'pin_chess', p: [a.chess[1][0] + 2, a.chess[1][1] + 1] },
      { label: 'Fountain · Piano', pin: 'pin_fountain', p: [fountain[0] - 2, fountain[1] + 17] },
      { label: 'Arch · Look-alikes', pin: 'pin_arch', p: [a.arch[0], a.arch[1] + 8] },
      { label: 'Silver', pin: 'pin_silver', p: a.silverGuard },
      { label: 'Bobst', pin: 'pin_bobst', p: a.bobst },
      { label: 'Kimmel', pin: 'pin_kimmel', p: a.kimmel, below: true },
    ];
  }

  /** Nearest walkable point to p (searches outward in rings). `ok` adds a test, e.g. clear of people. */
  private freeSpotNear(p: Pt, ok: (x: number, y: number) => boolean = () => true): Pt {
    for (let r = 0; r <= 6; r += 0.5) {
      for (let i = 0; i < 12; i++) {
        const q: Pt = [p[0] + Math.cos((i / 12) * Math.PI * 2) * r, p[1] + Math.sin((i / 12) * Math.PI * 2) * r];
        if (!collision.hitsCircle(q[0], q[1], PLAYER_RADIUS + 0.1) && ok(q[0], q[1])) return q;
      }
    }
    return p;
  }

  private showTravelPins(zoom: number, xRange?: [number, number]) {
    this.clearTravelPins();
    if (this.race.active) return;
    const k = 1 / zoom;
    for (const d of this.destinations()) {
      const pin = this.add.text(d.p[0] * S, d.p[1] * S + (d.below ? 18 : -18) * k, d.label, {
        fontFamily: 'Fredoka Variable, system-ui, sans-serif', fontSize: '15px', fontStyle: '600', color: '#ffffff',
        backgroundColor: '#57068c', padding: { x: 8, y: 5 },
      }).setOrigin(0.5, d.below ? 0 : 1).setScale(k).setDepth(1e9).setInteractive({ useHandCursor: true });
      // if the label would cover another one, try the other side of the dot, then step further out
      const clear = () => !this.travelPins.some((o) => o instanceof Phaser.GameObjects.Text && Phaser.Geom.Intersects.RectangleToRectangle(pin.getBounds(), o.getBounds()));
      const py = d.p[1] * S, gap = 12 * k, ph = pin.getBounds().height;
      const px = d.p[0] * S;
      const spots: [number, number, number, number][] = []; // [x, y, originX, originY]
      for (let i = 0; i < 4; i++) {
        const step = i * (ph + 3 * k);
        const above: [number, number, number, number] = [px, py - gap - step, 0.5, 1];
        const below: [number, number, number, number] = [px, py + gap + step, 0.5, 0];
        spots.push(...(d.below ? [below, above] : [above, below]));
        if (i === 0) spots.push([px + gap, py, 0, 0.5], [px - gap, py, 1, 0.5]); // beside the dot
      }
      for (const [x, y, ox, oy] of spots) {
        pin.setOrigin(ox, oy).setPosition(x, y);
        if (clear()) break;
      }
      // keep the label on screen (narrow phones)
      if (xRange) {
        const b = pin.getBounds(), m = 6 * k;
        if (b.left < xRange[0] + m) pin.x += xRange[0] + m - b.left;
        else if (b.right > xRange[1] - m) pin.x -= b.right - (xRange[1] - m);
      }
      pin.setData('travelTo', d.p).setData('label', d.label);
      pin.on('pointerover', () => pin.setBackgroundColor('#8900e1'));
      pin.on('pointerout', () => pin.setBackgroundColor('#57068c'));
      const dot = this.add.image(d.p[0] * S, d.p[1] * S, d.pin).setScale(k).setDepth(1e9).setInteractive({ useHandCursor: true });
      dot.setData('travelTo', d.p).setData('label', d.label);
      // if the label had to move away from its spot, connect them with a leader line
      const pb = pin.getBounds();
      const ly = pb.centerY > d.p[1] * S ? pb.top : pb.bottom;
      if (Math.abs(ly - d.p[1] * S) > 34 * k) {
        const line = this.add.line(0, 0, d.p[0] * S, d.p[1] * S, pb.centerX, ly, 0x57068c).setOrigin(0).setLineWidth(2.5 * k).setDepth(1e9 - 1);
        this.travelPins.push(line);
      }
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
    const dest = this.freeSpotNear(to);
    const dist = Math.hypot(dest[0] - this.player.x, dest[1] - this.player.y);
    const minutes = tripMinutes(dist, 'bike'); // real meters at real bike speed
    this.arriveAt(dest, minutes, `🚲 Biked to ${label} · ${fmtGameTime(minutes)}`, 220);
  }

  /** Fade out, put the player at dest, advance the clock, fade back in. */
  private arriveAt(dest: Pt, minutes: number, message: string, fadeMs: number) {
    if (this.traveling) return;
    this.stopWalk();
    this.traveling = true;
    session.busy = true;
    this.clearTravelPins();
    const cam = this.cameras.main;
    cam.fadeOut(fadeMs, 46, 42, 58);
    cam.once('camerafadeoutcomplete', () => {
      this.overview = false;
      uiRoot.classList.remove('map-mode');
      cam.setBounds(0, 0, MAP_W * S, MAP_H * S);
      cam.setZoom(this.zoomLevel);
      this.teleportPlayer(dest);
      cam.startFollow(this.player.sprite, true, 0.12, 0.12, 0, 20);
      session.clock += minutes;
      cam.fadeIn(fadeMs + 40, 46, 42, 58);
      session.busy = false;
      this.traveling = false;
      this.rememberSpot();
      toast(message, 'good');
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
    this.stopWalk();
    this.player.x = p[0];
    this.player.y = p[1];
    this.player.sync();
    this.cameras.main.centerOn(this.player.sprite.x, this.player.sprite.y);
  }

  doorOf(b: Building, d = 1.6) { return this.doorOutside(b, d); }

  get saveData() { return save; }
  get parkCenter() { return parkCenter; }
}
