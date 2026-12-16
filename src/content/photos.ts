// The Polaroid album: five scenic NYC spots to snap during Welcome Week.
import { save, persist, fmtClock } from '../game/state';

export interface PhotoSpot {
  id: string;
  title: string;
  where: string;
  /** How to get it, shown while it's missing. */
  hint: string;
  /** Can you actually take it yet? */
  available: boolean;
  /** The picture, drawn as SVG (viewBox 0 0 200 160). */
  svg: string;
}

const sky = (a: string, b: string) => `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="200" height="160" fill="url(#g)"/>`;

export const PHOTO_SPOTS: PhotoSpot[] = [
  {
    id: 'arch', title: 'The Arch', where: 'Washington Square Park', available: true,
    hint: 'Find the 📸 photo spot just south of the Arch.',
    svg: `${sky('#9ad4f5', '#fde2b8')}
      <rect y="122" width="200" height="38" fill="#d9c9a3"/>
      <path d="M58 122 V52 H142 V122 H118 V84 Q100 62 82 84 V122 Z" fill="#f6f0e2" stroke="#6b5a48" stroke-width="2"/>
      <rect x="54" y="44" width="92" height="10" fill="#efe6d2" stroke="#6b5a48" stroke-width="2"/>
      <path d="M93 122 q7 -26 14 0" fill="#bfe6f7"/><circle cx="100" cy="98" r="3" fill="#fff"/>
      <circle cx="30" cy="118" r="14" fill="#5f9a45"/><circle cx="172" cy="116" r="16" fill="#5f9a45"/>`,
  },
  {
    id: 'dumbo', title: 'Manhattan Bridge from DUMBO', where: 'Washington St, Brooklyn', available: true,
    hint: 'Take the subway from W 4 St to DUMBO. Which train? That’s the puzzle.',
    svg: `${sky('#f7b37a', '#fde7c9')}
      <rect x="94" y="56" width="12" height="44" fill="#9aa7b8"/><rect x="97" y="48" width="6" height="10" fill="#9aa7b8"/><rect x="99.3" y="38" width="1.4" height="10" fill="#9aa7b8"/>
      <path d="M40 0 V120 H62 V40 Q100 10 138 40 V120 H160 V0 Z" fill="#3e6f9e"/>
      <path d="M40 18 H160 M40 28 H160" stroke="#2e5578" stroke-width="3"/>
      <path d="M0 40 V160 H48 V60 Z" fill="#a4553a"/><path d="M200 40 V160 H152 V60 Z" fill="#9b4a32"/>
      <path d="M48 160 L84 120 H116 L152 160 Z" fill="#7d7468"/>
      <path d="M60 150 h20 M70 138 h18 M112 138 h18 M120 150 h20" stroke="#5f574d" stroke-width="2"/>
      <g fill="#f6d88f"><rect x="10" y="70" width="8" height="10"/><rect x="26" y="70" width="8" height="10"/><rect x="10" y="96" width="8" height="10"/><rect x="182" y="70" width="8" height="10"/><rect x="166" y="96" width="8" height="10"/></g>`,
  },
  {
    id: 'brooklyn_bridge', title: 'Brooklyn Bridge walk', where: 'Brooklyn Bridge', available: false,
    hint: 'Coming soon: walk the bridge back from DUMBO.',
    svg: '',
  },
  {
    id: 'summer_streets', title: 'Summer Streets on Park Ave', where: 'Park Avenue', available: false,
    hint: 'Coming soon: one summer Saturday Park Ave closes to cars. Free Citi Bikes that day.',
    svg: '',
  },
  {
    id: 'bethesda', title: 'Bethesda Terrace', where: 'Central Park', available: false,
    hint: 'Coming soon: take the subway uptown.',
    svg: '',
  },
];

export const photos = () => (save.photos ??= {});
export const hasPhoto = (id: string) => !!photos()[id];
export const photoCount = () => PHOTO_SPOTS.filter((p) => hasPhoto(p.id)).length;

/** Saves the photo. Returns false if you already had it. */
export function takePhoto(id: string): boolean {
  if (hasPhoto(id)) return false;
  photos()[id] = Date.now();
  persist();
  return true;
}

/** A polaroid card: the picture plus a handwritten caption. */
export function polaroidHtml(p: PhotoSpot, got = true, known = got) {
  const memory = got && p.id === 'dumbo' ? save.brooklynPhoto : undefined;
  if (memory && Number.isFinite(memory.day) && Number.isFinite(memory.minute)
      && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(memory.jpeg)) {
    return `<div class="pol-pic"><img src="${memory.jpeg}" alt="${p.title}"></div><div class="pol-cap">DUMBO · Day ${memory.day} · ${fmtClock(memory.minute)}</div>`;
  }
  const pic = got && p.svg ? `<svg viewBox="0 0 200 160" preserveAspectRatio="xMidYMid slice">${p.svg}</svg>` : `<div class="pol-blank">?</div>`;
  return `<div class="pol-pic">${pic}</div><div class="pol-cap">${known ? p.title : '???'}</div>`;
}
