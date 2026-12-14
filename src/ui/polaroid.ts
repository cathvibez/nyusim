// Taking a Polaroid at a photo spot (the Arch, for now).
import { el, modal } from './dom';
import { PHOTO_SPOTS, takePhoto, hasPhoto, polaroidHtml, photoCount } from '../content/photos';

export function openSnap(id: string, onDone: () => void) {
  const spot = PHOTO_SPOTS.find((p) => p.id === id);
  const m = modal('subway snap', onDone, { button: true });
  if (!spot) { m.close(); return; }
  const had = hasPhoto(id);
  const frame = el('div', { className: 'pol-frame', html: `<svg viewBox="0 0 200 160" preserveAspectRatio="xMidYMid slice">${spot.svg}</svg>` });
  m.card.append(
    el('h3', { text: `📸 ${spot.title}` }),
    el('p', { className: 'fine', text: had ? 'You already have this one in your album.' : 'Line it up and take the shot.' }),
    frame,
    el('div', { className: 'btn-row' }, [
      el('button', { className: 'primary', text: '📸 Take the photo', onClick: () => {
        frame.classList.add('flash');
        const fresh = takePhoto(id);
        setTimeout(() => {
          m.card.replaceChildren(
            el('h3', { text: fresh ? '📷 New Polaroid!' : '📷 Nice shot' }),
            el('div', { className: 'polaroid big', html: polaroidHtml(spot) }),
            el('p', { className: 'fine', text: fresh ? `Saved to your Polaroid album (${photoCount()} / ${PHOTO_SPOTS.length}). Find it on your phone.` : 'Still a classic.' }),
            el('div', { className: 'btn-row' }, [el('button', { className: 'primary', text: 'Done', onClick: () => m.close() })]),
          );
        }, 450);
      } }),
      el('button', { text: 'Not now', onClick: () => m.close() }),
    ]),
  );
}
