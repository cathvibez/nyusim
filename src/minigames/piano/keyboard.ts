// The on-screen piano shared by The Big Opening, the practice room and Piano 101.
// Computer-piano layout, C5..C6: bottom row = white keys (A S D F G H J K), top row = black keys
// (W E T Y U). Hold Shift for everything one octave lower (C4..B4).
import { el, isTouch } from '../../ui/dom';

export const KEYMAP: Record<string, number> = { a: 72, w: 73, s: 74, e: 75, d: 76, f: 77, t: 78, g: 79, y: 80, h: 81, u: 82, j: 83, k: 84 };
const LETTER: Record<number, string> = Object.fromEntries(Object.entries(KEYMAP).map(([k, v]) => [v, k.toUpperCase()]));
/** Keyboard label for a note: "F", or "⇧F" for the low octave. */
export const KEY_OF = (m: number) => (m >= 72 ? LETTER[m] : `⇧${LETTER[m + 12]}`);
const PC = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
export const NAME = (m: number) => PC[m % 12];
export const WHITE = [60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79, 81, 83, 84];
/** [midi, index of the white key it sits before] */
export const BLACK: [number, number][] = [[61, 1], [63, 2], [66, 4], [68, 5], [70, 6], [73, 8], [75, 9], [78, 11], [80, 12], [82, 13]];
export const isBlack = (m: number) => BLACK.some(([b]) => b === m);

/** The note a key event plays, or null. Ignores auto-repeat and shortcuts. */
export function midiFromKey(e: KeyboardEvent): number | null {
  if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return null;
  const m = KEYMAP[e.key.toLowerCase()];
  return m ? (e.shiftKey ? m - 12 : m) : null;
}

/** Builds the piano. Every key shows its keyboard letter (desktop) and note name. */
export function buildPiano(onPress: (midi: number) => void): { wrap: HTMLElement; keys: Map<number, HTMLElement> } {
  const wrap = el('div', { className: 'bo-piano' });
  const keys = new Map<number, HTMLElement>();
  const label = (midi: number) => `${isTouch() ? '' : `<kbd class="bo-cap${midi < 72 ? ' low' : ''}">${KEY_OF(midi)}</kbd>`}<span class="bo-name">${NAME(midi)}</span>`;
  const add = (midi: number, cls: string) => {
    const k = el('button', { className: `bo-key ${cls}`, html: label(midi) });
    k.addEventListener('pointerdown', (e) => { e.preventDefault(); onPress(midi); });
    keys.set(midi, k);
    wrap.append(k);
    return k;
  };
  WHITE.forEach((midi) => add(midi, 'white'));
  BLACK.forEach(([midi, after]) => {
    const k = add(midi, 'black');
    const bw = (100 / WHITE.length) * 0.64;
    k.style.width = `${bw}%`;
    k.style.left = `${(after / WHITE.length) * 100 - bw / 2}%`;
  });
  return { wrap, keys };
}

/** Briefly shows a key as pressed. */
export function flashKey(keys: Map<number, HTMLElement>, midi: number) {
  const k = keys.get(midi);
  if (!k) return;
  k.classList.add('down');
  setTimeout(() => k.classList.remove('down'), 140);
}
