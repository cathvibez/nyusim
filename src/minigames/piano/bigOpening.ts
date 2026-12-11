// Jazz Hands mode: "The Big Opening".
// The orchestra plays a short Rhapsody in Blue medley (George Gershwin, 1924, public domain).
// Three times, the famous opening line comes around, and the player plays it on an on-screen
// piano: notes fall onto the exact key to press, with the computer key printed on every piano key.
//   ① the run   F G A -> Bb         ② the wobble Ab Gb Ab Gb Ab Gb
//   ③ the fall  F Eb D Db  D Eb E F  ④ the drop  F D C Bb A Ab Gb -> F (lower octave)
// Between combos the orchestra answers. Misses never stop the music.
import { save, addMoney, persist, bumpFriend } from '../../game/state';
import { el, isTouch } from '../../ui/dom';
import { Band, chord } from './jazzHands';

const BPM = 80;
const BEAT = 60 / BPM;
const FALL = 2.2; // seconds a note takes to fall onto its key
const PERFECT = 0.09, GOOD = 0.21; // forgiving windows

/** Computer-piano layout. Upper octave C5..C6: bottom row = white keys, top row = black keys.
 *  Hold Shift for the same key one octave lower (only the low keys the tune needs, F4..B4). */
const KEYMAP: Record<string, number> = { a: 72, w: 73, s: 74, e: 75, d: 76, f: 77, t: 78, g: 79, y: 80, h: 81, u: 82, j: 83, k: 84 };
const LOWMAP: Record<string, number> = { f: 65, t: 66, g: 67, y: 68, h: 69, u: 70, j: 71 };
const KEY_OF: Record<number, string> = {
  ...Object.fromEntries(Object.entries(KEYMAP).map(([k, v]) => [v, k.toUpperCase()])),
  ...Object.fromEntries(Object.entries(LOWMAP).map(([k, v]) => [v, `⇧${k.toUpperCase()}`])),
};
const PC = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
const NAMES: Record<number, string> = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [65 + i, PC[(65 + i) % 12]]));
const WHITE = [65, 67, 69, 71, 72, 74, 76, 77, 79, 81, 83, 84];
const BLACK: [number, number][] = [[66, 1], [68, 2], [70, 3], [73, 5], [75, 6], [78, 8], [80, 9], [82, 10]]; // [midi, white index it sits before]
const isBlack = (m: number) => BLACK.some(([b]) => b === m);

// ---------------------------------------------------------------- the line (beats relative to the combo start)
const T = 1 / 3;
const LINE: { beat: number; midi: number; dur: number; part: 0 | 1 | 2 | 3 }[] = [
  // the top of the run (right hand's last group in the score): Eb F G A -> Bb
  ...[75, 77, 79, 81].map((midi, i) => ({ beat: 0.5 + i * 0.25, midi, dur: 0.25, part: 0 as const })),
  { beat: 1.5, midi: 82, dur: 2, part: 0 },
  ...[0, 1, 2, 3, 4, 5].map((i) => ({ beat: 3.5 + i * T, midi: i % 2 ? 78 : 80, dur: T, part: 1 as const })),
  // the fall, and the bounce back up
  ...[77, 75, 74, 73, 74, 75, 76, 77].map((midi, i) => ({ beat: 5.5 + i * 0.5, midi, dur: 0.5, part: 2 as const })),
  // the drop, into the lower octave, landing on a long low F
  { beat: 9.5, midi: 77, dur: 0.5, part: 3 }, { beat: 10, midi: 74, dur: 0.5, part: 3 },
  { beat: 10.5, midi: 72, dur: T, part: 3 }, { beat: 10.5 + T, midi: 70, dur: T, part: 3 }, { beat: 10.5 + 2 * T, midi: 69, dur: T, part: 3 },
  { beat: 11.5, midi: 68, dur: 1, part: 3 }, { beat: 12.5, midi: 66, dur: 0.5, part: 3 }, { beat: 13, midi: 65, dur: 3, part: 3 },
];
const PARTS = ['① The run', '② The wobble', '③ The fall', '④ The drop'];
const COMBO_LEN = 16;

/** The show, in beats. Each combo is 16 beats long; the orchestra fills the gaps. */
const COMBO_AT = [6, 30, 54];
const SHOW_BEATS = 78;
const comboHarmony = (c0: number): [number, number, string][] => [
  [c0, 1.5, 'F7'], [c0 + 1.5, 2, 'Bb'], [c0 + 3.5, 2, 'Gb'], [c0 + 5.5, 2, 'Bb7'], [c0 + 7.5, 2, 'C7'],
  [c0 + 9.5, 2, 'Bb'], [c0 + 11.5, 1.5, 'Gb'], [c0 + 13, 3, 'F7'],
];
/** Orchestra chords across the show: [beat, length, chord]. */
const HARMONY: [number, number, string][] = [
  [0, 6, 'F7'],
  ...comboHarmony(COMBO_AT[0]),
  [22, 2, 'Bb'], [24, 2, 'Eb'], [26, 2, 'Gm'], [28, 2, 'F7'], // answer 1
  ...comboHarmony(COMBO_AT[1]),
  [46, 2, 'Gm'], [48, 2, 'Eb'], [50, 2, 'C7'], [52, 2, 'F7'], // answer 2
  ...comboHarmony(COMBO_AT[2]),
  [70, 4, 'Eb'], [74, 4, 'Bb'], // finale
];
/** Orchestra "answers": a clarinet echo of the fall, then the run, in the gaps; a big tune at the end. */
const ANSWERS: { beat: number; midi: number; dur: number }[] = [
  ...[[22, 65], [22.5, 63], [23, 62], [23.5, 61], [24, 62]].map(([b, m]) => ({ beat: b, midi: m, dur: 0.5 })),
  ...[[26, 58], [26.5, 60], [27, 62], [27.5, 63], [28, 65]].map(([b, m]) => ({ beat: b, midi: m, dur: 0.6 })),
  ...[[46, 70], [46.5, 69], [47, 67], [48, 65], [49, 62]].map(([b, m]) => ({ beat: b, midi: m, dur: 0.9 })),
  ...[[50, 64], [51, 67], [52, 70], [52.5, 72], [53, 74]].map(([b, m]) => ({ beat: b, midi: m, dur: 0.6 })),
  ...[[70, 75], [71, 74], [72, 72], [73, 70], [74, 70]].map(([b, m]) => ({ beat: b, midi: m, dur: b === 74 ? 3 : 0.9 })),
];

interface Target { t: number; midi: number; dur: number; part: number; combo: number; res?: 'perfect' | 'good' | 'miss' }

export function openBigOpening(card: HTMLElement, onBack: () => void): () => void {
  let band: Band | null = null;
  let raf = 0;
  let running = false;
  let start = 0; // audio time of beat 0
  let targets: Target[] = [];
  let score = 0, combo = 0, maxCombo = 0;
  const keyEls = new Map<number, HTMLElement>();
  const flashAt = new Map<number, number>();

  const canvas = el('canvas', { className: 'bo-fall' });
  const head = el('div', { className: 'bo-head' });
  const banner = el('div', { className: 'bo-banner' });
  const judgeEl = el('div', { className: 'jz-judge' });
  const guide = el('div', { className: 'bo-guide' });
  const parts = el('div', { className: 'bo-parts' }, PARTS.map((p) => el('span', { text: p })));
  let ctx2d: CanvasRenderingContext2D;
  let pianoEl: HTMLElement;

  const stopAll = () => {
    running = false;
    cancelAnimationFrame(raf);
    document.removeEventListener('keydown', onKey);
    band?.close(); band = null;
  };

  // ------------------------------------------------------------ view
  function piano() {
    const wrap = el('div', { className: 'bo-piano' });
    const label = (midi: number) => `${isTouch() ? '' : `<kbd class="bo-cap${midi < 72 ? ' low' : ''}">${KEY_OF[midi]}</kbd>`}<span class="bo-name">${NAMES[midi]}</span>`;
    WHITE.forEach((midi) => {
      const k = el('button', { className: 'bo-key white', html: label(midi) });
      k.addEventListener('pointerdown', (e) => { e.preventDefault(); press(midi); });
      keyEls.set(midi, k); wrap.append(k);
    });
    BLACK.forEach(([midi, after]) => {
      const k = el('button', { className: 'bo-key black', html: label(midi) });
      const bw = (100 / WHITE.length) * 0.64;
      k.style.width = `${bw}%`;
      k.style.left = `${(after / WHITE.length) * 100 - bw / 2}%`;
      k.addEventListener('pointerdown', (e) => { e.preventDefault(); press(midi); });
      keyEls.set(midi, k); wrap.append(k);
    });
    return wrap;
  }

  /** Key center/width in canvas pixels, read from the DOM so notes land exactly on the key. */
  function keyGeom(midi: number) {
    const k = keyEls.get(midi)!.getBoundingClientRect();
    const c = canvas.getBoundingClientRect();
    return { x: k.left - c.left + k.width / 2, w: k.width };
  }

  // ------------------------------------------------------------ audio
  const clarinet = (midi: number, at: number, dur: number, vel = 0.06) => band?.clarinet(midi, at, dur, vel);

  function scheduleShow() {
    if (!band) return;
    for (let b = 0; b < 4; b++) band.brush(start - (4 - b) * BEAT, b === 3 ? 0.15 : 0.1); // count-in
    for (const [b, len, name] of HARMONY) {
      const c = chord(name);
      const at = start + b * BEAT, d = len * BEAT;
      const finale = b >= COMBO_AT[2];
      for (const n of c.voicing) band.strings(n, at, d, finale ? 0.045 : 0.035);
      band.strings(c.bass + 12, at, d, 0.03);
      band.bass(c.bass, at, d, 0.26);
      if (finale) band.horn(c.voicing[c.voicing.length - 1], at, d, 0.028);
    }
    // opening: low trill and the famous climb, played by the "clarinet"
    for (let i = 0; i < 10; i++) clarinet(i % 2 ? 67 : 65, start + i * 0.12, 0.12, 0.045);
    [65, 67, 69, 70, 72, 74, 75, 77].forEach((m, i) => clarinet(m, start + 2.6 + i * 0.09, 0.1, 0.05));
    for (const a of ANSWERS) clarinet(a.midi, start + a.beat * BEAT, a.dur * BEAT, 0.07);
    // Combo 1: the clarinet plays the line softly with you, as a guide
    for (const n of LINE) clarinet(n.midi - 12, start + (COMBO_AT[0] + n.beat) * BEAT, n.dur * BEAT, 0.035);
    // before every combo, the clarinet plays the bottom of the scale (F3 up to D5) leading into your run
    const scale = [53, 55, 57, 58, 60, 62, 63, 65, 67, 69, 70, 72, 74];
    for (const c0 of COMBO_AT) scale.forEach((m, i) => clarinet(m, start + (c0 + 0.5 - (scale.length - i) * 0.125) * BEAT, 0.125 * BEAT, 0.05));
    // big ending
    const end = start + SHOW_BEATS * BEAT;
    for (const n of chord('Bb').voicing) band.strings(n + 12, end - 4 * BEAT, 4 * BEAT + 2, 0.04);
    band.horn(70, end - 4 * BEAT, 4 * BEAT, 0.035);
  }

  // ------------------------------------------------------------ play
  function begin() {
    stopAll();
    keyEls.clear();
    score = 0; combo = 0; maxCombo = 0;
    card.replaceChildren(
      head,
      el('div', { className: 'bo-stage' }, [canvas, banner, judgeEl, guide]),
      parts,
      pianoEl = piano(),
    );
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const r = canvas.getBoundingClientRect();
    canvas.width = r.width * dpr;
    canvas.height = r.height * dpr;
    ctx2d = canvas.getContext('2d')!;
    ctx2d.scale(dpr, dpr);
    band = new Band();
    const b = band;
    banner.textContent = '🎻 Tuning the orchestra...';
    banner.className = 'bo-banner show calm';
    void b.loadOrchestra().then(() => {
      if (band !== b) return; // closed while loading
      start = b.ctx.currentTime + 0.4 + 4 * BEAT;
      targets = COMBO_AT.flatMap((c0, combo) => LINE.map((n) => ({ t: start + (c0 + n.beat) * BEAT, midi: n.midi, dur: n.dur, part: n.part, combo })));
      scheduleShow();
      document.addEventListener('keydown', onKey);
      running = true;
      raf = requestAnimationFrame(frame);
    });
  }

  function press(midi: number) {
    if (!band || !running) return;
    const now = band.ctx.currentTime;
    flashAt.set(midi, performance.now());
    let best: Target | null = null;
    for (const n of targets) {
      if (n.res || n.midi !== midi) continue;
      if (Math.abs(n.t - now) <= GOOD && (!best || Math.abs(n.t - now) < Math.abs(best.t - now))) best = n;
    }
    if (best) {
      best.res = Math.abs(best.t - now) <= PERFECT ? 'perfect' : 'good';
      combo += 1; maxCombo = Math.max(maxCombo, combo);
      score += (best.res === 'perfect' ? 100 : 60) * (1 + Math.min(combo, 15) / 15);
      band.piano(midi, now, 0.5, Math.max(0.35, best.dur * BEAT));
      judge(best.res === 'perfect' ? 'RHAPSODIC!' : 'nice', best.res);
      checkPart(best);
    } else {
      // a stray key still sounds, quietly, so the piano feels alive; it just doesn't score
      band.piano(midi, now, 0.18, 0.3);
    }
  }

  /** When a part of a combo is finished cleanly, celebrate it. */
  function checkPart(n: Target) {
    const mine = targets.filter((x) => x.combo === n.combo && x.part === n.part);
    if (mine.every((x) => x.res && x.res !== 'miss')) {
      const names = ['RUN!', 'WOBBLE!', 'FALL!', 'DROP!'];
      judge(names[n.part], 'perfect');
      parts.children[n.part]?.classList.add('done');
      const all = targets.filter((x) => x.combo === n.combo);
      if (all.every((x) => x.res && x.res !== 'miss')) {
        banner.textContent = '🎆 RHAPSODY COMBO!';
        banner.className = 'bo-banner show gold';
        band?.horn(70, band.ctx.currentTime, 1.2, 0.04);
      }
    }
  }

  function judge(text: string, kind: string) {
    judgeEl.textContent = text;
    judgeEl.className = 'jz-judge';
    void judgeEl.offsetWidth;
    judgeEl.className = `jz-judge show ${kind}`;
  }

  function frame() {
    if (!running || !band) return;
    const now = band.ctx.currentTime;
    for (const n of targets) {
      if (!n.res && now > n.t + GOOD) { n.res = 'miss'; combo = 0; judge('miss', 'miss'); }
    }
    // phase banner + guide
    const beat = (now - start) / BEAT;
    const ci = COMBO_AT.findIndex((c0) => beat >= c0 - 3 && beat < c0 + COMBO_LEN);
    const inCombo = ci >= 0 && beat >= COMBO_AT[ci] - 0.5;
    if (ci >= 0 && !inCombo) {
      if (!banner.classList.contains('incoming')) {
        banner.textContent = `⚡ COMBO ${ci + 1}/3 INCOMING`;
        banner.className = 'bo-banner show incoming';
        [...parts.children].forEach((p) => p.classList.remove('done'));
      }
    } else if (!inCombo && !banner.classList.contains('gold')) {
      banner.textContent = beat < 0 ? '🎻 The orchestra tunes up...' : beat > SHOW_BEATS - 8 ? '🎆 Finale!' : '🎻 Orchestra';
      banner.className = 'bo-banner show calm';
    } else if (inCombo && banner.classList.contains('incoming')) {
      banner.textContent = `⚡ COMBO ${ci + 1}/3`;
      banner.className = 'bo-banner show live';
    }
    if (!inCombo && banner.classList.contains('gold') && ci < 0) banner.classList.remove('gold');
    pianoEl.classList.toggle('live', ci >= 0);
    parts.classList.toggle('live', ci >= 0);
    // the guide: the next note to play, spelled out
    const next = targets.find((n) => !n.res && n.t > now - GOOD);
    if (next && next.t - now < FALL) {
      guide.innerHTML = isTouch() ? `Next: <b>${NAMES[next.midi]}</b>` : `Next: <kbd>${KEY_OF[next.midi]}</kbd> <b>${NAMES[next.midi]}</b>${next.midi < 72 ? ' <small>(hold Shift)</small>' : ''}`;
      guide.classList.add('show');
      parts.querySelectorAll('span').forEach((s, i) => s.classList.toggle('current', i === next.part));
    } else {
      guide.classList.remove('show');
      parts.querySelectorAll('span').forEach((s) => s.classList.remove('current'));
    }
    // key glow for the next note, and press flashes
    keyEls.forEach((k, midi) => {
      const soon = targets.some((n) => !n.res && n.midi === midi && n.t - now < 0.6 && n.t - now > -GOOD);
      k.classList.toggle('hint', soon);
      const f = flashAt.get(midi);
      k.classList.toggle('down', !!f && performance.now() - f < 140);
    });
    draw(now);
    head.innerHTML = `<b>🎆 The Big Opening</b><span>🎵 ${Math.round(score)}${combo >= 3 ? ` · 🔥 ${combo}` : ''}</span>`;
    if (now > start + (SHOW_BEATS + 3) * BEAT) { finish(); return; }
    raf = requestAnimationFrame(frame);
  }

  function draw(now: number) {
    const c = ctx2d;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    c.clearRect(0, 0, w, h);
    // key columns
    for (const midi of WHITE) {
      const g = keyGeom(midi);
      c.fillStyle = 'rgba(255,255,255,0.04)';
      c.fillRect(g.x - g.w / 2 + 1, 0, g.w - 2, h);
    }
    // falling notes (bar length = how long to hold the note)
    for (const n of targets) {
      const dt = n.t - now;
      if (dt > FALL || (n.res && n.res !== 'miss' && dt < -0.1)) continue;
      if (dt < -0.5) continue;
      const g = keyGeom(n.midi);
      const y = h - (dt / FALL) * h;
      const len = Math.max(16, ((n.dur * BEAT) / FALL) * h * 0.85);
      const black = isBlack(n.midi);
      const colors = ['#8ecae6', '#f4a3c4', '#ffd166', '#95d5b2'];
      c.globalAlpha = n.res === 'miss' ? 0.25 : 1;
      c.fillStyle = colors[n.part];
      const bw = g.w * (black ? 0.8 : 0.66);
      c.beginPath();
      c.roundRect(g.x - bw / 2, y - len, bw, len, 8);
      c.fill();
      if (black) { c.strokeStyle = '#2e2346'; c.lineWidth = 2; c.stroke(); }
      if (!isTouch()) {
        c.fillStyle = '#2e2346';
        c.font = '700 15px Fredoka Variable, system-ui';
        c.textAlign = 'center';
        c.textBaseline = 'bottom';
        c.fillText(KEY_OF[n.midi], g.x, y - 4);
      }
      c.globalAlpha = 1;
    }
    // hit line at the bottom (the top of the keys)
    c.fillStyle = '#ffd166';
    c.fillRect(0, h - 3, w, 3);
  }

  function finish() {
    running = false;
    cancelAnimationFrame(raf);
    const hits = targets.filter((n) => n.res === 'perfect' || n.res === 'good').length;
    const perfectCombos = COMBO_AT.filter((_, ci) => targets.filter((n) => n.combo === ci).every((n) => n.res === 'perfect' || n.res === 'good')).length;
    const acc = hits / targets.length;
    const grade = perfectCombos === 3 ? 'S' : acc > 0.85 ? 'A' : acc > 0.65 ? 'B' : acc > 0.4 ? 'C' : 'D';
    const tips = Math.round(acc * 12 + perfectCombos * 2);
    addMoney(tips);
    save.piano.runs += 1;
    save.piano.songs = { ...save.piano.songs, opening: Math.max(save.piano.songs?.opening ?? 0, Math.round(score)) };
    if (grade === 'S' || grade === 'A') bumpFriend('piano');
    persist();
    const line = {
      S: 'Three for three. Gershwin is smiling. Somewhere a clarinet player just felt a chill.',
      A: 'That was the Rhapsody! A couple of clams, but the crowd didn’t notice.',
      B: 'You’ve got the shape of it. The wobble is the hard part, everybody knows that.',
      C: 'Getting there. Watch the falling notes, they land right on the key.',
      D: 'The orchestra carried you. Next time, you carry the orchestra.',
    }[grade];
    band?.close(); band = null;
    document.removeEventListener('keydown', onKey);
    card.replaceChildren(
      el('div', { className: 'jz-brief' }, [
        el('img', { className: 'jz-pg', attrs: { src: 'sprites/portrait_piano_guy.png', alt: 'Piano Guy' } }),
        el('div', {}, [el('h2', { html: perfectCombos === 3 ? '🎆 RHAPSODY!' : `Grade <span class="jz-grade g-${grade}">${grade}</span>` }), el('p', { html: `<b>Piano Guy:</b> "${line}"` })]),
      ]),
      el('div', { className: 'lr-stats' }, [
        stat('Crowd tips', `$${tips}`), stat('Score', String(Math.round(score))), stat('Notes hit', `${hits}/${targets.length}`),
        stat('Perfect combos', `${perfectCombos}/3`), stat('Best streak', String(maxCombo)),
      ]),
      el('p', { className: 'fine', text: `The Big Opening · best score: ${save.piano.songs?.opening ?? 0}` }),
      el('div', { className: 'btn-row' }, [
        el('button', { className: 'primary', text: 'Play it again', onClick: begin }),
        el('button', { text: 'Pick another song', onClick: () => { stopAll(); onBack(); } }),
      ]),
    );
  }

  const stat = (k: string, v: string) => el('div', { className: 'lr-stat' }, [el('b', { text: v }), el('span', { text: k })]);

  function onKey(e: KeyboardEvent) {
    if (e.repeat || e.metaKey || e.ctrlKey) return;
    const k = e.key.toLowerCase();
    const midi = e.shiftKey ? (LOWMAP[k] ?? KEYMAP[k]) : KEYMAP[k];
    if (midi) { e.preventDefault(); press(midi); }
  }

  function intro() {
    keyEls.clear();
    card.replaceChildren(
      el('h2', { text: '🎆 The Big Opening' }),
      el('p', { html: '<b>Piano Guy:</b> "The orchestra plays Gershwin. Three times, the famous line comes around: <b>the run</b>, <b>the wobble</b>, <b>the fall</b>, <b>the drop</b>. When it lights up, that’s you."' }),
      el('ul', { className: 'lr-rules' }, [
        el('li', { html: isTouch() ? 'Notes fall onto the piano key to tap.' : 'Notes fall onto the piano key to press. Each key shows its keyboard letter: white keys <kbd>A</kbd>–<kbd>K</kbd>, black keys <kbd>W</kbd> <kbd>E</kbd> <kbd>T</kbd> <kbd>Y</kbd> <kbd>U</kbd>. The tune ends low: <b>hold <kbd>Shift</kbd></b> for the keys marked ⇧.' }),
        el('li', { html: 'Watch for <b>⚡ COMBO INCOMING</b>. The first time, a clarinet plays the line with you.' }),
        el('li', { html: 'Long bars mean hold the note a moment. Misses never stop the music.' }),
      ]),
      el('div', { className: 'bo-preview' }, [piano()]),
      el('div', { className: 'btn-row' }, [
        el('button', { className: 'primary', text: 'Start the show ▶', onClick: begin }),
        el('button', { text: 'Back', onClick: () => { stopAll(); onBack(); } }),
      ]),
    );
  }

  intro();
  return stopAll;
}
