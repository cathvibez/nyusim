import { save } from '../game/state';
import { el } from './dom';
import './morning.css';

/** The window opens directly onto the running park, including the Classic fallback. */
export async function morningWindow(open: () => Promise<void>, setWindow: (active: boolean) => void) {
  const reduced = save.settings.reduceFlashing || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const skip = el('button', { text: 'Skip' });
  const room = el('div', { className: 'morning-room', attrs: { role: 'dialog', 'aria-label': 'Morning at Goddard Hall' } }, [
    el('div', { className: 'morning-frame' }, [el('i'), el('i')]),
    el('div', { className: 'morning-light' }),
    el('div', { className: 'morning-caption', text: 'Day 2  ·  Washington Square' }), skip,
  ]);
  document.body.append(room);
  skip.focus();
  const end = new AbortController();
  const finish = () => end.abort();
  skip.onclick = finish;
  window.addEventListener('keydown', e => {
    if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      e.stopImmediatePropagation();
      finish();
    }
  }, { signal: end.signal, capture: true });
  const done = new Promise<void>(resolve => end.signal.addEventListener('abort', () => resolve()));
  let handoff: number | undefined;
  let timeout = window.setTimeout(finish, 15000);
  try {
    setWindow(true);
    await Promise.race([open(), done]);
    if (end.signal.aborted) return;
    room.classList.add(reduced ? 'still' : 'unfold');
    // The warm wash covers the cut back to the north-facing walking camera.
    if (!reduced) handoff = window.setTimeout(() => setWindow(false), 7050);
    room.addEventListener('animationend', e => {
      if (e.target === room) finish();
    }, { signal: end.signal });
    clearTimeout(timeout);
    timeout = window.setTimeout(finish, reduced ? 3000 : 8100);
    await done;
  } finally {
    clearTimeout(timeout);
    clearTimeout(handoff);
    finish();
    setWindow(false);
    room.remove();
  }
}
