// Pause menu: freezes the world and offers Resume, Redo Day / Next Day, controls, and saved settings.
import { el, modal, isTouch, toast } from './dom';
import { save, session, persist, resetSave, Settings, currentDay, fmtDayClock, redoDay, advanceToNextDay } from '../game/state';
import { cardLabel, isCardUnlimited, unlimitedDaysLeft } from '../game/subway';
import { daysOn, askToEndDay } from '../game/days';

export interface PauseCallbacks {
  /** Called once when the menu closes (resume). */
  onResume(): void;
  /** Called whenever a setting changes so the game can apply it live. */
  onSettings(s: Settings): void;
}

type Tab = 'menu' | 'controls' | 'settings';

const KEYS: [string, string][] = [
  ['WASD / Arrows', 'Walk'],
  ['Shift (hold)', 'Run (uses energy)'],
  ['E / Space', 'Talk, interact, advance dialogue'],
  ['1–9', 'Pick a dialogue choice'],
  ['P', 'Phone (Albert, Next Class, stats)'],
  ['M', 'Map overview'],
  ['+ / − / wheel', 'Zoom'],
  ['Esc', 'Pause / resume · quit a mini-game (press twice mid-round)'],
];

const TOUCH: [string, string][] = [
  ['Left joystick', 'Walk'],
  ['🏃 button (tap)', 'Run on / off (uses energy)'],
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

  const snapSummary = () => {
    const snap = save.dayStart;
    if (!snap) return 'No MetroCard';
    if (!snap.card) return 'No MetroCard';
    const c = snap.card;
    if (c.unlimitedStartDay !== undefined && c.unlimitedEndDay !== undefined && snap.day >= c.unlimitedStartDay && snap.day <= c.unlimitedEndDay) {
      return `7-Day Unlimited${c.balance > 0 ? ` + $${c.balance.toFixed(2)}` : ''}`;
    }
    return `$${c.balance.toFixed(2)}`;
  };

  const menu = () => {
    const d = currentDay();
    return [
      header('Taking a breather', false),
      el('p', { className: 'pause-sub', text: `${fmtDayClock(session.clock)} · 🎫 ${cardLabel()}` }),
      el('div', { className: 'pause-menu' }, [
        el('button', { className: 'primary', html: '<span>▶</span>Resume', onClick: resume }),
        el('button', {
          html: `<span>🔄</span>Redo Day ${d}`,
          onClick: () => {
            const snap = save.dayStart;
            const moneyTxt = snap ? `$${snap.money.toFixed(2)}` : `$${save.money.toFixed(2)}`;
            if (!confirm(`Redo Day ${d}?\n\nYour clock, wallet (${moneyTxt}), and MetroCard (${snapSummary()}) will reset to their original Day ${d} values.`)) return;
            redoDay();
            toast(`🔄 Redid Day ${d} — wallet & MetroCard restored to original values`, 'info', 3400);
            resume();
          },
        }),
        el('button', {
          html: `<span>🌅</span>Start Day ${d + 1}`,
          onClick: () => {
            if (daysOn()) { resume(); void askToEndDay(); return; }
            if (!confirm(`End Day ${d} and start Day ${d + 1} at 8:00 AM?\n\nYour current wallet ($${save.money.toFixed(2)}) and MetroCard (${cardLabel()}) will carry over as Day ${d + 1}’s starting values.`)) return;
            const nd = advanceToNextDay();
            const passNote = isCardUnlimited()
              ? ` · 7-Day Unlimited (${unlimitedDaysLeft()}d left)`
              : save.subway?.card?.unlimitedEndDay && nd > save.subway.card.unlimitedEndDay
                ? ' · 7-Day Unlimited pass expired'
                : '';
            toast(`🌅 Good morning! Day ${nd}${passNote}`, 'good', 3600);
            resume();
          },
        }),
        el('button', { html: '<span>🎮</span>Controls', onClick: () => show('controls') }),
        el('button', { html: '<span>⚙️</span>Settings', onClick: () => show('settings') }),
      ]),
      el('p', { className: 'fine', text: isTouch() ? 'Tap outside to resume.' : 'Press Esc to resume.' }),
    ];
  };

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
      row('Control hints', 'Show the controls reminder in the corner', toggle('hints')),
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
