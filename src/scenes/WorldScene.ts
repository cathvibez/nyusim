import { playerSheet } from '../world/sprites';
import { openStudy } from '../ui/study';
import { examOn } from '../game/coursework';
import { parkBark, parkTalk } from '../content/park';
import { localize, localizeLabel } from '../ui/language';
import { textBanner } from '../ui/textBanner';
import { printDue, printGoal } from '../content/prints';
import { choosePrint, printMessage } from '../ui/prints';
import { callDue, weekGoal } from '../content/orientation';
import { familyCall, openMeeting } from '../ui/orientation';
import Phaser from 'phaser';
import { openClassroom } from '../ui/classroom';
import { visitStatus } from '../game/advising';
import { canAttend, classTrip, meetingsOn } from '../game/schedule';
import { currentDay, fmtClock } from '../game/state';
import { CLASS_PLACES, type Course } from '../content/courses';
import { bootProgress } from '../ui/boot';
import { BIKE_SPEED, REAL_WALK_SPEED, REAL_RUN_SPEED, S, WALK_SPEED, SPRINT_SPEED, PLAYER_RADIUS, INTERACT_RANGE, TIME_SCALE, COLORS, CHAR_SCALE } from '../config';
import { MapRenderer, BenchSpot } from '../world/mapRenderer';
import { classicEntrance } from '../world/classicStreet';
import { CaptionLayout } from '../world/captions';
import { campusEntranceAt } from '../world/campusArt';
import { WorldViews, initialView, type Direction } from '../world/worldView';
import { Character, Look } from '../world/character';
import { preloadSprites, postprocessSprites, setPeopleCrisp } from '../world/sprites';
import { Ambient } from '../world/ambient';
import { openPause } from '../ui/pause';
import {
  MAP_W, MAP_H, collision, findBuilding, chessTables, fountain, arch, parkBounds, parkCenter, Building, pois, roads,
} from '../world/mapData';
import { Pt, centroid } from '../world/geometry';
import { npcDefs, NpcDef, GameHooks } from '../content/npcs';
import { session, save, advanceMinutes, persist, writeCheckpoint, emit, Settings } from '../game/state';
import { chooseWait, waitOptions } from '../ui/dayCycle';
import { Hud } from '../ui/hud';
import { ParkMusic } from '../game/parkMusic';
import { openBackpack } from '../ui/backpack';
import { openPhone, type PhoneApps } from '../ui/phone';
import { checkReminders } from '../game/reminders';
import { checkContactTexts, CONTACT_INFO, takeIncomingText, spotsRevealed } from '../game/contacts';
import { hasPhoto } from '../content/photos';
import { morningWindow } from '../ui/morning';
import { sideByNpc } from '../content/days';
import { nextGoal, initDays, checkDay, daysOn, setStoryFlag, lunchRushLocked } from '../game/days';
import { toast, uiRoot, isTouch, modal, el } from '../ui/dom';
import { classMap, openWorldMap } from '../ui/worldMap';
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
import { sub } from '../game/subway';
import { openSnap } from '../ui/polaroid';

/** How far you can pull the camera back from the (close) default: 30%. */
const MIN_ZOOM_REL = 0.7;

/** The W 4 St–Washington Sq entrance closest to the park, as mapped in OpenStreetMap. */
function subwayEntrance(): Pt {
  const ents = pois.filter((p) => p.kind === 'subway_entrance').map((p) => p.p as Pt);
  if (!ents.length) return [70, 215];
  return ents.sort((a, b) => Math.hypot(a[0] - parkCenter[0], a[1] - parkCenter[1]) - Math.hypot(b[0] - parkCenter[0], b[1] - parkCenter[1]))[0];
}

export interface Npc {
  def: NpcDef;
  ch: Character;
  home: Pt;
  target?: Pt;
  wait: number;
  barkCd: number;
  chaseCd: number;
  prop?: Phaser.GameObjects.Image;
  sign?: Phaser.GameObjects.Text;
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
  private nearestBench: BenchSpot | null = null;
  private sitting: { bench: BenchSpot; returnPos: Pt; thoughtCd: number } | null = null;
  private overview = false;
  private traveling = false;
  private zoomLevel = 1;
  private arrow!: Phaser.GameObjects.Graphics;
  private locator!: Phaser.GameObjects.Graphics;
  private locatorRing!: Phaser.GameObjects.Graphics;
  flash!: Phaser.GameObjects.Rectangle;
  cart!: Phaser.GameObjects.Image;
  private views!: WorldViews;
  windowView = false;
  private firstFrame = true;
  music!: ParkMusic;
  private modalOpen = false;
  hooks!: GameHooks;

  ambient!: Ambient;
  lost!: Collectibles;
  /** Auto-walk (tap an NPC, or pick "Walk" on the map): waypoints in meters. */
  private walk: { path: Pt[]; label: string; dest: Pt; npc?: Npc; stuck: number; retries: number; total: number; ff?: FastForward } | null = null;
  private pinch: { d0: number; z0: number } | null = null;
  private tapStart: { x: number; y: number; t: number; id: number } | null = null;

  constructor() {
    super('world');
  }

  preload() {
    // sprites are the first ~80% of the bar; drawing the park is the rest
    this.load.on(Phaser.Loader.Events.PROGRESS, (v: number) => bootProgress(v * 0.8));
    preloadSprites(this);
  }

  create() {
    this.music = new ParkMusic();
    const suspend = () => {
      this.dismissText();
      this.music.suspend(true);
    };
    const resume = () => this.music.suspend(false);
    this.events.on('pause', suspend).on('sleep', suspend).on('resume', resume).on('wake', resume);
    this.events.once('shutdown', () => {
      this.events.off('pause', suspend).off('sleep', suspend).off('resume', resume).off('wake', resume);
      this.dismissText();
      this.music.destroy();
    });
    postprocessSprites(this);
    this.map = new MapRenderer(this);
    this.map.build();

    this.hooks = {
      openChess: (id, mode) => this.runModal((done) => openChess(id, done, mode)),
      openStudy: place => this.runModal(done => {
        const close = openStudy(place, () => {
          this.events.off('shutdown', close);
          if (this.sys.isActive()) this.player.sprite.setTexture(playerSheet(this), this.player.sprite.frame.name);
          this.input.keyboard?.resetKeys();
          done();
        }, undefined, this.phoneApps());
        this.events.once('shutdown', close);
      }),
      openAlbert: () => this.runModal((done) => openAlbert(done)),
      openLunchRush: () => this.runModal((done) => openLunchRush(done)),
      openJazzHands: () => this.runModal((done) => openJazzHands(done)),
      enterClass: course => this.enterClass(course),
      openPianoClass: () => this.runModal((done) => openPianoClass(done)),
      openLookalike: () => this.runModal((done) => openLookalike(done)),
      openSquirrelWhisperer: () => this.runModal((done) => openSquirrelWhisperer(done)),
      openSubway: () => this.enterSubway(),
      snapPhoto: (id) => this.runModal((done) => openSnap(id, done)),
      startHeist: () => this.heist.start([this.player.x, this.player.y]),
      heistActive: () => this.heist.active,
      flashScreen: (c) => this.flashScreen(c),
      playerHasHalalBuff: () => performance.now() < session.halalBuffUntil,
      raceActive: () => this.race.active,
      spendRaceTime: (sec) => this.race.spend(sec),
    };

    this.spawnProps();
    this.spawnNpcs();
    this.markTreesCoveringNpcs();

    let start: Pt = [fountain[0] - 2, fountain[1] + 17];
    const spot = save.spot;
    if (spot && Number.isFinite(spot.clock)) session.clock = spot.clock;
    if (spot && Number.isFinite(spot.x) && Number.isFinite(spot.y) && spot.x > 0 && spot.x < MAP_W && spot.y > 0 && spot.y < MAP_H
      && !collision.hitsCircle(spot.x, spot.y, PLAYER_RADIUS)) {
      start = [spot.x, spot.y];
    }
    this.player = new Character(this, 'player', PLAYER_LOOK, start[0], start[1], undefined, { kind: 'sheet', key: playerSheet(this) });
    this.ambient = new Ambient(this);
    this.lost = new Collectibles(this);
    this.events.on('show-on-map', (label: string) => this.showOnMap(label));

    const cam = this.cameras.main;
    cam.setBounds(0, 0, MAP_W * S, MAP_H * S);
    cam.setBackgroundColor('#d9d2c3');
    cam.startFollow(this.player.sprite, true, 0.12, 0.12, 0, 20);
    this.zoomLevel = this.clampZoom(this.defaultZoom() * save.settings.zoom);
    cam.setZoom(this.zoomLevel);
    // Classic: paint the ground around the player now (with a margin for the camera catching up), the rest over the next frames.
    // 2.5D leaves it until the player switches to Classic.
    if (initialView() === 'classic') {
      const vw = this.scale.width / this.zoomLevel + 600, vh = this.scale.height / this.zoomLevel + 600;
      this.map.ensureGround(new Phaser.Geom.Rectangle(this.player.x - vw / 2, this.player.y - vh / 2, vw, vh));
    }
    this.scale.on('resize', () => {
      // phones rotate: re-derive the zoom for the new shape, keeping the player's zoom preference
      this.zoomLevel = this.clampZoom(this.defaultZoom() * save.settings.zoom);
      if (!this.overview) cam.setZoom(this.zoomLevel);
    });

    this.arrow = this.add.graphics().setDepth(1e7);
    this.locator = this.add.graphics();
    this.locatorRing = this.add.graphics();
    this.flash = this.add.rectangle(0, 0, 10, 10, 0xff0000, 0).setScrollFactor(0).setOrigin(0).setDepth(1e8);

    this.hud = new Hud({
      onWait: () => this.waitOnBench(),
      onAction: () => this.interact(),
      onBackpack: () => this.backpack(),
      onPhone: () => this.phone(),
      onZoom: (d) => this.zoom(d),
      onPause: () => this.pause(),
      onMap: () => this.toggleOverview(),
      onGoal: pin => this.showOnMap(pin),
      onView: (view) => void this.views.select(view),
    });
    this.views = new WorldViews(this);
    this.applySettings(save.settings);
    this.race = new RaceController(this);
    this.heist = new SquirrelHeist(this);

    const kb = this.input.keyboard!;
    this.keys = kb.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,SHIFT,E,P,M,ESC') as Record<string, Phaser.Input.Keyboard.Key>;
    kb.on('keydown-T', () => this.waitOnBench());
    kb.on('keydown-E', () => this.interact());
    kb.on('keydown-SPACE', () => this.interact());
    kb.on('keydown-B', (e: KeyboardEvent) => { if (!e.repeat) this.backpack(); });
    kb.on('keydown-P', () => this.phone());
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
    this.rememberSpot();
    initDays({
      enterDorm: () => {
        this.dismissText();
        this.hooks.openStudy('Goddard Hall');
      },
      revealMorning: async () => {
        this.hud.setVisible(false);
        try {
          await morningWindow(() => this.views.select('perspective'), active => { this.windowView = active; });
        }
        finally {
          this.input.keyboard?.resetKeys();
          this.hud.setVisible(true);
          this.hud.refresh();
        }
      },
      wakeUp: () => {
        this.heist.cancel();
        this.teleportPlayer(this.freeSpotNear(this.anchors().goddard, this.pathFree()));
        this.input.keyboard?.resetKeys();
        this.hud.stick.x = this.hud.stick.y = 0;
      },
      teleport: p => this.teleportPlayer(p),
      rememberSpot: () => this.rememberSpot(),
    });
    document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && onHide());
  }

  defaultZoom() {
    const w = this.scale.width, h = this.scale.height;
    if (isTouch() && Math.min(w, h) < 600) {
      // phones: upright shows ~20 m across, sideways ~18 m top to bottom: close in on your character
      const span = w < h ? 20 : 18;
      return Phaser.Math.Clamp(Math.min(w, h) / (span * S), 0.9, 2.4);
    }
    return Phaser.Math.Clamp(Math.min(w / 800, h / 520), 0.75, 1.7);
  }

  /** The camera starts close; you can pull back at most 30%. For the big picture, open the map. */
  clampZoom(z: number) {
    const d = this.defaultZoom();
    return Phaser.Math.Clamp(z, d * MIN_ZOOM_REL, d);
  }
  private rememberZoom() {
    save.settings.zoom = Phaser.Math.Clamp(this.zoomLevel / this.defaultZoom(), MIN_ZOOM_REL, 1);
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
      this.zoomLevel = this.clampZoom(this.pinch.z0 * Math.pow(Math.max(d, 1) / this.pinch.d0, 0.75));
    });
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (this.pinch) {
        if (down().length < 2) {
          this.pinch = null;
          this.rememberZoom();
          persist();
        }
        return;
      }
      const t = this.tapStart;
      this.tapStart = null;
      if (!t || t.id !== p.id || this.overview || session.busy) return;
      if (Math.hypot(p.x - t.x, p.y - t.y) > 14 || performance.now() - t.t > 450) return;
      if (isTouch()) {
        const npc = this.views.active
          ? this.views.active.pick(p.x, p.y)
          : this.npcAt(p.worldX / S, p.worldY / S);
        if (npc) this.approach(npc);
      }
    });
  }

  /** Tapped the world at (x, y) meters: if it's an NPC you can talk to, walk over to them. */
  private npcAt(x: number, y: number) {
    let best: Npc | null = null, bd = Infinity;
    for (const n of this.npcs) {
      if (!n.def.talk) continue;
      const h = n.prop ? 3 : n.ch.height / S;
      const top = n.ch.y - h - 0.4;
      if (y < top || y > n.ch.y + 0.6 || Math.abs(x - n.ch.x) > 1.1) continue;
      const d = Math.hypot(x - n.ch.x, y - (n.ch.y - h / 2));
      if (d < bd) { bd = d; best = n; }

    }
    return best;
  }

  private approach(best: Npc) {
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
      .filter((n) => n !== target && n.def.behavior !== 'wander')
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
    if (due > ff.charged) { advanceMinutes(due - ff.charged); ff.charged = due; }
  }

  /** "Walk there" from the map: walk the real route at fast-forward (about 4x, never more than
   *  ~4 s of real time), camera following. The clock advances as if walked at normal speed. */
  fastForwardWalk(to: Pt, label: string, mode: 'walk' | 'run' = session.autoRun ? 'run' : 'walk') {
    const fromMap = this.overview;
    if (this.overview) this.toggleOverview();
    this.stopWalk();
    this.walkTo(to, label);
    const w = this.walk;
    if (!w) return; // no route
    const secs = w.total / this.walkSpeed(); // on-screen walking time; fast-forward plays it ~4x
    const minutes = tripMinutes(w.total, mode); // clock cost at real speed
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
      halalCart: [420, 199.8] as Pt,
      chess: [chessSeat(0), chessSeat(Math.floor(tablesSorted.length / 2)), chessSeat(tablesSorted.length - 1)],
      piano: [fountain[0] + 2, fountain[1] + 15.5] as Pt,
      arch: [ac[0], ac[1]] as Pt,
      kimmel: [this.doorOutside(kimmel, 2)[0], parkBounds.maxY - 1.6] as Pt, // park-side curb across from Kimmel
      bobst: this.doorOutside(bobst, 1.3),
      pless: this.doorOutside(pless, 1.6),
      goddard: this.doorOutside(findBuilding('Paulette Goddard Hall'), 1.3),
      // NYU ID: the card desk at Kimmel, NYU's student center on Washington Sq South (building side of the street)
      idDesk: this.doorOutside(kimmel, 1.3),
      // Welcome Week orientation leader, a few steps from where new players start
      leader: this.freeSpotNear([fountain[0] - 5, fountain[1] + 17.5]),
      fountain,
      // W 4 St–Washington Sq station: the real entrance at 6th Ave & W 3rd St (from OpenStreetMap)
      subway: this.freeSpotNear(subwayEntrance()),
      archPhoto: this.freeSpotNear([ac[0] + 7, ac[1] + 13]),
    };
  }

  private spawnProps() {
    // halal cart (pixel sprite)
    const cx = 423.2 * S, cy = 201.4 * S;
    this.add.ellipse(cx, cy - 2, 46, 12, 0x000000, 0.18).setDepth(cy - 1);
    this.cart = this.add.image(cx, cy, 'prop_halal_cart').setOrigin(0.5, 1).setScale(0.78).setDepth(cy);
    collision.add([[421.4, 199.9], [425, 199.9], [425, 201.4], [421.4, 201.4]]);

    // the piano is part of the piano guy's sprite; just block it
    collision.add([[fountain[0] + 0.2, fountain[1] + 14.6], [fountain[0] + 3.6, fountain[1] + 14.6], [fountain[0] + 3.6, fountain[1] + 15.3], [fountain[0] + 0.2, fountain[1] + 15.3]]);
  }

  private spawnNpcs() {
    for (const def of npcDefs(this.anchors())) {
      const [x, y] = def.behavior === 'wander' ? this.freeSpotNear(def.at()) : def.at();
      const ch = new Character(this, `npc_${def.id}`, def.look, x, y, def.prop ? undefined : def.name, def.art);
      const npc: Npc = { def, ch, home: [x, y], wait: Math.random() * 3, barkCd: 2 + Math.random() * 6, chaseCd: 8 };
      if (def.game) {
        npc.badge = this.add.text(0, 0, def.game, {
          resolution: Math.min(3, Math.ceil(window.devicePixelRatio)),
          fontFamily: 'Fredoka Variable, sans-serif', fontSize: '13px', fontStyle: '700', color: '#2e2a3a',
          backgroundColor: '#ffd166', padding: { x: 6, y: 3 },
        }).setOrigin(0.5, 1).setDepth(1e6 + 5);
      }
      if (def.prop === 'subway' || def.prop === 'photo') {
        ch.setVisible(false);
        npc.prop = this.drawProp(def.prop, x * S, y * S);
      }
      if (def.prop === 'kiosk') {
        ch.setVisible(false);
        const X = x * S, Y = y * S;
        this.add.ellipse(X, Y - 1, 46, 12, 0x000000, 0.18).setDepth(Y - 1);
        const g = this.add.image(X, Y + 4, 'prop_bobst_computer').setOrigin(0.5, 1).setScale(0.62).setDepth(Y);
        npc.prop = g;
        npc.sign = this.add.text(X, Y - 36, 'ALBERT', { fontFamily: 'Fredoka Variable, sans-serif', fontSize: '12px', color: '#fff', backgroundColor: '#57068c', padding: { x: 4, y: 1 }, fontStyle: '700' })
          .setOrigin(0.5, 1).setDepth(1e6);
      }
      if (def.prop === 'desk') {
        ch.setVisible(false);
        const X = x * S, Y = y * S;
        this.add.ellipse(X, Y - 2, 40, 12, 0x57068c, 0.22).setDepth(Y - 1); // doormat
        npc.sign = this.add.text(X, Y - 18, def.sign ?? '', { fontFamily: 'Fredoka Variable, sans-serif', fontSize: '12px', color: '#fff', backgroundColor: '#57068c', padding: { x: 4, y: 1 }, fontStyle: '700' })
          .setOrigin(0.5, 1).setDepth(1e6);
      }
      if (npc.badge) localizeLabel(npc.badge);
      if (npc.sign) localizeLabel(npc.sign);
      this.npcs.push(npc);
    }
  }

  /** Drawn props: the subway entrance (green globes, railings, sign) and the Arch photo spot. */
  private drawProp(kind: 'subway' | 'photo', X: number, Y: number): Phaser.GameObjects.Image {
    const key = `prop_drawn_${kind}`;
    if (kind === 'subway') classicEntrance(this, key);
    else if (!this.textures.exists(key)) {
      const g = this.make.graphics({ x: 0, y: 0 }, false);
      // 34 x 46: a little sign on a post with a camera
      g.fillStyle(0x000000, 0.18).fillEllipse(17, 43, 26, 6);
      g.fillStyle(0x6b4f3a).fillRect(15, 18, 4, 26);
      g.fillStyle(0xfff8e6).fillRoundedRect(2, 2, 30, 20, 4);
      g.lineStyle(2, 0x4a3524).strokeRoundedRect(2, 2, 30, 20, 4);
      g.fillStyle(0x2e2a3a).fillRoundedRect(9, 7, 16, 11, 2);
      g.fillStyle(0xffd166).fillCircle(17, 12.5, 3.5);
      g.generateTexture(key, 34, 46);
      g.destroy();
    }
    return this.add.image(X, Y + 6, key).setOrigin(0.5, 1).setDepth(Y);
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
    // The player's sheet texel → screen pixel ratio decides whether people are drawn pixel-crisp.
    const density = this.game.canvas.width / this.scale.width;
    setPeopleCrisp(this, this.player.sprite.scaleY * this.cameras.main.zoom * density >= 0.9);
    const dt = Math.min(dms / 1000, 0.05);
    // Wait for the first park frame and any sunrise sequence before taking
    // ownership of input. Do this before the clock or story can advance.
    if (save.dormMorning && !this.modalOpen && !session.busy && !this.overview) {
      this.dismissText();
      this.hooks.openStudy('Goddard Hall');
    }
    this.updateTextBanner(dms);
    if (!session.busy && !this.overview) {
      const ff = this.walk?.ff;
      if (!ff && !this.heist.active) advanceMinutes(Math.min(dms, 250) * TIME_SCALE / 60000);
      checkReminders();
      if (!ff && !this.heist.active) this.checkCalendar();
      checkContactTexts();
      this.storyTriggers();
      if(session.busy)return;
      if (ff) this.fastForwardStep(dt, ff);
      else this.movePlayer(dt);
      this.lost.update(this.player.x, this.player.y);
    } else {
      this.player.moving = false;
    }
    this.player.update(this.walk?.ff ? dt * 2 : dt); // fast-forward: legs move faster too
    this.updateNpcs(dt);
    this.ambient.update(dt, this.player);
    this.updateInteractPrompt();
    this.race.update(dt);
    if (!session.busy && !this.overview) this.heist.update(dt);
    if (!session.busy && !this.overview && !this.walk?.ff && !this.heist.active) checkDay();
    this.hud.setWaiting(!!this.sitting && !session.busy && !this.overview && !this.heist.active && waitOptions().length > 0);
    this.updateBadges();
    this.smoothZoom(dms);
    const urgent = this.race.targetPoint() ?? this.heist.targetPoint();
    const ari = !urgent && save.squirrel.carry && !session.busy && !this.overview
      ? this.npcs.find(n => n.def.id === 'ari')?.ch : undefined;
    const target: Pt | null = ari ? [ari.x, ari.y] : urgent ?? this.questTarget();
    const direction = target && { target, urgent: !!urgent, main: !urgent && !ari && !!nextGoal() };
    if (this.views.active) {
      // The DOM mini-games handle their own animation and input. Leave the
      // last park frame behind them without competing for the GPU.
      if (!this.modalOpen) {
        try { this.views.active.render(direction); }
        catch (error) { this.views.fallback(error); }
      }
    } else {
      this.layoutCaptions();
      this.updateOcclusion();
      this.drawArrow(direction);
      this.drawLocator();
    }
    this.hud.tick();
    if (this.firstFrame && this.views.ready && this.scale.width && this.scale.height) {
      this.firstFrame = false;
      this.game.events.once('postrender', () => emit('world-ready'));
    }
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
    if (this.sitting) {
      if (Math.hypot(dx, dy) > 0.15) {
        this.standUp();
      } else {
        session.stamina = Phaser.Math.Clamp(session.stamina + 0.55 * dt, 0, 1);
        this.player.moving = false;
        this.sitting.thoughtCd -= dt;
        if (this.sitting.thoughtCd <= 0 && !session.busy) {
          this.sitting.thoughtCd = 7 + Math.random() * 5;
          const thoughts = [
            'Good spot to people-watch.',
            'That pigeon just locked eyes with me.',
            'Five minutes before class…',
            'Best seat in the Square.',
          ];
          this.player.say(thoughts[Math.floor(Math.random() * thoughts.length)], 2600);
        }
        return;
      }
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
    // one Run: hold Shift on a keyboard, or the Run toggle on touch
    const wantSprint = (k.SHIFT.isDown || session.autoRun) && mag > 0.1;
    // a fast-forward walk keeps the pace it was priced at (run toggle on = running all the way)
    const sprinting = this.walk?.ff && auto ? session.autoRun : wantSprint && session.stamina > 0.02;
    session.stamina = Phaser.Math.Clamp(session.stamina + (sprinting ? -(buff ? 0.04 : 0.12) : buff ? 0.4 : 0.2) * dt, 0, 1);
    if (mag < 0.1) { this.player.moving = false; return; }
    if (!auto) this.hud.noteMoving(dt);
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
      if (n.def.behavior === 'wander') continue;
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
    let speaking = !!p.bubble || this.npcs.some(n => n.ch.bubble);
    for (const n of this.npcs) {
      const { def, ch } = n;
      const dist = Math.hypot(ch.x - p.x, ch.y - p.y);
      n.barkCd -= dt;
      if (!speaking && def.barks && n.barkCd <= 0 && dist < 5 && !session.busy) {
        speaking = true;
        ch.say(parkBark(def.id) ?? def.barks[Math.floor(Math.random() * def.barks.length)]);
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
    this.map.updateArchOcclusion(px, py, headY);
    for (const s of this.map.buildingSprites) {
      const behind = py < s.depth && px > s.rect.x - 6 && px < s.rect.right + 6 && headY < s.rect.bottom && py > s.rect.y;
      const target = behind ? 0.28 : 1;
      s.g.alpha += (target - s.g.alpha) * 0.2;
      if (s.fronts) for (const front of s.fronts) front.alpha = s.g.alpha;
      if (s.label) s.label.alpha = s.g.alpha;
    }
    for (const t of this.map.treeSprites) {
      const top = t.canopy.y - t.canopy.displayHeight;
      const behind = py < t.y && py > top + 8 && Math.abs(px - t.x) < t.r * 0.8;
      const target = behind ? 0.35 : t.coversNpc ? 0.55 : 1;
      t.canopy.alpha += (target - t.canopy.alpha) * 0.2;
    }
  }

  private captions = new CaptionLayout();

  private layoutCaptions() {
    const layout = this.captions;
    layout.reset();
    const speech = this.player.bubble;
    if (speech) layout.place(speech.x, speech.y, speech.displayWidth, speech.displayHeight, 0);
    // Character.sync and updateBadges restore the anchors each frame.
    for (const n of this.npcs) {
      const sign = n.sign;
      if (sign) layout.place(sign.x, sign.y, sign.displayWidth, sign.displayHeight, 0);
    }
    for (const speaking of [true, false]) {
      for (const { ch, badge } of this.npcs) {
        if (!!ch.bubble !== speaking || (!ch.bubble && !ch.tag && !badge)) continue;
        const labels = [ch.tag, ch.bubble, badge].filter((t): t is Phaser.GameObjects.Text => !!t?.visible);
        if (!labels.length) continue;
        let bottom = labels[0].y;
        const width = Math.max(...labels.map(t => t.displayWidth));
        const height = labels.reduce((sum, t) => sum + t.displayHeight + 3, -3);
        const y = layout.place(labels[0].x, bottom, width, height, speaking ? 140 : 54);
        if (y !== null) bottom = y;
        for (const t of labels) {
          t.setAlpha(y === null ? 0 : 1).setY(bottom);
          bottom -= t.displayHeight + 3;
        }
      }
    }
  }

  /** Bobbing "game here" badges over NPCs that host a mini-game. */
  private updateBadges() {
    const bob = Math.sin(this.time.now / 260) * 3;
    for (const n of this.npcs) {
      if (!n.badge) continue;
      if (n.def.id === 'ari') {
        const label = localize(save.squirrel.carry ? '🎒 Return to Ari' : n.def.game!);
        if (n.badge.text !== label) n.badge.setText(label);
      }
      const show = !session.busy && !this.overview && !(n.def.id === 'ari' && this.heist.active) && !(n.def.id === 'halal' && lunchRushLocked());
      const near = Math.hypot(n.ch.x - this.player.x, n.ch.y - this.player.y) < INTERACT_RANGE;
      n.badge.setVisible(show)
        // sit above the name tag, or above the speech bubble while they're talking
        .setPosition(n.ch.x * S, (n.ch.bubbleTop ?? n.ch.y * S - n.ch.height - (Character.showTags ? 24 : 6)) - 4 + bob)
        .setScale(near ? 1.12 : 1);
    }
  }

  private updateInteractPrompt() {
    if (session.busy) { this.hud.setPrompt(null); return; }
    if (this.sitting) {
      this.nearest = null;
      this.nearestBench = this.sitting.bench;
      this.hud.setPrompt('Stand up');
      return;
    }
    let best: Npc | null = null;
    let stairs: Npc | null = null;
    let bd = INTERACT_RANGE;
    for (const n of this.npcs) {
      if (!n.def.talk) continue;
      const d = Math.hypot(n.ch.x - this.player.x, n.ch.y - this.player.y);
      if (d < bd) { bd = d; best = n; }
      // Cover both ends of the W 4 St threshold and the sidewalk in front.
      if (n.def.prop === 'subway') {
        const depth = this.player.y - n.ch.y;
        if (depth >= 0 && depth <= 3.5 && Math.abs(this.player.x - n.ch.x) <= 3.4) stairs = n;
      }
    }
    // A close conversation takes priority over the wider building approach.
    const entrance = campusEntranceAt(this.player.x, this.player.y);
    if (!best && entrance) best = this.npcs.find(n => n.def.id === entrance.host) ?? null;
    best ??= stairs;
    this.nearest = best;
    let bestBench: BenchSpot | null = null;
    let bbd = 2.3;
    if (!best) {
      for (const b of this.map.benchSpots) {
        const d = Math.hypot(b.x - this.player.x, b.y - this.player.y);
        if (d < bbd) { bbd = d; bestBench = b; }
      }
    }
    this.nearestBench = bestBench;
    const r = this.race.promptOverride();
    if (r) { this.hud.setPrompt(r); return; }
    if (entrance && best?.def.id === entrance.host) {
      this.hud.setPrompt(`Enter ${entrance.name}`);
    } else if (best?.def.id === 'ari' && save.squirrel.carry) {
      this.hud.setPrompt('Return item to Ari');
    } else if (best) {
      this.hud.setPrompt(best.def.prop ? `${best.def.verb ?? 'Use'} ${best.def.name}` : `Talk to ${best.def.name}`);
    } else if (bestBench) {
      this.hud.setPrompt('Sit on bench');
    } else {
      this.hud.setPrompt(null);
    }
  }

  private lastInvite='';
  private venue?: {pin:string;point:Pt};
  private meetingPoint(pin:string){
    if(this.venue?.pin!==pin){
      const point=this.destinations().find(d=>d.label===pin)?.p;
      if(!point)return;
      this.venue={pin,point};
    }
    return this.venue.point;
  }
  private nearMeeting(pin:string){
    const point=this.meetingPoint(pin);
    return point && Math.hypot(point[0]-this.player.x,point[1]-this.player.y)<6;
  }

  private welcomeWeek(){
    if(this.walk || this.traveling || this.sitting || this.race.active || this.heist.active)return false;
    if(callDue() && this.lastInvite!=='home'){
      this.lastInvite='home';
      this.runModal(familyCall);
      return true;
    }
    if(printDue() && this.lastInvite!=='photos'){
      this.lastInvite='photos';
      this.runModal(printMessage);
      return true;
    }
    const goal=printGoal()??weekGoal();
    if(!goal?.pin)return false;
    if(!this.nearMeeting(goal.pin)){
      if(this.lastInvite===goal.id)this.lastInvite='';
      return false;
    }
    if(this.lastInvite===goal.id)return false;
    this.lastInvite=goal.id;
    this.runModal(goal.id.startsWith('after-')?choosePrint:openMeeting);
    return true;
  }

  /** Retain the original Jess and Silver encounters for orientation preview saves. */
  private storyTriggers() {
    if (!daysOn() || session.busy || this.welcomeWeek()) return;
    const a = (this.anchorCache ??= this.anchors());
    const px = this.player.x, py = this.player.y;
    if (!save.flags.todoIntro) {
      const jess = this.npcs.find((n) => n.def.id === 'leader');
      if (jess && Math.hypot(jess.ch.x - px, jess.ch.y - py) < 4) {
        this.nearest = jess;
        this.interact();
        return;
      }
    }
    if (!save.flags.story && !save.flags.foundSilver && Math.hypot(a.silverGuard[0] - px, a.silverGuard[1] - py) < 6) {
      setStoryFlag('foundSilver');
      toast('🏛️ Found Silver. So that\'s what "SILV" means.', 'good', 3600);
    }
  }

  interact() {
    if (session.busy || this.overview) return;
    if (this.sitting) { this.standUp(); return; }
    if (this.race.tryInteract()) return;
    const n = this.nearest;
    if (n?.def.talk) {
      if (n.def.id === 'ari') this.heist.clearNotice();
      n.ch.facing = this.player.x < n.ch.x ? -1 : 1;
      this.player.face(n.ch.x - this.player.x, n.ch.y - this.player.y);
      this.player.moving = false;
      const side = sideByNpc[n.def.id];
      if (daysOn() && side && !(side === 'lunchrush' && lunchRushLocked())) setStoryFlag('met_' + side);
      if (!this.hooks.raceActive() && !this.hooks.heistActive() &&
          parkTalk(n.def, this.hooks, open => this.runModal(open))) return;
      n.def.talk(this.hooks);
      return;
    }
    if (this.nearestBench) {
      this.sitOnBench(this.nearestBench);
    }
  }

  private waitOnBench() {
    if (!this.sitting || session.busy || this.overview || this.heist.active || !waitOptions().length) return;
    session.busy = true;
    chooseWait(target => {
      const finish = () => {
        session.busy = false;
        this.input.keyboard?.resetKeys();
        this.rememberSpot();
      };
      if (!target) { finish(); return; }
      this.tweens.addCounter({
        from: session.clock, to: target, duration: save.settings.reduceFlashing ? 1 : 2200,
        ease: 'Sine.easeInOut',
        onUpdate: tween => { session.clock = tween.getValue() ?? target; },
        onComplete: () => { session.clock = target; finish(); },
      });
    });
  }

  private sitOnBench(bench: BenchSpot) {
    this.stopWalk();
    const returnPos: Pt = [this.player.x, this.player.y];
    this.sitting = { bench, returnPos, thoughtCd: 6 };
    this.player.seated = true;
    this.player.seatDepth = bench.y * S + 1.5;
    this.player.moving = false;
    if (bench.facing === 'south') {
      this.player.x = bench.x;
      this.player.y = bench.y - 0.1;
      this.player.face(0, 1);
    } else {
      this.player.x = bench.x + (bench.facing === 'east' ? 0.18 : -0.18);
      this.player.y = bench.y + 0.05;
      this.player.face(bench.facing === 'east' ? 1 : -1, 0);
    }
    this.player.sync();
    this.player.say('Taking a breather…', 2000);
  }

  private standUp() {
    if (!this.sitting) return;
    const { bench, returnPos } = this.sitting;
    this.sitting = null;
    this.player.seated = false;
    this.player.seatDepth = undefined;
    // Step cleanly off the front of the bench if returnPos is right on top of the seat
    const d = Math.hypot(returnPos[0] - bench.x, returnPos[1] - bench.y);
    if (d > 0.6 && !this.blocked(returnPos[0], returnPos[1])) {
      this.player.x = returnPos[0];
      this.player.y = returnPos[1];
    } else {
      const stepX = bench.facing === 'east' ? bench.x + 1.1 : bench.facing === 'west' ? bench.x - 1.1 : bench.x;
      const stepY = bench.facing === 'south' ? bench.y + 1.0 : bench.y;
      if (!this.blocked(stepX, stepY)) { this.player.x = stepX; this.player.y = stepY; }
    }
    this.player.sync();
  }

  private anchorCache?: ReturnType<WorldScene['anchors']>;
  /** Side quest guidance: Piano 101 at Pless, then back to the piano to practice. */
  private questTarget(): Pt | null {
    if (session.busy || this.overview) return null;
    const goal = nextGoal();
    if (goal) {
      if((goal.id.startsWith('week-')||goal.id.startsWith('after-')) && goal.pin)return this.meetingPoint(goal.pin)??null;
      const a = (this.anchorCache ??= this.anchors());
      switch (goal.id) {
        case 'nyu_id': return a.idDesk;
        case 'lunch': return a.halalCart;
        case 'albert': return a.bobst;
        case 'checkin': case 'sleep': return a.goddard;
        case 'silver': return a.silverGuard;
        default: return a.subway;
      }
    }
    const step = questStep();
    if (step !== 'class' && step !== 'practice') return null;
    const a = (this.anchorCache ??= this.anchors());
    return step === 'class' ? a.pless : a.piano;
  }

  private drawArrow(direction: Direction | null) {
    this.arrow.clear();
    if (!direction) return;
    const { target: t, urgent } = direction;
    const px = this.player.x * S, py = this.player.y * S - this.player.height / 2;
    const ang = Math.atan2(t[1] * S - py, t[0] * S - px);
    const d = Math.hypot(t[0] * S - px, t[1] * S - py);
    if (d < 60) return;
    const r = 1.6 * CHAR_SCALE * S;
    const ax = px + Math.cos(ang) * r, ay = py + Math.sin(ang) * r;
    this.arrow.fillStyle(urgent ? 0xe63946 : direction.main ? 0xffb825 : 0x8900e1, urgent ? 0.95 : 0.8); // red = timed, violet = side quest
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
    this.zoomLevel = this.clampZoom(this.zoomLevel * factor);
    this.rememberZoom();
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

  /** Open the map centered on one destination, with its pin pulsing (e.g. "Show me" the station). */
  showOnMap(label: string) {
    if(!session.busy && label===printGoal()?.pin && this.nearMeeting(label)){
      this.runModal(choosePrint);return;
    }
    if(!session.busy && label===weekGoal()?.pin && this.nearMeeting(label)){
      this.runModal(openMeeting);return;
    }
    if (this.overview) this.toggleOverview();
    this.mapFocus = label;
    this.toggleOverview();
    this.mapFocus = null;
  }
  private mapFocus: string | null = null;

  toggleOverview() {
    if (this.traveling) return;
    if (session.busy && !this.overview) return;
    if (this.choosing) return; // the walk/run/bike chooser is open
    this.overview = !this.overview;
    if (this.overview) {
      this.stopWalk();
      uiRoot.classList.add('map-mode');
      this.mapUi = openWorldMap({
        pins: this.destinations(),
        player: [this.player.x, this.player.y],
        focus: this.mapFocus ?? undefined,
        locked: this.race.active ? 'No travel mid-race. Close the map to keep running.' : undefined,
        onPick: (d) => this.chooseTravel(d.p, d.label),
        onClose: () => this.overview && this.toggleOverview(),
      });
    } else {
      this.mapUi?.close();
      this.mapUi = null;
      uiRoot.classList.remove('map-mode');
    }
  }

  private mapUi: ReturnType<typeof openWorldMap> | null = null;
  private choosing = false;

  /** Picked a place on the map: how long it takes on foot, running, or by Citi Bike (all on the game clock). */
  private chooseTravel(to: Pt, label: string) {
    const dist = Math.hypot(to[0] - this.player.x, to[1] - this.player.y);
    const route = dist * 1.15; // paths aren't straight lines
    const opt = (icon: string, name: string, min: number, note: string, fn: () => void, primary = false) =>
      el('button', { className: `travel-opt${primary ? ' primary' : ''}`, onClick: () => go(fn) }, [
        el('span', { className: 'travel-ico', text: icon }),
        el('span', { className: 'travel-name' }, [el('b', { text: name }), el('small', { text: note })]),
        el('span', { className: 'travel-time', text: `~${fmtGameTime(min)}` }),
      ]);
    this.choosing = true;
    const m = modal('travel-pick');
    const go = (fn: () => void) => { this.choosing = false; m.close(); fn(); };
    m.card.append(
      el('h3', { text: label }),
      el('p', { className: 'fine', text: `${Math.round(dist)} m away · time on the game clock` }),
      el('div', { className: 'travel-opts' }, [
        opt('🚶', 'Walk', tripMinutes(route, 'walk'), 'Free', () => this.fastForwardWalk(to, label, 'walk'), true),
        opt('🏃', 'Run', tripMinutes(route, 'run'), 'Free, faster', () => this.fastForwardWalk(to, label, 'run')),
        opt('🚲', 'Citi Bike', tripMinutes(dist, 'bike'), 'Fastest', () => this.fastTravel(to, label)),
      ]),
      el('div', { className: 'btn-row' }, [el('button', { text: 'Back to map', onClick: () => go(() => {}) })]),
    );
  }

  /** Records the player's spot (skipped mid-race: the race start point is temporary). */
  private rememberSpot() {
    if (this.race.active) return;
    save.spot = { x: Math.round(this.player.x * 10) / 10, y: Math.round(this.player.y * 10) / 10, clock: session.clock };
    writeCheckpoint();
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
    this.hud.setHintsOn(s.hints);
    const z = this.clampZoom(this.defaultZoom() * s.zoom);
    if (Math.abs(z - this.zoomLevel) > 0.001) {
      this.zoomLevel = z;
      if (!this.overview) this.cameras.main.setZoom(z);
    }
    // refresh tag visibility right away (the scene may be paused)
    for (const n of this.npcs) n.ch.sync();
  }

  // ---------------------------------------------------------------- fast travel
  private destinations(): { label: string; pin: string; p: Pt; below?: boolean; pulse?: boolean }[] {
    const a = this.anchors();
    return [
      { label: "Sami's cart", pin: 'pin_halal', p: [a.halalCart[0] - 2, a.halalCart[1] + 0.6] },
      { label: 'Chess corner', pin: 'pin_chess', p: [a.chess[1][0] + 2, a.chess[1][1] + 1] },
      { label: 'Fountain · Piano', pin: 'pin_fountain', p: [fountain[0] - 2, fountain[1] + 17] },
      { label: 'Arch · Look-alikes', pin: 'pin_arch', p: [a.arch[0], a.arch[1] + 8] },
      { label: 'Silver', pin: 'pin_silver', p: a.silverGuard },
      { label: 'Bobst', pin: 'pin_bobst', p: a.bobst },
      { label: 'Kimmel', pin: 'pin_kimmel', p: daysOn() ? a.kimmel : a.idDesk, below: true },
      { label: 'W 4 St station', pin: 'emoji:🚇', p: [a.subway[0], a.subway[1] + 1.5], pulse: (!save.flags.story || save.flags.firstClass) && !sub().visited },
      // Tourist Dad's list marks the Arch photo spot once you have his number
      ...(spotsRevealed() && !hasPhoto('arch') ? [{ label: 'Arch photo spot', pin: 'emoji:📸', p: a.archPhoto, below: true }] : []),
      { label: 'Goddard Hall', pin: 'emoji:🛏️', p: a.goddard },
      ...(daysOn() ? [{ label: 'NYU ID desk', pin: 'emoji:🪪', p: a.idDesk, below: true }] : []),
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
    this.mapUi?.depart();
    const cam = this.cameras.main;
    cam.fadeOut(fadeMs, 46, 42, 58);
    cam.once('camerafadeoutcomplete', () => {
      this.overview = false;
      uiRoot.classList.remove('map-mode');
      cam.setBounds(0, 0, MAP_W * S, MAP_H * S);
      cam.setZoom(this.zoomLevel);
      this.teleportPlayer(dest);
      this.mapUi?.close();
      this.mapUi = null;
      cam.startFollow(this.player.sprite, true, 0.12, 0.12, 0, 20);
      advanceMinutes(minutes);
      cam.fadeIn(fadeMs + 40, 46, 42, 58);
      session.busy = false;
      this.traveling = false;
      this.rememberSpot();
      toast(message, 'good');
    });
  }

  private backpack() {
    if (session.busy || this.overview) return;
    this.runModal(openBackpack);
  }

  private incoming?: { button: HTMLButtonElement; remaining: number };

  private dismissText() {
    this.incoming?.button.remove();
    this.incoming = undefined;
  }

  private showText(sender: string, preview: string, open: () => void) {
    const button = textBanner(sender, preview, () => {
      if (session.busy || session.paused || this.overview) return;
      this.dismissText();
      open();
    });
    this.incoming = { button, remaining: 6000 };
    uiRoot.append(button);
    return button;
  }

  private updateTextBanner(elapsed: number) {
    if (session.busy || session.paused || this.overview) {
      if (this.incoming) this.dismissText();
      return;
    }
    if (this.incoming) {
      const { button } = this.incoming;
      if (button === document.activeElement || button.matches(':active')) return;
      this.incoming.remaining -= elapsed;
      if (this.incoming.remaining <= 0) this.dismissText();
      else if (this.incoming.remaining < 240) button.classList.add('leaving');
      return;
    }
    if (this.firstFrame || this.traveling || this.walk?.ff) return;
    const message = takeIncomingText();
    if (message) this.showText(CONTACT_INFO[message.from].name, message.text, () => this.phone({ conversation: message.from }));
  }

  private alertMinute = -1;
  private calendarAlerts = new Set<string>();

  private checkCalendar() {
    const day = currentDay();
    const minute = day * 1440 + Math.floor(session.clock);
    if (this.incoming || minute === this.alertMinute) return;
    if (minute < this.alertMinute || Math.floor(this.alertMinute / 1440) !== day) this.calendarAlerts.clear();
    this.alertMinute = minute;
    const visit = save.advising;
    if (visit?.day === day && visitStatus(visit) === 'Confirmed' && visit.start - session.clock <= 15) {
      const key = 'advising-' + visit.start;
      if (!this.calendarAlerts.has(key)) {
        this.calendarAlerts.add(key);
        const alert = this.showText('Calendar · Academic Advising',
          'Mr. Rivera · Bobst Library · ' + fmtClock(visit.start), () => this.phone({ selected: 'advising' }));
        alert.classList.add('calendar-alert');
        alert.querySelector('.text-avatar')?.replaceChildren('📅');
        return;
      }
    }
    const course = meetingsOn(day).find(c => canAttend(c) && c.start >= Math.floor(session.clock));
    if (!course || course.start - session.clock > 15) return;
    const walk = this.classWalk(course);
    const leave = course.start - session.clock <= walk + 1;
    const key = course.id + (leave ? '-leave' : '-soon');
    if (this.calendarAlerts.has(key)) return;
    this.calendarAlerts.add(key);
    const label = leave && walk ? 'Calendar · Time to leave' : 'Calendar · ' + fmtClock(course.start);
    const banner = this.showText(label, (examOn(course, day) ? 'Exam · ' : '') + course.title + ' · ' + course.room + ' · ' + walk + ' min walk', () => this.phone({ selected: course }));
    banner.classList.add('calendar-alert');
    banner.querySelector('.text-avatar')?.replaceChildren('📅');
  }

  private classWalk(course: Course) {
    const dest = this.classDestination(course.room.split(' ')[0]);
    if (!dest) return 5;
    const distance = Math.hypot(this.player.x - dest[0], this.player.y - dest[1]);
    return distance < 6 ? 0 : Math.ceil(tripMinutes(distance * 1.15, 'walk')) + 2;
  }

  private phone(destination: Pick<PhoneApps, 'conversation' | 'selected'> = {}) {
    if (session.busy || this.overview) return;
    openPhone({ ...this.phoneApps(), ...destination });
  }

  private phoneApps(): PhoneApps {
    return {
      music: this.music,
      walkMinutes: course => this.classWalk(course),
      routeMap: course => {
        const dest = this.classDestination(course.room.split(' ')[0]);
        if (!dest) return;
        const from: Pt = [this.player.x, this.player.y];
        const route = findPath(from, this.freeSpotNear(dest), this.pathFree(undefined, false), MAP_W, MAP_H);
        if (route) return classMap([from, ...route]);
      },
      attend: (course, run) => {
        if (this.heist.active) { toast('Finish the squirrel chase first.'); return; }
        if (!canAttend(course)) return;
        this.stopWalk();
        const trip = classTrip(course, this.classWalk(course));
        if (run && trip.dash) return this.race.start(course);
        if (trip.arrival >= trip.end) return;
        advanceMinutes(trip.arrival - session.clock);
        this.arriveAtClass(course.room.split(' ')[0]);
        this.enterClass({ ...course, end: trip.end });
      },
      map: pin => pin ? this.showOnMap(pin) : this.toggleOverview(),
    };
  }

  enterClass(course: Course, grade?: string, onTime = session.clock <= course.start) {
    this.stopWalk();
    this.dismissText();
    this.runModal(done => {
      const close = openClassroom(course, grade ?? (onTime ? 'Attended' : 'Late'), onTime, () => {
        this.events.off('shutdown', close);
        this.input.keyboard?.resetKeys();
        this.hud.stick.x = this.hud.stick.y = 0;
        done();
      });
      this.events.once('shutdown', close);
    });
  }

  runModal(open: (done: () => void) => void) {
    session.busy = true;
    this.hud.setVisible(false);
    this.modalOpen = true;
    this.music.suspend(true);
    open(() => {
      this.modalOpen = false;
      this.music.suspend(false);
      session.busy = false;
      this.hud.setVisible(true);
      persist();
    });
  }

  enterSubway() {
    if (session.busy || this.traveling) return;
    this.stopWalk();
    session.busy = true;
    this.hud.setVisible(false);
    const cam = this.cameras.main;
    cam.fadeOut(220, 22, 25, 34);
    cam.once('camerafadeoutcomplete', () => {
      this.scene.sleep('world');
      this.scene.launch('subway', {
        views: this.views,
        onExit: (msg?: string) => {
          this.scene.wake('world');
          this.input.keyboard?.resetKeys();
          session.busy = false;
          this.hud.setVisible(true);
          this.hud.refresh();
          this.rememberSpot();
          persist();
          this.cameras.main.fadeIn(240, 22, 25, 34);
          if (msg) toast(msg, 'good', 3800);
        },
      });
    });
  }

  flashScreen(color: number) {
    const soft = save.settings.reduceFlashing;
    this.flash.setSize(this.scale.width, this.scale.height).setFillStyle(color, soft ? 0.16 : 0.45);
    this.tweens.add({ targets: this.flash, alpha: { from: 1, to: 0 }, duration: soft ? 1800 : 1200 });
  }

  teleportPlayer(p: Pt) {
    this.standUp();
    this.stopWalk();
    this.player.x = p[0];
    this.player.y = p[1];
    this.player.sync();
    this.cameras.main.centerOn(this.player.sprite.x, this.player.sprite.y);
  }

  doorOf(b: Building, d = 1.6) { return this.doorOutside(b, d); }

  private classDestination(place: string): Pt | undefined {
    const where = CLASS_PLACES[place];
    if (!where) return;
    let spot: Pt;
    if ('building' in where) {
      spot = this.doorOutside(findBuilding(where.building), 1.4);
    } else {
      // off the map: follow the street to where it leaves the map on that side, a few meters in
      const m = 4;
      const inside = ([x, y]: Pt) => x >= m && x <= MAP_W - m && y >= m && y <= MAP_H - m;
      const score = ([x, y]: Pt) => (where.toward === 'east' ? x : -y);
      // each candidate keeps the street's direction there, to step off the road onto the sidewalk
      const points: { p: Pt; dir: Pt; w: number }[] = [];
      for (const r of roads.filter((r) => r.name === where.street)) {
        r.line.forEach((a, i) => {
          const b = r.line[i + 1];
          const dir: Pt = b ? [b[0] - a[0], b[1] - a[1]] : [a[0] - r.line[i - 1][0], a[1] - r.line[i - 1][1]];
          if (inside(a)) points.push({ p: a, dir, w: r.w });
          if (!b || inside(a) === inside(b)) return;
          // walk the segment from its inside end until the next step would leave the map
          const [from, to] = inside(a) ? [a, b] : [b, a];
          const n = Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]));
          for (let s = n; s >= 0; s--) {
            const p: Pt = [from[0] + ((to[0] - from[0]) * s) / n, from[1] + ((to[1] - from[1]) * s) / n];
            if (inside(p)) { points.push({ p, dir, w: r.w }); break; }
          }
        });
      }
      if (!points.length) return;
      const best = points.reduce((a, b) => (score(b.p) > score(a.p) ? b : a));
      // the sidewalk on the park's side of the street
      const l = Math.hypot(best.dir[0], best.dir[1]) || 1;
      let nx = -best.dir[1] / l, ny = best.dir[0] / l;
      if (nx * (parkCenter[0] - best.p[0]) + ny * (parkCenter[1] - best.p[1]) < 0) { nx = -nx; ny = -ny; }
      spot = [best.p[0] + nx * (best.w / 2 + 1.5), best.p[1] + ny * (best.w / 2 + 1.5)];
    }
    return spot;
  }

  arriveAtClass(place: string) {
    const spot = this.classDestination(place);
    if (!spot) return;
    this.teleportPlayer(this.freeSpotNear(spot, this.pathFree()));
    this.rememberSpot();
    persist();
    this.input.keyboard?.resetKeys();
    this.hud.stick.x = this.hud.stick.y = 0;
  }

  get saveData() { return save; }
  get parkCenter() { return parkCenter; }
}
