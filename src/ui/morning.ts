import { save } from '../game/state';
import { el } from './dom';
import './morning.css';

/** The clip is framed for the closed sash. Only the roller blind moves. */
export async function morningWindow(open: () => Promise<void>, setWindow: (active: boolean) => void) {
  const reduced = save.settings.reduceFlashing || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const skip = el('button', { className: 'morning-skip', text: 'Skip' });
  const shade = el('button', { className: 'morning-shade', attrs: { 'aria-label': 'Lift shade' } }, [
    el('span', { text: 'Lift shade' }),
  ]);
  const film = el('video', { attrs: {
    muted: '', playsinline: '', poster: 'goddard/morning.jpg', 'aria-label': 'Washington Square comes to life in the morning light',
  } });
  film.muted = true;
  if (!reduced) film.src = 'goddard/morning.mp4';
  const room = el('div', { className: 'morning-room', attrs: { role: 'dialog', 'aria-label': 'Morning at Goddard Hall' } }, [
    el('div', { className: 'morning-frame' }, [
      el('div', { className: 'morning-glass' }, [
        film, el('div', { className: 'morning-sash' }, [el('i')]), shade,
      ]),
    ]),
    el('div', { className: 'morning-caption', text: 'Day 2  ·  Washington Square' }), skip,
  ]);
  document.body.append(room);
  shade.focus({ preventScroll: true });
  const end = new AbortController();
  const finish = () => end.abort();
  const done = new Promise<void>(resolve => end.signal.addEventListener('abort', () => resolve()));
  let raf = 0, timer = 0;
  let started = false, still = false;
  const fallback = () => {
    if (!started || still || end.signal.aborted) return;
    still = true;
    cancelAnimationFrame(raf);
    film.pause();
    film.removeAttribute('src');
    film.load();
    room.classList.add('still');
    clearTimeout(timer);
    timer = window.setTimeout(finish, 3200);
  };
  const sync = () => {
    if (still || end.signal.aborted) return;
    // Leave a strip of the flat illustration between the rising hem and the
    // bottom-up depth reveal baked into the film from 1.55s through 5.7s.
    const t = Math.min(1, film.currentTime / 4.2);
    shade.style.transform = `translateY(${-92 * (1 - (1 - t) ** 1.45)}%)`;
    if (film.currentTime > 7.45) {
      setWindow(false);
      room.classList.add('leaving');
      return;
    }
    raf = requestAnimationFrame(sync);
  };
  const lift = () => {
    if (started) return;
    started = true;
    room.classList.add('lifting');
    shade.disabled = true;
    if (reduced || film.error) return fallback();
    timer = window.setTimeout(fallback, 15000);
    film.onended = finish;
    film.onerror = fallback;
    void film.play().catch(fallback);
    sync();
  };
  let startY = 0;
  shade.onpointerdown = e => {
    startY = e.clientY;
    shade.setPointerCapture(e.pointerId);
  };
  shade.onpointermove = e => {
    if (shade.hasPointerCapture(e.pointerId) && startY - e.clientY > 16) lift();
  };
  shade.onclick = lift;
  skip.onclick = finish;
  window.addEventListener('keydown', e => {
    if (!['Escape', 'Enter', ' ', 'ArrowUp', 'Tab'].includes(e.key)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) return;
    if (e.key === 'Tab') {
      (started || document.activeElement === shade ? skip : shade).focus();
    } else if (e.key === 'Escape' || (document.activeElement === skip && e.key !== 'ArrowUp')) finish();
    else lift();
  }, { signal: end.signal, capture: true });
  try {
    setWindow(true);
    // Warm the walking view while the student decides when to lift the shade.
    void open();
    await done;
  } finally {
    clearTimeout(timer);
    cancelAnimationFrame(raf);
    film.onended = film.onerror = null;
    film.pause();
    film.removeAttribute('src');
    film.load();
    setWindow(false);
    room.remove();
  }
}
