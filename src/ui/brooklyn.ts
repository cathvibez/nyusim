import { PHOTO_SPOTS, hasPhoto, polaroidHtml, takePhoto } from '../content/photos';
import { currentDay, fmtClock, persist, save, session } from '../game/state';
import { el } from './dom';
import './brooklyn.css';

const spot = PHOTO_SPOTS.find(p => p.id === 'dumbo')!;

/** The station stays asleep until the player chooses a return journey. */
export function brooklynArrival(card: HTMLElement, line: string, minutes: number, back: () => void) {
  const still = save.settings.reduceFlashing || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const film = el('video', { attrs: { playsinline: '', muted: '', preload: 'none' } });
  const poster = el('img', { attrs: { src: 'brooklyn/dumbo.jpg', alt: 'The Manhattan Bridge above the brick warehouses of DUMBO' } });
  const view = el('div', { className: 'bk-view' }, [poster, film]);
  if (still) view.style.animation = 'none';
  const title = el('div', { className: 'bk-title' }, [
    el('small', { text: 'BROOKLYN  /  NEW YORK' }),
    el('h2', { text: 'DUMBO' }),
    el('p', { text: 'Between the warehouses, Washington Street frames the Manhattan Bridge.' }),
  ]);
  const credit = el('a', { text: 'Film by the Dronalist · CC BY 3.0', attrs: {
    href: 'brooklyn/credits.txt', target: '_blank', rel: 'noopener',
  } });
  const replay = el('button', { text: 'Play film' });
  const action = el('button', { className: 'bk-action', text: 'Frame photo' });
  const bottom = el('div', { className: 'bk-controls' }, [replay, action]);
  const exit = el('button', { text: 'Return to W 4 St' });
  const top = el('div', { className: 'bk-info' }, [
    el('span', { text: `${line}  ·  +${minutes} min  ·  Day ${currentDay()}` }), exit,
  ]);
  const shell = card.parentElement!;
  shell.classList.add('bk-arrival');
  card.replaceChildren(view, top, title, bottom, credit);
  const videoReady = () => film.readyState >= 2 && !film.error;
  const play = () => {
    if (!film.src) film.src = 'brooklyn/dumbo.mp4';
    void film.play().catch(() => { replay.textContent = 'Play film'; });
  };
  film.muted = true;
  film.onplaying = () => { film.classList.add('playing'); replay.textContent = 'Pause'; };
  film.onpause = () => { replay.textContent = film.ended ? 'Replay' : 'Play film'; };
  film.onerror = () => { film.classList.remove('playing'); replay.hidden = true; };
  replay.onclick = () => film.paused ? play() : film.pause();
  if (!still) play();

  const leaveFilm = () => {
    film.onplaying = film.onpause = film.onerror = null;
    film.pause();
    film.removeAttribute('src');
    film.load();
    shell.classList.remove('bk-arrival');
  };
  exit.onclick = () => { leaveFilm(); back(); };

  const zoom = el('button', { text: '1×', attrs: { 'aria-label': 'Zoom in' } });
  // Both local sources are 16:9. Keep the crop in normalized source
  // coordinates so resizing and changing orientation preserve the composition.
  let scale = 1, x = .5, y = .5;
  const widthRatio = 16 / 9 / (5 / 4);
  const frameAt = (nextX: number, nextY: number) => {
    const w = widthRatio * scale, h = scale;
    x = Math.max(.5 / w, Math.min(1 - .5 / w, nextX));
    y = Math.max(.5 / h, Math.min(1 - .5 / h, nextY));
    for (const source of [poster, film]) {
      source.style.width = w * 100 + '%';
      source.style.height = h * 100 + '%';
      source.style.left = (.5 - x * w) * 100 + '%';
      source.style.top = (.5 - y * h) * 100 + '%';
    }
  };
  let drag: { id: number; u: number; v: number; x: number; y: number } | undefined;
  view.onpointerdown = e => {
    if (!view.classList.contains('bk-camera') || drag) return;
    e.preventDefault();
    view.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, u: e.clientX, v: e.clientY, x, y };
  };
  view.onpointermove = e => {
    if (drag?.id !== e.pointerId) return;
    frameAt(drag.x - (e.clientX - drag.u) / (view.clientWidth * widthRatio * scale),
      drag.y - (e.clientY - drag.v) / (view.clientHeight * scale));
  };
  view.onlostpointercapture = () => { drag = undefined; };
  view.onkeydown = e => {
    if (!e.key.startsWith('Arrow')) return;
    e.preventDefault();
    frameAt(x + (e.key === 'ArrowRight' ? .04 : e.key === 'ArrowLeft' ? -.04 : 0),
      y + (e.key === 'ArrowDown' ? .04 : e.key === 'ArrowUp' ? -.04 : 0));
  };
  zoom.onclick = () => {
    scale = scale === 1 ? 1.5 : 1;
    zoom.textContent = scale + '×';
    zoom.setAttribute('aria-label', scale === 1 ? 'Zoom in' : 'Zoom out');
    frameAt(x, y);
  };

  // Match the visible 5:4 cover crop in the viewfinder. Keep one small JPEG,
  // never the video, in the album. The original postcard covers missing media.
  function capture() {
    const frame = videoReady() ? film : poster;
    const w = frame === film ? film.videoWidth : poster.naturalWidth;
    const h = frame === film ? film.videoHeight : poster.naturalHeight;
    if (!w || !h) return;
    const crop = Math.min(w / 5, h / 4) / scale;
    const canvas = el('canvas');
    canvas.width = 500;
    canvas.height = 400;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(frame, x * w - 2.5 * crop, y * h - 2 * crop, 5 * crop, 4 * crop, 0, 0, 500, 400);
    return canvas.toDataURL('image/jpeg', 0.78);
  }

  function snap() {
    film.pause();
    const photo = capture();
    const day = currentDay(), time = fmtClock(session.clock);
    const preview = el('div', { className: 'polaroid big' }, [
      el('div', { className: 'pol-pic' }, photo ? [el('img', { attrs: { src: photo, alt: spot.title } })] : []),
      el('div', { className: 'pol-cap', text: `DUMBO · Day ${day} · ${time}` }),
    ]);
    if (!photo) preview.querySelector('.pol-pic')!.innerHTML = `<svg viewBox="0 0 200 160">${spot.svg}</svg>`;
    const keep = el('button', { className: 'bk-action', text: hasPhoto('dumbo') ? 'Replace album photo' : 'Keep photo' });
    if (!photo && save.brooklynPhoto) {
      keep.disabled = true;
      keep.textContent = 'Original photo kept';
    }
    const retry = el('button', { text: 'Retake', onClick: () => {
      card.replaceChildren(view, top, bottom, credit);
      if (!still && !film.error) play();
    } });
    card.replaceChildren(top, preview, el('div', { className:'bk-controls' }, [retry, keep]));
    keep.onclick = () => {
      if (photo) save.brooklynPhoto = { day, minute: session.clock, jpeg: photo };
      if (!takePhoto('dumbo')) persist();
      leaveFilm();
      card.replaceChildren(
        el('h2', { text: 'Brooklyn · Day ' + day }),
        el('div', { className: 'polaroid big', html: polaroidHtml(spot) }),
        el('p', { text: 'Find this memory in Phone → Polaroids.' }),
        el('button', { className: 'primary', text: 'Return to W 4 St', onClick: back }),
      );
    };
  }
  action.onclick = () => {
    title.remove();
    view.classList.add('bk-camera');
    view.tabIndex = 0;
    view.setAttribute('aria-label', 'Drag or use arrows to frame the bridge');
    view.append(el('span', { className: 'bk-hint', text: 'Drag to frame' }));
    frameAt(x, y);
    bottom.prepend(zoom);
    action.classList.add('bk-shutter');
    action.textContent = '';
    action.setAttribute('aria-label', 'Take the photo');
    action.onclick = snap;
  };
}
