// Orientation Week must-dos, on top of the day system in game/state.ts (day counter, start-of-day
// snapshot, Redo Day, 8:00 AM mornings). Only runs when the dayRetry feature is on (game/features.ts).
// At midnight, or when you sleep at Goddard Hall: unfinished must-dos replay the day from its
// start (redoDay + back to where you stood); otherwise the next day starts (advanceToNextDay).
import { save, session, persist, currentDay, redoDay, advanceToNextDay, snapshotDayStart, setMidnightGuard } from './state';
import { METRICS } from './reminders';
import { TASKS, DayTask } from '../content/days';
import { feature, featureMode } from './features';
import { el, modal, toast } from '../ui/dom';

type Pt = [number, number];
const MIDNIGHT = 24 * 60;

export const daysOn = () => feature('dayRetry');

let demoDay = 0;
function tasks(): DayTask[] {
  if (!demoDay) return TASKS;
  return TASKS.map((t) => (t.id === 'halal' ? { ...t, day: demoDay, required: true } : t));
}
export const isDone = (t: DayTask) => METRICS[t.check]() > 0;
export const mustDos = (day: number) => tasks().filter((t) => t.day === day && t.required);
export const unfinishedToday = () => mustDos(currentDay()).filter((t) => !isDone(t));

let ending = false;
let warnedDay = 0;
let teleport: (p: Pt) => void = () => {};
let rememberSpot: () => void = () => {};

/** Call once the world has restored the clock and the player's spot. */
export function initDays(hooks: { teleport: (p: Pt) => void; rememberSpot: () => void }) {
  if (!daysOn()) return;
  teleport = hooks.teleport;
  rememberSpot = hooks.rememberSpot;
  if (featureMode('dayRetry') === 'demo') {
    // test mode: "Get halal from Sami" is today's must-do, and it's 11:30 PM
    demoDay = currentDay();
    session.clock = 23 * 60 + 30;
    rememberSpot();
    snapshotDayStart(session.clock);
    persist();
  }
  setMidnightGuard(() => {
    endDay();
    return true; // hold the rollover until the player picks an option
  });
  if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__days = { end: () => { session.clock = MIDNIGHT; }, mustDos, save };
}

/** Call every frame while the player is free to move. */
export function checkDay() {
  if (!daysOn() || ending) return;
  const day = currentDay();
  if (warnedDay === day || session.clock < MIDNIGHT - 60) return;
  const left = unfinishedToday();
  if (!left.length) return;
  warnedDay = day;
  toast(`⏰ One hour to midnight. Still to do: ${left.map((t) => t.text).join(', ')}`, 'info', 7000);
}

/** Sleep at your dorm (Goddard Hall): ends the day now. */
export function goToSleep() {
  if (daysOn()) endDay();
}

function endDay() {
  if (ending) return;
  ending = true;
  session.busy = true;
  if (session.clock >= MIDNIGHT) session.clock = MIDNIGHT - 1; // 11:59 PM while the card is up
  const day = currentDay();
  const left = unfinishedToday();
  const m = modal('day-end', () => {});
  const done = (msg: string) => {
    m.close();
    session.busy = false;
    ending = false;
    toast(msg, 'good', 3400);
  };
  m.card.append(el('div', { className: 'day-end-badge', text: '🌙' }));
  if (left.length) {
    m.card.append(
      el('h2', { text: `Day ${day} isn't done yet` }),
      el('p', { text: `You still had to: ${left.map((t) => t.text).join(', ')}.` }),
      el('div', { className: 'btn-row' }, [el('button', { className: 'primary', text: `Try day ${day} again`, onClick: () => {
        const snap = redoDay();
        if (snap.spot) teleport([snap.spot.x, snap.spot.y]);
        rememberSpot();
        persist();
        warnedDay = 0;
        done(`🔄 Day ${day}, take two`);
      } })]),
    );
  } else {
    m.card.append(
      el('h2', { text: `Day ${day} done` }),
      el('p', { text: 'You crash in your Goddard Hall bunk.' }),
      el('div', { className: 'btn-row' }, [el('button', { className: 'primary', text: `Start day ${day + 1} →`, onClick: () => {
        rememberSpot();
        const nd = advanceToNextDay();
        done(`☀️ Good morning! Day ${nd}`);
      } })]),
    );
  }
}
