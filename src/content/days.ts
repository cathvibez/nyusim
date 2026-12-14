// Orientation Week: which task belongs to which day.
//
// A task with no `day` is optional and can be done any time (that's every task right now).
// Give a task `day: 2, required: true` and it becomes a must-do for day 2: if day 2 ends
// without it, the player replays day 2 from its start (once the dayRetry feature is on).
// A must-do finished early (say on day 1) counts. A day ends at midnight, or when you sleep at
// Goddard Hall; the next day starts at 8:00 AM (see advanceToNextDay in game/state.ts).
import type { AutoKey } from '../game/reminders';

export interface DayTask {
  id: string;
  /** What the player sees, e.g. in the phone's Reminders. */
  text: string;
  /** How the game knows it's done: one of the stats in game/reminders.ts METRICS. */
  check: AutoKey;
  day?: number;
  required?: boolean;
}

export const TASKS: DayTask[] = [
  { id: 'albert', text: '🗓️ Register on Albert', check: 'albert' },
  { id: 'race', text: '⏱️ Make it to class on time', check: 'race' },
  { id: 'halal', text: '🥙 Get halal from Sami', check: 'halal' },
  { id: 'chess', text: '♟️ Beat a chess hustler', check: 'chess' },
  { id: 'piano', text: '🎹 Play a set at the piano', check: 'piano' },
  { id: 'lunch', text: '🥡 Work a lunch rush shift', check: 'lunch' },
  { id: 'squirrel', text: '🐿️ Meet a squirrel', check: 'squirrel' },
  { id: 'lookalike', text: '👀 Play Look-alike', check: 'lookalike' },
];
