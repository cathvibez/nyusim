// Mini-game: Jazz Hands at the fountain piano.
// A rhythm game: notes fall into 4 lanes, hit them on the line and they play the melody.
// The tune is "When the Saints Go Marching In" (traditional, public domain), arranged
// Dixieland-style: stride backing, swung fills, electric-piano tone. All audio is synthesized.
import { save, addMoney, persist, bumpFriend } from '../../game/state';
import { el, modal, isTouch } from '../../ui/dom';

const BPM = 126;
const BEAT = 60 / BPM;
const SWING = 2 / 3; // offbeat eighths land 2/3 through the beat
const FALL = 1.7; // seconds a note takes to fall to the line
const PERFECT = 0.075, GOOD = 0.15; // hit windows (s)
const LEAD_IN = 4; // beats of count-in
/** Arrow keys, DDR-style (D F J K still work as an alternate layout). */
const KEYS = ['arrowleft', 'arrowdown', 'arrowup', 'arrowright'];
const ALT_KEYS = ['d', 'f', 'j', 'k'];
const ARROWS = ['←', '↓', '↑', '→'];
const CHORUS_BEATS = 64; // 16 bars

const midiHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
const C4 = 60, D4 = 62, E4 = 64, F4 = 65, G4 = 67;

interface Note { t: number; midi: number; lane: number; dur: number; hit?: 'perfect' | 'good' | 'miss' }

/** The melody: [beat, midi, length in beats]. */
const SAINTS: [number, number, number][] = [
  // Oh when the saints
  [1, C4, 1], [2, E4, 1], [3, F4, 1], [4, G4, 4],
  // oh when the saints
  [9, C4, 1], [10, E4, 1], [11, F4, 1], [12, G4, 4],
  // oh when the saints go marching in
  [17, C4, 1], [18, E4, 1], [19, F4, 1], [20, G4, 2], [22, E4, 2], [24, C4, 2], [26, E4, 2], [28, D4, 4],
  // oh how I want to be in that number
  [33, E4, 1], [34, E4, 1], [35, D4, 1], [36, C4, 3], [39, C4, 1], [40, E4, 2], [42, G4, 1], [43, G4, 1], [44, F4, 4],
  // when the saints go marching in
  [49, E4, 1], [50, F4, 1], [51, G4, 1], [52, E4, 2], [54, C4, 2], [56, D4, 2], [58, C4, 4],
];

/** One chord per bar. */
type Chord = 'C' | 'C7' | 'F' | 'G7';
const CHART: Chord[] = ['C', 'C', 'C', 'C', 'C', 'C', 'C', 'G7', 'C', 'C7', 'C', 'F', 'C', 'C', 'G7', 'C'];
const VOICING: Record<Chord, number[]> = { C: [52, 55, 60], C7: [52, 58, 60], F: [53, 57, 60], G7: [53, 55, 59] };
const BASS: Record<Chord, [number, number]> = { C: [36, 43], C7: [36, 43], F: [41, 48], G7: [43, 50] };

const C_MAJOR = [0, 2, 4, 5, 7, 9, 11];
/** Next scale tone up (+1) or down (-1) in C major. */
function step(m: number, dir: 1 | -1) {
  let n = m + dir;
  while (!C_MAJOR.includes(((n % 12) + 12) % 12)) n += dir;
  return n;
}

function buildChart(): { notes: Note[]; length: number } {
  const notes: Note[] = [];
  const add = (list: [number, number, number][], offset: number) => {
    // lanes follow pitch within each chorus, so both choruses use all four lanes
    const lo = Math.min(...list.map((n) => n[1])), hi = Math.max(...list.map((n) => n[1]));
    for (const [b, m, dur] of list) {
      notes.push({ t: (LEAD_IN + offset + b) * BEAT, midi: m, dur, lane: Math.min(3, Math.floor(((m - lo) / (hi - lo + 1)) * 4)) });
    }
  };
  // chorus 1: the plain melody
  add(SAINTS, 0);
  // chorus 2: up an octave, with swung fills in the long notes ("the trumpet takes it")
  const hot: [number, number, number][] = [];
  for (const [b, m, dur] of SAINTS) {
    const up = m + 12;
    if (dur >= 3) {
      hot.push([b, up, 2], [b + 2, step(up, 1), SWING], [b + 2 + SWING, up, 1 - SWING], [b + 3, step(up, -1), 1]);
    } else hot.push([b, up, dur]);
  }
  add(hot, CHORUS_BEATS);
  notes.sort((a, b) => a.t - b.t);
  return { notes, length: (LEAD_IN + CHORUS_BEATS * 2 + 3) * BEAT };
}

// ---------------------------------------------------------------- synth
class Band {
  ctx = new AudioContext();
  master = this.ctx.createGain();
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
    out.gain.exponentialRampToValueAtTime(vel * 0.45, at + 0.25);
    out.gain.exponentialRampToValueAtTime(0.0005, at + dur + 0.4);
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
    // the "tine": a quiet bell partial at the attack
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
  /** Brushes on the snare: a soft filtered-noise swish. */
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
  /** Stride piano: bass note on 1 and 3, chord on 2 and 4; brushes and a light swung ride. */
  scheduleBacking(t0: number) {
    for (let b = 0; b < LEAD_IN; b++) this.brush(t0 + b * BEAT, b === LEAD_IN - 1 ? 0.16 : 0.12); // count-in
    for (let bar = 0; bar < 32; bar++) {
      const chord = CHART[bar % 16];
      const start = t0 + (LEAD_IN + bar * 4) * BEAT;
      const [root, fifth] = BASS[chord];
      this.piano(root, start, 0.3, BEAT * 0.9);
      this.piano(fifth, start + 2 * BEAT, 0.26, BEAT * 0.9);
      for (const beat of [1, 3]) for (const m of VOICING[chord]) this.piano(m, start + beat * BEAT, 0.09, BEAT * 0.55);
      for (let b = 0; b < 4; b++) {
        this.ride(start + b * BEAT, b % 2 ? 0.06 : 0.04);
        if (b % 2) { this.brush(start + b * BEAT, 0.09); this.ride(start + (b + SWING) * BEAT, 0.035); }
      }
    }
    // big ending chord
    const end = t0 + (LEAD_IN + CHORUS_BEATS * 2) * BEAT;
    for (const m of [36, 48, 52, 55, 60, 64, 69]) this.piano(m, end, 0.18, 2.6);
    this.brush(end, 0.2);
  }
  close() { void this.ctx.close(); }
}

// ---------------------------------------------------------------- game
export function openJazzHands(onDone: () => void) {
  let band: Band | null = null;
  let raf = 0;
  let t0 = 0;
  let chart = buildChart();
  let next = 0; // index of first note not yet judged
  let score = 0, combo = 0, maxCombo = 0, perfect = 0, good = 0, miss = 0;
  let running = false;

  const { card, close } = modal('jazz', () => {
    running = false;
    cancelAnimationFrame(raf);
    document.removeEventListener('keydown', onKey);
    band?.close();
    onDone();
  });
  card.classList.add('jazz-card');

  const intro = () => {
    card.replaceChildren(
      el('div', { className: 'jz-brief' }, [
        el('img', { className: 'jz-pg', attrs: { src: 'sprites/portrait_piano_guy.png', alt: 'Piano Guy' } }),
        el('div', {}, [
          el('h2', { text: 'Jazz Hands 🎹' }),
          el('p', { html: '<b>Piano Guy:</b> "Everybody asks for Clair de Lune. You know what nobody asks for? <i>Swing.</i> Sit. I\'ll play stride, you take the melody. Everybody knows this one."' }),
        ]),
      ]),
      el('ul', { className: 'lr-rules' }, [
        el('li', { html: `Notes fall into 4 lanes. Hit them as they cross the line: ${isTouch() ? '<b>tap the lane</b>' : 'the <b>arrow keys</b> <kbd>←</kbd> <kbd>↓</kbd> <kbd>↑</kbd> <kbd>→</kbd>'}.` }),
        el('li', { html: 'It swings: offbeat notes land a little <b>late</b> (long-short, long-short). Feel it, don\'t count it.' }),
        el('li', { html: 'The tune: <b>When the Saints Go Marching In</b>. Chorus two goes up an octave with fills. The crowd tips for streaks.' }),
      ]),
      el('p', { className: 'fine', text: '🔊 Sound on! Played live by your browser.' }),
      el('div', { className: 'btn-row' }, [
        el('button', { className: 'primary', text: 'Count me in ▶', onClick: start }),
        el('button', { text: 'Maybe later', onClick: close }),
      ]),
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
    chart = buildChart();
    next = 0; score = combo = maxCombo = perfect = good = miss = 0;
    const lanes = el('div', { className: 'jz-lanes' }, KEYS.map((_k, i) => {
      const b = el('button', { className: 'jz-lane-btn', text: ARROWS[i], attrs: { 'aria-label': `Lane ${i + 1}` } });
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); press(i); });
      return b;
    }));
    card.replaceChildren(
      el('div', { className: 'jz-top' }, [scoreEl, crowdEl, comboEl]),
      el('div', { className: 'jz-stage' }, [canvas, judgeEl, lanes]),
    );
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const r = canvas.getBoundingClientRect();
    canvas.width = r.width * dpr;
    canvas.height = r.height * dpr;
    ctx2d = canvas.getContext('2d')!;
    ctx2d.scale(dpr, dpr);
    band?.close();
    band = new Band();
    t0 = band.ctx.currentTime + 0.25;
    band.scheduleBacking(t0);
    running = true;
    raf = requestAnimationFrame(frame);
  };

  const songTime = () => (band ? band.ctx.currentTime - t0 : 0);

  const judge = (kind: 'perfect' | 'good' | 'miss', lane: number) => {
    if (kind === 'miss') { miss += 1; combo = 0; }
    else {
      combo += 1;
      maxCombo = Math.max(maxCombo, combo);
      if (kind === 'perfect') perfect += 1; else good += 1;
      score += (kind === 'perfect' ? 100 : 50) * (1 + Math.min(combo, 20) / 20);
    }
    judgeEl.textContent = kind === 'perfect' ? 'SWING!' : kind === 'good' ? 'nice' : 'clam';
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
    band.piano(best.midi, band.ctx.currentTime, 0.5, Math.max(0.35, best.dur * BEAT));
    judge(best.hit, lane);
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
    const vibe = (perfect + good * 0.6) / Math.max(1, perfect + good + miss);
    crowdEl.textContent = perfect + good + miss === 0 ? '👂' : vibe > 0.85 ? '🕺💃🕺👏' : vibe > 0.6 ? '🙂👏🙂' : vibe > 0.35 ? '😐🙂' : '🫠';
    if (now > chart.length) { finish(total); return; }
    raf = requestAnimationFrame(frame);
  };

  const draw = (now: number) => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const lw = w / 4;
    const hitY = h - 70;
    const c = ctx2d;
    c.clearRect(0, 0, w, h);
    // lanes
    for (let i = 0; i < 4; i++) {
      const fl = Math.max(0, 1 - (performance.now() - laneFlash[i]) / 160);
      c.fillStyle = i % 2 ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.07)';
      c.fillRect(i * lw, 0, lw, h);
      if (fl > 0) { c.fillStyle = `rgba(185,142,224,${0.35 * fl})`; c.fillRect(i * lw, 0, lw, h); }
    }
    // beat lines (swing grid feel)
    const beatNow = now / BEAT;
    for (let b = Math.floor(beatNow) - 1; b < beatNow + FALL / BEAT + 1; b++) {
      const y = hitY - ((b * BEAT - now) / FALL) * hitY;
      if (y < 0 || y > h) continue;
      c.fillStyle = b % 4 === 0 ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.07)';
      c.fillRect(0, y, w, b % 4 === 0 ? 2 : 1);
    }
    // hit line
    c.fillStyle = '#ffd166';
    c.fillRect(0, hitY - 2, w, 4);
    // notes
    const colors = ['#8ecae6', '#b98ee0', '#f4a3c4', '#ffd166'];
    for (let i = Math.max(0, next - 8); i < chart.notes.length; i++) {
      const n = chart.notes[i];
      const dtn = n.t - now;
      if (dtn > FALL) break;
      if (n.hit === 'perfect' || n.hit === 'good') continue;
      const y = hitY - (dtn / FALL) * hitY;
      if (y > h + 20) continue;
      const x = n.lane * lw + lw / 2;
      c.globalAlpha = n.hit === 'miss' ? 0.25 : 1;
      c.fillStyle = colors[n.lane];
      roundRect(c, x - lw * 0.36, y - 11, lw * 0.72, 22, 9);
      c.fillStyle = 'rgba(0,0,0,0.25)';
      roundRect(c, x - lw * 0.36, y + 5, lw * 0.72, 6, 3);
      c.fillStyle = '#2e2346';
      c.font = '700 16px Fredoka Variable, system-ui';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(ARROWS[n.lane], x, y);
      c.textBaseline = 'alphabetic';
      c.globalAlpha = 1;
    }
    // hit pops
    for (let i = pops.length - 1; i >= 0; i--) {
      const p = pops[i];
      const age = (performance.now() - p.t) / 300;
      if (age > 1) { pops.splice(i, 1); continue; }
      if (p.kind === 'miss') continue;
      c.strokeStyle = p.kind === 'perfect' ? `rgba(255,209,102,${1 - age})` : `rgba(255,255,255,${1 - age})`;
      c.lineWidth = 3;
      c.beginPath();
      c.arc(p.lane * lw + lw / 2, hitY, 14 + age * 26, 0, Math.PI * 2);
      c.stroke();
    }
  };

  const finish = (total: number) => {
    running = false;
    const acc = (perfect + good * 0.6) / total;
    const grade = acc > 0.92 ? 'S' : acc > 0.8 ? 'A' : acc > 0.62 ? 'B' : acc > 0.4 ? 'C' : 'D';
    const tips = Math.round(acc * acc * 16 + Math.min(maxCombo, 40) / 8);
    addMoney(tips);
    save.piano.runs += 1;
    save.piano.bestScore = Math.max(save.piano.bestScore, Math.round(score));
    if (grade === 'S' || grade === 'A') bumpFriend('piano');
    persist();
    const line = {
      S: 'Okay. OKAY. You\'re taking my Tuesday slot.',
      A: 'That swung, my friend. The pigeons were dancing.',
      B: 'Solid! A few clams, but jazz is about recovering.',
      C: 'You played the notes. Next time, play the spaces between them.',
      D: 'That was... avant-garde. Very Ornette. The tourists liked it?',
    }[grade];
    card.replaceChildren(
      el('div', { className: 'jz-brief' }, [
        el('img', { className: 'jz-pg', attrs: { src: 'sprites/portrait_piano_guy.png', alt: 'Piano Guy' } }),
        el('div', {}, [el('h2', { html: `Grade <span class="jz-grade g-${grade}">${grade}</span>` }), el('p', { html: `<b>Piano Guy:</b> "${line}"` })]),
      ]),
      el('div', { className: 'lr-stats' }, [
        stat('Crowd tips', `$${tips}`), stat('Score', String(Math.round(score))), stat('Swing!', String(perfect)), stat('Nice', String(good)), stat('Clams', String(miss)), stat('Best streak', String(maxCombo)),
      ]),
      el('p', { className: 'fine', text: `Best score: ${save.piano.bestScore}` }),
      el('div', { className: 'btn-row' }, [
        el('button', { className: 'primary', text: 'Another chorus', onClick: start }),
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
