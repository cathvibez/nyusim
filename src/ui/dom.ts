import { gameWorld } from './gameWorld';
import { currentDay } from '../game/state';

// Minimal DOM helpers for the HTML overlay UI.

export const uiRoot = document.getElementById('ui')!;

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: { className?: string; text?: string; html?: string; attrs?: Record<string, string>; onClick?: (e: MouseEvent) => void } = {},
  children: (HTMLElement | string)[] = [],
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (props.className) e.className = props.className;
  if (props.text !== undefined) e.textContent = props.text;
  if (props.html !== undefined) e.innerHTML = props.html;
  if (props.attrs) for (const [k, v] of Object.entries(props.attrs)) e.setAttribute(k, v);
  if (props.onClick) { const fn = props.onClick; e.addEventListener('click', (ev) => fn(ev as MouseEvent)); }
  for (const c of children) e.append(c);
  return e;
}

export const isTouch = () => matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;

export function toast(text: string, kind: 'info' | 'good' | 'bad' = 'info', ms = 2600) {
  let host = document.querySelector('.toasts') as HTMLElement | null;
  if (!host) uiRoot.append((host = el('div', { className: 'toasts' })));
  const t = el('div', { className: `toast ${kind}`, text });
  host.append(t);
  const fade = setTimeout(() => t.classList.add('out'), ms);
  const remove = setTimeout(() => t.remove(), ms + 400);
  return () => { clearTimeout(fade); clearTimeout(remove); t.remove(); };
}

/** Quit control for mini-games: a "✕ Quit" button plus Esc. */
export interface QuitOpts {
  /** True while a round is under way: quitting then needs a second press to confirm. */
  inPlay?: () => boolean;
  /** Text on the armed button, e.g. "Resign & leave (−$10)?". */
  confirmText?: () => string;
  /** Runs just before closing when quitting mid-round (e.g. chess counts it as a resignation). */
  beforeQuit?: () => void;
  /** false = Esc only (the game draws its own close button). */
  button?: boolean;
}

/** Full-screen modal shell used by mini-games. Returns the body element and a close fn. */
export function modal(className: string, onClose?: () => void, quit?: QuitOpts) {
  const backdrop = el('div', { className: `modal-backdrop ${className}` });
  const card = el('div', { className: 'modal-card' });
  if (currentDay() >= 2 && backdrop.matches('.chess,.dash,.jazz,.piano-class,.lookalike,.lunch,.whisper,.subway')) {
    backdrop.classList.add('diorama');
  }
  backdrop.append(card);
  uiRoot.append(backdrop);
  const stopWorld = backdrop.classList.contains('diorama') ? gameWorld(card) : undefined;
  requestAnimationFrame(() => backdrop.classList.add('in'));
  let closed = false;
  let detachQuit = () => {};
  const close = () => {
    if (closed) return;
    closed = true;
    stopWorld?.();
    detachQuit();
    backdrop.classList.remove('in');
    setTimeout(() => backdrop.remove(), 200);
    onClose?.();
  };
  if (quit) detachQuit = attachQuit(backdrop, quit, close);
  return { backdrop, card, close };
}

function attachQuit(backdrop: HTMLElement, q: QuitOpts, close: () => void) {
  let armedUntil = 0;
  let disarmTimer = 0;
  const btn = q.button === false ? null : el('button', { className: 'quit-btn', text: '✕ Quit', attrs: { 'aria-label': 'Quit mini-game (Esc)', title: 'Quit (Esc)' } });
  const disarm = () => {
    armedUntil = 0;
    btn?.classList.remove('armed');
    if (btn) btn.textContent = '✕ Quit';
  };
  const press = () => {
    const playing = q.inPlay?.() ?? false;
    if (playing && performance.now() > armedUntil) {
      // first press mid-round only arms it, so a stray tap doesn't throw away a run
      armedUntil = performance.now() + 2500;
      clearTimeout(disarmTimer);
      disarmTimer = window.setTimeout(disarm, 2500);
      if (btn) { btn.classList.add('armed'); btn.textContent = q.confirmText?.() ?? 'Tap again to quit'; }
      else toast(q.confirmText?.() ?? 'Press Esc again to quit', 'info', 2000);
      return;
    }
    clearTimeout(disarmTimer);
    if (playing) q.beforeQuit?.();
    close();
  };
  btn?.addEventListener('click', (e) => { e.stopPropagation(); press(); });
  if (btn) { backdrop.classList.add('has-quit'); backdrop.append(btn); }
  // capture on window so the game's own key handlers and Phaser (which would open the pause menu) never see this Esc
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || e.repeat || (e.target as HTMLElement)?.closest?.('dialog')) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    press();
  };
  window.addEventListener('keydown', onKey, true);
  return () => { clearTimeout(disarmTimer); window.removeEventListener('keydown', onKey, true); };
}
