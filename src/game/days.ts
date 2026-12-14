// Orientation Week must-dos, on top of the day system in game/state.ts (day counter, start-of-day
// snapshot, Redo Day, 8:00 AM mornings). Only runs when the dayRetry feature is on (game/features.ts).
// At midnight, or when you sleep at Goddard Hall: unfinished must-dos replay the day from its
// start (redoDay + back to where you stood); otherwise the next day starts (advanceToNextDay).
import { save, session, persist, emit, on, currentDay, redoDay, advanceToNextDay, snapshotDayStart, setMidnightGuard } from './state';
import { say, endTalk } from '../ui/dialogue';
import { METRICS } from './reminders';
import { TASKS, DayTask } from '../content/days';
import { feature, featureMode } from './features';
import { el, modal, toast } from '../ui/dom';

type Pt = [number, number];
const MIDNIGHT = 24 * 60;

export const daysOn = () => feature('dayRetry');

export const taskById = (id: string) => TASKS.find((t) => t.id === id);
export const isDone = (t: DayTask) => (typeof t.check === 'function' ? t.check() : METRICS[t.check]() > 0);
/** The task this one is waiting on, if that one isn't done yet. */
export const blockedBy = (t: DayTask) => {
  const n = t.needs ? taskById(t.needs) : undefined;
  return n && !isDone(n) ? n : undefined;
};
export const mustDos = (day: number) => TASKS.filter((t) => t.day === day && t.required);
export const unfinishedToday = () => mustDos(currentDay()).filter((t) => !isDone(t));
/** How many must-dos are left today, for the phone badges (0 when the feature is off or before the intro). */
export const todoLeft = () => (daysOn() && save.flags.todoIntro ? unfinishedToday().length : 0);

/** Mark a story flag (e.g. 'nyuId') and let the HUD/phone badges refresh. */
export function setStoryFlag(k: string) {
  if (save.flags[k]) return;
  save.flags[k] = true;
  persist();
  emit('todo');
}

/** Day 1: Sami serves food but isn't hiring yet (no Lunch Rush until Day 2). */
export const lunchRushLocked = () => daysOn() && currentDay() < 2;

/** In-character lines for what's still undone, each naming the next step. */
const missedLines = (left: DayTask[]) => left.map((t) => t.missed ?? `Dang it, I never got to: ${t.text}.`);

// ---------------------------------------------------------------- replaying a day undoes that day's must-dos
/** Story flags that must-dos set. Replaying a day puts them back to how the day started. */
const TASK_FLAGS = ['nyuId', 'goddardCheckin', 'foundSilver'];

function captureDayTasks() {
  save.dayTasks = {
    day: currentDay(),
    flags: Object.fromEntries(TASK_FLAGS.map((k) => [k, !!save.flags[k]])),
    halalOrders: save.halalOrders,
    albertRuns: save.albert.runs,
  };
  persist();
}

/** Undo must-dos finished since the day started (lunch must be eaten again, ID and check-in redone).
 *  What you learned stays: Lost & Found finds, photos, friendships. */
function restoreDayTasks() {
  const t = save.dayTasks;
  if (!t || t.day !== currentDay()) return;
  for (const k of TASK_FLAGS) {
    if (t.flags[k]) save.flags[k] = true;
    else delete save.flags[k];
  }
  save.halalOrders = Math.min(save.halalOrders, t.halalOrders);
  save.albert.runs = Math.min(save.albert.runs, t.albertRuns);
  persist();
  emit('todo');
}

const YOU = { name: 'You', color: '#57068c', emoji: '🙂', portrait: 'sprites/portrait_student.png' };

/** Pause menu "Start Day N+1" with the switch on: same check as going to bed at Goddard. */
export async function askToEndDay() {
  if (!daysOn() || ending) return;
  const warn = sleepWarning();
  if (warn) {
    const c = await say(YOU, warn, [`Sleep anyway (redo Day ${currentDay()})`, 'Not yet']);
    endTalk();
    if (c !== 0) return;
  }
  endDay();
}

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
    // test mode: it's 11:30 PM, so you can watch the day end within minutes
    session.clock = 23 * 60 + 30;
    rememberSpot();
    snapshotDayStart(session.clock);
    persist();
  }
  if (save.dayTasks?.day !== currentDay()) captureDayTasks();
  on('day-changed', () => captureDayTasks());
  on('day-redo', () => restoreDayTasks());
  setMidnightGuard(() => {
    endDay();
    return true; // hold the rollover until the player picks an option
  });
  if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__days = { end: () => { session.clock = MIDNIGHT; }, mustDos, unfinishedToday, todoLeft, save, setStoryFlag };
}

/** Call every frame while the player is free to move. */
export function checkDay() {
  if (!daysOn() || ending) return;
  const day = currentDay();
  if (warnedDay === day || session.clock < MIDNIGHT - 60) return;
  const left = unfinishedToday();
  if (!left.length) return;
  warnedDay = day;
  toast(`⏰ 11 PM. ${todoLine(left[0])}`, 'info', 8000);
}

/** Sleep at your dorm (Goddard Hall): ends the day now. */
export function goToSleep() {
  if (daysOn()) endDay();
}

const todoLine = (t: DayTask) => t.todo ?? `Wait, I still have to: ${t.text}.`;

/** What you think at Goddard if you try to sleep with must-dos left (null if nothing is left). */
export function sleepWarning(): string | null {
  const left = unfinishedToday();
  return left.length ? todoLine(left[0]) : null;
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
    emit('todo');
    toast(msg, 'good', 3400);
  };
  m.card.append(el('div', { className: 'day-end-badge', text: '🌙' }));
  if (left.length) {
    m.card.append(
      el('h2', { text: 'Not quite yet…' }),
      ...missedLines(left).map((line) => el('p', { className: 'day-end-line', text: line })),
      el('div', { className: 'btn-row' }, [el('button', { className: 'primary', text: `Redo Day ${day}`, onClick: () => {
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
      el('div', { className: 'btn-row' }, [el('button', { className: 'primary', text: `Start Day ${day + 1} →`, onClick: () => {
        rememberSpot();
        const nd = advanceToNextDay();
        done(`☀️ Good morning! Day ${nd}`);
      } })]),
    );
  }
}
