import { save } from '../game/state';
import { el } from './dom';
import './morning.css';

/** The window opens directly onto the running park, including the Classic fallback. */
export async function morningWindow(open: () => Promise<void>) {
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
  const duration = reduced ? 350 : 8000;
  const timer = window.setTimeout(finish, duration);
  try {
    const done = new Promise<void>(resolve => end.signal.addEventListener('abort', () => resolve()));
    if (!reduced) room.classList.add('unfold');
    void open();
    await done;
  } finally {
    clearTimeout(timer);
    finish();
    room.remove();
  }
}
