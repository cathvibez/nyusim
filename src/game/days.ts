import { printGoal } from '../content/prints';
import { weekGoal } from '../content/orientation';
import { SPEAKERS } from '../content/speakers';
// New stories follow the orientation tasks. Existing free-roam saves retain optional sleep.
import { save, session, persist, emit, on, currentDay, redoDay, advanceToNextDay, snapshotDayStart, dailyStats } from './state';
import { MIDNIGHT } from '../config';
import { showRecap } from '../ui/dayCycle';
import { speechCard } from '../ui/speech';
import { say, endTalk } from '../ui/dialogue';
import { METRICS } from './reminders';
import { TASKS, DayTask, bedtimeChoices } from '../content/days';
import { feature, featureMode } from './features';
import { el, modal, toast } from '../ui/dom';

type Pt = [number, number];

export const daysOn = () => !!save.flags.story || feature('dayRetry');

export const isDone = (t: DayTask) => (typeof t.check === 'function' ? t.check() : METRICS[t.check]() > 0);
export const mustDos = (day: number) => TASKS.filter((t) => t.day === day && t.required);
export const unfinishedToday = () => mustDos(currentDay()).filter((t) => !isDone(t));
/** Keep later destinations hidden until the player has a reason to go. */
export function nextGoal(): DayTask | undefined {
  if (!daysOn()) return;
  const day = currentDay();
  const invitation=printGoal()??weekGoal();
  if(day>2 && invitation)return invitation;
  const goal = TASKS.find(t => t.day && t.day <= day && !isDone(t));
  if (!goal && day === 1) return {
    id: 'sleep', text: 'Sleep at Goddard Hall', pin: 'Goddard Hall',
    where: 'Your room · sleep until morning', check: () => currentDay() > 1,
  };
  return goal??invitation;
}
export const todoLeft = () => nextGoal() ? 1 : 0;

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
const TASK_FLAGS = ['nyuId', 'goddardCheckin', 'foundSilver', 'firstClass'];

function captureDayTasks() {
  save.dayTasks = {
    day: currentDay(),
    flags: Object.fromEntries(TASK_FLAGS.map((k) => [k, !!save.flags[k]])),
    halalOrders: save.halalOrders,
    albertRuns: save.albert.runs,
    schedule: save.albert.schedule?.slice(),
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
  save.albert.schedule = t.schedule?.slice();
  save.albert.runs = Math.min(save.albert.runs, t.albertRuns);
  persist();
  emit('todo');
}


/** Pause menu "Start Day N+1" with the switch on: same check as going to bed at Goddard. */
export async function askToEndDay() {
  if (ending) return;
  if (!daysOn()) { endDay(true); return; }
  const warn = sleepWarning();
  if (warn) {
    const c = await say(SPEAKERS.you, warn, bedtimeChoices(warn));
    endTalk();
    if (c !== 0) return;
  }
  endDay();
}

let ending = false;
let enterDorm: () => void;
let revealMorning: () => Promise<void>;
let wakeUp: () => void = () => {};
let teleport: (p: Pt) => void = () => {};
let rememberSpot: () => void = () => {};

/** Call once the world has restored the clock and the player's spot. */
export function initDays(hooks: { enterDorm: () => void; revealMorning: () => Promise<void>; wakeUp: () => void; teleport: (p: Pt) => void; rememberSpot: () => void }) {
  enterDorm = hooks.enterDorm;
  revealMorning = hooks.revealMorning;
  wakeUp = hooks.wakeUp;
  teleport = hooks.teleport;
  rememberSpot = hooks.rememberSpot;
  if (!daysOn()) return;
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
  if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__days = { end: () => { session.clock = MIDNIGHT; }, mustDos, unfinishedToday, todoLeft, save, setStoryFlag };
}

/** Call every frame while the player is free to move. */
export function checkDay() {
  if (ending) return;
  if (session.clock >= MIDNIGHT) { endDay(); return; }
  const stats = dailyStats();
  if (session.clock >= MIDNIGHT - 30 && stats.warning < 2) {
    stats.warning = 2;
    toast('🌙 Half an hour until bedtime.', 'info', 4500);
  } else if (session.clock >= 22 * 60 && !stats.warning) {
    stats.warning = 1;
    toast('🌙 Getting late. Head to Goddard Hall whenever you’re ready.', 'info', 5000);
  }
}

/** Sleep at your dorm (Goddard Hall): ends the day now. */
export function goToSleep() {
  endDay();
}

const todoLine = (t: DayTask) => t.todo ?? `Wait, I still have to: ${t.text}.`;

/** What you think at Goddard if you try to sleep with must-dos left (null if nothing is left). */
export function sleepWarning(): string | null {
  if (!daysOn()) return null;
  const left = unfinishedToday();
  return left.length ? todoLine(left[0]) : null;
}

function endDay(canCancel = false) {
  if (ending) return;
  ending = true;
  session.busy = true;
  const release = () => { session.busy = false; ending = false; };
  if (!daysOn() || !unfinishedToday().length) {
    showRecap(async closeRecap => {
      const reveal = save.flags.story && currentDay() === 1 && !save.flags.parkUnlocked;
      if (reveal && !save.birthdayPhoto) {
        // Keep the recap over the park until the dream can mount synchronously.
        const {firstNight}=await import('../ui/firstNight').finally(closeRecap);
        save.birthdayPhoto=await firstNight(save.settings.music,save.settings.reduceFlashing);
        persist();
      } else closeRecap();
      wakeUp();
      rememberSpot();
      if (reveal) {
        save.flags.parkUnlocked = true;
        save.settings.view = 'perspective';
      }
      const nd = advanceToNextDay();
      try { if (reveal) await revealMorning(); }
      finally {
        // The first sunrise already has its own wake-up and shade sequence.
        if (reveal) { save.dormMorning = 'awake'; persist(); }
        release();
        // Mount Room 4B before the browser paints the park under the window.
        if (reveal) enterDorm();
      }
      const expired = save.subway?.card?.unlimitedEndDay === nd - 1;
      toast(`☀️ Good morning! Day ${nd}${expired ? ' · 7-Day Unlimited expired' : ''}`, 'good', 3400);
    }, canCancel ? release : undefined);
    return;
  }
  const day = currentDay();
  const left = unfinishedToday();
  const m = modal('day-end', () => {});
  m.card.append(
    el('div', { className: 'day-end-badge', text: '🌙' }),
    el('h2', { text: 'Not quite yet…' }),
    speechCard(SPEAKERS.you, el('span', { text: missedLines(left).join('\n\n') })),
    el('button', { className: 'primary', text: `Redo Day ${day}`, onClick: () => {
      const snap = redoDay();
      if (snap.spot) teleport([snap.spot.x, snap.spot.y]);
      rememberSpot();
      m.close();
      release();
      emit('todo');
      toast(`🔄 Day ${day}, take two`, 'good', 3400);
    } }),
  );
}
