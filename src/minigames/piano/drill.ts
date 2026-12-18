// A "wait for me" piano drill: shows the next key, waits until the player presses it, plays it.
// No timing, no failing. Used by Piano 101 (the class) and the Rhapsody practice room.
import { speechCard } from '../../ui/speech';
import type { Speaker } from '../../ui/dialogue';
import { el } from '../../ui/dom';
import { Band } from './jazzHands';
import { NAME, buildPiano, midiFromKey, flashKey } from './keyboard';

export interface DrillStep {
  /** What the teacher says before this step (HTML allowed). */
  say: string;
  notes: number[];
  /** Optional label per note, e.g. the part of the Rhapsody line it belongs to. */
  tags?: string[];
}

export interface DrillOpts {
  speaker: Speaker;
  steps: DrillStep[];
  /** Something to say after a wrong key (picked at random). */
  oops: string[];
  onDone: () => void;
}

/** Renders the drill into `host`. Returns a cleanup function. */
export function runDrill(host: HTMLElement, opts: DrillOpts): () => void {
  const band = new Band();
  let step = 0, idx = 0, misses = 0, done = false;
  const bubble = el('span', { className: 'drill-say' });
  const instruction = speechCard(opts.speaker, bubble);
  instruction.classList.add('drill-say-card');
  const guide = el('div', { className: 'drill-guide' });
  const progress = el('div', { className: 'drill-progress' });
  const { wrap, keys } = buildPiano(press);

  const cur = () => opts.steps[step];
  function render(extra = '') {
    const s = cur();
    bubble.innerHTML = extra || s.say;
    const m = s.notes[idx];
    const tag = s.tags?.[idx];
    guide.innerHTML = `${tag ?? ""} Next · <b>${NAME(m)}</b>`;
    progress.replaceChildren(...s.notes.map((n, i) => el('span', { className: i < idx ? 'ok' : i === idx ? 'cur' : '', text: NAME(n) })));
    keys.forEach((k, km) => k.classList.toggle('hint', km === m));
    host.querySelector('.drill-steps')!.textContent = `Exercise ${step + 1} of ${opts.steps.length}`;
  }

  function press(midi: number) {
    if (done) return;
    flashKey(keys, midi);
    const want = cur().notes[idx];
    if (midi !== want) {
      band.piano(midi, band.ctx.currentTime, 0.15, 0.3);
      misses++;
      if (misses % 3 === 1) render(opts.oops[Math.floor(Math.random() * opts.oops.length)]);
      return;
    }
    band.piano(midi, band.ctx.currentTime, 0.45, 0.6);
    idx++;
    if (idx < cur().notes.length) { render(); return; }
    // exercise finished: a small cadence, then the next one
    step++; idx = 0;
    if (step >= opts.steps.length) {
      done = true;
      keys.forEach((k) => k.classList.remove('hint'));
      opts.onDone();
      return;
    }
    render();
  }

  const onKey = (e: KeyboardEvent) => {
    const m = midiFromKey(e);
    if (m !== null) { e.preventDefault(); press(m); }
  };
  document.addEventListener('keydown', onKey);

  host.replaceChildren(
    el('div', { className: 'drill-row' }, [
      el('div', { className: 'drill-steps' }),
      el('button', { text: '♫ Hear it', onClick: () => {
        if (!done) cur().notes.forEach((m,i) => band.piano(m, band.ctx.currentTime + i * 0.31, 0.4, 0.28));
      } }),
    ]),
    instruction,
    el('div', { className: 'drill-row' }, [guide, progress]),
    wrap,
  );
  render();
  return () => { done = true; document.removeEventListener('keydown', onKey); band.close(); };
}
