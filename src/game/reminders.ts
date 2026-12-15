// Phone "Reminders" app: to-dos with an optional in-game due time, plus suggested
// tasks that tick themselves off when you actually do the thing.
import { save, calendarMinutes, persist, fmtClock } from './state';
import { toast } from '../ui/dom';

export interface Reminder {
  id: string;
  text: string;
  /** Due time as an absolute calendar value (minutes, may run past midnight). */
  due?: number;
  done: boolean;
  /** The due-time ping has already been shown. */
  pinged?: boolean;
  /** Suggested task: the stat it watches and that stat's value when the task was added. */
  auto?: { key: AutoKey; base: number };
}

export const METRICS = {
  albert: () => save.albert.runs,
  chess: () => save.chess.wins,
  race: () => save.race.onTime,
  halal: () => save.halalOrders,
  piano: () => save.piano.runs,
  lunch: () => save.lunch.runs,
  squirrel: () => save.squirrel.dex.length,
  lookalike: () => save.lookalike.runs,
  pianoClass: () => (save.piano.prereq?.classDone ? 1 : 0),
  pianoPractice: () => (save.piano.prereq?.practiceDone ? 1 : 0),
  rhapsody: () => (save.piano.prereq?.unlocked ? 1 : 0),
};
export type AutoKey = keyof typeof METRICS;

export const SUGGESTIONS: { key: AutoKey; text: string }[] = [
  { key: 'albert', text: '🗓️ Register on Albert (light a candle first)' },
  { key: 'race', text: '⏱️ Make it to class on time, for once' },
  { key: 'halal', text: '🥙 Get halal from Sami' },
  { key: 'chess', text: '♟️ Beat a chess hustler' },
  { key: 'piano', text: '🎹 Play a set at the piano' },
  { key: 'lunch', text: '🥡 Work a lunch rush shift' },
  { key: 'squirrel', text: '🐿️ Meet a new squirrel' },
  { key: 'lookalike', text: '🎤 Judge the look-alike contest' },
];

export const reminders = (): Reminder[] => (save.reminders ??= []);

export function addReminder(text: string, due?: number, auto?: AutoKey) {
  const r: Reminder = { id: Math.random().toString(36).slice(2, 9), text: text.trim(), done: false };
  if (due !== undefined) r.due = due;
  if (auto) r.auto = { key: auto, base: METRICS[auto]() };
  reminders().push(r);
  persist();
  return r;
}

export function toggleReminder(id: string) {
  const r = reminders().find((x) => x.id === id);
  if (!r) return;
  r.done = !r.done;
  if (!r.done && r.auto) r.auto.base = METRICS[r.auto.key](); // re-arm from now
  persist();
}

export function deleteReminder(id: string) {
  save.reminders = reminders().filter((x) => x.id !== id);
  persist();
}

export function clearDone() {
  save.reminders = reminders().filter((x) => !x.done);
  persist();
}

export const isOverdue = (r: Reminder) => !r.done && r.due !== undefined && r.due <= calendarMinutes();
export const overdueCount = () => reminders().filter(isOverdue).length;

/** "in 12 min" / "3 min late" / "11:00 AM". */
export function dueLabel(r: Reminder): string {
  if (r.due === undefined) return '';
  const diff = Math.round(r.due - calendarMinutes());
  if (r.done) return fmtClock(r.due);
  if (diff <= 0) return diff === 0 ? 'now' : `${-diff} min late`;
  if (diff < 60) return `in ${diff} min`;
  return fmtClock(r.due);
}

/** Called every frame-ish from the world loop: fire due pings and auto-complete tasks. */
export function checkReminders() {
  const list = save.reminders;
  if (!list?.length) return;
  let changed = false;
  for (const r of list) {
    if (r.done) continue;
    if (r.auto && METRICS[r.auto.key]() > r.auto.base) {
      r.done = true;
      changed = true;
      toast(`✅ Done: ${r.text}`, 'good', 3200);
      continue;
    }
    if (!r.pinged && r.due !== undefined && r.due <= calendarMinutes()) {
      r.pinged = true;
      changed = true;
      toast(`🔔 Reminder: ${r.text}`, 'info', 5000);
    }
  }
  if (changed) persist();
}
