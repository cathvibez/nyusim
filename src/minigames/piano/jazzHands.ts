// Mini-game: Jazz Hands at the fountain piano.
// A swing-blues rhythm game: notes fall into 4 lanes, hit them on the line and they play the melody.
// The tune ("Fountain Shuffle") is original; all audio is synthesized with WebAudio.
import { save, addMoney, persist, bumpFriend } from '../../game/state';
import { el, modal, isTouch } from '../../ui/dom';

const BPM = 116;
const BEAT = 60 / BPM;
const SWING = 2 / 3; // offbeat eighths land 2/3 through the beat
const FALL = 1.7; // seconds a note takes to fall to the line
const PERFECT = 0.075, GOOD = 0.15; // hit windows (s)
const LEAD_IN = 4; // beats of count-in
const KEYS = ['d', 'f', 'j', 'k'];

const midiHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
const C4 = 60, F3 = 53, G3 = 55;

interface Note { t: number; midi: number; lane: number; hit?: 'perfect' | 'good' | 'miss' }

/** Riffs are [beat, semitones above the chord root]. "x.5" means the swung offbeat. */
type Riff = [number, number][];
const RIFF_A: Riff = [[0, 7], [1, 10], [1.5, 12], [2.5, 10], [3, 7], [5, 3], [5.5, 5], [6, 7]];
const RIFF_A2: Riff = [[0, 7], [1, 10], [1.5, 12], [2.5, 10], [3, 7], [4.5, 10], [5, 12], [6, 15]];
const TURN: Riff = [[0, 7], [0.5, 5], [1, 3], [1.5, 0], [2, -2], [4, 10], [4.5, 7], [5, 5], [5.5, 3]];
const END: Riff = [[0, 0], [1, 3], [1.5, 5], [2, 7], [3.5, 12]];
// second chorus: busier
const RIFF_B: Riff = [[0, 12], [0.5, 10], [1, 7], [1.5, 6], [2, 5], [2.5, 3], [3, 0], [4, 3], [4.5, 5], [5, 6], [5.5, 7], [6.5, 10]];
const RIFF_B2: Riff = [[0, 15], [0.5, 12], [1, 10], [1.5, 12], [2, 10], [2.5, 7], [3, 10], [4.5, 7], [5, 5], [5.5, 3], [6, 0]];
const TURN_B: Riff = [[0, 7], [0.5, 10], [1, 7], [1.5, 5], [2, 3], [2.5, 0], [3, -2], [4, 10], [4.5, 12], [5, 10], [5.5, 7], [6, 5]];
const END_B: Riff = [[0, 0], [0.5, 3], [1, 5], [1.5, 6], [2, 7], [2.5, 10], [3, 12], [4, 12]];

/** 12-bar blues in C: chord roots per bar. */
const FORM = [C4, C4, C4, C4, F3 + 12, F3 + 12, C4, C4, G3 + 12, F3 + 12, C4, C4];

function buildChart(): { notes: Note[]; length: number } {
  const raw: { beat: number; midi: number }[] = [];
  const put = (barStart: number, root: number, riff: Riff) => {
    for (const [b, semi] of riff) {
      const whole = Math.floor(b), frac = b - whole;
      raw.push({ beat: barStart * 4 + whole + (frac ? SWING : 0), midi: root + semi });
    }
  };
  for (const [chorus, riffs] of [[0, [RIFF_A, RIFF_A2, RIFF_A, TURN, END]], [12, [RIFF_B, RIFF_B2, RIFF_B, TURN_B, END_B]]] as const) {
    const [a, a2, a3, turn, end] = riffs;
    put(chorus + 0, C4, a);
    put(chorus + 2, C4, a2);
    put(chorus + 4, F3 + 12, a3);
    put(chorus + 6, C4, a);
    put(chorus + 8, G3 + 12, turn);
    put(chorus + 10, C4, end);
  }
  const lo = Math.min(...raw.map((r) => r.midi)), hi = Math.max(...raw.map((r) => r.midi));
  const notes = raw.map((r) => ({
    t: (LEAD_IN + r.beat) * BEAT,
    midi: r.midi,
    lane: Math.min(3, Math.floor(((r.midi - lo) / (hi - lo + 1)) * 4)),
  }));
  return { notes, length: (LEAD_IN + 24 * 4 + 2) * BEAT };
}

// ---------------------------------------------------------------- synth
class Band {
  ctx = new AudioContext();
  master = this.ctx.createGain();
  noise: AudioBuffer;
  constructor() {
    this.master.gain.value = 0.55;
    this.master.connect(this.ctx.destination);
    this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.3, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  piano(midi: number, at: number, vel = 0.5, dur = 1.3) {
    const f = midiHz(midi);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(vel, at + 0.006);
    g.gain.exponentialRampToValueAtTime(vel * 0.35, at + 0.18);
    g.gain.exponentialRampToValueAtTime(0.0008, at + dur);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(Math.min(9000, f * 9), at);
    lp.frequency.exponentialRampToValueAtTime(Math.max(400, f * 2), at + dur);
    g.connect(lp).connect(this.master);
    for (const [mult, type, amp] of [[1, 'triangle', 1], [2, 'sine', 0.35], [3, 'sine', 0.12]] as const) {
      const o = this.ctx.createOscillator();
      o.type = type;
      o.frequency.value = f * mult;
      const og = this.ctx.createGain();
      og.gain.value = amp;
      o.connect(og).connect(g);
      o.start(at);
      o.stop(at + dur + 0.05);
    }
  }
  bass(midi: number, at: number) {
    const o = this.ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = midiHz(midi);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(0.5, at + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, at + BEAT * 0.95);
    o.connect(g).connect(this.master);
    o.start(at);
    o.stop(at + BEAT);
  }
  ride(at: number, vel = 0.12) {
    const s = this.ctx.createBufferSource();
    s.buffer = this.noise;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7000;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vel, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + 0.22);
    s.connect(hp).connect(g).connect(this.master);
    s.start(at);
  }
  thud(at: number) {
    const o = this.ctx.createOscillator();
    o.type = 'square';
    o.frequency.setValueAtTime(110, at);
    o.frequency.exponentialRampToValueAtTime(55, at + 0.12);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.08, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + 0.14);
    o.connect(g).connect(this.master);
    o.start(at);
    o.stop(at + 0.15);
  }
  /** Walking bass, swung ride and Charleston comping for the whole tune. */
  scheduleBacking(t0: number) {
    // count-in: four clicks on the ride
    for (let b = 0; b < LEAD_IN; b++) this.ride(t0 + b * BEAT, 0.2);
    const walk = [0, 4, 7, 9]; // root, 3rd, 5th, 6th
    for (let bar = 0; bar < 24; bar++) {
      const root = FORM[bar % 12] - 24;
      const next = FORM[(bar + 1) % 12] - 24;
      const start = t0 + (LEAD_IN + bar * 4) * BEAT;
      for (let b = 0; b < 4; b++) {
        const m = b === 3 ? next - 1 : root + walk[b]; // approach the next chord from below
        this.bass(m, start + b * BEAT);
        this.ride(start + b * BEAT, b % 2 ? 0.13 : 0.09);
        if (b % 2) this.ride(start + (b + SWING) * BEAT, 0.07); // "ding ding-a ding"
      }
      // shell voicings: 3rd + 7th, on 1 and the "and" of 2
      const r = FORM[bar % 12] - 12;
      for (const at of [start, start + (1 + SWING) * BEAT]) {
        this.piano(r + 4, at, 0.09, 0.5);
        this.piano(r + 10, at, 0.09, 0.5);
      }
    }
    // final chord
    const end = t0 + (LEAD_IN + 24 * 4) * BEAT;
    for (const m of [C4 - 12, C4 - 2, C4 + 4, C4 + 9, C4 + 14]) this.piano(m, end, 0.16, 2.5);
    this.bass(C4 - 24, end);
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
          el('p', { html: '<b>Piano Guy:</b> "Everybody asks for Clair de Lune. You know what nobody asks for? <i>Swing.</i> Sit. I\'ll comp, you take the melody."' }),
        ]),
      ]),
      el('ul', { className: 'lr-rules' }, [
        el('li', { html: `Notes fall into 4 lanes. Hit them as they cross the line: ${isTouch() ? '<b>tap the lane</b>' : 'keys <kbd>D</kbd> <kbd>F</kbd> <kbd>J</kbd> <kbd>K</kbd>'}.` }),
        el('li', { html: 'It swings: offbeat notes land a little <b>late</b> (long-short, long-short). Feel it, don\'t count it.' }),
        el('li', { html: 'Two choruses of blues in C. The second one is busier. The crowd tips for streaks.' }),
      ]),
      el('p', { className: 'fine', text: '🔊 Sound on! Original tune, played live by your browser.' }),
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
    const lanes = el('div', { className: 'jz-lanes' }, KEYS.map((k, i) => {
      const b = el('button', { className: 'jz-lane-btn', text: isTouch() ? '' : k.toUpperCase(), attrs: { 'aria-label': `Lane ${i + 1}` } });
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
    band.piano(best.midi, band.ctx.currentTime, 0.42);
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
    const i = KEYS.indexOf(e.key.toLowerCase());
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
