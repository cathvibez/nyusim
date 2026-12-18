// Playable W 4 St–Washington Sq subway station scene:
// Walk through the mezzanine (5 ways to pay at the turnstile), step onto the island platform,
// watch live Uptown/Downtown trains roll in (or summon a line via the countdown board),
// walk through the open doors to board, and trigger the animated train ride cutscene.
import Phaser from 'phaser';
import { S, WALK_SPEED, SPRINT_SPEED, COLORS } from '../config';
import { Character, Look } from '../world/character';
import { STUDENT_SHEETS } from '../world/sprites';
import { ensureBenchTextures, BENCH_TEX_H } from '../world/benchArt';
import { save, session, addMoney, persist, fmtDayClock, advanceMinutes, on } from '../game/state';
import { FARE, sub, giveCard, cardShortLabel } from '../game/subway';
import { LINES, LINE_BY_ID, LineId, SubwayDir, routeOutcome, returnOutcome } from '../minigames/subway/subwayData';
import { openTurnstileModal, openSwipeGuyModal, openMachineModal, openCountdownModal, openDestinationModal, TrainStatus } from '../minigames/subway/subway';
import { el, uiRoot, isTouch, toast } from '../ui/dom';
import type { CutsceneData } from './SubwayCutscene';
import type { WorldViews } from '../world/worldView';

export interface SubwaySceneData {
  views: WorldViews;
  onExit: (toastMsg?: string) => void;
}

const W = 46; // meters wide (552 px)
const H = 26; // meters tall (312 px)
const GATE_X = 14.5; // turnstile wall x in meters

/** Solid footprints on the station floor, in meters: [minX, minY, maxX, maxY]. */
type Box = [number, number, number, number];
const PLAYER_R = 0.3;
/** The turnstile line. The paid side is reached only through the aisles below each cabinet or the emergency gate. */
const GATE_WALL: Box[] = [
  [GATE_X - 0.25, 7.4, GATE_X + 0.25, 8.8], // fence
  ...[9.4, 11.6, 13.8].map((y): Box => [GATE_X - 0.75, y - 0.75, GATE_X + 0.75, y + 0.58]), // cabinets
  [GATE_X - 0.25, 15.2, GATE_X + 0.25, 16.5], // divider post and gate hinge
  [GATE_X - 0.25, 18.2, GATE_X + 0.25, 18.9], // gate latch post
];
/** The middle of each way through the turnstile line, once it's open. */
const GATE_AISLES = [10.42, 12.62, 14.79, 17.35];
const STATION_PROPS: Box[] = [
  [6.35, 17.1, 7.25, 17.9], // mezzanine trash can
  ...[20, 30, 40].map((x): Box => [x - 0.4, 12.8, x + 0.4, 13.4]), // columns
  [21.35, 13.15, 23.45, 13.9], // arrivals kiosk
  ...[25.8, 35.4].map((x): Box => [x - 1.45, 12.75, x + 1.45, 13.45]), // benches
  [31.6, 12.75, 32.4, 13.35], // platform trash can
];
const SOLIDS = [...GATE_WALL, ...STATION_PROPS];
const blocked = (x: number, y: number) =>
  SOLIDS.some(([x0, y0, x1, y1]) => x > x0 - PLAYER_R && x < x1 + PLAYER_R && y > y0 - PLAYER_R && y < y1 + PLAYER_R);

const PLAYER_LOOK: Look = { skin: 0xf1c27d, hair: 0x3b2314, top: COLORS.violet, bottom: 0x2c3e50, extra: 'hoodie' };

type TrainPhase = 'wait' | 'approach' | 'opening' | 'boarding' | 'closing' | 'depart';

interface Hotspot {
  id: string;
  x: number;
  y: number;
  r: number;
  label: () => string | null;
  run: () => void;
  /** Optional bounding box for direct tap/click hit-testing. */
  hit?: { x0: number; y0: number; x1: number; y1: number };
}

/** A live rolling 3-car NYC subway train on either the Uptown or Downtown track. */
export class TrackTrain {
  readonly dir: SubwayDir;
  readonly trackY: number;
  line: LineId;
  phase: TrainPhase = 'wait';
  phaseT = 0;
  doorOpen = 0;
  x: number;
  private readonly stopX = 29.5;
  private readonly offLeft = -18;
  private readonly offRight = W + 18;
  private queue: LineId[];
  private requested: LineId | null = null;

  private root: Phaser.GameObjects.Container;
  private bodyGfx: Phaser.GameObjects.Graphics;
  private headlight: Phaser.GameObjects.Graphics;
  private doorLeaves: { left: Phaser.GameObjects.Rectangle; right: Phaser.GameObjects.Rectangle; baseX: number }[] = [];
  private bullets: Phaser.GameObjects.Text[] = [];
  private boardMarkers: Phaser.GameObjects.Container;
  private statusText: Phaser.GameObjects.Text;
  private statusBulletBg: Phaser.GameObjects.Arc;
  private statusBulletTxt: Phaser.GameObjects.Text;

  /** World X (in meters) of the 3 doorways when stopped at the platform. */
  readonly doorXs = [20.5, 29.5, 38.5];

  constructor(private scene: Phaser.Scene, dir: SubwayDir) {
    this.dir = dir;
    this.trackY = dir === 'up' ? 4.9 : 21.1;
    // Smart initial rotation: F and A appear early on Downtown; classic mix on Uptown
    this.queue = dir === 'down'
      ? ['F', 'E', 'A', 'B', 'C', 'D', 'M']
      : ['A', 'F', 'C', 'E', 'D', 'B', 'M'];
    this.line = this.queue[0];
    this.x = dir === 'up' ? this.offRight : this.offLeft;
    this.phase = 'wait';
    // Stagger initial arrivals so one rolls in right away once you pass the turnstiles!
    this.phaseT = dir === 'down' ? 1.4 : 3.2;

    const py = this.trackY * S;
    this.root = scene.add.container(this.x * S, py).setDepth(dir === 'up' ? 58 : 262);
    this.headlight = scene.add.graphics();
    this.bodyGfx = scene.add.graphics();
    this.root.add([this.headlight, this.bodyGfx]);

    // Build sliding door leaves + route bullet badges across 3 cars
    const carSpan = 108; // 9m per car -> 324px total train width
    for (let c = -1; c <= 1; c++) {
      const cx = c * carSpan;
      // Two sliding door leaves centered on each car
      const doorY = dir === 'up' ? 2 : -2;
      const dl = scene.add.rectangle(cx - 8, doorY, 15, 22, 0xd4dce6).setStrokeStyle(1.5, 0x2e2a3a);
      const dr = scene.add.rectangle(cx + 8, doorY, 15, 22, 0xd4dce6).setStrokeStyle(1.5, 0x2e2a3a);
      this.doorLeaves.push({ left: dl, right: dr, baseX: cx });
      this.root.add([dl, dr]);

      // Route letter badge beside each doorway
      const bx = cx + 27;
      const by = dir === 'up' ? -1 : -3;
      const bt = scene.add.text(bx, by, this.line, {
        fontFamily: 'Helvetica, Arial, sans-serif',
        fontSize: '10px',
        fontStyle: '700',
        color: '#ffffff',
        resolution: 2,
      }).setOrigin(0.5);
      this.bullets.push(bt);
      this.root.add(bt);
    }

    // Glowing platform floor markers that appear when doors are open
    this.boardMarkers = scene.add.container(0, 0).setDepth(105).setVisible(false);
    const markerY = dir === 'up' ? 7.75 * S : 18.45 * S;
    for (const dx of this.doorXs) {
      const mx = dx * S;
      const pill = scene.add.rectangle(mx, markerY, 44, 13, 0x2a9d8f, 0.94).setStrokeStyle(1.5, 0xffffff);
      const arrow = dir === 'up' ? '▲' : '▼';
      const lbl = scene.add.text(mx, markerY, `${arrow} BOARD`, {
        fontFamily: 'Fredoka Variable, sans-serif',
        fontSize: '8.5px',
        fontStyle: '700',
        color: '#ffffff',
        resolution: 2,
      }).setOrigin(0.5);
      this.boardMarkers.add([pill, lbl]);
    }

    // Overhead digital LED arrival clock centered cleanly between the side direction signs
    const signX = 29.5 * S;
    const signY = (dir === 'up' ? 8.85 : 17.35) * S;
    const bg = scene.add.rectangle(signX, signY, 134, 17, 0x11151d, 0.94).setStrokeStyle(1.5, 0x3b4457).setDepth(280);
    this.statusBulletBg = scene.add.circle(signX - 55, signY, 6.5, LINE_BY_ID[this.line].hex).setDepth(281);
    this.statusBulletTxt = scene.add.text(signX - 55, signY, this.line, {
      fontFamily: 'Helvetica, Arial, sans-serif',
      fontSize: '8.5px',
      fontStyle: '700',
      color: '#ffffff',
      resolution: 2,
    }).setOrigin(0.5).setDepth(282);
    this.statusText = scene.add.text(signX - 44, signY, '', {
      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
      fontSize: '8.5px',
      fontStyle: '700',
      color: '#ffd166',
      resolution: 2,
    }).setOrigin(0, 0.5).setDepth(282);
    void bg;

    this.redrawTrain();
  }

  /** Immediately summon a specific line (from the Countdown Board shortcut). */
  summon(line: LineId) {
    if (this.line === line && (this.phase === 'boarding' || this.phase === 'opening' || this.phase === 'approach')) {
      this.requested = null;
      if (this.phase === 'boarding') this.phaseT = Math.min(this.phaseT, 1.5); // refresh dwell time
      return;
    }
    this.requested = line;
    if (this.phase === 'wait') {
      this.startNextTrain();
    } else if (this.phase === 'boarding' || this.phase === 'opening') {
      this.boardMarkers.setVisible(false);
      this.phase = 'closing';
      this.phaseT = 0;
    }
  }

  /** Force doors shut & accelerate off-screen right after player boards. */
  departWithPlayer(onReady: () => void) {
    this.boardMarkers.setVisible(false);
    this.phase = 'closing';
    this.phaseT = 0;
    this.setDoorOpen(1);
    // Smoothly slide doors shut then zoom train out
    const targetX = this.dir === 'up' ? this.offLeft : this.offRight;
    this.scene.tweens.add({
      targets: { open: 1 },
      open: 0,
      duration: 320,
      onUpdate: (tw) => this.setDoorOpen(tw.getValue() as number),
      onComplete: () => {
        this.scene.tweens.add({
          targets: this,
          x: targetX,
          duration: 620,
          ease: 'Cubic.In',
          onUpdate: () => { this.root.x = this.x * S; },
          onComplete: () => {
            this.phase = 'wait';
            this.phaseT = 0;
            this.x = targetX;
            onReady();
          },
        });
      },
    });
  }

  isBoarding(): boolean {
    return this.phase === 'boarding';
  }

  get signLine() {
    return this.phase === 'wait' ? this.requested ?? this.queue[0] : this.line;
  }

  statusSummary(): TrainStatus {
    let state = 'Approaching';
    if (this.phase === 'boarding') {
      const left = Math.max(1, Math.ceil(7.5 - this.phaseT));
      state = `Doors open (${left}s)`;
    } else if (this.phase === 'opening') state = 'Opening doors';
    else if (this.phase === 'closing' || this.phase === 'depart') state = 'Departing';
    else if (this.phase === 'wait') state = `In ${Math.max(1, Math.ceil(2.2 - this.phaseT))}s`;
    return { dir: this.dir, line: this.signLine, state };
  }

  update(dt: number, paused: boolean) {
    if (paused) return;
    this.phaseT += dt;

    if (this.phase === 'wait') {
      if (this.phaseT >= 2.2) this.startNextTrain();
    } else if (this.phase === 'approach') {
      const dur = 1.65;
      const t = Phaser.Math.Clamp(this.phaseT / dur, 0, 1);
      const startX = this.dir === 'up' ? this.offRight : this.offLeft;
      this.x = Phaser.Math.Linear(startX, this.stopX, Phaser.Math.Easing.Cubic.Out(t));
      this.root.x = this.x * S;
      if (t >= 1) {
        // A different line was called while this train was arriving. Pass through without opening.
        this.phase = this.requested ? 'depart' : 'opening';
        this.phaseT = 0;
      }
    } else if (this.phase === 'opening') {
      const t = Phaser.Math.Clamp(this.phaseT / 0.38, 0, 1);
      this.setDoorOpen(t);
      if (t >= 1) {
        this.phase = 'boarding';
        this.phaseT = 0;
        this.boardMarkers.setVisible(true);
      }
    } else if (this.phase === 'boarding') {
      const pulse = 0.88 + Math.sin(this.phaseT * 6) * 0.12;
      this.boardMarkers.setAlpha(pulse);
      if (this.phaseT >= 7.5) {
        this.phase = 'closing';
        this.phaseT = 0;
        this.boardMarkers.setVisible(false);
      }
    } else if (this.phase === 'closing') {
      const t = Phaser.Math.Clamp(this.phaseT / 0.4, 0, 1);
      this.setDoorOpen(1 - t);
      if (t >= 1) {
        this.phase = 'depart';
        this.phaseT = 0;
      }
    } else if (this.phase === 'depart') {
      const dur = 1.25;
      const t = Phaser.Math.Clamp(this.phaseT / dur, 0, 1);
      const endX = this.dir === 'up' ? this.offLeft : this.offRight;
      this.x = Phaser.Math.Linear(this.stopX, endX, Phaser.Math.Easing.Cubic.In(t));
      this.root.x = this.x * S;
      if (t >= 1) {
        this.phase = 'wait';
        this.phaseT = this.requested ? 1.9 : 0; // summoned train arrives right away!
      }
    }

    this.updateSign();
  }

  private startNextTrain() {
    if (this.requested) {
      this.line = this.requested;
      this.requested = null;
    } else {
      const next = this.queue.shift()!;
      this.queue.push(next);
      this.line = next;
    }
    this.x = this.dir === 'up' ? this.offRight : this.offLeft;
    this.root.x = this.x * S;
    this.setDoorOpen(0);
    this.boardMarkers.setVisible(false);
    this.redrawTrain();
    this.phase = 'approach';
    this.phaseT = 0;
  }

  private setDoorOpen(frac: number) {
    this.doorOpen = frac;
    const shift = frac * 11;
    for (const d of this.doorLeaves) {
      d.left.x = d.baseX - 8 - shift;
      d.right.x = d.baseX + 8 + shift;
      d.left.setAlpha(1 - frac * 0.25);
      d.right.setAlpha(1 - frac * 0.25);
    }
  }

  private redrawTrain() {
    const g = this.bodyGfx;
    const hl = this.headlight;
    g.clear();
    hl.clear();

    const meta = LINE_BY_ID[this.line];
    const carW = 104;
    const carH = 44;
    const carSpan = 108;
    const leadLeft = this.dir === 'up'; // Uptown moves right->left; Downtown moves left->right

    // Sweeping headlight cone in front of lead car
    const headX = leadLeft ? -carSpan - carW / 2 : carSpan + carW / 2;
    const coneDir = leadLeft ? -1 : 1;
    hl.fillStyle(0xfff3b0, 0.22);
    hl.fillTriangle(headX, -8, headX + coneDir * 92, -26, headX + coneDir * 92, 10);
    hl.fillTriangle(headX, 8, headX + coneDir * 92, -10, headX + coneDir * 92, 26);

    // Dark accordion gangways between cars
    g.fillStyle(0x252834, 1);
    g.fillRect(-carSpan + carW / 2 - 2, -carH / 2 + 4, 8, carH - 8);
    g.fillRect(carSpan - carW / 2 - 6, -carH / 2 + 4, 8, carH - 8);

    // Draw 3 stainless-steel subway cars
    for (let c = -1; c <= 1; c++) {
      const cx = c * carSpan;
      const x0 = cx - carW / 2;
      const y0 = -carH / 2;

      // Drop shadow onto trackbed
      g.fillStyle(0x000000, 0.3).fillRoundedRect(x0 + 2, y0 + 5, carW, carH, 6);

      // Stainless-steel lower body & bright roof
      g.fillStyle(0xadb7c7, 1).fillRoundedRect(x0, y0, carW, carH, 6);
      g.fillStyle(0xdde4ee, 1).fillRoundedRect(x0 + 2, y0 + 2, carW - 4, 14, 4);
      // Roof AC vents
      g.fillStyle(0x8e98aa, 1).fillRoundedRect(cx - 34, y0 + 5, 22, 6, 2).fillRoundedRect(cx + 12, y0 + 5, 22, 6, 2);

      // Bold MTA line color stripe!
      g.fillStyle(meta.hex, 1).fillRect(x0 + 2, y0 + 16, carW - 4, 5);

      // Warm lit interior floor behind sliding doorway
      g.fillStyle(0xffe9a8, 1).fillRect(cx - 14, y0 + 11, 28, 24);
      g.fillStyle(0x2e2a3a, 0.25).fillRect(cx - 14, y0 + 11, 28, 5);

      // Illuminated passenger windows flanking the doorway
      for (const wx of [cx - 42, cx + 22]) {
        g.fillStyle(0xf9e59e, 0.92).fillRoundedRect(wx, y0 + 22, 20, 12, 3);
        // Cute passenger head silhouette inside window
        g.fillStyle(0x3a3f52, 0.7).fillCircle(wx + 10, y0 + 30, 4);
        g.lineStyle(1.5, 0x2e2a3a, 1).strokeRoundedRect(wx, y0 + 22, 20, 12, 3);
      }

      // Route bullet circle next to doorway
      const bx = cx + 27;
      const by = this.dir === 'up' ? -1 : -3;
      g.fillStyle(meta.hex, 1).fillCircle(bx, by, 7.5);
      g.lineStyle(1.5, 0xffffff, 0.95).strokeCircle(bx, by, 7.5);

      // Crisp dark pixel-style outline
      g.lineStyle(2, 0x2e2a3a, 1).strokeRoundedRect(x0, y0, carW, carH, 6);
    }

    // Lead cab headlights (white) and tail car taillights (red)
    const frontX = leadLeft ? -carSpan - carW / 2 + 2 : carSpan + carW / 2 - 4;
    const rearX = leadLeft ? carSpan + carW / 2 - 4 : -carSpan - carW / 2 + 2;
    g.fillStyle(0xfff9c4, 1).fillRect(frontX, -10, 3, 6).fillRect(frontX, 6, 3, 6);
    g.fillStyle(0xe63946, 1).fillRect(rearX, -10, 3, 5).fillRect(rearX, 7, 3, 5);

    for (const bt of this.bullets) bt.setText(this.line);
  }

  private updateSign() {
    const meta = LINE_BY_ID[this.line];
    this.statusBulletBg.setFillStyle(meta.hex);
    this.statusBulletTxt.setText(this.line);

    const dirTag = this.dir === 'up' ? 'UP' : 'DN';
    if (this.phase === 'boarding') {
      const left = Math.max(1, Math.ceil(7.5 - this.phaseT));
      this.statusText.setText(`${dirTag} BOARDING · ${left}s`).setColor('#6ef09c');
    } else if (this.phase === 'approach' || this.phase === 'opening') {
      this.statusText.setText(`${dirTag} ARRIVING NOW`).setColor('#6ef09c');
    } else if (this.phase === 'closing' || this.phase === 'depart') {
      this.statusText.setText(`${dirTag} STAND CLEAR`).setColor('#ff9f68');
    } else {
      const next = this.signLine;
      this.statusBulletBg.setFillStyle(LINE_BY_ID[next].hex);
      this.statusBulletTxt.setText(next);
      this.statusText.setText(`${dirTag} NEXT · ${Math.max(1, Math.ceil(2.2 - this.phaseT))}s`).setColor('#ffd166');
    }
  }
}

export class SubwayScene extends Phaser.Scene {
  private dataIn!: SubwaySceneData;
  private player!: Character;
  private swipeGuy!: Character;
  private localNpc!: Character;
  private ambientChars: { ch: Character; homeX: number; homeY: number; phase: number; pace?: number }[] = [];
  private pigeon!: Phaser.GameObjects.Image;
  private bins: Phaser.GameObjects.Image[] = [];
  private pigeonHome = { x: 33.2, y: 15.2 };

  private floorCardGfx?: Phaser.GameObjects.Container;
  private turnstileBars: Phaser.GameObjects.Rectangle[] = [];
  private turnstileLeds: Phaser.GameObjects.Arc[] = [];
  private emergencyGateBar?: Phaser.GameObjects.Rectangle;

  private upTrain!: TrackTrain;
  private downTrain!: TrackTrain;

  private hotspots: Hotspot[] = [];
  private nearest: Hotspot | null = null;
  private walkTarget: { x: number; y: number; reach?: number; then?: () => void; routed?: boolean } | null = null;

  private paid = false;
  private floorTried = false;
  private wrongTries = 0;
  private modalOpen = false;
  private boarding = false;
  private exiting = false;

  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private stick = { x: 0, y: 0 };
  private hudWrap?: HTMLElement;
  private clockEl?: HTMLElement;
  private moneyEl?: HTMLElement;
  private cardEl?: HTMLElement;
  private goalEl?: HTMLElement;
  private promptEl?: HTMLElement;
  private actionBtn?: HTMLButtonElement;
  private trainsBtn?: HTMLButtonElement;
  private unsubState?: () => void;

  private locator!: Phaser.GameObjects.Graphics;
  private locatorRing!: Phaser.GameObjects.Graphics;

  constructor() {
    super('subway');
  }

  init(data: SubwaySceneData) {
    this.dataIn = data;
    this.paid = false;
    this.floorTried = false;
    this.wrongTries = 0;
    this.modalOpen = false;
    this.boarding = false;
    this.exiting = false;
    this.walkTarget = null;
    this.nearest = null;
    this.ambientChars = [];
    this.bins = [];
    this.turnstileBars = [];
    this.turnstileLeds = [];
    this.stick = { x: 0, y: 0 };
  }

  create() {
    const first = !sub().visited;
    sub().visited = true;
    persist();

    this.cameras.main.setBackgroundColor('#161922');

    // 1. Build the W 4 St underground tile architecture, tracks, turnstiles, signs, and props
    this.buildStationArchitecture();
    this.buildMezzanineProps();
    this.buildTurnstiles();
    this.buildPlatformProps();

    // 2. Spawn live Uptown and Downtown trains
    this.upTrain = new TrackTrain(this, 'up');
    this.downTrain = new TrackTrain(this, 'down');

    // 3. Spawn player entering from the W 4 St stairs
    this.player = new Character(this, 'sub_player', PLAYER_LOOK, 5.2, 13.0, undefined, { kind: 'sheet', key: 'player_walk' });
    this.player.face(1, 0);

    // 4. Spawn NPCs (Swipe Guy, Local Commuter, waiting passengers, subway pigeon)
    this.spawnStationNpcs();

    // 5. Register interactive hotspots
    this.registerHotspots();

    // 6. Player locator chevron & ground pulse (matches WorldScene!)
    this.locator = this.add.graphics();
    this.locatorRing = this.add.graphics();

    // 7. Camera setup
    const cam = this.cameras.main;
    cam.setBounds(0, 0, W * S, H * S);
    cam.startFollow(this.player.sprite, true, 0.14, 0.14, 0, 10);
    this.fitCamera();
    this.scale.on('resize', this.fitCamera, this);

    // 8. Controls (WASD / Arrows / Shift / E / Space / Esc + Click/Tap-to-walk)
    this.setupInput();

    // 9. Subway HUD overlay
    this.buildHud();
    this.unsubState = on('state', () => this.refreshHud());

    this.events.once('shutdown', this.cleanup, this);
    this.events.once('destroy', this.cleanup, this);

    this.dataIn.views.enterStation(this);
    cam.fadeIn(240, 22, 25, 34);
    if (first && !this.dataIn.views.station) {
      toast('🚇 Welcome to W 4 St–Washington Sq! Find a way through the turnstile.', 'info', 4200);
    }
  }

  /** Both cameras watch these same live Phaser actors and trains. */
  get stationState() {
    return {
      player: this.player, swipeGuy: this.swipeGuy, local: this.localNpc,
      commuters: this.ambientChars, pigeon: this.pigeon, pigeonZ: this.pigeonHome.y, bins: this.bins,
      up: this.upTrain, down: this.downTrain, paid: this.paid, floorTried: this.floorTried,
    };
  }

  private fitCamera() {
    const w = this.scale.width;
    const h = this.scale.height;
    const z = isTouch() && Math.min(w, h) < 600
      ? Phaser.Math.Clamp(Math.min(w, h) / (15 * S), 1.35, 2.5)
      : Phaser.Math.Clamp(Math.min(w / (27 * S), h / (19 * S)), 1.4, 2.35);
    this.cameras.main.setZoom(z);
  }

  // ---------------------------------------------------------------- Station Architecture
  private buildStationArchitecture() {
    const g = this.add.graphics().setDepth(0);

    // Deep underground tunnel void
    g.fillStyle(0x141720, 1).fillRect(0, 0, W * S, H * S);

    // ---- North Tunnel Wall (classic white NYC ceramic tiles + W 4 ST mosaic band)
    g.fillStyle(0xeae4d7, 1).fillRect(0, 0, W * S, 2.6 * S);
    g.lineStyle(1, 0xd4ccbc, 0.7);
    for (let y = 8; y < 2.6 * S; y += 8) g.lineBetween(0, y, W * S, y);
    for (let x = 0; x < W * S; x += 16) g.lineBetween(x, 0, x, 2.6 * S);
    // Iconic mosaic accent border (NYU violet + blue/orange nod)
    g.fillStyle(0x285f43, 1).fillRect(0, 0.45 * S, W * S, 6);
    g.fillStyle(0x1f4933, 1).fillRect(0, 2.4 * S, W * S, 4);

    // Wall plaques: "W 4 ST"
    for (const wx of [18, 29.5, 41]) {
      g.fillStyle(0x111111, 1).fillRoundedRect(wx * S - 28, 0.9 * S, 56, 15, 2);
      g.lineStyle(1.2, 0xffffff, 0.85).strokeRoundedRect(wx * S - 26, 0.9 * S + 2, 52, 11, 1);
      this.add.text(wx * S, 0.9 * S + 7.5, 'W 4 ST', {
        fontFamily: 'Helvetica, Arial, sans-serif', fontSize: '9px', fontStyle: '700', color: '#ffffff', resolution: 2,
      }).setOrigin(0.5).setDepth(2);
    }

    // ---- Trackbeds (North Uptown Y=2.6..7.3, South Downtown Y=18.9..23.6)
    const drawTrack = (y0: number, y1: number) => {
      const py0 = y0 * S;
      const ph = (y1 - y0) * S;
      g.fillStyle(0x1c202b, 1).fillRect(14.2 * S, py0, (W - 14.2) * S, ph);
      // Wooden rail ties
      g.fillStyle(0x3a322c, 1);
      for (let x = 14.6 * S; x < W * S; x += 12) g.fillRect(x, py0 + 8, 5, ph - 16);
      // Steel rails
      g.fillStyle(0x7c8699, 1);
      g.fillRect(14.2 * S, py0 + 14, (W - 14.2) * S, 3);
      g.fillRect(14.2 * S, py0 + ph - 17, (W - 14.2) * S, 3);
      // Yellow third-rail protection board
      g.fillStyle(0xd9a72e, 0.75).fillRect(14.2 * S, py0 + 4, (W - 14.2) * S, 3);
    };
    drawTrack(2.6, 7.3);
    drawTrack(18.9, 23.6);

    // ---- Mezzanine Enclosure Walls (Left side: X = 0..14.5)
    // Top tiled wall of mezzanine
    g.fillStyle(0xeae4d7, 1).fillRect(1.2 * S, 4.4 * S, 13.4 * S, 3.3 * S);
    g.lineStyle(1, 0xd4ccbc, 0.75);
    for (let y = 4.6 * S; y < 7.7 * S; y += 8) g.lineBetween(1.2 * S, y, 14.6 * S, y);
    for (let x = 1.2 * S; x < 14.6 * S; x += 16) g.lineBetween(x, 4.4 * S, x, 7.7 * S);
    g.fillStyle(0x285f43, 1).fillRect(1.2 * S, 4.8 * S, 13.4 * S, 6);
    g.lineStyle(2.5, 0x2e2a3a, 1).strokeRect(1.2 * S, 4.4 * S, 13.4 * S, 3.3 * S);

    // Bottom tiled wall below mezzanine
    g.fillStyle(0x2c3240, 1).fillRect(1.2 * S, 18.8 * S, 13.4 * S, 2.2 * S);
    g.lineStyle(2.5, 0x2e2a3a, 1).strokeRect(1.2 * S, 18.8 * S, 13.4 * S, 2.2 * S);

    // ---- Mezzanine Floor (warm checkered/grouted cream tile, X = 1.4..14.5, Y = 7.7..18.8)
    g.fillStyle(0xd8d0c1, 1).fillRect(1.4 * S, 7.7 * S, 13.1 * S, 11.1 * S);
    g.lineStyle(1, 0xc3b9a8, 0.65);
    for (let x = 2 * S; x < 14.5 * S; x += 18) g.lineBetween(x, 7.7 * S, x, 18.8 * S);
    for (let y = 8 * S; y < 18.8 * S; y += 18) g.lineBetween(1.4 * S, y, 14.5 * S, y);

    // ---- Center Island Platform Floor (classic NYC concrete, X = 14.5..44.8, Y = 7.3..18.9)
    g.fillStyle(0xcac5ba, 1).fillRect(14.5 * S, 7.3 * S, 30.3 * S, 11.6 * S);
    // Subtle expansion joint seams
    g.lineStyle(1, 0xb5afa3, 0.8);
    for (let x = 16 * S; x < 44.5 * S; x += 36) g.lineBetween(x, 8.2 * S, x, 18.0 * S);
    g.lineBetween(14.5 * S, 13.1 * S, 44.8 * S, 13.1 * S);

    // Yellow bumpy ADA tactile safety strips along both track edges!
    const drawSafetyStrip = (y: number) => {
      g.fillStyle(0xf2c12e, 1).fillRect(14.5 * S, y * S, 30.3 * S, 0.8 * S);
      g.fillStyle(0xc99616, 0.85);
      for (let x = 14.8 * S; x < 44.5 * S; x += 7) {
        g.fillCircle(x, y * S + 3, 1.3);
        g.fillCircle(x + 3, y * S + 6.5, 1.3);
      }
      g.lineStyle(1.5, 0x2e2a3a, 0.7).lineBetween(14.5 * S, y * S, 44.8 * S, y * S);
      g.lineBetween(14.5 * S, (y + 0.8) * S, 44.8 * S, (y + 0.8) * S);
    };
    drawSafetyStrip(7.3);
    drawSafetyStrip(18.1);

    // End-of-platform yellow & black hazard railing at X = 44.8
    g.fillStyle(0x2e2a3a, 1).fillRect(44.6 * S, 7.3 * S, 6, 11.6 * S);
    g.fillStyle(0xf2c12e, 1);
    for (let y = 7.6 * S; y < 18.6 * S; y += 14) g.fillRect(44.7 * S, y, 4, 7);

    // Mezzanine overhead black sign: "W 4 St  A C E B D F M" (positioned left of the MVM so nothing overlaps!)
    const signX = 5.4 * S;
    const signY = 6.0 * S;
    g.fillStyle(0x111111, 1).fillRoundedRect(signX - 46, signY - 12, 92, 24, 3);
    g.lineStyle(1.2, 0xffffff, 0.85).lineBetween(signX - 44, signY - 8, signX + 44, signY - 8);
    this.add.text(signX - 41, signY - 1, 'W 4 St', {
      fontFamily: 'Helvetica, Arial, sans-serif', fontSize: '8.5px', fontStyle: '700', color: '#ffffff', resolution: 2,
    }).setOrigin(0, 0.5).setDepth(3);
    LINES.forEach((l, i) => {
      const bx = signX - 5 + i * 7.6;
      this.add.circle(bx, signY + 1, 3.3, l.hex).setDepth(3);
      this.add.text(bx, signY + 1, l.id, {
        fontFamily: 'Helvetica, Arial, sans-serif', fontSize: '5.5px', fontStyle: '700', color: '#ffffff', resolution: 2,
      }).setOrigin(0.5).setDepth(4);
    });
  }

  private buildMezzanineProps() {
    // ---- Exit Stairs to Washington Sq (far left: X = 1.5..3.6, Y = 10.6..15.4)
    const sg = this.add.graphics().setDepth(20);
    const sx = 1.6 * S;
    const sy = 10.6 * S;
    sg.fillStyle(0x7c7870, 1).fillRect(sx, sy, 26, 58);
    for (let i = 0; i < 6; i++) {
      sg.fillStyle(i % 2 === 0 ? 0xa39d93 : 0x8e887e, 1).fillRect(sx + i * 4, sy + 2, 4, 54);
    }
    sg.lineStyle(2.5, 0x1f5f3a, 1).strokeRect(sx, sy, 26, 58);
    // Two iconic green subway globe lamps flanking the stairs!
    sg.fillStyle(0x7ee081, 1).fillCircle(sx + 26, sy + 2, 5.5).fillCircle(sx + 26, sy + 56, 5.5);
    sg.lineStyle(1.5, 0x1f5f3a, 1).strokeCircle(sx + 26, sy + 2, 5.5).strokeCircle(sx + 26, sy + 56, 5.5);
    // EXIT sign
    sg.fillStyle(0x111111, 1).fillRoundedRect(sx - 2, sy - 16, 48, 13, 2);
    this.add.text(sx + 22, sy - 9.5, '↑ EXIT', {
      fontFamily: 'Helvetica, Arial, sans-serif', fontSize: '8.5px', fontStyle: '700', color: '#7ee081', resolution: 2,
    }).setOrigin(0.5).setDepth(21);

    // ---- MetroCard Vending Machine (against north mezzanine wall, right of the W 4 St sign: X = 11.4, Y = 7.9)
    const mx = 11.4 * S;
    const my = 7.9 * S;
    const mg = this.add.graphics().setDepth(my);
    mg.fillStyle(0x000000, 0.2).fillEllipse(mx, my + 2, 42, 10);
    // Tall metallic kiosk body
    mg.fillStyle(0x3a4252, 1).fillRoundedRect(mx - 19, my - 38, 38, 40, 4);
    mg.fillStyle(0x525d73, 1).fillRect(mx - 16, my - 35, 32, 34);
    // Top blue MTA header bar
    mg.fillStyle(0x0d3b66, 1).fillRect(mx - 16, my - 35, 32, 8);
    // Glowing blue LCD touchscreen
    mg.fillStyle(0x2884d4, 1).fillRoundedRect(mx - 13, my - 24, 20, 14, 2);
    mg.fillStyle(0xf4d35e, 1).fillRect(mx - 11, my - 21, 7, 4).fillRect(mx - 2, my - 21, 7, 4);
    mg.fillRect(mx - 11, my - 15, 7, 4).fillRect(mx - 2, my - 15, 7, 4);
    // Card/coin slots on right
    mg.fillStyle(0x1b2029, 1).fillRect(mx + 9, my - 23, 5, 11);
    mg.fillStyle(0xf4d35e, 1).fillRect(mx - 11, my - 6, 14, 4); // card dispenser tray
    mg.lineStyle(2, 0x2e2a3a, 1).strokeRoundedRect(mx - 19, my - 38, 38, 40, 4);
    this.add.text(mx, my - 42, '🏧 MetroCard', {
      fontFamily: 'Fredoka Variable, sans-serif', fontSize: '9px', fontStyle: '700', color: '#2e2a3a',
      backgroundColor: '#ffd166', padding: { x: 4, y: 1.5 }, resolution: 2,
    }).setOrigin(0.5, 1).setDepth(300);

    // ---- Trash can (existing sprite!) + Glinting Floor Card in bottom-left mezzanine
    const tx = 6.8 * S;
    const ty = 17.6 * S;
    this.add.ellipse(tx, ty, 20, 7, 0x000000, 0.2).setDepth(ty - 1);
    this.bins.push(this.add.image(tx, ty, 'prop_trash_can').setOrigin(0.5, 1).setScale(0.95).setDepth(ty));

    // Shimmering MetroCard on the floor next to the trash can
    const fc = this.add.container(8.5 * S, 17.5 * S).setDepth(17.5 * S - 2);
    const fcg = this.add.graphics();
    fcg.fillStyle(0x000000, 0.22).fillEllipse(0, 3, 14, 5);
    fcg.fillStyle(0xf5c518, 1).fillRoundedRect(-6, -3, 12, 7, 1.5);
    fcg.fillStyle(0x0039a6, 1).fillRect(-6, -3, 12, 2);
    fcg.lineStyle(1, 0x2e2a3a, 1).strokeRoundedRect(-6, -3, 12, 7, 1.5);
    const glint = this.add.star(4, -5, 4, 1.5, 4.5, 0xffffff, 0.95);
    fc.add([fcg, glint]);
    this.tweens.add({ targets: glint, alpha: 0.2, scale: 0.6, duration: 650, yoyo: true, repeat: -1 });
    this.floorCardGfx = fc;
  }

  private buildTurnstiles() {
    const gx = GATE_X * S;
    const g = this.add.graphics().setDepth(140);

    // Top iron fence above turnstiles (Y = 7.4..8.8)
    g.fillStyle(0x1f5f3a, 1).fillRect(gx - 3, 7.4 * S, 6, 1.4 * S);
    g.lineStyle(1.5, 0x2e2a3a, 1).strokeRect(gx - 3, 7.4 * S, 6, 1.4 * S);

    // 3 iconic stainless-steel NYC tripod turnstiles (Y = 9.4, 11.6, 13.8)
    const ys = [9.4, 11.6, 13.8];
    for (const ty of ys) {
      const py = ty * S;
      // Stainless cabinet
      g.fillStyle(0x8c97a8, 1).fillRoundedRect(gx - 9, py - 9, 18, 16, 3);
      g.fillStyle(0xd5dde8, 1).fillRoundedRect(gx - 7, py - 7, 14, 8, 2);
      // Black swipe channel + blue OMNY reader pad
      g.fillStyle(0x11151d, 1).fillRect(gx - 8, py - 8, 16, 3);
      g.fillStyle(0x00a8e8, 1).fillCircle(gx - 4, py - 2, 2.5);
      g.lineStyle(1.5, 0x2e2a3a, 1).strokeRoundedRect(gx - 9, py - 9, 18, 16, 3);

      // LED status light (red X until paid -> bright green GO!)
      const led = this.add.circle(gx + 4, py - 2, 3, 0xe63946).setDepth(142);
      this.turnstileLeds.push(led);

      // Horizontal blocking tripod arm in the aisle below each cabinet
      const bar = this.add.rectangle(gx, py + 12, 16, 4, 0xcfd7e3).setStrokeStyle(1.2, 0x2e2a3a).setDepth(141);
      this.turnstileBars.push(bar);
    }

    // Divider post between turnstiles & emergency exit gate
    g.fillStyle(0x1f5f3a, 1).fillRect(gx - 3, 15.2 * S, 6, 0.9 * S);

    // Emergency Exit Gate (Y = 16.1..18.6) — used by the "$1 swipe" guy!
    g.fillStyle(0x4b5563, 1).fillRect(gx - 3, 16.0 * S, 6, 6).fillRect(gx - 3, 18.2 * S, 6, 6);
    this.emergencyGateBar = this.add.rectangle(gx, 17.2 * S, 6, 26, 0xd64545).setStrokeStyle(1.5, 0x2e2a3a).setDepth(141);
  }

  private buildPlatformProps() {
    const g = this.add.graphics().setDepth(90);

    // Center riveted dark-green NYC steel I-beam columns (X = 20, 30, 40, Y = 13.1)
    for (const px of [20, 30, 40]) {
      const X = px * S;
      const Y = 13.1 * S;
      g.fillStyle(0x000000, 0.22).fillEllipse(X, Y + 4, 22, 8);
      g.fillStyle(0x1f5f3a, 1).fillRect(X - 6, Y - 34, 12, 38);
      g.fillStyle(0x2d7a4c, 1).fillRect(X - 4, Y - 32, 4, 34);
      g.lineStyle(1.5, 0x2e2a3a, 1).strokeRect(X - 6, Y - 34, 12, 38);
      // Black/white W 4 ST column plaque
      g.fillStyle(0x111111, 1).fillRect(X - 11, Y - 26, 22, 9);
      this.add.text(X, Y - 21.5, 'W 4', {
        fontFamily: 'Helvetica, Arial, sans-serif', fontSize: '6.5px', fontStyle: '700', color: '#ffffff',
      }).setOrigin(0.5).setDepth(92);
    }

    // Hanging direction signs along both platform edges — spaced cleanly away from the center LED clock!
    const addDirSign = (x: number, y: number, label: string, w = 88) => {
      const X = x * S;
      const Y = y * S;
      const sg = this.add.graphics().setDepth(275);
      sg.fillStyle(0x111111, 0.92).fillRoundedRect(X - w / 2, Y - 8, w, 16, 3);
      sg.lineStyle(1, 0xffffff, 0.7).lineBetween(X - w / 2 + 2, Y - 5.5, X + w / 2 - 2, Y - 5.5);
      this.add.text(X, Y + 1, label, {
        fontFamily: 'Helvetica, Arial, sans-serif', fontSize: '7.5px', fontStyle: '700', color: '#ffffff', resolution: 2,
      }).setOrigin(0.5).setDepth(276);
    };
    addDirSign(19.0, 8.85, '⬆️ UPTOWN & QUEENS', 90);
    addDirSign(40.2, 8.85, '⬆️ UPTOWN · A–M', 84);
    addDirSign(19.0, 17.35, '⬇️ DOWNTOWN & BKLYN', 96);
    addDirSign(40.2, 17.35, '⬇️ BROOKLYN · A–M', 88);

    // Interactive Countdown & Train-Caller Kiosk (X = 22.4, Y = 13.7 — cleanly below north signs!)
    const kx = 22.4 * S;
    const ky = 13.7 * S;
    const kg = this.add.graphics().setDepth(ky);
    kg.fillStyle(0x000000, 0.22).fillEllipse(kx, ky + 3, 30, 8);
    kg.fillStyle(0x1e2430, 1).fillRoundedRect(kx - 13, ky - 34, 26, 36, 4);
    kg.fillStyle(0x0d1b2a, 1).fillRoundedRect(kx - 10, ky - 30, 20, 22, 2);
    // Tiny glowing LED schedule bars on kiosk screen
    kg.fillStyle(0xff6319, 1).fillCircle(kx - 6, ky - 25, 2.5);
    kg.fillStyle(0x6ef09c, 1).fillRect(kx - 1, ky - 26, 9, 2.5);
    kg.fillStyle(0x0039a6, 1).fillCircle(kx - 6, ky - 18, 2.5);
    kg.fillStyle(0xffd166, 1).fillRect(kx - 1, ky - 19, 9, 2.5);
    kg.fillStyle(0xff6319, 1).fillCircle(kx - 6, ky - 12, 2.5);
    kg.fillStyle(0x9aa4b8, 1).fillRect(kx - 1, ky - 13, 9, 2.5);
    kg.lineStyle(1.8, 0x2e2a3a, 1).strokeRoundedRect(kx - 13, ky - 34, 26, 36, 4);
    this.add.text(kx, ky - 36, '📺 Trains', {
      fontFamily: 'Fredoka Variable, sans-serif', fontSize: '8.5px', fontStyle: '700', color: '#2e2a3a',
      backgroundColor: '#ffd166', padding: { x: 4, y: 1.5 }, resolution: 2,
    }).setOrigin(0.5, 1).setDepth(300);

    // Crisp front-on NYC benches & trash can on the platform!
    ensureBenchTextures(this);
    for (const bx of [25.8, 35.4]) {
      const X = bx * S;
      const Y = 13.2 * S;
      this.add.image(X, Y + 4, BENCH_TEX_H).setOrigin(0.5, 0.85).setDepth(Y);
    }
    const ptx = 32.0 * S;
    const pty = 13.1 * S;
    this.add.ellipse(ptx, pty + 1, 20, 7, 0x000000, 0.2).setDepth(pty - 1);
    this.bins.push(this.add.image(ptx, pty + 1, 'prop_trash_can').setOrigin(0.5, 1).setScale(0.9).setDepth(pty));
  }

  private spawnStationNpcs() {
    // 1. "Swipe? A dollar." Guy leaning near the emergency gate in the mezzanine
    this.swipeGuy = new Character(
      this,
      'sub_swipe_guy',
      PLAYER_LOOK,
      12.0,
      16.8,
      'Swipe guy',
      { kind: 'sheet', key: STUDENT_SHEETS[5] ?? 'student' },
    );
    this.swipeGuy.face(-1, 0);
    this.swipeGuy.tag?.setFontSize('8.5px').setResolution(2);
    this.time.addEvent({
      delay: 5200,
      loop: true,
      callback: () => {
        if (!this.paid && !this.modalOpen) this.sayCrisp(this.swipeGuy, 'Psst… swipe? A dollar.', 2500);
      },
    });
    this.time.delayedCall(1200, () => { if (!this.paid) this.sayCrisp(this.swipeGuy, 'Psst… swipe? A dollar.', 2600); });

    // 2. Local Commuter on the platform (gives the DUMBO hint!)
    this.localNpc = new Character(
      this,
      'sub_local',
      PLAYER_LOOK,
      28.05,
      14.6,
      'Local',
      { kind: 'sheet', key: STUDENT_SHEETS[1] ?? 'student' },
    );
    this.localNpc.face(0, 1);
    this.localNpc.tag?.setFontSize('8.5px').setResolution(2);

    // 3. Ambient waiting commuters reusing existing walk sheets
    const commuters: { key: string; x: number; y: number; face: [number, number]; pace?: number }[] = [
      { key: STUDENT_SHEETS[2] ?? 'student', x: 18.2, y: 16.5, face: [0, 1] },
      { key: STUDENT_SHEETS[4] ?? 'student', x: 25.4, y: 10.2, face: [0, -1] },
      { key: 'npc_tourist_dad_walk', x: 35.6, y: 15.6, face: [1, 0], pace: 1.6 },
      { key: STUDENT_SHEETS[3] ?? 'student', x: 42.6, y: 11.4, face: [-1, 0] },
    ];
    commuters.forEach((c, idx) => {
      const ch = new Character(this, `sub_amb_${idx}`, PLAYER_LOOK, c.x, c.y, undefined, { kind: 'sheet', key: c.key });
      ch.face(c.face[0], c.face[1]);
      this.ambientChars.push({ ch, homeX: c.x, homeY: c.y, phase: idx * 1.7, pace: c.pace });
    });

    // Occasional Tourist Dad confusion line!
    this.time.addEvent({
      delay: 8500,
      loop: true,
      callback: () => {
        if (this.paid && !this.modalOpen && !this.boarding && this.ambientChars[2]) {
          this.sayCrisp(this.ambientChars[2].ch, 'Honey, is DUMBO uptown or downtown?', 2800);
        }
      },
    });

    // 4. Classic NYC subway platform pigeon!
    this.pigeon = this.add.image(this.pigeonHome.x * S, this.pigeonHome.y * S, 'critter_pigeon')
      .setOrigin(0.5, 1)
      .setScale(0.65)
      .setDepth(this.pigeonHome.y * S);
  }

  // ---------------------------------------------------------------- Hotspots & Interactions
  private registerHotspots() {
    this.hotspots = [
      {
        id: 'exit',
        x: 3.6,
        y: 13.0,
        r: 1.5,
        hit: { x0: 1.2, y0: 10.2, x1: 4.5, y1: 15.8 },
        label: () => 'Exit to Washington Sq',
        run: () => this.exitStation(),
      },
      {
        id: 'machine',
        x: 11.4,
        y: 8.8,
        r: 2.5,
        hit: { x0: 9.4, y0: 4.6, x1: 13.2, y1: 9.4 },
        label: () => 'Use MetroCard machine',
        run: () => this.openMachine(),
      },
      {
        id: 'floor',
        x: 8.5,
        y: 17.3,
        r: 2.2,
        hit: { x0: 6.4, y0: 15.8, x1: 9.8, y1: 18.4 },
        label: () => (this.floorTried ? null : 'Pick up card off the floor'),
        run: () => this.tryFloorCard(),
      },
      {
        id: 'swipe_guy',
        x: 12.0,
        y: 16.8,
        r: 2.4,
        hit: { x0: 10.6, y0: 14.4, x1: 13.6, y1: 18.2 },
        label: () => (this.paid ? 'Talk to swipe guy' : '“Swipe? A dollar.” ($1)'),
        run: () => this.talkSwipeGuy(),
      },
      {
        id: 'turnstile',
        x: 13.3,
        y: 11.8,
        r: 3.1,
        hit: { x0: 12.8, y0: 8.2, x1: 15.6, y1: 15.4 },
        label: () => (this.paid ? null : 'Swipe MetroCard / Tap OMNY'),
        run: () => this.openTurnstile(),
      },
      {
        id: 'board',
        x: 22.4,
        y: 13.6,
        r: 2.6,
        hit: { x0: 21.0, y0: 10.2, x1: 23.8, y1: 14.4 },
        label: () => (this.paid ? 'Arrivals board / call a train' : null),
        run: () => this.openCountdown('down'),
      },
      {
        id: 'local',
        x: this.localNpc.x,
        y: this.localNpc.y,
        r: 2.5,
        hit: { x0: this.localNpc.x - 1.4, y0: 11.8, x1: this.localNpc.x + 1.4, y1: 15.6 },
        label: () => (this.paid ? 'Talk to local commuter' : null),
        run: () => this.talkLocal(),
      },
    ];
  }

  private openMachine() {
    if (this.modalOpen) return;
    this.modalOpen = true;
    this.walkTarget = null;
    openMachineModal((bought) => {
      this.modalOpen = false;
      this.refreshHud();
      if (bought && !this.paid) {
        toast('🎫 Got your MetroCard! Walk up to the turnstiles to swipe in.', 'good', 3200);
      }
    });
  }

  private openTurnstile() {
    if (this.modalOpen || this.paid) return;
    this.modalOpen = true;
    this.walkTarget = null;
    openTurnstileModal({
      onPass: (_method, msg) => {
        this.modalOpen = false;
        this.unlockTurnstiles('turnstile', msg);
      },
      onOpenMachine: () => {
        this.modalOpen = false;
        this.openMachine();
      },
      onClose: () => {
        this.modalOpen = false;
      },
    });
  }

  /** Render crisp high-DPI speech bubbles sized nicely for the zoomed-in subway camera. */
  private sayCrisp(ch: Character, text: string, ms = 2600) {
    ch.say(text, ms);
    ch.bubble?.setFontSize('9.5px').setWordWrapWidth(140).setPadding(5, 3, 5, 3).setResolution(2);
    ch.sync();
  }

  private tryFloorCard() {
    if (this.floorTried) return;
    this.floorTried = true;
    this.floorCardGfx?.destroy();
    this.floorCardGfx = undefined;

    const r = Math.random();
    if (r < 0.55) {
      giveCard('floor', FARE);
      this.refreshHud();
      this.sayCrisp(this.player, 'Sticky… but it still has a ride!', 2600);
      toast('🫣 Found a sticky MetroCard with 1 ride on it! Free is free.', 'good', 3400);
    } else if (r < 0.85) {
      this.sayCrisp(this.player, '$0.40 and a gum wrapper…', 2400);
      toast('🫣 A MetroCard with $0.40 on it. And a gum wrapper. You leave both.', 'info', 3400);
    } else {
      this.sayCrisp(this.player, 'A 2004 Blockbuster card?!', 2500);
      toast('🫣 That’s not a MetroCard. That’s a Blockbuster card from 2004. Wow.', 'info', 3400);
    }
  }

  private talkSwipeGuy() {
    if (this.paid) {
      this.sayCrisp(this.swipeGuy, 'You’re already in. Go catch your train!', 2400);
      return;
    }
    if (this.modalOpen) return;
    this.modalOpen = true;
    this.walkTarget = null;
    openSwipeGuyModal({
      onConfirm: () => {
        this.modalOpen = false;
        if (save.money < 1) {
          this.sayCrisp(this.swipeGuy, 'Not even a dollar? Rough semester.', 2600);
          toast('He looks at your wallet. He looks at you. He shakes his head.', 'bad', 3000);
          return;
        }
        addMoney(-1);
        const s = sub();
        s.unlocked = true;
        s.rides = (s.rides ?? 0) + 1;
        persist();
        this.sayCrisp(this.swipeGuy, 'Go, go, go!', 1800);
        this.unlockTurnstiles('gate', 'He swipes you through the gate for $1.');
      },
      onCancel: () => {
        this.modalOpen = false;
      },
    });
  }

  private unlockTurnstiles(via: 'turnstile' | 'gate', msg: string) {
    this.paid = true;
    sub().unlocked = true;
    persist();
    this.refreshHud();
    toast(`✅ ${msg}`, 'good', 3200);

    // Flip all turnstile LEDs to bright green GO & retract metal bars!
    for (const led of this.turnstileLeds) led.setFillStyle(0x52d681);
    for (const bar of this.turnstileBars) {
      this.tweens.add({ targets: bar, scaleX: 0.15, alpha: 0.35, duration: 280, ease: 'Back.In' });
    }
    if (this.emergencyGateBar) {
      this.tweens.add({
        targets: this.emergencyGateBar,
        angle: via === 'gate' ? -78 : -55,
        alpha: 0.45,
        duration: 320,
        ease: 'Cubic.Out',
      });
    }

    // Gently walk the player past the turnstile barrier onto the platform!
    const destY = via === 'gate' ? 16.8 : Phaser.Math.Clamp(this.player.y, 9.6, 14.4);
    this.walkTarget = { x: 17.2, y: destY };
  }

  private openCountdown(initialDir: SubwayDir) {
    if (this.modalOpen || this.boarding) return;
    this.modalOpen = true;
    this.walkTarget = null;
    openCountdownModal({
      initialDir,
      status: {
        up: this.upTrain.statusSummary(),
        down: this.downTrain.statusSummary(),
      },
      tries: this.wrongTries,
      onCall: (dir, line) => {
        this.modalOpen = false;
        const train = dir === 'up' ? this.upTrain : this.downTrain;
        train.summon(line);
        const side = dir === 'up' ? 'Uptown (top track)' : 'Downtown (bottom track)';
        toast(`🚇 Calling ${line} train to ${side}… walk to the open doors!`, 'info', 2800);
        // Walk near the center doorway of the chosen track automatically so boarding is effortless!
        this.walkTarget = { x: 29.5, y: dir === 'up' ? 8.6 : 17.6 };
      },
      onClose: () => {
        this.modalOpen = false;
      },
    });
  }

  private talkLocal() {
    if (this.wrongTries >= 2) {
      this.sayCrisp(this.localNpc, '“F to York St. Or A/C to High St. Not the E. Never the E.”', 4200);
    } else {
      this.sayCrisp(this.localNpc, '“Going to DUMBO? Brooklyn is Downtown — south track.”', 3400);
    }
  }

  // ---------------------------------------------------------------- Boarding & Cutscene Flow
  private openDoorNearPlayer(): { train: TrackTrain; doorX: number } | null {
    if (!this.paid || this.boarding || this.modalOpen) return null;
    const p = this.player;
    for (const train of [this.upTrain, this.downTrain]) {
      if (!train.isBoarding()) continue;
      const edgeY = train.dir === 'up' ? 8.2 : 18.0;
      if (Math.abs(p.y - edgeY) > 1.7) continue;
      for (const dx of train.doorXs) {
        if (Math.abs(p.x - dx) < 2.2) return { train, doorX: dx };
      }
    }
    return null;
  }

  private boardTrain(train: TrackTrain, doorX: number) {
    if (this.boarding || !train.isBoarding()) return;
    this.boarding = true;
    this.walkTarget = null;
    this.setPrompt(null);

    const line = train.line;
    const dir = train.dir;
    const outcome = routeOutcome(line, dir);

    this.sayCrisp(this.player, `Boarding the ${line}!`, 1400);
    // Walk the student right through the open doors into the subway car
    const insideY = dir === 'up' ? 5.6 : 20.6;
    this.player.face(doorX - this.player.x, insideY - this.player.y);
    this.tweens.add({
      targets: this.player,
      x: doorX,
      y: insideY,
      duration: 380,
      ease: 'Quad.InOut',
      onUpdate: () => {
        this.player.moving = true;
        this.player.update(0.016);
      },
      onComplete: () => {
        this.player.moving = false;
        this.player.setVisible(false);
        toast(`🔊 Stand clear of the closing doors! (${line} ${dir === 'up' ? 'Uptown' : 'Downtown'})`, 'info', 2200);
        train.departWithPlayer(() => {
          this.launchCutscene(outcome);
        });
      },
    });
  }

  private launchCutscene(outcome: ReturnType<typeof routeOutcome>) {
    const cam = this.cameras.main;
    cam.fadeOut(200, 17, 20, 28);
    cam.once('camerafadeoutcomplete', () => {
      if (this.hudWrap) this.hudWrap.style.display = 'none';
      this.scene.sleep('subway');
      const data: CutsceneData = {
        outcome,
        onComplete: () => this.onCutsceneDone(outcome),
      };
      this.scene.launch('subway-cutscene', data);
    });
  }

  private onCutsceneDone(outcome: ReturnType<typeof routeOutcome>) {
    advanceMinutes(outcome.min);
    persist();

    if (outcome.ok) {
      // Show the DUMBO photo and confirm the trip home.
      openDestinationModal({
        line: outcome.line,
        arrival: outcome.text,
        min: outcome.min,
        onRideBack: (mode, note, minutes) => {
          if (mode === 'train') {
            const ret: CutsceneData = {
              outcome: returnOutcome(outcome.line),
              quick: true,
              onComplete: () => {
                advanceMinutes(minutes);
                persist();
                this.finishAndReturnToWorld(`🚇 Back at W 4 St · ${note}`);
              },
            };
            this.scene.launch('subway-cutscene', ret);
          } else {
            advanceMinutes(minutes);
            persist();
            this.finishAndReturnToWorld(`🌉 Back at W 4 St · ${note}`);
          }
        },
      });
      return;
    }

    // Wrong train! Wake back onto the W 4 St platform (already past the turnstile!)
    this.wrongTries += 1;
    this.boarding = false;
    this.scene.wake('subway');
    if (this.hudWrap) this.hudWrap.style.display = '';
    this.refreshHud();
    this.player.x = 29.5;
    this.player.y = 13.8;
    this.player.setVisible(true);
    this.player.face(0, 1);
    this.player.sync();
    this.cameras.main.fadeIn(240, 22, 25, 34);
    toast(`🚇 ${outcome.text} (+${outcome.min} min)`, 'bad', 4500);
    if (this.wrongTries >= 2) {
      this.time.delayedCall(900, () => {
        this.sayCrisp(this.localNpc, '“Psst — F to York St, or A/C to High St. Not the E.”', 5000);
      });
    }
  }

  private finishAndReturnToWorld(toastMsg?: string) {
    const cb = this.dataIn.onExit;
    this.cleanup();
    this.scene.stop('subway');
    cb(toastMsg);
  }

  private exitStation() {
    if (this.exiting || this.boarding) return;
    this.exiting = true;
    const cam = this.cameras.main;
    cam.fadeOut(200, 22, 25, 34);
    cam.once('camerafadeoutcomplete', () => this.finishAndReturnToWorld());
  }

  // ---------------------------------------------------------------- Input & Loop
  private setupInput() {
    const kb = this.input.keyboard!;
    this.keys = kb.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,SHIFT,E,SPACE,ESC') as Record<string, Phaser.Input.Keyboard.Key>;
    kb.on('keydown-E', () => this.interact());
    kb.on('keydown-SPACE', () => this.interact());
    kb.on('keydown-ESC', () => {
      if (!this.modalOpen && !this.boarding) this.exitStation();
    });

    // Click or tap anywhere in the station to walk there (or directly tap an interactive object / open train!)
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (this.modalOpen || this.boarding || this.exiting) return;
      const [wx, wy] = this.dataIn.views.station?.pick(p.x, p.y) ?? [p.worldX / S, p.worldY / S];

      // 1. Check if clicking an open boarding train!
      if (this.paid) {
        for (const train of [this.upTrain, this.downTrain]) {
          if (!train.isBoarding()) continue;
          const hitTrain = train.dir === 'up' ? (wy >= 2.2 && wy <= 8.6) : (wy >= 17.6 && wy <= 23.8);
          if (hitTrain && wx >= 15.2 && wx <= 43.8) {
            // Walk to the nearest open doorway and board!
            const doorX = train.doorXs.reduce((a, b) => (Math.abs(b - wx) < Math.abs(a - wx) ? b : a));
            const edgeY = train.dir === 'up' ? 8.3 : 17.9;
            this.walkTarget = { x: doorX, y: edgeY, then: () => { if (train.isBoarding()) this.boardTrain(train, doorX); } };
            return;
          }
        }
      }

      // 2. Check if clicking any hotspot
      for (const h of this.hotspots) {
        if (!h.label()) continue;
        const inBox = h.hit && wx >= h.hit.x0 && wx <= h.hit.x1 && wy >= h.hit.y0 && wy <= h.hit.y1;
        if (inBox || Math.hypot(wx - h.x, wy - h.y) < 1.6) {
          if (!this.paid && h.x > GATE_X) {
            toast('Swipe or tap at the turnstile first!', 'info', 2000);
            this.walkTarget = { x: 13.2, y: 11.8, then: () => this.openTurnstile() };
            return;
          }
          // Stop within reach. The arrivals kiosk's anchor is inside its collision circle.
          this.walkTarget = { x: h.x, y: h.y, reach: Math.min(h.r, 1.65), then: () => h.run() };
          return;
        }
      }

      // 3. Otherwise walk to that floor point
      const maxX = this.paid ? 43.8 : 13.6;
      const tx = Phaser.Math.Clamp(wx, 2.6, maxX);
      const ty = Phaser.Math.Clamp(wy, 8.2, 18.0);
      this.walkTarget = { x: tx, y: ty };
    });
  }

  private interact() {
    if (this.modalOpen || this.boarding || this.exiting) return;
    const door = this.openDoorNearPlayer();
    if (door) {
      this.boardTrain(door.train, door.doorX);
      return;
    }
    if (this.nearest) this.nearest.run();
  }

  update(_time: number, delta: number) {
    const dt = Math.min(delta / 1000, 0.05);
    const paused = this.modalOpen || this.boarding || this.exiting;

    // Live trains keep rolling on both tracks!
    this.upTrain.update(dt, this.boarding || this.exiting);
    this.downTrain.update(dt, this.boarding || this.exiting);

    // Ambient platform life (commuters & pigeon)
    this.updateAmbient(dt);

    if (!paused) {
      this.updatePlayerMovement(dt);
      this.updatePrompt();
    } else {
      this.player.moving = false;
      this.player.update(dt);
    }

    const views = this.dataIn.views;
    if (views.station) {
      try { views.station.render(); }
      catch (error) { views.fallback(error); }
    } else this.drawLocator();
    if (this.clockEl) this.clockEl.textContent = fmtDayClock(session.clock);
  }

  /** A tap across the turnstile line walks to the nearest open aisle, through it, then on. */
  private routeThroughGate() {
    const target = this.walkTarget!;
    const from = Math.sign(this.player.x - GATE_X), to = Math.sign(target.x - GATE_X);
    if (target.routed || !this.paid || from === to) return;
    const mid = (this.player.y + target.y) / 2;
    const aisle = GATE_AISLES.reduce((a, b) => (Math.abs(b - mid) < Math.abs(a - mid) ? b : a));
    const rest = { ...target, routed: true };
    this.walkTarget = {
      x: GATE_X + from * 1.1, y: aisle, reach: 0.3, routed: true,
      then: () => { this.walkTarget = { x: GATE_X - from * 1.1, y: aisle, reach: 0.3, routed: true, then: () => { this.walkTarget = rest; } }; },
    };
  }

  private updatePlayerMovement(dt: number) {
    let dx = this.stick.x;
    let dy = this.stick.y;
    if (this.keys.A.isDown || this.keys.LEFT.isDown) dx -= 1;
    if (this.keys.D.isDown || this.keys.RIGHT.isDown) dx += 1;
    if (this.keys.W.isDown || this.keys.UP.isDown) dy -= 1;
    if (this.keys.S.isDown || this.keys.DOWN.isDown) dy += 1;

    const manual = Math.hypot(dx, dy) > 0.1;
    if (manual) this.walkTarget = null;

    if (!manual && this.walkTarget) this.routeThroughGate();
    if (!manual && this.walkTarget) {
      const tx = this.walkTarget.x - this.player.x;
      const ty = this.walkTarget.y - this.player.y;
      const d = Math.hypot(tx, ty);
      if (d < (this.walkTarget.reach ?? 0.45)) {
        const fn = this.walkTarget.then;
        this.walkTarget = null;
        fn?.();
      } else {
        dx = tx / d;
        dy = ty / d;
      }
    }

    const mag = Math.hypot(dx, dy);
    if (mag > 0.05) {
      dx /= Math.max(1, mag);
      dy /= Math.max(1, mag);
      const spd = (this.keys.SHIFT.isDown || session.autoRun ? SPRINT_SPEED : WALK_SPEED) * 0.82;
      let nx = this.player.x + dx * spd * dt;
      let ny = this.player.y + dy * spd * dt;

      // Walking directly into an open train doorway boards automatically!
      if (this.paid) {
        if (this.upTrain.isBoarding() && ny < 7.95) {
          const hitDoor = this.upTrain.doorXs.find((doorX) => Math.abs(nx - doorX) < 1.5);
          if (hitDoor !== undefined) { this.boardTrain(this.upTrain, hitDoor); return; }
        }
        if (this.downTrain.isBoarding() && ny > 18.2) {
          const hitDoor = this.downTrain.doorXs.find((doorX) => Math.abs(nx - doorX) < 1.5);
          if (hitDoor !== undefined) { this.boardTrain(this.downTrain, hitDoor); return; }
        }
      }

      // Clamp to walkable station floor (turnstile barrier blocks X > 13.7 until paid!)
      const maxX = this.paid ? 44.0 : 13.7;
      nx = Phaser.Math.Clamp(nx, 2.5, maxX);
      ny = Phaser.Math.Clamp(ny, 8.1, 18.1);

      // Turnstiles, columns, benches, the kiosk and bins are solid. Move one axis at a
      // time so the student slides along an edge instead of sticking to it.
      const { y } = this.player;
      if (!blocked(nx, y)) this.player.x = nx;
      if (!blocked(this.player.x, ny)) this.player.y = ny;
      this.player.face(dx, dy);
      this.player.moving = true;
    } else {
      this.player.moving = false;
    }

    this.player.update(dt);
  }

  private updateAmbient(dt: number) {
    const t = this.time.now / 1000;
    this.swipeGuy.update(dt);
    this.localNpc.update(dt);

    for (const a of this.ambientChars) {
      if (a.pace) {
        const targetX = a.homeX + Math.sin(t * 0.65 + a.phase) * a.pace;
        const dx = targetX - a.ch.x;
        a.ch.moving = Math.abs(dx) > 0.015;
        if (a.ch.moving) {
          a.ch.x += dx * Math.min(1, dt * 3);
          a.ch.face(dx, 0);
        }
      }
      a.ch.update(dt);
    }

    // Little subway pigeon strutting around
    const px = this.pigeonHome.x + Math.sin(t * 1.1) * 1.3;
    const hop = Math.abs(Math.sin(t * 6)) * 2.5;
    this.pigeon.setFlipX(Math.cos(t * 1.1) < 0);
    this.pigeon.setPosition(px * S, this.pigeonHome.y * S - hop).setDepth(this.pigeonHome.y * S);
  }

  private updatePrompt() {
    const door = this.openDoorNearPlayer();
    if (door) {
      const dirTxt = door.train.dir === 'up' ? 'Uptown' : 'Downtown';
      this.setPrompt(`Board ${dirTxt} ${door.train.line} train`);
      this.nearest = null;
      return;
    }
    let best: Hotspot | null = null;
    let bd = Infinity;
    for (const h of this.hotspots) {
      const lbl = h.label();
      if (!lbl) continue;
      if (!this.paid && h.x > GATE_X) continue;
      const d = Math.hypot(this.player.x - h.x, this.player.y - h.y);
      if (d < h.r && d < bd) { bd = d; best = h; }
    }
    this.nearest = best;
    this.setPrompt(best ? best.label() : null);
  }

  private drawLocator() {
    const g = this.locator;
    const ring = this.locatorRing;
    g.clear();
    ring.clear();
    if (!this.player.sprite.visible) return;
    const still = save.settings.reduceFlashing;
    const now = this.time.now / 1000;
    const px = this.player.x * S;
    const py = this.player.y * S;
    const k = Phaser.Math.Clamp(1 / this.cameras.main.zoom, 0.5, 1.4);

    const ph = still ? 0.35 : (now % 1.6) / 1.6;
    const rw = (0.55 + 0.45 * ph) * 24;
    ring.setDepth(py - 0.6);
    ring.lineStyle(2 * k, 0xffd166, 0.7 * (1 - ph)).strokeEllipse(px, py, rw * 2, rw * 0.72);

    const bob = still ? 0 : Math.sin(now * 4) * 2.5 * k;
    const tipY = py - this.player.height - 6 * k + bob;
    const w = 6.5 * k;
    const h = 7.5 * k;
    g.setDepth(500);
    g.fillStyle(0x2e2a3a, 0.95).fillTriangle(px - w - 2 * k, tipY - h - 1.5 * k, px + w + 2 * k, tipY - h - 1.5 * k, px, tipY + 2 * k);
    g.fillStyle(0xffd166, 1).fillTriangle(px - w, tipY - h, px + w, tipY - h, px, tipY);
  }

  // ---------------------------------------------------------------- Subway HUD
  private buildHud() {
    this.hudWrap = el('div', { className: 'sub-hud' });
    this.clockEl = el('span', { className: 'sub-hud-clock', text: fmtDayClock(session.clock) });
    this.moneyEl = el('span', { className: 'sub-hud-money' });
    this.cardEl = el('span', { className: 'sub-hud-card' });
    const leftPill = el('div', { className: 'sub-hud-pill' }, [this.clockEl, this.moneyEl, this.cardEl]);

    this.goalEl = el('div', { className: 'sub-hud-goal' });

    this.trainsBtn = el('button', {
      className: 'sub-hud-btn primary hidden',
      text: '📺 Trains',
      onClick: () => this.openCountdown('down'),
    });
    const exitBtn = el('button', {
      className: 'sub-hud-btn',
      text: '🚪 Exit',
      onClick: () => this.exitStation(),
    });
    const rightRow = el('div', { className: 'sub-hud-right' }, [this.trainsBtn, exitBtn]);

    this.promptEl = el('button', { className: 'sub-hud-prompt hidden', onClick: () => this.interact() });
    this.actionBtn = el('button', {
      className: 'sub-hud-action hidden',
      text: isTouch() ? '🚇' : 'E',
      onClick: () => this.interact(),
    });

    this.hudWrap.append(leftPill, this.goalEl, rightRow, this.promptEl, this.actionBtn);
    if (isTouch()) this.buildTouchJoystick(this.hudWrap);
    uiRoot.append(this.hudWrap);
    this.refreshHud();
  }

  private buildTouchJoystick(host: HTMLElement) {
    const base = el('div', { className: 'joy-base sub-joy' });
    const knob = el('div', { className: 'joy-knob' });
    base.append(knob);
    let pid: number | null = null;
    const maxR = 42;
    const move = (cx: number, cy: number) => {
      const r = base.getBoundingClientRect();
      const dx = cx - (r.left + r.width / 2);
      const dy = cy - (r.top + r.height / 2);
      const d = Math.hypot(dx, dy);
      const k = d > maxR ? maxR / d : 1;
      knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
      this.stick.x = (dx * k) / maxR;
      this.stick.y = (dy * k) / maxR;
    };
    const end = () => {
      pid = null;
      this.stick.x = 0;
      this.stick.y = 0;
      knob.style.transform = '';
    };
    base.addEventListener('pointerdown', (e) => { pid = e.pointerId; base.setPointerCapture(pid); move(e.clientX, e.clientY); });
    base.addEventListener('pointermove', (e) => { if (e.pointerId === pid) move(e.clientX, e.clientY); });
    base.addEventListener('pointerup', (e) => { if (e.pointerId === pid) end(); });
    base.addEventListener('pointercancel', end);
    host.append(base);
  }

  private refreshHud() {
    if (this.moneyEl) this.moneyEl.textContent = `💵 $${save.money.toFixed(2)}`;
    if (this.cardEl) this.cardEl.textContent = `🎫 ${cardShortLabel()}`;
    if (this.goalEl) {
      this.goalEl.textContent = this.paid
        ? '🎯 Get to DUMBO · Board the right train'
        : '🚇 W 4 St · Get through the turnstile';
    }
    this.trainsBtn?.classList.toggle('hidden', !this.paid);
  }

  private setPrompt(text: string | null) {
    if (!this.promptEl || !this.actionBtn) return;
    if (!text) {
      this.promptEl.classList.add('hidden');
      this.actionBtn.classList.add('hidden');
      return;
    }
    this.promptEl.textContent = isTouch() ? text : `[E] ${text}`;
    this.promptEl.classList.remove('hidden');
    this.actionBtn.classList.remove('hidden');
  }

  private cleanup() {
    this.events.off('destroy', this.cleanup, this);
    this.scale.off('resize', this.fitCamera, this);
    this.unsubState?.();
    this.unsubState = undefined;
    this.hudWrap?.remove();
    this.hudWrap = undefined;
  }
}
