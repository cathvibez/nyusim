// Mini-game 2: "15-Minute Dash" race across the Square to make it to class on time.
import Phaser from 'phaser';
import type { WorldScene } from '../scenes/WorldScene';
import { S, WALK_SPEED, TIME_SCALE } from '../config';
import { Pt } from '../world/geometry';
import { findBuilding } from '../world/mapData';
import { shortName } from '../world/mapRenderer';
import { session, save, persist, addMoney, fmtClock } from '../game/state';
import { say, endTalk } from '../ui/dialogue';
import { SPEAKERS, NpcDef } from '../content/npcs';
import { el, modal, toast } from '../ui/dom';

interface Route {
  from: string;
  to: string;
  course: string;
  room: string;
  floor: number;
}

const ROUTES: Route[] = [
  { from: 'Lipton Hall', to: 'Silver Center for Arts and Science', course: 'EXPOS-UA 1 · Writing as Exploration', room: 'Silver 405', floor: 4 },
  { from: 'Helen and Martin Kimmel Center for University Life', to: 'Silver Center for Arts and Science', course: 'MATH-UA 121 · Calculus I', room: 'Silver 207', floor: 2 },
  { from: 'Global Center for Academic and Spiritual Life', to: 'Silver Center for Arts and Science', course: 'CORE-UA 400 · Texts & Ideas', room: 'Silver 703', floor: 7 },
  { from: 'Weinstein Hall', to: 'Elmer Holmes Bobst Library', course: 'Group project (the one guy never shows)', room: 'Bobst 5th floor', floor: 5 },
  { from: 'Lipton Hall', to: 'Henry Kaufman Management Center', course: 'ECON-UA 1 · Intro to Macro', room: 'KMC 2-60', floor: 2 },
  { from: 'Judson Memorial Church', to: 'Waverly Building', course: 'PSYCH-UA 1 · Intro to Psych', room: 'Waverly 435', floor: 4 },
  { from: 'Hagop Kevorkian Center for Near Eastern Studies', to: 'Brown Building', course: 'CHEM-UA 125 · General Chem Lab', room: 'Brown 6th floor', floor: 6 },
  { from: 'Silver Center for Arts and Science', to: 'Tisch Hall', course: 'MKTG-UB 1 · Intro to Marketing', room: 'Tisch Hall LC-19', floor: 0 },
  { from: 'Weinstein Hall', to: 'Global Center for Academic and Spiritual Life', course: 'CSCI-UA 101 · Intro to CS', room: 'GCASL 275', floor: 2 },
];

type Phase = 'idle' | 'running' | 'arriving';

export class RaceController {
  active = false;
  private phase: Phase = 'idle';
  private route?: Route;
  private destDoor?: Pt;
  private classStart = 0; // minutes
  private pin?: Phaser.GameObjects.Image;

  constructor(private scene: WorldScene) {}

  async start() {
    if (this.active) { toast('You\'re already running late!', 'bad'); return; }
    const route = ROUTES[Math.floor(Math.random() * ROUTES.length)];
    const from = findBuilding(route.from);
    const dest = findBuilding(route.to);
    const startP = this.scene.doorOf(from, 1.8);
    const destP = this.scene.doorOf(dest, 0.4);
    const dist = Math.hypot(destP[0] - startP[0], destP[1] - startP[1]) * 1.3;
    const idealGameSec = (dist / WALK_SPEED) * TIME_SCALE;
    const elevatorAllowance = route.to.includes('Silver') || route.to.includes('Bobst') ? 35 + route.floor * 6 : 10;
    const allotted = idealGameSec * 1.12 + elevatorAllowance + 15;

    // Class starts at the next :00; you've already burned most of the 15-minute passing period.
    const nowMin = Math.ceil(session.clock / 60) * 60 + (session.clock % 60 > 45 ? 60 : 0);
    this.classStart = nowMin;
    session.clock = nowMin - allotted / 60;

    this.route = route;
    this.destDoor = destP;
    this.scene.teleportPlayer(startP);
    session.busy = true;
    await say(SPEAKERS.you, `Wait—${route.course} is at ${fmtClock(this.classStart)}?! In ${shortName(route.to)}?! It's already ${fmtClock(session.clock)}. The 15-minute passing period is basically over. RUN.`, ['GO! 🏃']);
    endTalk();

    this.spawnObstacles(startP, destP);
    this.pin = this.scene.add.image(destP[0] * S, destP[1] * S - 30, 'pin').setDepth(1e7).setOrigin(0.5, 1);
    this.scene.tweens.add({ targets: this.pin, y: this.pin.y - 12, yoyo: true, repeat: -1, duration: 500, ease: 'Sine.easeInOut' });
    this.active = true;
    this.phase = 'running';
  }

  private spawnObstacles(a: Pt, b: Pt) {
    const lerp = (t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    // tourist cluster blocking the straight line
    const tourLook = [
      { skin: 0xffcc99, hair: 0x8b5a2b, top: 0xe76f51, bottom: 0xd4b483, extra: 'camera' as const },
      { skin: 0xf5d0b0, hair: 0xd4a017, top: 0x90be6d, bottom: 0xd4b483, extra: 'bag' as const, hairStyle: 'long' as const },
      { skin: 0xe0ac69, hair: 0x222222, top: 0xf9c74f, bottom: 0x577590, extra: 'camera' as const },
    ];
    for (const t of [0.35, 0.65]) {
      const c = lerp(t);
      for (let i = 0; i < 4; i++) {
        const look = tourLook[i % tourLook.length];
        const p: Pt = [c[0] + (Math.random() - 0.5) * 5, c[1] + (Math.random() - 0.5) * 5];
        const def: NpcDef = {
          id: `tourgroup${i}`, name: '', look, behavior: 'tourist', at: () => p, speaker: SPEAKERS.tourist,
          barks: ['Everyone stop here!', 'Get the arch!', 'Which way is SoHo?', 'Slow down, Brenda!'], speed: 0.7, wanderRadius: 4,
        };
        this.scene.spawnTemp(def);
      }
    }
    // a second TikToker lurking at the midpoint
    const m = lerp(0.5);
    this.scene.spawnTemp({
      id: 'tiktok2', name: 'Kayleigh (podcast mic)', behavior: 'chaser', at: () => [m[0] + 6, m[1] + 3], speaker: SPEAKERS.tiktok,
      look: { skin: 0xffdbac, hair: 0x5a2d0c, top: 0x00bbf9, bottom: 0x222222, extra: 'ringlight', hairStyle: 'long' },
      barks: ['Hi! Quick question!', 'Are you a student here?'], speed: 3.3, wanderRadius: 8,
      talk: async (h) => {
        const c = await say({ name: 'Kayleigh (podcast mic)', color: '#00bbf9', emoji: '🎙️' }, 'Hiii! For my podcast: what\'s your hottest NYU take?', ['"Bobst is beautiful"', 'Keep running']);
        if (c === 0) h.spendRaceTime(30);
        endTalk();
      },
    });
    // crowd of students at class change
    this.scene.spawnStudents(10, lerp(0.8), 14);
  }

  spend(sec: number) {
    if (!this.active) return;
    session.clock += sec / 60;
    toast(`−${sec}s`, 'bad', 1400);
  }

  targetPoint(): Pt | null {
    return this.active && this.phase === 'running' && this.destDoor ? this.destDoor : null;
  }

  promptOverride(): string | null {
    if (!this.active || this.phase !== 'running' || !this.destDoor) return null;
    const p = this.scene.player;
    return Math.hypot(p.x - this.destDoor[0], p.y - this.destDoor[1]) < 3.2 ? `Enter ${shortName(this.route!.to)}` : null;
  }

  tryInteract(): boolean {
    if (!this.promptOverride()) return false;
    void this.arrive();
    return true;
  }

  update(_dt: number) {
    if (!this.active || !this.route) return;
    const left = (this.classStart - session.clock) * 60;
    const urgent = left < 60;
    const mmss = left >= 0
      ? `${Math.floor(left / 60)}:${Math.floor(left % 60).toString().padStart(2, '0')} left`
      : `LATE by ${Math.floor(-left / 60)}:${Math.floor(-left % 60).toString().padStart(2, '0')}`;
    this.scene.hud.setObjective(
      `<div class="obj-title">⏱️ ${this.route.course}</div><div>📍 ${this.route.room} · starts ${fmtClock(this.classStart)}</div><div class="obj-time">${mmss}</div>`,
      urgent,
    );
    // auto-enter when touching the door
    if (this.phase === 'running' && this.destDoor) {
      const p = this.scene.player;
      if (Math.hypot(p.x - this.destDoor[0], p.y - this.destDoor[1]) < 1.6 && !session.busy) void this.arrive();
    }
  }

  private async arrive() {
    if (this.phase !== 'running' || !this.route) return;
    this.phase = 'arriving';
    session.busy = true;
    this.pin?.destroy();
    const to = this.route.to;
    if (to.includes('Silver')) {
      await this.securityTap();
      await this.goUp('Silver');
    } else if (to.includes('Bobst')) {
      await say(SPEAKERS.bobst, 'Bobst turnstile: *tap*  ...  ✅', ['Head up']);
      await this.goUp('Bobst');
    } else if (this.route.floor > 0) {
      this.spend(10 + this.route.floor * 5);
      await say(SPEAKERS.you, `*takes the stairs to floor ${this.route.floor}*`);
    }
    endTalk();
    this.finish();
  }

  private async securityTap() {
    const f = save.friendship.guard ?? 0;
    if (f >= 6) {
      await say(SPEAKERS.guard, 'Go, go, go! I know your face!', ['Thanks Reggie!']);
      return;
    }
    await say(SPEAKERS.guard, 'Whoa whoa, slow down. ID, please.', ['*tap*']);
    if (Math.random() < Math.max(0.1, 0.45 - f * 0.06)) {
      this.spend(15);
      await say(SPEAKERS.guard, '*red light* ...Again. Wipe it on your shirt.', ['*wipes frantically* *tap*']);
    }
    save.friendship.guard = f + 1;
    persist();
  }

  private async goUp(where: 'Silver' | 'Bobst') {
    const floor = this.route!.floor;
    const tip = save.flags.stairsTip && where === 'Silver';
    const c = await say(SPEAKERS.you, `Floor ${floor}. The elevator bank is PACKED. ${tip ? '(Reggie said stairs...)' : ''}`, ['Wait for the elevator', 'Take the stairs']);
    endTalk();
    if (c === 0) {
      const wait = Math.round(where === 'Silver' ? 20 + Math.random() * 120 : 15 + Math.random() * 60);
      await this.elevatorOverlay(wait, floor);
    } else {
      await this.stairsOverlay(floor);
    }
  }

  private elevatorOverlay(waitSec: number, floor: number) {
    return new Promise<void>((resolve) => {
      const { card, close } = modal('qte');
      const disp = el('div', { className: 'elevator-display', text: 'L' });
      const msg = el('p', { text: 'Waiting... someone pressed every floor.' });
      card.append(el('h3', { text: '🛗 Elevator' }), disp, msg);
      const total = waitSec + floor * 4;
      let t = 0;
      const iv = setInterval(() => {
        t += 4;
        session.clock += 4 / 60;
        if (t < waitSec) disp.textContent = ['L', '2', '3', '4', '5', '4', '3', '2'][Math.floor(t / 4) % 8];
        else {
          msg.textContent = 'Doors open! Going up...';
          disp.textContent = String(Math.min(floor, Math.ceil((t - waitSec) / 4)));
        }
        if (t >= total) {
          clearInterval(iv);
          setTimeout(() => { close(); resolve(); }, 400);
        }
      }, 120);
    });
  }

  private stairsOverlay(floor: number) {
    return new Promise<void>((resolve) => {
      const { card, close } = modal('qte');
      const need = floor * 6;
      let n = 0;
      const bar = el('div', { className: 'qte-fill' });
      const label = el('div', { className: 'qte-label', text: `Floor 0 / ${floor}` });
      const btn = el('button', { className: 'qte-btn', text: 'CLIMB! (mash Space / tap)' });
      card.append(el('h3', { text: '🪜 Stairs' }), el('div', { className: 'qte-bar' }, [bar]), label, btn);
      const started = performance.now();
      const step = () => {
        n++;
        bar.style.width = `${(n / need) * 100}%`;
        label.textContent = `Floor ${Math.floor(n / 6)} / ${floor}`;
        if (n >= need) done();
      };
      const onKey = (e: KeyboardEvent) => { if (e.code === 'Space' && !e.repeat) { e.preventDefault(); step(); } };
      btn.addEventListener('pointerdown', (e) => { e.preventDefault(); step(); });
      window.addEventListener('keydown', onKey);
      const done = () => {
        window.removeEventListener('keydown', onKey);
        const realSec = (performance.now() - started) / 1000;
        session.clock += (realSec * TIME_SCALE * 1.5) / 60;
        setTimeout(() => { close(); resolve(); }, 250);
      };
    });
  }

  private finish() {
    const route = this.route!;
    const spare = (this.classStart - session.clock) * 60;
    const onTime = spare >= 0;
    save.race.runs++;
    if (onTime) {
      save.race.onTime++;
      const key = shortName(route.to);
      save.race.best[key] = Math.max(save.race.best[key] ?? -Infinity, spare);
      addMoney(4);
    }
    persist();
    const verdict = onTime
      ? spare > 60 ? 'Early?! Who are you? You even got a seat near the outlet.' : 'Made it! You slid into your seat as the professor opened the slides.'
      : spare > -120 ? 'You slipped in during attendance. The TA gave you a Look.' : spare > -300 ? 'You walked in mid-lecture. Everyone turned around. Everyone.' : 'At this point, just go to office hours.';
    const { card, close } = modal('result');
    card.append(
      el('h2', { text: onTime ? '✅ On time!' : '⏰ Late' }),
      el('p', { className: 'big', text: onTime ? `${Math.floor(spare)}s to spare` : `${Math.floor(-spare)}s late` }),
      el('p', { text: verdict }),
      el('p', { className: 'fine', text: onTime ? '+$4 (you found it in the stairwell. Don\'t ask.)' : 'Tip: sprint (Shift), dodge the TikTokers, and Sami\'s halal makes sprinting last longer.' }),
      el('div', { className: 'btn-row' }, [
        el('button', { className: 'primary', text: 'Another class', onClick: () => { close(); this.cleanup(); setTimeout(() => this.start(), 250); } }),
        el('button', { text: 'Back to the Square', onClick: () => { close(); this.cleanup(); } }),
      ]),
    );
  }

  private cleanup() {
    this.active = false;
    this.phase = 'idle';
    this.scene.clearTemps();
    this.scene.hud.setObjective(null);
    session.busy = false;
  }
}
