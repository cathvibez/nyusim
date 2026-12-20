import { SPEAKERS } from '../content/speakers';
import { speechCard } from './speech';
import { morningThoughts } from '../content/transitions';
import { save } from '../game/state';
import { el } from './dom';
import './morning.css';

/** The clip is framed for the closed sash. Only the roller blind moves. */
export async function morningWindow(open: () => Promise<void>, setWindow: (active: boolean) => void) {
  const reduced = save.settings.reduceFlashing || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const skip = el('button', { className: 'morning-skip', text: 'Skip' });
  const shade = el('button', { className: 'morning-shade', attrs: { 'aria-label': 'Lift shade', 'aria-describedby': 'wake-thought' } }, [
    el('strong', { text: morningThoughts.wake, attrs: { id: 'wake-thought' } }),
    el('span', { text: 'Lift shade' }),
  ]);
  const film = el('video', { attrs: {
    muted: '', playsinline: '', poster: 'goddard/morning.jpg', 'aria-label': 'Washington Square comes to life in the morning light',
  } });
  film.muted = true;
  if (!reduced) film.src = 'goddard/morning.mp4';
  const line = el('span', { attrs: { id: 'morning-thought' } });
  const cue = el('button', { className: 'dlg-next primary', attrs: { 'aria-describedby': 'morning-thought' } });
  const prompt = el('div', { className: 'dialogue morning-thought' }, [
    speechCard(SPEAKERS.you, line),
    el('div', { className: 'dlg-choices' }, [cue]),
  ]);
  prompt.hidden = true;
  const room = el('div', { className: 'morning-room', attrs: { role: 'dialog', 'aria-label': 'Morning at Goddard Hall' } }, [
    el('div', { className: 'morning-frame' }, [
      el('div', { className: 'morning-glass' }, [
        film, el('div', { className: 'morning-sash' }, [el('i')]), shade,
      ]),
    ]),
    el('div', { className: 'morning-caption', text: 'Day 2  ·  Washington Square' }), prompt, skip,
  ]);
  document.body.append(room);
  shade.focus({ preventScroll: true });
  const end = new AbortController();
  const finish = () => end.abort();
  const done = new Promise<void>(resolve => end.signal.addEventListener('abort', () => resolve()));
  let raf = 0, timer = 0;
  let phase: 'wake' | 'lifting' | 'peek' | 'revealing' | 'outlook' | 'leaving' = 'wake';
  let still = reduced;

  const reflect = (beat: 'peek' | 'outlook') => {
    // Reading time is unlimited. Only active playback has a stall timeout.
    clearTimeout(timer);
    cancelAnimationFrame(raf);
    film.pause();
    phase = beat;
    const label = beat === 'peek' ? 'Keep looking' : 'Get ready';
    line.textContent = morningThoughts[beat];
    cue.textContent = label + ' ▸';
    cue.setAttribute('aria-label', label);
    prompt.classList.toggle('peek', beat === 'peek');
    prompt.hidden = false;
    cue.focus({ preventScroll: true });
  };
  const fallback = () => {
    if (end.signal.aborted || (phase !== 'lifting' && phase !== 'revealing')) return;
    still = true;
    film.onerror = null;
    film.removeAttribute('src');
    film.load();
    room.classList.add('still');
    if (phase === 'lifting') {
      shade.style.transform = 'translateY(-46%)';
      reflect('peek');
    } else {
      shade.style.transform = 'translateY(-92%)';
      reflect('outlook');
    }
  };
  const sync = () => {
    if (end.signal.aborted || (phase !== 'lifting' && phase !== 'revealing')) return;
    const t = Math.min(1, film.currentTime / 4.2);
    shade.style.transform = `translateY(${-92 * (1 - (1 - t) ** 1.45)}%)`;
    // Hold the flat illustration before the upward wipe starts at 1.55s.
    if (phase === 'lifting' && film.currentTime >= 1.4) {
      if (film.currentTime >= 1.55) film.currentTime = 1.4;
      reflect('peek');
      return;
    }
    if (film.currentTime >= 7.75) return reflect('outlook');
    raf = requestAnimationFrame(sync);
  };
  const advance = () => {
    if (phase !== 'wake' && phase !== 'peek' && phase !== 'outlook') return;
    prompt.hidden = true;
    if (phase === 'outlook') {
      phase = 'leaving';
      setWindow(false);
      room.classList.add('leaving');
      if (reduced) finish();
      else timer = window.setTimeout(finish, 500);
      return;
    }
    phase = phase === 'wake' ? 'lifting' : 'revealing';
    room.classList.add('lifting');
    shade.disabled = true;
    if (still || film.error) return fallback();
    timer = window.setTimeout(fallback, 20000);
    film.onended = () => reflect('outlook');
    film.onerror = fallback;
    film.playbackRate = .8;
    void film.play().catch(fallback);
    sync();
  };
  let startY = 0;
  shade.onpointerdown = e => {
    startY = e.clientY;
    shade.setPointerCapture(e.pointerId);
  };
  shade.onpointermove = e => {
    if (shade.hasPointerCapture(e.pointerId) && startY - e.clientY > 16) advance();
  };
  prompt.onclick = shade.onclick = advance;
  skip.onclick = finish;
  window.addEventListener('keydown', e => {
    if (!['Escape', 'Enter', ' ', 'ArrowUp', 'Tab'].includes(e.key)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) return;
    if (e.key === 'Tab') {
      const active = phase === 'wake' ? shade : cue;
      const canAdvance = phase === 'wake' || !prompt.hidden;
      (document.activeElement === skip && canAdvance ? active : skip).focus();
    } else if (e.key === 'Escape' || (document.activeElement === skip && e.key !== 'ArrowUp')) finish();
    else advance();
  }, { signal: end.signal, capture: true });
  try {
    setWindow(true);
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
