import { formatMoney } from '../game/money';
import { currentDay, dailyStats, fmtClock, save, session } from '../game/state';
import { el, modal } from './dom';

export function waitOptions() {
  return [
    { time: 12 * 60, label: '☀️ Noon' },
    { time: 18 * 60, label: '🌇 Sunset' },
    { time: 21 * 60, label: '🌙 Night' },
  ].filter(option => option.time > session.clock);
}

export function chooseWait(done: (time?: number) => void) {
  const m = modal('bench-time', () => done(target), { button: false });
  let target: number | undefined;
  const options = waitOptions().map(({ time, label }) => el('button', {
    text: `${label} · ${fmtClock(time)}`,
    onClick: () => { target = time; m.close(); },
  }));
  m.card.append(el('h2', { text: 'Wait until…' }), ...options,
    el('button', { text: 'Stay here', onClick: m.close }));
  options[0]?.focus();
}

export function showRecap(sleep: (close: () => void) => void, cancel?: () => void) {
  const day = currentDay();
  const stats = dailyStats();
  const m = modal('day-end dorm-night');
  if (day === 1 && save.flags.story && !save.flags.parkUnlocked) m.backdrop.classList.add('first-recap');
  const dollars = (cents: number) => `$${formatMoney(cents / 100)}`;
  const row = (label: string, value: string | number) => el('div', { className: 'day-stat' }, [
    el('span', { text: label }), el('b', { text: String(value) }),
  ]);
  const next = el('button', { className: 'primary', text: `Sleep until 8 AM · Day ${day + 1}`, onClick: () => {
    next.disabled = true;
    sleep(m.close);
  } });
  m.card.setAttribute('role', 'dialog');
  m.card.setAttribute('aria-label', 'Daily recap');
  m.card.append(
    el('div', { className: 'dorm-window', attrs: { 'aria-hidden': 'true' } }),
    el('h2', { text: `Day ${day} · Goddard Hall` }),
    row('Earned', dollars(stats.earned)),
    row('Spent', dollars(stats.spent)),
    row('Wallet', `$${formatMoney(save.money)}`),
    row('Classes', stats.classes),
    row('New contacts', Object.keys(save.contacts?.saved ?? {}).length - stats.contacts),
    row('Photos', Object.keys(save.photos ?? {}).length - stats.photos),
    next,
  );
  if (cancel) m.card.append(el('button', { text: 'Stay up', onClick: () => { m.close(); cancel(); } }));
  next.focus();
}
