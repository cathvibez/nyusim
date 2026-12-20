// Orientation Week: which task belongs to which day.
//
import { COLLECTIBLES, foundCount } from './collectibles';
import type { AutoKey } from '../game/reminders';
import { firstSession } from '../game/schedule';
import { save, fmtClock, currentDay } from '../game/state';

export interface DayTask {
  id: string;
  /** What the player sees in the To-do app. */
  text: string;
  /** How the game knows it's done: a stat from game/reminders.ts METRICS, or a check of its own. */
  check: AutoKey | (() => boolean);
  day?: number;
  required?: boolean;
  /** One short line: where to go. */
  where?: string;
  pin?: string;
  /** Said while it's still undone and the day is nearly over (11 PM, trying to sleep). */
  todo?: string;
  /** Said when the day ends without it. */
  missed?: string;
}

const flag = (k: string) => () => !!save.flags[k];

export const sideByNpc: Record<string, string> = {
  teddy: 'chess', piano: 'piano', halal: 'lunchrush', hazel: 'squirrel', ari: 'heist', host: 'lookalike',
};

export const assignment = 'First assignment. Bring back a picture of the Manhattan Bridge from DUMBO. Take the downtown F from W 4 St to York St.';

export const TASKS: DayTask[] = [
  {
    id: 'nyu_id', day: 1, required: true, text: 'Get your NYU ID', check: flag('nyuId'),
    where: 'Kimmel · NYU ID desk', pin: 'NYU ID desk',
  },
  {
    id: 'lunch', day: 1, required: true, text: 'Eat your first lunch', check: 'halal',
    where: 'Sami’s cart · south side of the park', pin: "Sami's cart",
  },
  {
    id: 'albert', day: 1, required: true, text: 'Register on Albert',
    check: () => !!save.albert.schedule?.length,
    where: 'Bobst · enroll in at least one course', pin: 'Bobst',
  },
  {
    id: 'checkin', day: 1, required: true, text: 'Move into Goddard Hall', check: flag('goddardCheckin'),
    where: 'Goddard Hall · front desk', pin: 'Goddard Hall',
  },
  {
    id: 'silver', day: 2, required: true, text: 'Attend your first class', check: flag('firstClass'),
    get where() {
      const course = firstSession();
      return course ? `${course.room} · ${fmtClock(course.start)} · ${course.title}` : 'Silver · meet Reggie at the entrance';
    }, pin: 'Silver',
  },
  {
    id: 'brooklyn', day: 2, text: 'Ride to Brooklyn', check: flag('arrivedBrooklyn'),
    where: 'W 4 St station · Downtown F to York St', pin: 'W 4 St station',
  },
  {
    id: 'photo', day: 2, text: 'Photograph the bridge', check: () => !!save.photos?.dumbo,
    where: 'DUMBO · return via W 4 St for the shot', pin: 'W 4 St station',
  },
  // ---- optional, any day
  { id: 'lost', text: '🎒 Find all eight park items', check: () => foundCount() === COLLECTIBLES.length },
  { id: 'heist', text: '🐿️ Return Ari’s AirPods', check: () => save.squirrel.heistWins > 0 },
  { id: 'chess', text: '♟️ Beat a chess hustler', check: 'chess' },
  { id: 'piano', text: '🎹 Play a set at the piano', check: 'piano' },
  { id: 'lunchrush', text: '🥡 Work a lunch rush shift', check: 'lunch' },
  { id: 'squirrel', text: '🐿️ Meet a squirrel', check: 'squirrel' },
  { id: 'lookalike', text: '👀 Play Look-alike', check: 'lookalike' },
];

export function bedtimeChoices(warning: string | null) {
  return [
    warning ? { text: 'I can barely keep my eyes open.', detail: `Redo Day ${currentDay()}` }
      : { text: 'Yeah, I’m calling it.', detail: 'Sleep' },
    'Not yet.',
  ];
}
