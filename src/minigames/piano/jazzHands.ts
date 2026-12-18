// Mini-game: Jazz Hands at the fountain piano.
// A rhythm game: notes fall into 4 lanes; hit them on the line and they play the melody on piano
// while the band (or orchestra) plays underneath. All audio is synthesized with WebAudio.
// Setlist (public-domain compositions, melodies transcribed from the original sheet music):
//   Easy   "When the Saints Go Marching In" (traditional)
//   Medium "Puttin' on the Ritz" (Irving Berlin, 1929; from the 1929 Irving Berlin Inc. edition)
//   Hard   "Rhapsody in Blue" slow theme (George Gershwin, 1924; from Gershwin's solo-piano version)
import { finishActivity, minutes, bedtime } from '../../game/activities';
import { save, addMoney, persist, bumpFriend } from '../../game/state';
import { el, modal } from '../../ui/dom';
import { openBigOpening, LINE, PART_OF, PARTS } from './bigOpening';
import { runDrill } from './drill';
import { questStep, startQuest, finishPractice, unlockRhapsody, rhapsodyUnlocked } from '../../game/pianoQuest';

/** Lets testers skip the Rhapsody side quest. */
const TESTER_CODE = '1234';

let BEAT = 60 / 126; // set per song
let SWING = 2 / 3; // where offbeat eighths land (0.5 = straight)
const FALL = 1.7; // seconds a note takes to fall to the line
const PERFECT = 0.075, GOOD = 0.15; // hit windows (s)
const LEAD_IN = 4; // beats of count-in
/** Arrow keys, DDR-style (D F J K still work as an alternate layout). */
const KEYS = ['arrowleft', 'arrowdown', 'arrowup', 'arrowright'];
const ALT_KEYS = ['d', 'f', 'j', 'k'];
const ARROWS = ['←', '↓', '↑', '→'];

const midiHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

interface Note { t: number; midi: number; lane: number; dur: number; hit?: 'perfect' | 'good' | 'miss' }

/** A melody note: [beat, midi, length in beats]. Beats count quarter notes from the top of the tune. */
type Mel = [number, number, number][];

interface Song {
  id: string;
  title: string;
  credit: string;
  level: 'Easy' | 'Medium' | 'Hard';
  bpm: number;
  swing: boolean;
  backing: 'stride' | 'swing' | 'orchestra' | 'record';
  /** Play along with a real recording instead of the synth band. Times are record seconds. */
  recording?: { url: string; cents: number; length: number; notes: [t: number, midi: number, dur: number][] };
  /** Lanes are assigned by pitch rank within blocks of this many beats. */
  laneBlock: number;
  /** One chord per 4-beat bar, for the whole performance. */
  chords: string[];
  melody: Mel;
  blurb: string;
}

// note numbers
const N: Record<string, number> = {};
['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'].forEach((n, i) => {
  for (let o = 2; o <= 6; o++) N[`${n}${o}`] = 12 * (o + 1) + i;
});
for (const [flat, sharp] of [['Db', 'C#'], ['Eb', 'D#'], ['Gb', 'F#'], ['Ab', 'G#'], ['Bb', 'A#']]) {
  for (let o = 2; o <= 6; o++) N[`${flat}${o}`] = N[`${sharp}${o}`];
}
const m = (spec: string, offset = 0): Mel =>
  spec.trim().split(/\s+/).map((tok) => {
    const [b, n, d] = tok.split(':');
    return [Number(b) + offset, N[n], Number(d)];
  });

// ---------------------------------------------------------------- the Saints (16 bars)
const SAINTS = m(`
  1:C4:1 2:E4:1 3:F4:1 4:G4:4
  9:C4:1 10:E4:1 11:F4:1 12:G4:4
  17:C4:1 18:E4:1 19:F4:1 20:G4:2 22:E4:2 24:C4:2 26:E4:2 28:D4:4
  33:E4:1 34:E4:1 35:D4:1 36:C4:3 39:C4:1 40:E4:2 42:G4:1 43:G4:1 44:F4:4
  49:E4:1 50:F4:1 51:G4:1 52:E4:2 54:C4:2 56:D4:4 60:C4:4`);
const C_MAJOR = [0, 2, 4, 5, 7, 9, 11];
const stepC = (n: number, dir: 1 | -1) => { let k = n + dir; while (!C_MAJOR.includes(((k % 12) + 12) % 12)) k += dir; return k; };
/** Chorus 2: up an octave, with swung fills in the long notes. */
function saintsHot(): Mel {
  const out: Mel = [];
  for (const [b, n, d] of SAINTS) {
    const up = n + 12;
    // Fit the turn inside the written duration, leaving the final tonic sustained.
    if (d >= 3 && b + d < 64) {
      const turn = b + 64 + d - 2;
      out.push([b + 64, up, d - 2], [turn, stepC(up, 1), 0.5],
        [turn + 0.5, up, 0.5], [turn + 1, stepC(up, -1), 1]);
    }
    else out.push([b + 64, up, d]);
  }
  return out;
}
const SAINTS_CHORDS = ['C', 'C', 'C', 'C', 'C', 'C', 'C', 'G7', 'C', 'C', 'C7', 'F', 'C', 'C', 'G7', 'C'];

// ---------------------------------------------------------------- Puttin' on the Ritz (32-bar chorus, F minor)
const RITZ_A = `
  0:F4:1 1:Ab4:1 2:C5:1 3:C4:0.5 3.5:F4:1
  4.5:Ab4:0.5 5:C5:1 6:C4:1 7:F4:1
  8:Ab4:1 9:C5:1 10:C4:0.5 10.5:F4:1 11.5:Ab4:0.5
  12:C5:1 13:C4:1 14:E4:1 15:G4:1
  16:Bb4:6 22:C5:0.5 22.5:Bb4:0.5 23:Ab4:0.5 23.5:G4:0.5`;
const RITZ = [
  ...m(RITZ_A + ' 24:F4:4', 0),
  ...m(RITZ_A + ' 24:F4:4', 32),
  ...m(`
  64:Bb4:1 65:C5:1 66:Db5:1 67:Eb5:1
  68:F5:1 69:Eb5:1 70:Db5:1 71:C5:1
  72:Bb4:1 73.5:Bb4:2.5
  76:C5:1 77:B4:1 78:Bb4:0.5 78.5:Eb5:1.5
  80:Ab4:1 81:Bb4:1 82:C5:1 83:Db5:1
  84:Eb5:1 85:Db5:1 86:C5:1 87:Bb4:1
  88:Ab4:1 89.5:Ab4:2.5`),
  ...m(RITZ_A + ' 24:F4:8', 96),
];
const RITZ_A_CH = ['Fm', 'Fm', 'Fm', 'C7', 'C7', 'C7', 'Fm', 'C7'];
const RITZ_CHORDS = [...RITZ_A_CH, ...RITZ_A_CH, 'Bbm7', 'Bbm7', 'Eb7', 'Eb7', 'Ab', 'Ab', 'Ab', 'C7', ...RITZ_A_CH.slice(0, 7), 'Fm'];

// ---------------------------------------------------------------- Rhapsody in Blue, slow theme (8 bars, E major)
// The long melody notes plus the chromatic inner line that moves under them.
const RHAP = `
  0:G#4:1 1:A4:1 2:B4:1 3:B3:2 5:C#4:1 6:D#4:1 7:E4:1
  8:F#4:12 8:D#4:0.5 8.5:D4:0.5 9:C#4:1 10:D#4:1 11:D4:1
  12:C#4:0.5 12.5:D#4:0.5 13:D4:1 14:C#4:1 15:D#4:1
  16:D#4:0.5 16.5:D4:0.5 17:C#4:1 18:D#4:1 19:D4:1
  20:G#4:12 20:C#4:0.5 20.5:D#4:0.5 21:D4:1 22:C#4:1 23:D#4:1
  24:C#4:0.5 24.5:D#4:0.5 25:D4:1 26:C#4:1 27:D#4:1
  28:D4:0.5 28.5:C#4:0.5 29:D#4:1 30:D4:1 31:C#4:1`;
const RHAP_MEL: Mel = [...m(RHAP, 0), ...m(RHAP, 32).map(([b, n, d]) => [b, n + 12, d] as [number, number, number])];
const RHAP_CH = ['E', 'E', 'F#7', 'F#7', 'F#7', 'E', 'E', 'E'];

export const SONGS: Song[] = [
  {
    id: 'saints', title: 'When the Saints Go Marching In', credit: 'Traditional', level: 'Easy', bpm: 126, swing: true, backing: 'stride', laneBlock: 64,
    chords: [...SAINTS_CHORDS, ...SAINTS_CHORDS], melody: [...SAINTS, ...saintsHot()],
    blurb: 'Stride piano. Everybody knows this one. Chorus two goes up an octave.',
  },
  {
    id: 'ritz', title: "Puttin' on the Ritz", credit: 'Irving Berlin, 1929', level: 'Medium', bpm: 150, swing: true, backing: 'swing', laneBlock: 128,
    chords: RITZ_CHORDS, melody: RITZ,
    blurb: 'Syncopated and sneaky: lots of notes land just before the beat.',
  },
  {
    id: 'rhapsody', title: 'Rhapsody in Blue (slow theme)', credit: 'George Gershwin, 1924', level: 'Hard', bpm: 80, swing: false, backing: 'record', laneBlock: 32,
    chords: [...RHAP_CH, ...RHAP_CH], melody: RHAP_MEL,
    blurb: 'The big romantic theme, played along with the real 1924 record. Watch for two notes at once.',
    // Part 2 of the June 1924 Victor record (Whiteman's orchestra, Gershwin at the piano), public domain,
    // Library of Congress National Jukebox. The disc runs 71 cents sharp; we play it that much slower.
    // Notes were measured against the record, which differs a little from the published score.
    recording: { url: 'audio/rhapsody1924_slow.m4a', cents: 71, length: 42.0, notes: [[3.80, 68, 0.58], [4.38, 69, 0.52], [4.90, 64, 0.53], [5.43, 66, 0.52], [5.95, 71, 0.19], [6.14, 75, 0.90], [7.86, 71, 0.50], [8.36, 61, 0.45], [8.81, 63, 0.48], [9.29, 62, 0.43], [9.72, 61, 0.22], [9.94, 63, 0.26], [10.20, 62, 0.49], [10.69, 61, 0.41], [11.10, 63, 0.47], [11.57, 62, 0.24], [11.81, 61, 0.25], [12.06, 63, 0.43], [12.49, 62, 0.47], [12.96, 61, 0.43], [13.39, 63, 0.12], [13.51, 62, 0.34], [13.85, 61, 0.51], [14.36, 63, 0.43], [14.79, 62, 0.45], [15.24, 61, 0.26], [15.50, 56, 1.90], [17.54, 63, 0.50], [18.04, 62, 0.38], [18.42, 61, 0.50], [19.06, 68, 0.36], [19.42, 69, 0.60], [20.02, 64, 0.41], [20.43, 71, 0.45], [20.88, 75, 0.56], [21.44, 56, 1.10], [22.79, 69, 0.55], [23.29, 64, 0.43], [23.72, 66, 0.49], [24.21, 65, 0.44], [24.65, 64, 0.23], [24.88, 66, 0.24], [25.12, 65, 0.48], [25.60, 64, 0.46], [26.06, 66, 0.42], [26.48, 65, 0.24], [26.72, 64, 0.28], [27.00, 66, 0.44], [27.44, 65, 0.44], [27.88, 64, 0.71], [28.59, 65, 0.21], [28.80, 64, 0.46], [29.26, 66, 0.56], [29.82, 65, 0.43], [30.25, 64, 1.20]] },
  },
];

const recRate = (song: Song) => Math.pow(2, -(song.recording?.cents ?? 0) / 1200);

function buildChart(song: Song): { notes: Note[]; length: number } {
  BEAT = 60 / song.bpm;
  SWING = song.swing ? 2 / 3 : 0.5;
  if (song.recording) {
    // lanes by pitch rank over the whole piece; times converted from record seconds to game seconds
    const r = song.recording, rate = recRate(song);
    const pitches = [...new Set(r.notes.map(([, m]) => m))].sort((a, b) => a - b);
    const lane = (m: number) => Math.min(3, Math.floor((pitches.indexOf(m) * 4) / pitches.length));
    const notes = r.notes.map(([t, m, d]) => ({ t: t / rate, midi: m, dur: d / rate / BEAT, lane: lane(m) }));
    notes.sort((a, b) => a.t - b.t || a.lane - b.lane);
    return { notes, length: r.length / rate + 0.5 };
  }
  const swung = (b: number) => {
    const whole = Math.floor(b), frac = b - whole;
    return whole + (Math.abs(frac - 0.5) < 1e-6 ? SWING : frac);
  };
  // lanes follow pitch rank (lowest notes left, highest right), so every lane gets used
  const block = (b: number) => Math.floor(b / song.laneBlock);
  const ranks = new Map<number, number[]>();
  for (const [b, p] of song.melody) {
    const k = block(b);
    const list = ranks.get(k) ?? [];
    if (!list.includes(p)) list.push(p);
    ranks.set(k, list.sort((x, y) => x - y));
  }
  const lane = (b: number, p: number) => {
    const list = ranks.get(block(b))!;
    return Math.min(3, Math.floor((list.indexOf(p) * 4) / list.length));
  };
  // Swing the release as well as the attack so short offbeats clear the next note.
  const notes: Note[] = song.melody.map(([b, p, d]) => ({
    t: (LEAD_IN + swung(b)) * BEAT, midi: p, dur: swung(b + d) - swung(b), lane: lane(b, p),
  }));
  notes.sort((a, b) => a.t - b.t || a.lane - b.lane);
  return { notes, length: (LEAD_IN + song.chords.length * 4 + 3) * BEAT };
}

// ---------------------------------------------------------------- harmony
const ROOTS: Record<string, number> = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
const QUALITY: Record<string, number[]> = { '': [0, 4, 7], m: [0, 3, 7], '7': [0, 4, 7, 10], m7: [0, 3, 7, 10], '6': [0, 4, 7, 9] };
export function chord(name: string) {
  const mm = /^([A-G][#b]?)(.*)$/.exec(name)!;
  const root = ROOTS[mm[1]];
  const ivs = QUALITY[mm[2]] ?? QUALITY[''];
  const bass = 36 + root; // C2..B2
  // close voicing between E3 and E4
  const voicing = ivs.map((iv) => { let n = 48 + ((root + iv) % 12); if (n < 52) n += 12; return n; }).sort((a, b) => a - b);
  return { bass, fifth: bass + 7, voicing };
}

// ---------------------------------------------------------------- synth
export class Band {
  ctx = new AudioContext();
  master = this.ctx.createGain();
  /** Clarinet-ish line: a soft triangle. */
  clarinet(midi: number, at: number, dur: number, vel = 0.06) {
    const o = this.ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = midiHz(midi);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(vel, at + 0.04);
    g.gain.setValueAtTime(vel, at + dur * 0.85);
    g.gain.linearRampToValueAtTime(0, at + dur + 0.08);
    o.connect(g).connect(this.master);
    o.start(at);
    o.stop(at + dur + 0.1);
  }
  noise: AudioBuffer;
  constructor() {
    const comp = this.ctx.createDynamicsCompressor();
    this.master.gain.value = 0.7;
    this.master.connect(comp).connect(this.ctx.destination);
    this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.4, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  /** Electric-piano voice: a gently FM'd sine (Rhodes-ish bark that mellows out). */
  piano(midi: number, at: number, vel = 0.5, dur = 1.2) {
    const f = midiHz(midi);
    const out = this.ctx.createGain();
    out.gain.setValueAtTime(0, at);
    out.gain.linearRampToValueAtTime(vel, at + 0.005);
    out.gain.exponentialRampToValueAtTime(vel * 0.45, at + Math.min(0.25, dur));
    out.gain.exponentialRampToValueAtTime(0.0005, at + dur + Math.min(0.4, dur));
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 4200;
    out.connect(lp).connect(this.master);
    const car = this.ctx.createOscillator();
    car.frequency.value = f;
    const mod = this.ctx.createOscillator();
    mod.frequency.value = f;
    const idx = this.ctx.createGain();
    idx.gain.setValueAtTime(f * 1.6, at);
    idx.gain.exponentialRampToValueAtTime(f * 0.15, at + 0.45);
    mod.connect(idx).connect(car.frequency);
    const tine = this.ctx.createOscillator();
    tine.frequency.value = f * 4;
    const tg = this.ctx.createGain();
    tg.gain.setValueAtTime(vel * 0.12, at);
    tg.gain.exponentialRampToValueAtTime(0.0001, at + 0.15);
    tine.connect(tg).connect(lp);
    car.connect(out);
    const stop = at + dur + 0.5;
    for (const o of [car, mod, tine]) { o.start(at); o.stop(stop); }
  }
  /** Bowed strings: detuned saws, slow attack, soft lowpass. */
  strings(midi: number, at: number, dur: number, vel = 0.05) {
    const f = midiHz(midi);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(vel, at + Math.min(0.6, dur * 0.3));
    g.gain.setValueAtTime(vel, at + dur * 0.8);
    g.gain.linearRampToValueAtTime(0, at + dur + 0.5);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1600;
    lp.Q.value = 0.4;
    g.connect(lp).connect(this.master);
    for (const det of [-7, 0, 6]) {
      const o = this.ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      o.detune.value = det;
      const vib = this.ctx.createOscillator();
      vib.frequency.value = 5 + Math.random();
      const vg = this.ctx.createGain();
      vg.gain.value = 4;
      vib.connect(vg).connect(o.detune);
      o.connect(g);
      o.start(at); vib.start(at);
      o.stop(at + dur + 0.6); vib.stop(at + dur + 0.6);
    }
  }
  /** Warm horn swell (filtered square), for big moments. */
  horn(midi: number, at: number, dur: number, vel = 0.035) {
    const o = this.ctx.createOscillator();
    o.type = 'square';
    o.frequency.value = midiHz(midi);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(500, at);
    lp.frequency.linearRampToValueAtTime(1400, at + dur * 0.5);
    lp.frequency.linearRampToValueAtTime(600, at + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(vel, at + dur * 0.5);
    g.gain.linearRampToValueAtTime(0, at + dur + 0.3);
    o.connect(lp).connect(g).connect(this.master);
    o.start(at);
    o.stop(at + dur + 0.4);
  }
  /** Upright/orchestral bass: a round sine with a little bite. */
  bass(midi: number, at: number, dur: number, vel = 0.32) {
    const f = midiHz(midi);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(vel, at + 0.015);
    g.gain.exponentialRampToValueAtTime(vel * 0.5, at + 0.3);
    g.gain.exponentialRampToValueAtTime(0.0008, at + dur + 0.2);
    g.connect(this.master);
    for (const [mult, amp, type] of [[1, 1, 'sine'], [2, 0.25, 'triangle']] as const) {
      const o = this.ctx.createOscillator();
      o.type = type;
      o.frequency.value = f * mult;
      const og = this.ctx.createGain();
      og.gain.value = amp;
      o.connect(og).connect(g);
      o.start(at);
      o.stop(at + dur + 0.3);
    }
  }
  brush(at: number, vel = 0.1) {
    const s = this.ctx.createBufferSource();
    s.buffer = this.noise;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2400;
    bp.Q.value = 0.7;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(vel, at + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, at + 0.18);
    s.connect(bp).connect(g).connect(this.master);
    s.start(at);
  }
  ride(at: number, vel = 0.05) {
    const s = this.ctx.createBufferSource();
    s.buffer = this.noise;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 8000;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vel, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + 0.25);
    s.connect(hp).connect(g).connect(this.master);
    s.start(at);
  }
  thud(at: number) {
    const o = this.ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(140, at);
    o.frequency.exponentialRampToValueAtTime(70, at + 0.1);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.06, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + 0.12);
    o.connect(g).connect(this.master);
    o.start(at);
    o.stop(at + 0.13);
  }
  /** Schedules the whole accompaniment for a song. */
  scheduleBacking(song: Song, t0: number) {
    const bars = song.chords.length;
    const end = t0 + (LEAD_IN + bars * 4) * BEAT;
    if (song.backing === 'orchestra') {
      // count-in: soft string swell on the first chord
      for (const n of chord(song.chords[0]).voicing) this.strings(n, t0, LEAD_IN * BEAT * 0.9, 0.025);
      for (let bar = 0; bar < bars; bar++) {
        const c = chord(song.chords[bar]);
        const start = t0 + (LEAD_IN + bar * 4) * BEAT;
        const bd = 4 * BEAT;
        for (const n of c.voicing) this.strings(n, start, bd, 0.04);
        this.strings(c.bass + 12, start, bd, 0.035); // cellos
        this.bass(c.bass, start, bd, 0.28);
        if (bar % 8 === 0 || bar % 8 === 5) { // horns lift the phrase
          this.horn(c.voicing[0], start, bd * 2, 0.03);
          this.horn(c.voicing[c.voicing.length - 1], start, bd * 2, 0.025);
        }
        // harp-like arpeggio on beat 3
        c.voicing.forEach((n, i) => this.piano(n + 12, start + (2 + i * 0.25) * BEAT, 0.05, BEAT));
      }
      const last = chord(song.chords[bars - 1]);
      for (const n of [...last.voicing, last.voicing[0] + 12]) this.strings(n, end, 3.2, 0.05);
      this.bass(last.bass, end, 3, 0.3);
      this.horn(last.voicing[0], end, 3, 0.035);
      return;
    }
    for (let b = 0; b < LEAD_IN; b++) this.brush(t0 + b * BEAT, b === LEAD_IN - 1 ? 0.16 : 0.12); // count-in
    for (let bar = 0; bar < bars; bar++) {
      const c = chord(song.chords[bar]);
      const start = t0 + (LEAD_IN + bar * 4) * BEAT;
      if (song.backing === 'stride') {
        // stride: bass note on 1 and 3, chord on 2 and 4
        this.piano(c.bass, start, 0.3, BEAT * 0.9);
        this.piano(c.fifth, start + 2 * BEAT, 0.26, BEAT * 0.9);
        for (const beat of [1, 3]) for (const n of c.voicing) this.piano(n, start + beat * BEAT, 0.09, BEAT * 0.55);
      } else {
        // swing: two-feel upright bass, short comping stabs on 2 and the "and" of 3
        this.bass(c.bass, start, BEAT * 1.8);
        this.bass(c.fifth - 12 < 33 ? c.fifth : c.fifth - 12, start + 2 * BEAT, BEAT * 1.8);
        for (const at of [start + BEAT, start + (2 + SWING) * BEAT]) for (const n of c.voicing) this.piano(n, at, 0.08, BEAT * 0.4);
      }
      for (let b = 0; b < 4; b++) {
        this.ride(start + b * BEAT, b % 2 ? 0.06 : 0.04);
        if (b % 2) { this.brush(start + b * BEAT, 0.09); this.ride(start + (b + SWING) * BEAT, 0.035); }
      }
    }
    const last = chord(song.chords[bars - 1]);
    for (const n of [last.bass, last.bass + 12, ...last.voicing, last.voicing[0] + 12]) this.piano(n, end, 0.16, 2.6);
    this.brush(end, 0.2);
  }
  close() { void this.ctx.close(); }
}

// ---------------------------------------------------------------- game
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

export function openJazzHands(onDone: () => void) {
  let band: Band | null = null;
  let raf = 0;
  let t0 = 0;
  let song = SONGS[0];
  let stopOpening: (() => void) | null = null;
  let stopDrill: (() => void) | null = null;
  let chart = buildChart(song);
  let next = 0; // index of first note not yet judged
  let score = 0, combo = 0, maxCombo = 0, perfect = 0, good = 0, miss = 0;
  let running = false;

  const { card, close } = modal('jazz', () => {
    running = false;
    cancelAnimationFrame(raf);
    document.removeEventListener('keydown', onKey);
    window.removeEventListener('resize', onResize);
    band?.close();
    band = null;
    stopOpening?.();
    stopDrill?.();
    onDone();
  }, { inPlay: () => running || stopOpening !== null || stopDrill !== null });
  card.classList.add('jazz-card');
  /** Every screen but a performance sits in the usual card; songs take the whole screen. */
  const show = (...nodes: Node[]) => {
    card.classList.remove('jz-playing');
    card.parentElement?.classList.remove('jz-playing');
    card.replaceChildren(...nodes);
  };

  /** "Notes feel off?" Shift judging by 20 ms steps. The measured audio delay is already applied. */
  const timingRow = () => {
    const value = el('b', { className: 'jz-timing-val' });
    const paint = () => {
      const ms = save.settings.rhythmOffset ?? 0;
      value.textContent = ms === 0 ? 'On time' : ms > 0 ? `+${ms} ms` : `${ms} ms`;
    };
    const nudge = (d: number) => {
      save.settings.rhythmOffset = Math.max(-200, Math.min(200, (save.settings.rhythmOffset ?? 0) + d));
      persist();
      paint();
    };
    paint();
    return el('div', { className: 'jz-timing' }, [
      el('span', { text: '🎧 Notes feel off?' }),
      el('button', { text: 'I hit early', attrs: { 'aria-label': 'I hit early: move the timing earlier' }, onClick: () => nudge(-20) }),
      value,
      el('button', { text: 'I hit late', attrs: { 'aria-label': 'I hit late: move the timing later' }, onClick: () => nudge(20) }),
    ]);
  };

  let sunset = false;
  let rehearsal = false;
  const intro = () => {
    sunset = rehearsal = false;
    if (bedtime()) { close(); return; }
    show(
      el('div', { className: 'jz-brief' }, [
        el('img', { className: 'jz-pg', attrs: { src: 'sprites/portrait_piano_guy.png', alt: 'Piano Guy' } }),
        el('div', {}, [
          el('h2', { text: 'Jazz Hands 🎹' }),
          el('p', { html: '<b>Piano Guy:</b> "Everybody asks for Clair de Lune. You know what nobody asks for? <i>Swing.</i> Sit. I\'ll play stride, you take the melody. Everybody knows this one."' }),
        ]),
      ]),
      el('p', { text: '🎶 Tap a lane as the note hits gold. Keep a streak for tips.' }),
      ...(save.flags.sunsetSet ? [el('button', { className: 'primary', text: '🌇 Sunset encore · mirrored Ritz', onClick: () => { song = SONGS[1]; sunset = true; start(); } })] : [el('small', { text: 'Earn A or better on two songs for the sunset encore.' })]),
      el('div', { className: 'jz-songs' }, SONGS.map((sg) => {
        const best = save.piano.songs?.[sg.id];
        const locked = sg.id === 'rhapsody' && !rhapsodyUnlocked();
        return el('button', { className: `jz-song lvl-${sg.level.toLowerCase()}${locked ? ' locked' : ''}`, onClick: () => { song = sg; if (sg.id === 'rhapsody') (locked ? rhapsodyLocked() : rhapsodyModes()); else start(); } }, [
          el('span', { className: 'jz-lvl', text: locked ? '🔒 Locked' : sg.level }),
          el('b', { text: sg.title }),
          el('small', { text: sg.credit }),
          el('span', { className: 'jz-blurb', text: locked ? 'Piano Guy has concerns about you and Gershwin.' : sg.blurb }),
          el('span', { className: 'jz-best', text: locked ? '🎓 Prereq: Piano 101' : best ? `Best: ${best}` : 'Not played yet' }),
        ]);
      })),
      timingRow(),
      el('p', { className: 'fine', text: `🎹 ${minutes.piano} min per performance · Sound on!` }),
      el('div', { className: 'btn-row' }, [
        el('button', { text: 'Maybe later', onClick: close }),
      ]),
    );
  };

  /** Rhapsody is locked until the side quest is done: Piano 101, then practice. */
  const rhapsodyLocked = () => {
    const step = questStep();
    const pg = (html: string) => el('p', { html: `<b>Piano Guy:</b> ${html}` });
    const back = el('button', { text: 'Back', onClick: intro });
    const head = el('div', { className: 'jz-brief' }, [
      el('img', { className: 'jz-pg', attrs: { src: 'sprites/portrait_piano_guy.png', alt: 'Piano Guy' } }),
      el('h2', { text: 'Rhapsody in Blue 🔒' }),
    ]);
    const steps = el('ol', { className: 'quest-steps' }, [
      el('li', { className: save.piano.prereq?.classDone ? 'done' : 'cur', html: '🎓 Take <b>Piano 101</b> at Steinhardt (Pless Hall, east side of the park)' }),
      el('li', { className: save.piano.prereq?.practiceDone ? 'done' : save.piano.prereq?.classDone ? 'cur' : '', html: '🎼 Practice the opening line here, at your own pace' }),
      el('li', { html: '🎆 Play Gershwin with Piano Guy' }),
    ]);
    // Testers: skip the side quest with a code.
    const codeRow = () => {
      const wrap = el('div', { className: 'tester-code' });
      const open = el('button', { className: 'link', text: '🔑 Have a tester code?', onClick: () => {
        const input = el('input', { attrs: { type: 'text', inputmode: 'numeric', maxlength: '8', placeholder: 'Code', 'aria-label': 'Tester code', autocomplete: 'off' } }) as HTMLInputElement;
        const msg = el('small', { text: '' });
        const tryCode = () => {
          if (input.value.trim() === TESTER_CODE) { unlockRhapsody(); rhapsodyModes(); return; }
          msg.textContent = 'Nope. Piano Guy squints at you.';
          input.select();
        };
        input.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') tryCode(); });
        wrap.replaceChildren(input, el('button', { text: 'Unlock', onClick: tryCode }), msg);
        input.focus();
      } });
      wrap.append(open);
      return wrap;
    };
    if (step === 'not-started') {
      show(head,
        pg('"Whoa, whoa, whoa. <i>Rhapsody in Blue?</i> You? Gershwin wrote that in three weeks. It took you three weeks to return a library book."'),
        pg('"That piece has a prereq, my friend. Go take <b>Piano 101</b> at Steinhardt. Learn where C lives. Then come back and practice. <i>Then</i> we talk."'),
        el('p', { className: 'fine', text: '📌 New side quest: Prereq: Piano 101. Added to your phone’s Reminders.' }),
        steps,
        el('div', { className: 'btn-row' }, [
          el('button', { className: 'primary', text: 'Fine. Where’s Steinhardt?', onClick: () => { startQuest(); rhapsodyLocked(); } }),
          back,
        ]),
        codeRow(),
      );
      return;
    }
    if (step === 'class') {
      show(head,
        pg(pick([
          '"Pless Hall. East side of the park, past Silver. Piano 101. Go. I’ll be here. I’m always here."',
          '"Did you take the class? No? I can tell. You’re holding the bench like it owes you money."',
          '"Steinhardt first. I’m not letting you Gershwin without a license."',
        ])),
        steps,
        el('div', { className: 'btn-row' }, [el('button', { className: 'primary', attrs: { disabled: '' }, text: '🎼 Practice (take Piano 101 first)' }), back]),
        codeRow(),
      );
      return;
    }
    if (step === 'return') { unlockRhapsody(); rhapsodyModes(); return; }
    // step === 'practice'
    show(head,
      pg('"Ivory sent you? Ha. She still makes everyone do E♭ F G A B♭, huh. Okay. That’s the start of it. Let’s learn the whole line, one note at a time. No band, no pressure. Well, some pressure. Tourists are watching."'),
      steps,
      el('div', { className: 'btn-row' }, [el('button', { className: 'primary', text: `🎼 Practice the opening · ${minutes.piano} min`, onClick: practice }), back]),
      codeRow(),
    );
  };

  /** The practice room: the whole Big Opening line, part by part, at your own pace. */
  const practice = () => {
    const host = el('div', { className: 'drill' });
    show(el('h2', { text: '🎼 Practice: The Big Opening' }), host);
    const part = (p: number) => LINE.map((m, i) => [m, i] as const).filter(([, i]) => PART_OF[i] === p).map(([m]) => m);
    const say = [
      '"The run. You know this one, Ivory taught you. E♭ F G A, up to B♭."',
      '"The wobble. A♭, G♭, back and forth, like the subway platform at rush hour."',
      '"The fall, then a little bounce back up. F E♭ D D♭, then D E♭ E F."',
      '"The drop. All the way down to low F. Hold Shift for the low keys."',
    ];
    stopDrill = runDrill(host, {
      speaker: 'Piano Guy',
      oops: ['That’s jazz. Not the right jazz, but jazz.', 'Gershwin felt that one. In his grave.', 'Closer! No. Farther. Hm.'],
      steps: [0, 1, 2, 3].map((p) => ({ say: say[p], notes: part(p), tags: part(p).map(() => PARTS[p]) })),
      onDone: () => {
        stopDrill?.(); stopDrill = null;
        finishActivity('piano');
        finishPractice();
        unlockRhapsody();
        show(
          el('div', { className: 'jz-brief' }, [
            el('img', { className: 'jz-pg', attrs: { src: 'sprites/portrait_piano_guy.png', alt: 'Piano Guy' } }),
            el('div', {}, [
              el('h2', { text: '🎆 Rhapsody unlocked' }),
              el('p', { html: '<b>Piano Guy:</b> "Look at you. Steinhardt-certified. Okay, maestro, the bench is yours. And the real thing? That’s Gershwin himself on the record, 1924. Try to keep up."' }),
            ]),
          ]),
          el('p', { className: 'fine', text: '✅ Side quest complete: Prereq: Piano 101' }),
          el('div', { className: 'btn-row' }, [
            el('button', { className: 'primary', attrs: bedtime() ? { disabled: '' } : undefined, text: 'Play Rhapsody in Blue ▶', onClick: rhapsodyModes }),
            el('button', { text: 'Back to the setlist', onClick: intro }),
          ]),
        );
      },
    });
  };

  /** Rhapsody has two ways to play it. */
  const rhapsodyModes = () => {
    const best = save.piano.songs ?? {};
    show(
      el('h2', { text: 'Rhapsody in Blue 🎆' }),
      el('p', { html: '<b>Piano Guy:</b> "Gershwin, 1924. The most New York piece of music ever written. How do you want to play it?"' }),
      el('div', { className: 'jz-songs two' }, [
        el('button', { className: 'jz-song lvl-hard', onClick: start }, [
          el('span', { className: 'jz-lvl', text: 'Lanes' }),
          el('b', { text: '🌙 The Slow Theme' }),
          el('span', { className: 'jz-blurb', text: 'The big romantic melody, on the real 1924 record. Falling notes, Whiteman’s orchestra swells.' }),
          el('span', { className: 'jz-best', text: best.rhapsody ? `Best: ${best.rhapsody}` : 'Not played yet' }),
        ]),
        el('button', { className: 'jz-song lvl-hard', onClick: () => { stopOpening = openBigOpening(card, () => { stopOpening = null; intro(); }); } }, [
          el('span', { className: 'jz-lvl', text: 'Combo' }),
          el('b', { text: '🎆 The Big Opening' }),
          el('span', { className: 'jz-blurb', text: 'Learn the famous opening line on a real piano layout: the run, the wobble, the fall.' }),
          el('span', { className: 'jz-best', text: best.opening ? `Best: ${best.opening}` : 'Not played yet' }),
        ]),
      ]),
      el('div', { className: 'btn-row' }, [el('button', { text: 'Back', onClick: intro })]),
    );
  };

  // stage
  const canvas = el('canvas', { className: 'jz-canvas' });
  const scoreEl = el('div', { className: 'jz-score' });
  const comboEl = el('div', { className: 'jz-combo' });
  const judgeEl = el('div', { className: 'jz-judge' });
  const crowdEl = el('div', { className: 'jz-crowd' });
  let ctx2d: CanvasRenderingContext2D;
  const laneFlash = [0, 0, 0, 0];
  const pops: { lane: number; t: number; kind: string }[] = [];

  const start = () => {
    const trouble = Math.max(0, Math.min(chart.notes.length - 10, chart.notes.findIndex(n => n.hit === 'miss') - 2));
    chart = buildChart(song);
    if (sunset) chart.notes.forEach(n => n.lane = 3 - n.lane);
    if (rehearsal) {
      const notes = chart.notes.slice(trouble, trouble + 10);
      const offset = notes[0].t;
      notes.forEach(n => n.t = 2 + (n.t - offset) * 1.35);
      chart = { notes, length: notes[notes.length - 1].t + 1 };
    }
    judgeEl.className = 'jz-judge';
    pops.length = 0;
    next = 0; score = combo = maxCombo = perfect = good = miss = 0;
    const lanes = el('div', { className: 'jz-lanes' }, KEYS.map((_k, i) => {
      const b = el('button', { className: 'jz-lane-btn', attrs: { 'aria-label': `Lane ${i + 1}` } });
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); press(i); });
      return b;
    }));
    show(
      el('div', { className: 'jz-top' }, [scoreEl, crowdEl, comboEl]),
      el('div', { className: 'jz-stage' + (sunset ? ' encore' : '') }, [
        el('div', { className: 'bandstand', html: '<img src="sprites/npc_piano_guy.png" alt=""><span>🎩</span>' }),
        canvas, judgeEl, lanes,
      ]),
    );
    card.classList.add('jz-playing');
    card.parentElement?.classList.add('jz-playing');
    fitCanvas();
    band?.close();
    band = new Band();
    if (song.recording && !rehearsal) {
      const b = band, rec = song.recording;
      judgeEl.textContent = '📻 Dropping the needle...';
      judgeEl.className = 'jz-judge show';
      fetch(rec.url)
        .then((r) => { if (!r.ok) throw new Error(`recording: ${r.status}`); return r.arrayBuffer(); })
        .then((raw) => b.ctx.decodeAudioData(raw))
        .then((buf) => {
          if (band !== b) return; // closed while loading
          judgeEl.className = 'jz-judge';
          const src = b.ctx.createBufferSource();
          src.buffer = buf;
          src.playbackRate.value = recRate(song);
          src.connect(b.ctx.destination);
          t0 = b.ctx.currentTime + 0.3;
          src.start(t0);
          running = true;
          raf = requestAnimationFrame(frame);
        })
        .catch((e) => { console.warn(e); judgeEl.textContent = '📻 Couldn’t load the record. Try again.'; });
      return;
    }
    t0 = band.ctx.currentTime + 0.25;
    if (!rehearsal) band.scheduleBacking(song, t0);
    running = true;
    raf = requestAnimationFrame(frame);
  };

  /** Seconds between scheduling a sound and hearing it: the output delay the browser reports
   *  (large on Bluetooth headphones), plus the player's own nudge. */
  const heardLag = () => {
    const ctx = band?.ctx;
    const device = ctx ? (ctx.outputLatency || 0) + (ctx.baseLatency || 0) : 0;
    return device + (save.settings.rhythmOffset ?? 0) / 1000;
  };
  /** Song time as the player hears it. Notes are drawn and judged against this. */
  const songTime = () => (band ? band.ctx.currentTime - t0 - heardLag() : 0);

  const fitCanvas = () => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const r = canvas.getBoundingClientRect();
    canvas.width = Math.max(1, Math.round(r.width * dpr));
    canvas.height = Math.max(1, Math.round(r.height * dpr));
    ctx2d = canvas.getContext('2d')!;
    ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  const onResize = () => { if (card.classList.contains('jz-playing')) fitCanvas(); };
  window.addEventListener('resize', onResize);

  const judge = (kind: 'perfect' | 'good' | 'miss', lane: number) => {
    if (kind === 'miss') { miss += 1; combo = 0; }
    else {
      combo += 1;
      maxCombo = Math.max(maxCombo, combo);
      if (kind === 'perfect') perfect += 1; else good += 1;
      score += (kind === 'perfect' ? 100 : 50) * (1 + Math.min(combo, 20) / 20);
    }
    judgeEl.textContent = kind === 'perfect' ? 'Perfect!' : kind === 'good' ? 'Nice' : 'Miss';
    if (combo && combo % 5 === 0) {
      const tip = el('span', { className: 'jz-tip', text: '🪙' });
      card.querySelector('.bandstand')?.append(tip);
      tip.onanimationend = () => tip.remove();
    }
    judgeEl.className = 'jz-judge';
    void judgeEl.offsetWidth; // restart the pop animation
    judgeEl.className = `jz-judge show ${kind}`;
    pops.push({ lane, t: performance.now(), kind });
  };

  const press = (lane: number) => {
    if (!running || !band) return;
    laneFlash[lane] = performance.now();
    const now = songTime();
    // closest unjudged note in this lane within the window
    let best: Note | null = null;
    for (let i = next; i < chart.notes.length; i++) {
      const n = chart.notes[i];
      if (n.t - now > GOOD) break;
      if (n.hit || n.lane !== lane) continue;
      if (!best || Math.abs(n.t - now) < Math.abs(best.t - now)) best = n;
    }
    if (!best || Math.abs(best.t - now) > GOOD) { band.thud(band.ctx.currentTime); combo = 0; return; }
    const err = Math.abs(best.t - now);
    best.hit = err <= PERFECT ? 'perfect' : 'good';
    band.piano(best.midi, band.ctx.currentTime, 0.5, Math.max(song.recording ? 0.35 : 0.09, best.dur * BEAT));
    judge(best.hit, lane);
    if (best.hit === 'good') judgeEl.textContent = now < best.t ? 'Early' : 'Late';
  };

  const frame = () => {
    if (!running) return;
    const now = songTime();
    // auto-miss notes that passed the window
    while (next < chart.notes.length && (chart.notes[next].hit || chart.notes[next].t < now - GOOD)) {
      const n = chart.notes[next];
      if (!n.hit) { n.hit = 'miss'; judge('miss', n.lane); }
      next += 1;
    }
    draw(now);
    const total = chart.notes.length;
    scoreEl.textContent = `🎵 ${Math.round(score)}`;
    comboEl.textContent = combo >= 3 ? `🔥 ${combo}` : '';
    const audience = Math.min(5, Math.floor(combo / 3));
    if (crowdEl.childElementCount !== audience) {
      crowdEl.replaceChildren(...['maya','ari','brayden','dan','sami'].slice(0,audience).map(id =>
        el('img', { attrs: { src: 'sprites/portrait_' + id + '.png', alt: '' } })));
    }
    if (now > chart.length) { finish(total); return; }
    raf = requestAnimationFrame(frame);
  };

  const draw = (now: number) => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const lw = w / 4;
    // The hit line sits near the bottom of the screen, like a rhythm-game highway.
    const hitY = h - Math.max(58, Math.min(110, h * 0.12));
    // Lanes narrow toward the top: depth 0 at the far end, 1 at the hit line.
    const TOP = 0.42;
    const sc = (y: number) => TOP + (1 - TOP) * Math.max(0, Math.min(1.2, y / hitY));
    const lx = (lane: number, y: number) => w / 2 + ((lane + 0.5) * lw - w / 2) * sc(y);
    const c = ctx2d;
    c.clearRect(0, 0, w, h);
    // highway
    for (let i = 0; i < 4; i++) {
      const fl = Math.max(0, 1 - (performance.now() - laneFlash[i]) / 160);
      const x0t = w / 2 + (i * lw - w / 2) * TOP, x1t = w / 2 + ((i + 1) * lw - w / 2) * TOP;
      const x0b = w / 2 + (i * lw - w / 2) * sc(h), x1b = w / 2 + ((i + 1) * lw - w / 2) * sc(h);
      c.beginPath();
      c.moveTo(x0t, 0); c.lineTo(x1t, 0); c.lineTo(x1b, h); c.lineTo(x0b, h); c.closePath();
      c.fillStyle = i % 2 ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.09)';
      c.fill();
      if (fl > 0) { c.fillStyle = `rgba(185,142,224,${0.4 * fl})`; c.fill(); }
    }
    // beat lines (swing grid feel)
    const beatNow = now / BEAT;
    for (let b = Math.floor(beatNow) - 1; !song.recording && b < beatNow + FALL / BEAT + 1; b++) {
      const y = hitY - ((b * BEAT - now) / FALL) * hitY;
      if (y < 0 || y > h) continue;
      const half = (w / 2) * sc(y);
      c.fillStyle = b % 4 === 0 ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.07)';
      c.fillRect(w / 2 - half, y, half * 2, b % 4 === 0 ? 2 : 1);
    }
    // hit line and a target pad per lane
    c.fillStyle = '#ffd166';
    c.fillRect(0, hitY - 2, w, 4);
    const colors = ['#8ecae6', '#b98ee0', '#f4a3c4', '#ffd166'];
    const pad = Math.min(lw * 0.36, 34);
    for (let i = 0; i < 4; i++) {
      const x = lx(i, hitY);
      const fl = Math.max(0, 1 - (performance.now() - laneFlash[i]) / 160);
      c.beginPath();
      c.arc(x, hitY, pad * (1 + 0.12 * fl), 0, Math.PI * 2);
      c.fillStyle = fl > 0 ? colors[i] : 'rgba(46,35,70,0.85)';
      c.fill();
      c.lineWidth = 3;
      c.strokeStyle = colors[i];
      c.stroke();
      c.fillStyle = fl > 0 ? '#2e2346' : colors[i];
      c.font = `700 ${Math.round(pad * 0.8)}px Fredoka Variable, system-ui`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(ARROWS[i], x, hitY + 1);
    }
    // notes
    for (let i = Math.max(0, next - 8); i < chart.notes.length; i++) {
      const n = chart.notes[i];
      const dtn = n.t - now;
      if (dtn > FALL) break;
      if (n.hit === 'perfect' || n.hit === 'good') continue;
      const y = hitY - (dtn / FALL) * hitY;
      if (y > h + 20) continue;
      const k = sc(y);
      const x = lx(n.lane, y);
      const nw = lw * 0.72 * k, nh = 24 * k;
      c.globalAlpha = n.hit === 'miss' ? 0.25 : 1;
      c.fillStyle = colors[n.lane];
      roundRect(c, x - nw / 2, y - nh / 2, nw, nh, 10 * k);
      c.fillStyle = 'rgba(0,0,0,0.25)';
      roundRect(c, x - nw / 2, y + nh / 2 - 6 * k, nw, 6 * k, 3 * k);
      c.fillStyle = '#2e2346';
      c.font = `700 ${Math.round(17 * k)}px Fredoka Variable, system-ui`;
      c.fillText(ARROWS[n.lane], x, y);
      c.globalAlpha = 1;
    }
    c.textBaseline = 'alphabetic';
    // hit pops
    for (let i = pops.length - 1; i >= 0; i--) {
      const p = pops[i];
      const age = (performance.now() - p.t) / 300;
      if (age > 1) { pops.splice(i, 1); continue; }
      if (p.kind === 'miss') continue;
      c.strokeStyle = p.kind === 'perfect' ? `rgba(255,209,102,${1 - age})` : `rgba(255,255,255,${1 - age})`;
      c.lineWidth = 3;
      c.beginPath();
      c.arc(lx(p.lane, hitY), hitY, pad + age * 26, 0, Math.PI * 2);
      c.stroke();
    }
  };

  const finish = (total: number) => {
    running = false;
    const acc = (perfect + good * 0.6) / total;
    const grade = acc > 0.92 ? 'S' : acc > 0.8 ? 'A' : acc > 0.62 ? 'B' : acc > 0.4 ? 'C' : 'D';
    if (rehearsal) {
      rehearsal = false;
      band?.close(); band = null;
      show(el('h2', { text: `Practice · ${perfect + good}/${total} notes` }),
        el('button', { text: 'Play full song', onClick: start }), el('button', { text: 'Setlist', onClick: intro }));
      return;
    }
    if (acc > 0.8 && !sunset) save.flags['mastered-' + song.id] = true;
    if (SONGS.filter(s => save.flags['mastered-' + s.id]).length >= 2) save.flags.sunsetSet = true;
    const tips = Math.round(acc * acc * 16 + Math.min(maxCombo, 40) / 8);
    finishActivity('piano');
    addMoney(tips);
    save.piano.runs += 1;
    save.piano.bestScore = Math.max(save.piano.bestScore, Math.round(score));
    save.piano.songs = { ...save.piano.songs, [song.id]: Math.max(save.piano.songs?.[song.id] ?? 0, Math.round(score)) };
    if (grade === 'S' || grade === 'A') bumpFriend('piano');
    persist();
    const line = {
      S: 'Okay. OKAY. You\'re taking my Tuesday slot.',
      A: 'That swung, my friend. The pigeons were dancing.',
      B: 'Solid! A few clams, but jazz is about recovering.',
      C: 'You played the notes. Next time, play the spaces between them.',
      D: 'That was... avant-garde. Very Ornette. The tourists liked it?',
    }[grade];
    show(
      el('div', { className: 'jz-brief' }, [
        el('img', { className: 'jz-pg', attrs: { src: 'sprites/portrait_piano_guy.png', alt: 'Piano Guy' } }),
        el('div', {}, [el('h2', { html: `Grade <span class="jz-grade g-${grade}">${grade}</span>` }), el('p', { html: `<b>Piano Guy:</b> "${line}"` })]),
      ]),
      el('div', { className: 'lr-stats' }, [
        stat('Crowd tips', `$${tips}`), stat('Score', String(Math.round(score))), stat('Swing!', String(perfect)), stat('Nice', String(good)), stat('Clams', String(miss)), stat('Best streak', String(maxCombo)),
      ]),
      el('p', { className: 'fine', text: `${song.title} · best score: ${save.piano.songs?.[song.id] ?? 0}` }),
      el('div', { className: 'btn-row' }, [
        el('button', { className: 'primary', attrs: bedtime() ? { disabled: '' } : undefined, text: 'Play it again', onClick: start }),
        el('button', { attrs: bedtime() ? { disabled: '' } : undefined, text: 'Practice 10 notes · free', onClick: () => { rehearsal = true; start(); } }),
        el('button', { text: 'Pick another song', onClick: intro }),
        el('button', { text: 'Back to the park', onClick: close }),
      ]),
    );
  };

  const stat = (k: string, v: string) => el('div', { className: 'lr-stat' }, [el('b', { text: v }), el('span', { text: k })]);

  const onKey = (e: KeyboardEvent) => {
    if (e.repeat) return;
    const key = e.key.toLowerCase();
    const i = KEYS.includes(key) ? KEYS.indexOf(key) : ALT_KEYS.indexOf(key);
    if (i >= 0 && running) { e.preventDefault(); press(i); }
  };
  document.addEventListener('keydown', onKey);

  intro();
}

function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
}
