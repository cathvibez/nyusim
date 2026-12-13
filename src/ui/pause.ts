// Pause menu: freezes the world and offers Resume, a controls reference, and saved settings.
import { el, modal, isTouch } from './dom';
import { save, persist, resetSave, Settings } from '../game/state';

export interface PauseCallbacks {
  /** Called once when the menu closes (resume). */
  onResume(): void;
  /** Called whenever a setting changes so the game can apply it live. */
  onSettings(s: Settings): void;
}

type Tab = 'menu' | 'controls' | 'settings';

const KEYS: [string, string][] = [
  ['WASD / Arrows', 'Walk'],
  ['Shift (hold)', 'Sprint (uses stamina)'],
  ['E / Space', 'Talk, interact, advance dialogue'],
  ['1–9', 'Pick a dialogue choice'],
  ['P', 'Phone (Albert, Next Class, stats)'],
  ['M', 'Map overview'],
  ['+ / − / wheel', 'Zoom'],
  ['Esc', 'Pause / resume · quit a mini-game (press twice mid-round)'],
];

const TOUCH: [string, string][] = [
  ['Left joystick', 'Walk (push to the edge to jog)'],
  ['🏃 button (hold)', 'Sprint'],
  ['💬 button', 'Talk / interact'],
  ['Tap dialogue', 'Advance text'],
  ['Phone button', 'Albert, Next Class, stats'],
  ['⏸ button', 'Pause / resume'],
  ['✕ Quit (in mini-games)', 'Leave; tap twice mid-round'],
];

export function openPause(cb: PauseCallbacks) {
  let closed = false;
  const { card, backdrop, close: closeModal } = modal('pause');
  card.classList.add('pause-card');

  const resume = () => {
    if (closed) return;
    closed = true;
    document.removeEventListener('keydown', onKey, true);
    persist();
    closeModal();
    cb.onResume();
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      if (tab !== 'menu') show('menu');
      else resume();
    }
  };
  // Defer so the Esc press that opened the menu doesn't immediately close it.
  setTimeout(() => !closed && document.addEventListener('keydown', onKey, true), 50);
  backdrop.addEventListener('click', (e) => e.target === backdrop && resume());

  let tab: Tab = 'menu';
  const show = (t: Tab) => {
    tab = t;
    card.replaceChildren(...(t === 'menu' ? menu() : t === 'controls' ? controls() : settings()));
    (card.querySelector('button') as HTMLButtonElement | null)?.focus({ preventScroll: true });
  };

  const header = (title: string, back = true) =>
    el('div', { className: 'pause-head' }, [
      back ? el('button', { className: 'pause-back', text: '‹ Back', attrs: { 'aria-label': 'Back' }, onClick: () => show('menu') }) : el('span'),
      el('h2', { text: title }),
      el('span', { className: 'pause-badge', text: 'PAUSED' }),
    ]);

  const menu = () => [
    header('Taking a breather', false),
    el('p', { className: 'pause-sub', text: 'The clock is stopped. Even the pigeons are waiting.' }),
    el('div', { className: 'pause-menu' }, [
      el('button', { className: 'primary', html: '<span>▶</span>Resume', onClick: resume }),
      el('button', { html: '<span>🎮</span>Controls', onClick: () => show('controls') }),
      el('button', { html: '<span>⚙️</span>Settings', onClick: () => show('settings') }),
    ]),
    el('p', { className: 'fine', text: isTouch() ? 'Tap outside to resume.' : 'Press Esc to resume.' }),
  ];

  const table = (rows: [string, string][]) =>
    el('table', { className: 'controls-table' }, rows.map(([k, v]) => el('tr', {}, [el('td', {}, [el('kbd', { text: k })]), el('td', { text: v })])));

  const controls = () => {
    const touchFirst = isTouch();
    return [
      header('Controls'),
      el('h3', { text: touchFirst ? 'Touch' : 'Keyboard' }),
      table(touchFirst ? TOUCH : KEYS),
      el('h3', { text: touchFirst ? 'Keyboard' : 'Touch' }),
      table(touchFirst ? KEYS : TOUCH),
      el('p', { className: 'fine', text: "Tip: Sami's halal refills your stamina faster for a bit. Stairs at Silver are faster than the elevator, if Reggie trusts you." }),
    ];
  };

  const settings = () => {
    const s = save.settings;
    const changed = () => { persist(); cb.onSettings(s); };

    const segmented = <K extends keyof Settings>(key: K, opts: [Settings[K], string][]) => {
      const wrap = el('div', { className: 'seg', attrs: { role: 'radiogroup' } });
      const paint = () => wrap.querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', opts[i][0] === s[key]));
      for (const [val, label] of opts) {
        wrap.append(el('button', { text: label, attrs: { role: 'radio' }, onClick: () => { s[key] = val; paint(); changed(); } }));
      }
      paint();
      return wrap;
    };

    const toggle = (key: 'nameTags' | 'hints' | 'reduceFlashing') => {
      const b = el('button', { className: 'switch', attrs: { role: 'switch' } });
      const paint = () => { b.classList.toggle('on', s[key]); b.setAttribute('aria-checked', String(s[key])); b.textContent = s[key] ? 'On' : 'Off'; };
      b.addEventListener('click', () => { s[key] = !s[key]; paint(); changed(); });
      paint();
      return b;
    };

    const zoom = el('input', { attrs: { type: 'range', min: '0.7', max: '1', step: '0.05', 'aria-label': 'Camera zoom' } });
    zoom.value = String(s.zoom);
    const zoomVal = el('span', { className: 'set-val', text: `${Math.round(s.zoom * 100)}%` });
    zoom.addEventListener('input', () => { s.zoom = parseFloat(zoom.value); zoomVal.textContent = `${Math.round(s.zoom * 100)}%`; changed(); });

    const row = (label: string, hint: string, control: HTMLElement) =>
      el('div', { className: 'set-row' }, [el('div', {}, [el('div', { className: 'set-label', text: label }), el('div', { className: 'set-hint', text: hint })]), control]);

    return [
      header('Settings'),
      row('Text speed', 'How fast dialogue types out', segmented('textSpeed', [['slow', 'Slow'], ['normal', 'Normal'], ['instant', 'Instant']])),
      row('Name tags', 'Labels above NPCs', toggle('nameTags')),
      row('Control hints', 'Key reminder bar at the bottom', toggle('hints')),
      row('Reduce flashing', 'Softer screen flashes (late, caught, etc.)', toggle('reduceFlashing')),
      row('Camera zoom', 'Pull back up to 30%. Open the map for the big picture', el('div', { className: 'set-zoom' }, [zoom, zoomVal])),
      el('div', { className: 'set-danger' }, [
        el('div', {}, [el('div', { className: 'set-label', text: 'Reset save' }), el('div', { className: 'set-hint', text: 'Erase money, friendships, records and settings' })]),
        el('button', { className: 'danger', text: 'Reset', onClick: () => { if (confirm('Erase all progress? This reloads the game.')) resetSave(); } }),
      ]),
    ];
  };

  show('menu');
  return resume;
}
