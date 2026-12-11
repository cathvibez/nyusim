// Jazz Hands mode: "The Big Opening".
// Plays the real 1924 recording of Rhapsody in Blue (George Gershwin, piano; Paul Whiteman's orchestra).
// Three times, the famous opening line comes around, and the player plays it on an on-screen piano,
// in sync with the record: notes fall onto the exact key, with the computer key printed on every piano key.
// Misses never stop the music.
import { save, addMoney, persist, bumpFriend } from '../../game/state';
import { el, isTouch } from '../../ui/dom';
import { Band } from './jazzHands';

/** The real record: Paul Whiteman's Concert Orchestra with George Gershwin at the piano, Victor, June 10 1924.
 *  Public domain (US sound recording published 1924). Digitized by the Library of Congress National Jukebox.
 *  The disc runs 81 cents sharp, so we play it 81 cents slower: that puts it back in B-flat at A440,
 *  in tune with the on-screen piano. Only the first ~64 s (the opening) ships with the game. */
const RECORDING = 'audio/rhapsody1924.m4a';
const RATE = Math.pow(2, -81 / 1200);
const FALL = 2.2; // seconds a note takes to fall onto its key
const PERFECT = 0.1, GOOD = 0.24; // forgiving: it's a live 1924 performance, full of rubato

/** Computer-piano layout. C5..C6: bottom row = white keys, top row = black keys. Hold Shift: everything an octave lower. */
const KEYMAP: Record<string, number> = { a: 72, w: 73, s: 74, e: 75, d: 76, f: 77, t: 78, g: 79, y: 80, h: 81, u: 82, j: 83, k: 84 };
const LETTER: Record<number, string> = Object.fromEntries(Object.entries(KEYMAP).map(([k, v]) => [v, k.toUpperCase()]));
const KEY_OF = (m: number) => (m >= 72 ? LETTER[m] : `⇧${LETTER[m + 12]}`);
const PC = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
const NAME = (m: number) => PC[m % 12];
const WHITE = [60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79, 81, 83, 84];
const BLACK: [number, number][] = [[61, 1], [63, 2], [66, 4], [68, 5], [70, 6], [73, 8], [75, 9], [78, 11], [80, 12], [82, 13]]; // [midi, white index it sits before]
const isBlack = (m: number) => BLACK.some(([b]) => b === m);

// ---------------------------------------------------------------- the line, from the sheet (bars 1-4)
//   ① the run   Eb F G A -> Bb      ② the wobble Ab Gb Ab Gb Ab Gb
//   ③ the fall  F Eb D Db  D Eb E F  ④ the drop  D C Bb A Ab Gb -> F (low)
const LINE = [75, 77, 79, 81, 82, 80, 78, 80, 78, 80, 78, 77, 75, 74, 73, 74, 75, 76, 77, 74, 72, 70, 69, 68, 66, 65];
const PART_OF = [0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 3];
const PARTS = ['① The run', '② The wobble', '③ The fall', '④ The drop'];
/** Where the line happens in the record (seconds, record time), measured note by note against the sheet:
 *  1) the clarinet, in B-flat  2) Gershwin's piano answers a step lower, in A-flat  3) and again, in G-flat. */
const STATEMENTS: { shift: number; onsets: number[] }[] = [
  { shift: 0, onsets: [7.060, 7.304, 7.513, 7.745, 8.035, 9.185, 9.544, 9.730, 9.951, 10.113, 10.311, 10.496, 10.671, 11.274, 11.541, 11.983, 12.250, 12.517, 12.818, 13.480, 13.840, 13.979, 14.072, 14.212, 14.722, 15.048] },
  { shift: -2, onsets: [39.988, 40.313, 40.417, 40.545, 40.638, 41.799, 42.043, 42.252, 42.426, 42.611, 42.762, 42.971, 43.262, 43.691, 43.923, 44.469, 44.585, 44.887, 45.084, 45.735, 45.978, 46.071, 46.338, 46.420, 46.814, 47.070] },
  { shift: -4, onsets: [52.946, 53.202, 53.550, 53.806, 54.049, 55.326, 55.547, 55.733, 55.895, 56.081, 56.244, 56.429, 56.720, 56.987, 57.254, 57.741, 57.857, 58.055, 58.322, 58.821, 59.111, 59.181, 59.390, 59.518, 59.854, 60.133] },
];
const WHO = ['🎷 The clarinet plays it. Play along!', '🎹 Gershwin answers, one step lower', '🎹 Gershwin again, one more step down'];
const LEAD = 3; // seconds of "incoming" warning

interface Target { t: number; midi: number; dur: number; part: number; combo: number; res?: 'perfect' | 'good' | 'miss' }

export function openBigOpening(card: HTMLElement, onBack: () => void): () => void {
  let band: Band | null = null;
  let src: AudioBufferSourceNode | null = null;
  let raf = 0;
  let running = false;
  let start = 0; // audio time when the record starts
  let showEnd = 0;
  let targets: Target[] = [];
  let windows: { from: number; to: number }[] = [];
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
    try { src?.stop(); } catch { /* already stopped */ }
    src = null;
    band?.close(); band = null;
  };

  /** What the player hears right now (audio clock minus output latency). */
  const heard = () => (band ? band.ctx.currentTime - (band.ctx.outputLatency || band.ctx.baseLatency || 0) : 0);
  /** Record time (s) -> audio clock time. */
  const at = (recT: number) => start + recT / RATE;

  // ------------------------------------------------------------ view
  function piano() {
    const wrap = el('div', { className: 'bo-piano' });
    const label = (midi: number) => `${isTouch() ? '' : `<kbd class="bo-cap${midi < 72 ? ' low' : ''}">${KEY_OF(midi)}</kbd>`}<span class="bo-name">${NAME(midi)}</span>`;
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

  // ------------------------------------------------------------ the record
  let recordBuf: Promise<ArrayBuffer> | null = null;
  const fetchRecord = () => (recordBuf ??= fetch(RECORDING).then((r) => {
    if (!r.ok) throw new Error(`recording: ${r.status}`);
    return r.arrayBuffer();
  }));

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
    head.innerHTML = '<b>🎆 The Big Opening</b><span></span>';
    band = new Band();
    const b = band;
    banner.textContent = '📻 Dropping the needle...';
    banner.className = 'bo-banner show calm';
    fetchRecord()
      .then((raw) => b.ctx.decodeAudioData(raw.slice(0)))
      .then((buf) => {
        if (band !== b) return; // closed while loading
        start = b.ctx.currentTime + 0.3;
        showEnd = at(buf.duration);
        src = b.ctx.createBufferSource();
        src.buffer = buf;
        src.playbackRate.value = RATE;
        const g = b.ctx.createGain();
        g.gain.value = 0.9;
        src.connect(g).connect(b.ctx.destination);
        src.start(start);
        targets = STATEMENTS.flatMap((st, ci) => st.onsets.map((o, i) => {
          const next = st.onsets[i + 1];
          const dur = next !== undefined ? Math.min(1.2, (next - o) / RATE) : 1.2;
          return { t: at(o), midi: LINE[i] + st.shift, dur, part: PART_OF[i], combo: ci };
        }));
        windows = STATEMENTS.map((st) => ({ from: at(st.onsets[0]) - 0.4, to: at(st.onsets[st.onsets.length - 1]) + 1 }));
        document.addEventListener('keydown', onKey);
        running = true;
        raf = requestAnimationFrame(frame);
        if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__bo = { targets, heard, press };
      })
      .catch((e) => {
        console.warn(e);
        if (band !== b) return;
        banner.textContent = '📻 Couldn’t load the record. Check your connection and try again.';
      });
  }

  function press(midi: number) {
    if (!band || !running) return;
    const now = heard();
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
      band.piano(midi, band.ctx.currentTime, 0.3, Math.max(0.3, best.dur));
      judge(best.res === 'perfect' ? 'RHAPSODIC!' : 'nice', best.res);
      checkPart(best);
    } else {
      // a stray key still sounds, quietly, so the piano feels alive; it just doesn't score
      band.piano(midi, band.ctx.currentTime, 0.12, 0.3);
    }
  }

  /** When a part of a combo is finished cleanly, celebrate it. */
  function checkPart(n: Target) {
    const mine = targets.filter((x) => x.combo === n.combo && x.part === n.part);
    if (mine.every((x) => x.res && x.res !== 'miss')) {
      judge(['RUN!', 'WOBBLE!', 'FALL!', 'DROP!'][n.part], 'perfect');
      parts.children[n.part]?.classList.add('done');
      if (targets.filter((x) => x.combo === n.combo).every((x) => x.res && x.res !== 'miss')) {
        banner.textContent = '🎆 RHAPSODY COMBO!';
        banner.className = 'bo-banner show gold';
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
    const now = heard();
    for (const n of targets) {
      if (!n.res && now > n.t + GOOD) { n.res = 'miss'; combo = 0; judge('miss', 'miss'); }
    }
    // phase banner
    const ci = windows.findIndex((w) => now >= w.from - LEAD && now < w.to);
    const inCombo = ci >= 0 && now >= windows[ci].from;
    if (ci >= 0 && !inCombo) {
      if (!banner.classList.contains('incoming')) {
        banner.innerHTML = `⚡ COMBO ${ci + 1}/3 INCOMING <small>${WHO[ci]}</small>`;
        banner.className = 'bo-banner show incoming';
        [...parts.children].forEach((p) => p.classList.remove('done'));
      }
    } else if (inCombo && banner.classList.contains('incoming')) {
      banner.innerHTML = `⚡ COMBO ${ci + 1}/3 <small>${WHO[ci]}</small>`;
      banner.className = 'bo-banner show live';
    } else if (ci < 0 && !banner.classList.contains('calm')) {
      banner.textContent = now > windows[2].to ? '🎆 Take a bow!' : '📻 Gershwin & Whiteman, 1924';
      banner.className = 'bo-banner show calm';
    } else if (ci < 0 && now < (windows[0]?.from ?? 0) - LEAD) {
      banner.textContent = '📻 Gershwin & Whiteman, 1924';
    }
    pianoEl.classList.toggle('live', ci >= 0);
    parts.classList.toggle('live', ci >= 0);
    // the guide: the next note to play, spelled out
    const next = targets.find((n) => !n.res && n.t > now - GOOD);
    if (next && next.t - now < FALL) {
      guide.innerHTML = isTouch() ? `Next: <b>${NAME(next.midi)}</b>` : `Next: <kbd>${KEY_OF(next.midi)}</kbd> <b>${NAME(next.midi)}</b>${next.midi < 72 ? ' <small>(hold Shift)</small>' : ''}`;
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
    const left = Math.max(0, Math.ceil(showEnd - now));
    head.innerHTML = `<b>🎆 The Big Opening</b><span>🎵 ${Math.round(score)}${combo >= 3 ? ` · 🔥 ${combo}` : ''} · ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}</span>`;
    if (now > showEnd + 0.3) { finish(); return; }
    raf = requestAnimationFrame(frame);
  }

  function draw(now: number) {
    const c = ctx2d;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    c.clearRect(0, 0, w, h);
    for (const midi of WHITE) {
      const g = keyGeom(midi);
      c.fillStyle = 'rgba(255,255,255,0.04)';
      c.fillRect(g.x - g.w / 2 + 1, 0, g.w - 2, h);
    }
    // falling notes (bar length = how long the note rings in the record)
    const colors = ['#8ecae6', '#f4a3c4', '#ffd166', '#95d5b2'];
    for (const n of targets) {
      const dt = n.t - now;
      if (dt > FALL || (n.res && n.res !== 'miss' && dt < -0.1) || dt < -0.5) continue;
      const g = keyGeom(n.midi);
      const y = h - (dt / FALL) * h;
      const len = Math.max(14, (n.dur / FALL) * h * 0.85);
      const black = isBlack(n.midi);
      c.globalAlpha = n.res === 'miss' ? 0.25 : 1;
      c.fillStyle = colors[n.part];
      const bw = g.w * (black ? 0.8 : 0.66);
      c.beginPath();
      c.roundRect(g.x - bw / 2, y - len, bw, len, 8);
      c.fill();
      if (black) { c.strokeStyle = '#2e2346'; c.lineWidth = 2; c.stroke(); }
      if (!isTouch()) {
        c.fillStyle = '#2e2346';
        c.font = '700 13px Fredoka Variable, system-ui';
        c.textAlign = 'center';
        c.textBaseline = 'bottom';
        c.fillText(KEY_OF(n.midi), g.x, y - 4);
      }
      c.globalAlpha = 1;
    }
    c.fillStyle = '#ffd166';
    c.fillRect(0, h - 3, w, 3);
  }

  function finish() {
    running = false;
    cancelAnimationFrame(raf);
    const hits = targets.filter((n) => n.res === 'perfect' || n.res === 'good').length;
    const perfectCombos = STATEMENTS.filter((_, ci) => targets.filter((n) => n.combo === ci).every((n) => n.res === 'perfect' || n.res === 'good')).length;
    const acc = hits / targets.length;
    const grade = perfectCombos === 3 ? 'S' : acc > 0.85 ? 'A' : acc > 0.65 ? 'B' : acc > 0.4 ? 'C' : 'D';
    const tips = Math.round(acc * 12 + perfectCombos * 2);
    addMoney(tips);
    save.piano.runs += 1;
    save.piano.songs = { ...save.piano.songs, opening: Math.max(save.piano.songs?.opening ?? 0, Math.round(score)) };
    if (grade === 'S' || grade === 'A') bumpFriend('piano');
    persist();
    const line = {
      S: 'Three for three. You just jammed with George Gershwin. In 1924.',
      A: 'That was the Rhapsody! A couple of clams, but the crowd didn’t notice.',
      B: 'You’ve got the shape of it. Gershwin pushes and pulls the tempo, that’s the hard part.',
      C: 'Getting there. Watch the falling notes, they land right on the key.',
      D: 'Gershwin carried you. Next time, you keep up with Gershwin.',
    }[grade];
    stopAll();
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
    const m = KEYMAP[e.key.toLowerCase()];
    if (m) { e.preventDefault(); press(e.shiftKey ? m - 12 : m); }
  }

  function intro() {
    keyEls.clear();
    card.replaceChildren(
      el('h2', { text: '🎆 The Big Opening' }),
      el('p', { html: '<b>Piano Guy:</b> "This is the real record. June 1924: Gershwin himself at the piano, with Paul Whiteman’s orchestra. Three times the famous line comes around: <b>the run</b>, <b>the wobble</b>, <b>the fall</b>, <b>the drop</b>. When it lights up, you play along."' }),
      el('ul', { className: 'lr-rules' }, [
        el('li', { html: isTouch() ? 'Notes fall onto the piano key to tap.' : 'Notes fall onto the piano key to press. Each key shows its keyboard letter: white keys <kbd>A</kbd>–<kbd>K</kbd>, black keys <kbd>W</kbd> <kbd>E</kbd> <kbd>T</kbd> <kbd>Y</kbd> <kbd>U</kbd>. <b>Hold <kbd>Shift</kbd></b> for the low keys marked ⇧.' }),
        el('li', { html: 'First the clarinet plays it. Then Gershwin answers twice, each time a step lower.' }),
        el('li', { html: 'It’s a live performance from 1924, so the tempo breathes. Follow the falling notes, not a beat. Misses never stop the music.' }),
      ]),
      el('div', { className: 'bo-preview' }, [piano()]),
      el('p', { className: 'fine', text: 'Recording: Paul Whiteman Concert Orchestra with George Gershwin, Victor 55225, 1924. Public domain; digitized by the Library of Congress National Jukebox.' }),
      el('div', { className: 'btn-row' }, [
        el('button', { className: 'primary', text: 'Start the show ▶', onClick: () => { void fetchRecord().catch(() => {}); begin(); } }),
        el('button', { text: 'Back', onClick: () => { stopAll(); onBack(); } }),
      ]),
    );
  }

  intro();
  void fetchRecord().catch(() => {}); // start downloading while the player reads the intro
  return stopAll;
}
