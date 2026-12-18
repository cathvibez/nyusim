// Animated subway car interior cutscene: your student rides the chosen line with scrolling
// tunnel/bridge views, live LED stop map, swaying straps, PA announcements, and station arrival.
import Phaser from 'phaser';
import { LINE_BY_ID, RouteOutcome } from '../minigames/subway/subwayData';
import { STUDENT_SHEETS, DIR_ROW } from '../world/sprites';
import { save } from '../game/state';
import { el, uiRoot } from '../ui/dom';
import { bullet } from '../minigames/subway/subway';

export interface CutsceneData {
  outcome: RouteOutcome;
  /** Shortened duration for the return ride back to W 4 St. */
  quick?: boolean;
  /** Called once the train arrives and doors open (or when skipped). */
  onComplete: () => void;
}

const BASE_W = 720;
const BASE_H = 420;

export class SubwayCutscene extends Phaser.Scene {
  private dataIn!: CutsceneData;
  private stage!: Phaser.GameObjects.Container;
  private carGroup!: Phaser.GameObjects.Container;
  private winLayer!: Phaser.GameObjects.Graphics;
  private winMaskGfx!: Phaser.GameObjects.Graphics;
  private leftDoor!: Phaser.GameObjects.Container;
  private rightDoor!: Phaser.GameObjects.Container;
  private straps: Phaser.GameObjects.Container[] = [];
  private student!: Phaser.GameObjects.Sprite;
  private commuters: { spr: Phaser.GameObjects.Sprite; baseY: number; phase: number }[] = [];
  private ledTitle!: Phaser.GameObjects.Text;
  private ledGfx!: Phaser.GameObjects.Graphics;
  private stopLabels: Phaser.GameObjects.Text[] = [];
  private signTexts: Phaser.GameObjects.Text[] = [];
  private flickerRect!: Phaser.GameObjects.Rectangle;

  private uiWrap?: HTMLElement;
  private paTextEl?: HTMLElement;

  private elapsed = 0;
  private duration = 5.2;
  private scrollX = 0;
  private finished = false;
  private arrived = false;
  private onKey?: (e: KeyboardEvent) => void;

  constructor() {
    super('subway-cutscene');
  }

  init(data: CutsceneData) {
    this.dataIn = data;
    this.elapsed = 0;
    this.scrollX = 0;
    this.finished = false;
    this.arrived = false;
    this.duration = data.quick ? 3.5 : data.outcome.ok ? 5.3 : 4.4;
    this.straps = [];
    this.commuters = [];
    this.stopLabels = [];
    this.signTexts = [];
  }

  create() {
    const { outcome } = this.dataIn;
    const line = LINE_BY_ID[outcome.line];

    this.cameras.main.setBackgroundColor('#11141c');
    this.stage = this.add.container(0, 0);
    this.carGroup = this.add.container(0, 0);
    this.stage.add(this.carGroup);

    // 1. Exterior backdrop rendered through window cutouts
    this.winLayer = this.add.graphics();
    this.carGroup.add(this.winLayer);

    // Geometry mask for the 3 large windows + center door window opening
    this.winMaskGfx = this.make.graphics({ x: 0, y: 0 }, false);
    this.winLayer.setMask(this.winMaskGfx.createGeometryMask());

    // 2. Subway car interior shell (walls, floor, benches, grab poles)
    this.buildCarShell(line.hex);

    // 3. Sliding center doors (slide apart on arrival)
    this.buildDoors(line.hex);

    // 4. Overhead LED route banner & animated stop strip
    this.buildLedStrip(outcome, line.hex);

    // 5. Hanging hand straps that pendulum-sway with train motion
    this.buildStraps();

    // 6. Riders inside the car (reusing existing pixel sprites!)
    this.buildRiders();

    // 7. Subtle tunnel light wash
    this.flickerRect = this.add.rectangle(BASE_W / 2, BASE_H / 2, BASE_W, BASE_H, 0xffe49e, 0);
    this.carGroup.add(this.flickerRect);

    // 8. DOM overlay: PA caption + Skip button
    this.buildUi(outcome);

    this.layoutStage();
    this.scale.on('resize', this.layoutStage, this);

    this.onKey = (e: KeyboardEvent) => {
      if ((e.key === ' ' || e.key === 'Enter' || e.key === 'Escape') && this.elapsed > 0.45) {
        e.preventDefault();
        this.complete();
      }
    };
    window.addEventListener('keydown', this.onKey);

    this.events.once('shutdown', this.cleanup, this);
    this.events.once('destroy', this.cleanup, this);

    this.cameras.main.fadeIn(220, 17, 20, 28);
  }

  private buildCarShell(lineHex: number) {
    const g = this.add.graphics();
    const wallTop = 104;
    const floorY = 336;

    // Outer metallic car bezel (frame strips only — NEVER fill over the window cutouts!)
    g.fillStyle(0x232836, 1);
    g.fillRect(0, 0, BASE_W, 14);
    g.fillRect(0, BASE_H - 14, BASE_W, 14);
    g.fillRect(0, 0, 14, BASE_H);
    g.fillRect(BASE_W - 14, 0, 14, BASE_H);

    // Ceiling & upper stainless panel
    g.fillStyle(0xd8dfe8, 1).fillRect(14, 14, BASE_W - 28, wallTop - 14);
    g.fillStyle(0xf2f5f9, 1).fillRect(14, 14, BASE_W - 28, 22);
    // Fluorescent ceiling light bars
    g.fillStyle(0xfffbe6, 1);
    g.fillRoundedRect(84, 18, 170, 10, 4);
    g.fillRoundedRect(466, 18, 170, 10, 4);

    // Back interior wall around the 2 side windows and center doorway
    g.fillStyle(0xcbd3df, 1);
    // Top sill above windows
    g.fillRect(14, wallTop, BASE_W - 28, 18);
    // Bottom wall below left & right windows (NOT across the center doorway 284..436!)
    g.fillRect(14, 244, 270, floorY - 244);
    g.fillRect(436, 244, BASE_W - 14 - 436, floorY - 244);
    // Left wall pillar
    g.fillRect(14, wallTop, 30, 150);
    // Pillar between left window & center door
    g.fillRect(246, wallTop, 38, 150);
    // Pillar between center door & right window
    g.fillRect(436, wallTop, 38, 150);
    // Right wall pillar
    g.fillRect(676, wallTop, 30, 150);

    // Subway accent stripe below windows
    g.fillStyle(lineHex, 0.9).fillRect(14, 250, 270, 6);
    g.fillStyle(lineHex, 0.9).fillRect(436, 250, 270, 6);

    // Window rubber gaskets (crisp dark frames)
    g.lineStyle(4, 0x2e2a3a, 1);
    g.strokeRoundedRect(44, 122, 202, 122, 10);
    g.strokeRoundedRect(474, 122, 202, 122, 10);
    // Doorway frame
    g.fillStyle(0x8c97a8, 1).fillRect(284, 104, 152, 14);
    g.lineStyle(4, 0x2e2a3a, 1).strokeRect(284, 118, 152, floorY - 118);

    // Subway ad posters on the left/right upper panels
    g.fillStyle(0x57068c, 1).fillRoundedRect(54, 42, 116, 44, 4);
    g.fillStyle(0xffd166, 1).fillRect(60, 48, 36, 10);
    g.fillStyle(0xffffff, 0.9).fillRect(60, 62, 92, 6).fillRect(60, 72, 68, 5);

    g.fillStyle(0x2a9d8f, 1).fillRoundedRect(550, 42, 116, 44, 4);
    g.fillStyle(0xfbf7ef, 1).fillRect(558, 49, 100, 12);
    g.fillStyle(0x2e2a3a, 0.7).fillRect(564, 67, 80, 5).fillRect(564, 75, 58, 5);

    // Classic NYC contoured bench seats (left & right of center doors)
    const drawBench = (x: number, w: number) => {
      // Backrest (iconic NYC warm orange/gold)
      g.fillStyle(0xe8833a, 1).fillRoundedRect(x, 260, w, 34, 6);
      g.fillStyle(0xf4a261, 1).fillRoundedRect(x + 4, 264, w - 8, 12, 3);
      // Seat dividers
      g.lineStyle(2, 0xb85b1c, 0.7);
      for (let sx = x + 52; sx < x + w - 10; sx += 52) g.lineBetween(sx, 262, sx, 294);
      // Seat cushion
      g.fillStyle(0xd96f28, 1).fillRoundedRect(x - 2, 292, w + 4, 16, 5);
      // Under-bench steel base
      g.fillStyle(0x636c7d, 1).fillRect(x + 4, 308, w - 8, 28);
      // Crisp dark outline
      g.lineStyle(2.5, 0x2e2a3a, 1);
      g.strokeRoundedRect(x, 260, w, 34, 6);
      g.strokeRoundedRect(x - 2, 292, w + 4, 16, 5);
    };
    drawBench(36, 214);
    drawBench(470, 214);

    // Floor: speckled transit gray
    g.fillStyle(0x525866, 1).fillRect(14, floorY, BASE_W - 28, BASE_H - floorY - 14);
    g.fillStyle(0x687080, 1).fillRect(14, floorY, BASE_W - 28, 8);
    // Yellow door threshold safety strip on floor
    g.fillStyle(0xf4c430, 1).fillRect(284, floorY, 152, 10);
    g.fillStyle(0x2e2a3a, 0.35);
    for (let dx = 290; dx < 432; dx += 12) g.fillRect(dx, floorY + 2, 5, 6);
    // Subtle floor speckles
    g.fillStyle(0x8f98aa, 0.35);
    for (let i = 0; i < 42; i++) {
      const fx = 24 + ((i * 67) % (BASE_W - 48));
      const fy = floorY + 14 + ((i * 29) % 52);
      g.fillRect(fx, fy, 4, 3);
    }

    // Horizontal overhead grab rail
    g.fillStyle(0x9aa4b5, 1).fillRect(36, 100, BASE_W - 72, 6);
    g.fillStyle(0xffffff, 0.6).fillRect(36, 100, BASE_W - 72, 2);

    // Two vertical stainless grab poles flanking the doors
    for (const px of [264, 456]) {
      g.fillStyle(0x9ca6b8, 1).fillRect(px - 4, 34, 8, floorY - 34);
      g.fillStyle(0xffffff, 0.65).fillRect(px - 2, 34, 3, floorY - 34);
      g.lineStyle(1.5, 0x2e2a3a, 0.8).strokeRect(px - 4, 34, 8, floorY - 34);
    }

    // Outer crisp border
    g.lineStyle(4, 0x2e2a3a, 1).strokeRoundedRect(14, 14, BASE_W - 28, BASE_H - 28, 8);

    this.carGroup.add(g);
  }

  private buildDoors(lineHex: number) {
    const doorTop = 118;
    const doorH = 218;
    const halfW = 76;

    const makeLeaf = (x: number, isLeft: boolean) => {
      const c = this.add.container(x, doorTop);
      const g = this.add.graphics();
      // Brushed metal leaf
      g.fillStyle(0xb9c3d1, 1).fillRect(0, 0, halfW, doorH);
      g.fillStyle(0xd3dbe6, 1).fillRect(4, 4, halfW - 8, doorH - 8);
      // Route color stripe across lower door
      g.fillStyle(lineHex, 0.85).fillRect(4, 134, halfW - 8, 6);
      // Door window frame (transparent glass opening drawn with tint)
      g.fillStyle(0x161b26, 0.28).fillRoundedRect(14, 16, halfW - 28, 104, 8);
      g.lineStyle(3, 0x2e2a3a, 1).strokeRoundedRect(14, 16, halfW - 28, 104, 8);
      // Subtle glass sheen
      g.lineStyle(2, 0xffffff, 0.22).lineBetween(22, 26, 36, 54);
      // Rubber center seal
      g.fillStyle(0x2e2a3a, 1).fillRect(isLeft ? halfW - 5 : 0, 0, 5, doorH);
      g.lineStyle(2, 0x2e2a3a, 1).strokeRect(0, 0, halfW, doorH);
      c.add(g);
      return c;
    };

    this.leftDoor = makeLeaf(284, true);
    this.rightDoor = makeLeaf(360, false);
    this.carGroup.add([this.leftDoor, this.rightDoor]);

    // Mask doors cleanly inside doorway opening so sliding leaves tuck inside wall pockets!
    const doorMask = this.make.graphics({ x: 0, y: 0 }, false);
    doorMask.fillStyle(0xffffff, 1).fillRect(284, doorTop, 152, doorH);
    // Keep mask synced with stage transform in layoutStage
    this.leftDoor.setData('doorMask', doorMask);
    const mask = doorMask.createGeometryMask();
    this.leftDoor.setMask(mask);
    this.rightDoor.setMask(mask);
  }

  private buildLedStrip(outcome: RouteOutcome, lineHex: number) {
    // Center overhead LED sign box
    const boxX = 186;
    const boxY = 30;
    const boxW = 348;
    const boxH = 66;

    const g = this.add.graphics();
    g.fillStyle(0x11151d, 1).fillRoundedRect(boxX, boxY, boxW, boxH, 8);
    g.lineStyle(2.5, 0x3b4457, 1).strokeRoundedRect(boxX, boxY, boxW, boxH, 8);

    // Big Route Bullet on the left of the LED sign
    const bx = boxX + 28;
    const by = boxY + 33;
    g.fillStyle(lineHex, 1).fillCircle(bx, by, 20);
    g.lineStyle(2, 0xffffff, 0.9).strokeCircle(bx, by, 20);
    this.carGroup.add(g);

    const bulletTxt = this.add.text(bx, by, outcome.line, {
      fontFamily: 'Helvetica, Arial, sans-serif',
      fontSize: '24px',
      fontStyle: '700',
      color: '#ffffff',
    }).setOrigin(0.5);
    this.carGroup.add(bulletTxt);

    // Top LED line (direction + next stop)
    const dirLabel = outcome.dir === 'down' ? 'DOWNTOWN' : 'UPTOWN';
    this.ledTitle = this.add.text(boxX + 58, boxY + 10, `${dirLabel} ${outcome.line} · NEXT: ${outcome.stops[1] ?? outcome.stationSign}`.toUpperCase(), {
      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
      fontSize: '12px',
      fontStyle: '700',
      color: '#ffd166',
    });
    this.carGroup.add(this.ledTitle);

    // Dynamic stop strip dots + labels
    this.ledGfx = this.add.graphics();
    this.carGroup.add(this.ledGfx);

    const n = outcome.stops.length;
    const x0 = boxX + 66;
    const x1 = boxX + boxW - 22;
    for (let i = 0; i < n; i++) {
      const sx = n === 1 ? (x0 + x1) / 2 : x0 + ((x1 - x0) * i) / (n - 1);
      const shortName = outcome.stops[i].length > 10 ? `${outcome.stops[i].slice(0, 9)}.` : outcome.stops[i];
      const lbl = this.add.text(sx, boxY + 51, shortName, {
        fontFamily: 'Fredoka Variable, system-ui, sans-serif',
        fontSize: n > 5 ? '8px' : '9px',
        color: '#9aa4b8',
      }).setOrigin(0.5, 0.5);
      this.stopLabels.push(lbl);
      this.carGroup.add(lbl);
    }
  }

  private buildStraps() {
    const xs = [90, 152, 214, 506, 568, 630];
    for (const x of xs) {
      const c = this.add.container(x, 104);
      const g = this.add.graphics();
      g.lineStyle(2.5, 0x2e2a3a, 1).lineBetween(0, 0, 0, 26);
      g.lineStyle(3, 0x8b95a6, 1).strokeCircle(0, 34, 8);
      g.lineStyle(1.5, 0x2e2a3a, 1).strokeCircle(0, 34, 9.5);
      c.add(g);
      this.carGroup.add(c);
      this.straps.push(c);
    }
  }

  private buildRiders() {
    const addShadow = (x: number, y: number, w = 44) => {
      const sh = this.add.ellipse(x, y, w, 12, 0x000000, 0.28);
      this.carGroup.add(sh);
    };

    // Fellow riders using existing STUDENT_VARIANTS & tourist dad sprites!
    const sideRiders: { key: string; x: number; y: number; frame: number; scale: number }[] = [
      { key: STUDENT_SHEETS[1] ?? 'student', x: 96, y: 316, frame: DIR_ROW.south * 4, scale: 1.55 },
      { key: STUDENT_SHEETS[3] ?? 'student', x: 196, y: 318, frame: DIR_ROW.south * 4, scale: 1.55 },
      { key: 'npc_tourist_dad_walk', x: 534, y: 318, frame: DIR_ROW.south * 4, scale: 1.55 },
      { key: STUDENT_SHEETS[5] ?? 'student', x: 626, y: 316, frame: DIR_ROW.south * 4, scale: 1.55 },
    ];
    sideRiders.forEach((r, idx) => {
      addShadow(r.x, r.y + 4, 38);
      const spr = this.add.sprite(r.x, r.y, r.key, r.frame).setOrigin(0.5, 0.95).setScale(r.scale);
      this.carGroup.add(spr);
      this.commuters.push({ spr, baseY: r.y, phase: idx * 1.4 });
    });

    // The Player (your actual violet-hoodie NYU student sprite!) right near the center doors
    addShadow(360, 362, 48);
    this.student = this.add.sprite(360, 360, 'player_walk', DIR_ROW.south * 8).setOrigin(0.5, 0.95).setScale(1.85 / 2);
    this.carGroup.add(this.student);
  }

  private buildUi(outcome: RouteOutcome) {
    this.uiWrap = el('div', { className: 'sub-cut-ui' });
    this.paTextEl = el('span', { text: outcome.pa });
    const paBar = el('div', { className: 'sub-cut-pa' }, [
      bullet(outcome.line),
      el('div', { className: 'sub-cut-pa-txt' }, [
        el('small', { text: '🔊 SUBWAY ANNOUNCEMENT' }),
        this.paTextEl,
      ]),
    ]);
    const skipBtn = el('button', {
      className: 'sub-cut-skip',
      text: 'Skip ⏭',
      onClick: () => this.complete(),
    });
    this.uiWrap.append(skipBtn, paBar);
    uiRoot.append(this.uiWrap);
  }

  private layoutStage() {
    const w = this.scale.width;
    const h = this.scale.height;
    const padX = 16;
    const padTop = 58;
    const padBot = 96;
    const s = Math.min((w - padX * 2) / BASE_W, (h - padTop - padBot) / BASE_H, 1.45);
    const x = Math.round((w - BASE_W * s) / 2);
    const y = Math.round(padTop + (h - padTop - padBot - BASE_H * s) / 2);
    this.stage.setPosition(x, y).setScale(s);

    // Sync window cutout mask to transformed coordinates
    this.winMaskGfx.clear().fillStyle(0xffffff, 1);
    const rect = (rx: number, ry: number, rw: number, rh: number) =>
      this.winMaskGfx.fillRect(x + rx * s, y + ry * s, rw * s, rh * s);
    rect(44, 122, 202, 122);
    rect(474, 122, 202, 122);
    rect(284, 118, 152, 218);

    const doorMask = this.leftDoor.getData('doorMask') as Phaser.GameObjects.Graphics | undefined;
    if (doorMask) {
      doorMask.clear().fillStyle(0xffffff, 1).fillRect(x + 284 * s, y + 118 * s, 152 * s, 218 * s);
    }
  }

  update(_time: number, delta: number) {
    if (this.finished) return;
    const dt = Math.min(delta / 1000, 0.05);
    this.elapsed += dt;
    const p = Phaser.Math.Clamp(this.elapsed / this.duration, 0, 1);
    const { outcome } = this.dataIn;
    const still = save.settings.reduceFlashing;

    // Speed profile: smooth acceleration -> fast cruise -> smooth braking into destination station
    let speed = 0;
    if (p < 0.14) speed = Phaser.Math.Easing.Quadratic.Out(p / 0.14);
    else if (p < 0.68) speed = 1;
    else if (p < 0.82) speed = Phaser.Math.Easing.Quadratic.Out(1 - (p - 0.68) / 0.14);
    else speed = 0;

    const dirSign = outcome.dir === 'down' ? 1 : -1;
    this.scrollX += speed * 620 * dt * dirSign;

    // Draw exterior through windows (tunnel, bridge, or arriving station)
    this.drawExterior(p, speed, outcome);

    // Update overhead LED stop strip
    this.drawLedProgress(p, outcome);

    // Train clack bounce & hanging strap pendulum sway
    const clack = still ? 0 : Math.sin(this.elapsed * 26) * 1.6 * speed;
    this.carGroup.y = clack;

    const accelLean = p < 0.14 ? -0.22 * dirSign : p > 0.68 && p < 0.82 ? 0.25 * dirSign : 0;
    this.straps.forEach((st, i) => {
      const sway = still ? 0 : Math.sin(this.elapsed * 4.5 + i * 0.7) * 0.12 * speed;
      st.rotation = accelLean + sway;
    });

    // Subtle rider bounce
    this.commuters.forEach((c) => {
      c.spr.y = c.baseY + (still ? 0 : Math.sin(this.elapsed * 13 + c.phase) * 0.9 * speed);
    });
    if (!this.arrived) {
      this.student.y = 360 + (still ? 0 : Math.sin(this.elapsed * 13) * 1.1 * speed);
    }

    // Tunnel bulb flicker wash across the car interior
    if (!still && speed > 0.2 && !(outcome.bridge && p > 0.26 && p < 0.62)) {
      const pulse = Math.max(0, Math.sin(this.scrollX * 0.025) - 0.82) * 0.45;
      this.flickerRect.setAlpha(pulse);
    } else {
      this.flickerRect.setAlpha(0);
    }

    // Arrival beat: doors slide open + student reacts!
    if (p >= 0.82 && !this.arrived) {
      this.arrived = true;
      this.onArrive(outcome);
    }

    if (p >= 1) this.complete();
  }

  private drawExterior(p: number, speed: number, outcome: RouteOutcome) {
    const g = this.winLayer;
    g.clear();
    const line = LINE_BY_ID[outcome.line];

    // Bridge segment for B, D (Manhattan Bridge) and M (Williamsburg Bridge)
    const onBridge = !!outcome.bridge && p > 0.24 && p < 0.64;
    const arriving = p > 0.68;

    if (arriving) {
      // Destination tiled NYC subway station gliding to a halt!
      const arriveT = Phaser.Math.Clamp((p - 0.68) / 0.14, 0, 1);
      const slide = (1 - Phaser.Math.Easing.Cubic.Out(arriveT)) * 220 * (outcome.dir === 'down' ? 1 : -1);

      // Warm subway tile background
      g.fillStyle(0xe8e2d5, 1).fillRect(36, 112, 648, 232);
      // Tile grout grid
      g.lineStyle(1, 0xc9c0ae, 0.7);
      for (let ty = 124; ty < 340; ty += 16) g.lineBetween(36, ty, 684, ty);
      for (let tx = 40; tx < 684; tx += 32) g.lineBetween(tx + (slide % 32), 112, tx + (slide % 32), 340);

      // Colored ceramic tile trim band matching line color
      g.fillStyle(line.hex, 1).fillRect(36, 134, 648, 16);
      g.fillStyle(0x2e2a3a, 1).fillRect(36, 150, 648, 3);

      // Station platform floor glimpsed through open doorway
      g.fillStyle(0x9a958b, 1).fillRect(284, 306, 152, 34);
      g.fillStyle(0xf4c430, 1).fillRect(284, 306, 152, 6);

      // Iconic black-and-white station name plaque centered behind the doors & windows!
      for (const sx of [145, 360, 575]) {
        const px = sx + slide;
        g.fillStyle(0x111111, 1).fillRoundedRect(px - 68, 140, 136, 30, 3);
        g.lineStyle(2, 0xffffff, 0.9).strokeRoundedRect(px - 65, 143, 130, 24, 2);
      }

      // Update or create crisp station sign text inside all 3 window/door plaques once nearly stopped
      if (arriveT > 0.65 && this.signTexts.length === 0) {
        for (const sx of [145, 360, 575]) {
          const sign = this.add.text(sx, 155, outcome.stationSign, {
            fontFamily: 'Helvetica, Arial, sans-serif',
            fontSize: outcome.stationSign.length > 14 ? '10.5px' : '12.5px',
            fontStyle: '700',
            color: '#ffffff',
            resolution: 2,
          }).setOrigin(0.5);
          // Place right above winLayer and behind doors/straps so opening doors reveal it!
          this.carGroup.addAt(sign, 1);
          this.signTexts.push(sign);
        }
      }
      return;
    }

    if (onBridge) {
      // Daylight East River bridge crossing!
      g.fillStyle(0x9bd3f2, 1).fillRect(36, 112, 648, 150);
      g.fillStyle(0xfbe2b4, 0.65).fillRect(36, 194, 648, 68);
      // Distant NYC skyline silhouettes
      const skyOff = ((this.scrollX * 0.12) % 240 + 240) % 240;
      g.fillStyle(0x7c96b3, 0.85);
      for (let bx = -240; bx < 920; bx += 48) {
        const h = 34 + ((Math.abs(bx) * 19) % 52);
        g.fillRect(bx - skyOff, 224 - h, 36, h);
      }
      // East River water band
      g.fillStyle(0x4b93c3, 1).fillRect(36, 224, 648, 114);
      // Scrolling bridge steel trusses!
      const trussColor = outcome.bridge === 'manhattan' ? 0x355f8a : 0x5d6673;
      const step = 96;
      const off = ((this.scrollX * 0.95) % step + step) % step;
      g.lineStyle(7, trussColor, 1);
      g.lineBetween(36, 128, 684, 128);
      g.lineBetween(36, 236, 684, 236);
      for (let x = -step; x < BASE_W + step; x += step) {
        const tx = x - off;
        g.lineBetween(tx, 128, tx, 238);
        g.lineBetween(tx, 128, tx + step, 238);
        g.lineBetween(tx + step, 128, tx, 238);
      }
      return;
    }

    // Underground NYC subway tunnel
    g.fillStyle(0x141822, 1).fillRect(36, 112, 648, 228);
    // Horizontal tunnel conduit pipes
    g.fillStyle(0x222938, 1).fillRect(36, 152, 648, 6).fillRect(36, 208, 648, 10);

    // Fast-scrolling tunnel steel I-beam ribs
    const pillarStep = 130;
    const pOff = ((this.scrollX * 1.1) % pillarStep + pillarStep) % pillarStep;
    for (let x = -pillarStep; x < BASE_W + pillarStep; x += pillarStep) {
      const px = x - pOff;
      g.fillStyle(0x283142, 1).fillRect(px, 112, 20, 228);
      g.fillStyle(0x3a465e, 1).fillRect(px + 3, 112, 5, 228);
    }

    // Warm yellow tunnel wall lights streaking past
    const bulbStep = 260;
    const bOff = ((this.scrollX * 0.85) % bulbStep + bulbStep) % bulbStep;
    for (let x = -bulbStep; x < BASE_W + bulbStep; x += bulbStep) {
      const bx = x - bOff + 64;
      const streak = Math.max(8, speed * 42);
      g.fillStyle(0xffd97d, 0.25).fillEllipse(bx, 174, streak * 1.8, 22);
      g.fillStyle(0xfff4c2, 0.95).fillRoundedRect(bx - streak / 2, 170, streak, 8, 4);
    }
  }

  private drawLedProgress(p: number, outcome: RouteOutcome) {
    const g = this.ledGfx;
    g.clear();
    const n = outcome.stops.length;
    const boxX = 186;
    const boxY = 30;
    const boxW = 348;
    const x0 = boxX + 66;
    const x1 = boxX + boxW - 22;
    const y = boxY + 35;

    const travelFrac = Phaser.Math.Clamp(p / 0.82, 0, 1);
    const activeFloat = travelFrac * (n - 1);
    const currentIdx = Math.min(n - 1, Math.floor(activeFloat + 0.35));

    // Track line
    g.lineStyle(3, 0x3b4457, 1).lineBetween(x0, y, x1, y);
    const curX = n === 1 ? x0 : x0 + (x1 - x0) * travelFrac;
    g.lineStyle(3, 0x52d681, 1).lineBetween(x0, y, curX, y);

    // Station dots
    for (let i = 0; i < n; i++) {
      const sx = n === 1 ? (x0 + x1) / 2 : x0 + ((x1 - x0) * i) / (n - 1);
      const passed = i <= currentIdx;
      const isNow = i === currentIdx;
      g.fillStyle(passed ? 0x52d681 : 0x546075, 1).fillCircle(sx, y, isNow ? 5.5 : 4);
      if (isNow) g.lineStyle(2, 0xffffff, 0.9).strokeCircle(sx, y, 7.5);
      this.stopLabels[i]?.setColor(isNow ? '#ffffff' : passed ? '#8de9ad' : '#7f8aa0');
    }

    // Update top LED headline
    const dirLabel = outcome.dir === 'down' ? 'DOWNTOWN' : 'UPTOWN';
    if (p >= 0.78) {
      this.ledTitle.setText(`NOW ARRIVING: ${outcome.stationSign}`).setColor('#6ef09c');
    } else {
      const nextStop = outcome.stops[Math.min(n - 1, currentIdx + 1)] ?? outcome.stationSign;
      this.ledTitle.setText(`${dirLabel} ${outcome.line} · NEXT: ${nextStop}`.toUpperCase()).setColor('#ffd166');
    }
  }

  private onArrive(outcome: RouteOutcome) {
    // Slide doors open!
    this.tweens.add({ targets: this.leftDoor, x: 214, duration: 420, ease: 'Cubic.Out' });
    this.tweens.add({ targets: this.rightDoor, x: 430, duration: 420, ease: 'Cubic.Out' });

    // Student turns toward open doorway and steps slightly forward
    this.student.setFrame(DIR_ROW.north * 8);
    this.tweens.add({ targets: this.student, y: 344, duration: 360, ease: 'Quad.Out' });

    if (this.paTextEl) {
      this.paTextEl.textContent = `“${outcome.stationSign}. Watch the gap, please.”`;
    }

    // Crisp speech bubble cleanly above the student's head (and below the YORK ST plaque!)
    const box = this.add.container(360, 206);
    const txt = this.add.text(0, 0, outcome.reaction, {
      fontFamily: 'Fredoka Variable, system-ui, sans-serif',
      fontSize: '14px',
      fontStyle: '600',
      color: '#2e2a3a',
      align: 'center',
      wordWrap: { width: 250 },
      resolution: 2,
    }).setOrigin(0.5);
    const bw = txt.width + 24;
    const bh = txt.height + 16;
    const bg = this.add.graphics();
    bg.fillStyle(0xffffff, 1).fillRoundedRect(-bw / 2, -bh / 2, bw, bh, 12);
    bg.fillTriangle(-7, bh / 2 - 1, 7, bh / 2 - 1, 0, bh / 2 + 10);
    bg.lineStyle(2.5, 0x2e2a3a, 1).strokeRoundedRect(-bw / 2, -bh / 2, bw, bh, 12);
    box.add([bg, txt]);
    box.setScale(0.7).setAlpha(0);
    this.carGroup.add(box);
    this.tweens.add({ targets: box, scale: 1, alpha: 1, duration: 240, ease: 'Back.Out' });
  }

  private complete() {
    if (this.finished) return;
    this.finished = true;
    const cam = this.cameras.main;
    cam.fadeOut(200, 17, 20, 28);
    cam.once('camerafadeoutcomplete', () => {
      const cb = this.dataIn.onComplete;
      this.cleanup();
      this.scene.stop();
      cb();
    });
  }

  private cleanup() {
    this.scale.off('resize', this.layoutStage, this);
    if (this.onKey) {
      window.removeEventListener('keydown', this.onKey);
      this.onKey = undefined;
    }
    this.uiWrap?.remove();
    this.uiWrap = undefined;
    this.signTexts = [];
  }
}
