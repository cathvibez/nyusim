import { PHOTO_SPOTS, hasPhoto, polaroidHtml, takePhoto } from '../content/photos';
import { currentDay, fmtClock, persist, save, session } from '../game/state';
import { el } from './dom';
import './brooklyn.css';

const spot = PHOTO_SPOTS.find(p => p.id === 'dumbo')!;

/** Frame the same view the player chose at the railing. The fallback is
 * rendered from the in-game overlook for devices without WebGL. */
export function brooklynArrival(card: HTMLElement, line: string, minutes: number, back: () => void,
  photo = 'brooklyn/overlook.jpg') {
  const shell = card.parentElement!;
  shell.classList.add('bk-arrival');
  const exit = el('button', { text: 'Return to W 4 St', onClick: () => {
    shell.classList.remove('bk-arrival');
    back();
  } });
  const top = el('div', { className: 'bk-info' }, [
    el('span', { text: `${line}  ·  +${minutes} min  ·  Day ${currentDay()}` }), exit,
  ]);
  const backdrop = el('img', { className: 'bk-backdrop', attrs: { src: photo, alt: '' } });
  const source = el('img', { attrs: { alt: spot.title, draggable: 'false' } });
  const view = el('div', { className: 'bk-view bk-camera', attrs: {
    tabindex: '0', 'aria-label': 'Drag or use arrows to frame the bridge',
  } }, [source, el('span', { className: 'bk-hint', text: 'Drag to frame' })]);
  const zoom = el('button', { text: '1×', attrs: { 'aria-label': 'Zoom in' } });
  const shutter = el('button', { className: 'bk-shutter', attrs: { 'aria-label': 'Take the photo' }, onClick: snap });
  const bottom = el('div', { className: 'bk-controls bk-camera-controls' }, [zoom, shutter]);
  shutter.disabled = true;
  source.onload = () => { shutter.disabled = false; };
  source.onerror = () => {
    // Even an unavailable fallback image mustn't block the assignment.
    source.replaceWith(el('div', { className: 'bk-postcard', html: `<svg viewBox="0 0 200 160">${spot.svg}</svg>` }));
    backdrop.removeAttribute('src');
    zoom.hidden = true;
    shutter.disabled = false;
  };
  source.src = photo;

  // Keep the crop in normalized coordinates across rotations and retakes.
  let scale = 1, x = .5, y = .5;
  const widthRatio = 16 / 9 / (5 / 4);
  const frameAt = (nextX: number, nextY: number) => {
    const w = widthRatio * scale, h = scale;
    x = Math.max(.5 / w, Math.min(1 - .5 / w, nextX));
    y = Math.max(.5 / h, Math.min(1 - .5 / h, nextY));
    source.style.width = w * 100 + '%';
    source.style.height = h * 100 + '%';
    source.style.left = (.5 - x * w) * 100 + '%';
    source.style.top = (.5 - y * h) * 100 + '%';
  };
  let drag: { id: number; u: number; v: number; x: number; y: number } | undefined;
  view.onpointerdown = e => {
    if (drag) return;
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
    view.focus({ preventScroll: true });
  };

  // Only the visible 5:4 crop goes in the save, without the camera guides.
  function capture() {
    const w = source.naturalWidth, h = source.naturalHeight;
    if (!w || !h) return;
    const crop = Math.min(w / 5, h / 4) / scale;
    const canvas = el('canvas');
    canvas.width = 500;
    canvas.height = 400;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, x * w - 2.5 * crop, y * h - 2 * crop, 5 * crop, 4 * crop, 0, 0, 500, 400);
    return canvas.toDataURL('image/jpeg', 0.78);
  }

  function snap() {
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
      showCamera();
    } });
    card.replaceChildren(backdrop, top, preview, el('div', { className:'bk-controls' }, [retry, keep]));
    keep.onclick = () => {
      if (photo) save.brooklynPhoto = { day, minute: session.clock, jpeg: photo };
      if (!takePhoto('dumbo')) persist();
      shell.classList.remove('bk-arrival');
      card.replaceChildren(
        el('h2', { text: 'Brooklyn · Day ' + day }),
        el('div', { className: 'polaroid big', html: polaroidHtml(spot) }),
        el('p', { text: 'Find this memory in Phone → Polaroids.' }),
        el('button', { className: 'primary', text: 'Return to W 4 St', onClick: back }),
      );
    };
  }

  function showCamera() {
    frameAt(x, y);
    card.replaceChildren(backdrop, view, top, bottom);
    view.focus({ preventScroll: true });
  }
  showCamera();
}
