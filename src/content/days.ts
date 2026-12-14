// Orientation Week: which task belongs to which day.
//
// Story: you're an international student starting at NYU's College of Arts and Science (CAS).
// No classes during orientation week. Keep at most 3 must-dos per day.
//
// A task with `day` + `required: true` is a must-do for that day: if the day ends (midnight, or
// sleeping at Goddard) without it, the player replays that day. A must-do finished early counts.
// Tasks with no `day` are optional and can be done any time.
//
// `where` is the one line the phone's To-do app shows. `todo` is what your character thinks while it's
// still undone (the 11 PM reminder, trying to sleep early). `missed` is what they say when the day ended
// without it (in character, and it names the next step). `needs` blocks a task until another
// is done; `blocked` is what you say if you try it too early.
import type { AutoKey } from '../game/reminders';
import { save } from '../game/state';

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
  /** Said while it's still undone and the day is nearly over (11 PM, trying to sleep). */
  todo?: string;
  /** Said when the day ends without it. */
  missed?: string;
  /** Another task's id that has to be done first. */
  needs?: string;
  /** Said when you try this before `needs` is done. */
  blocked?: string;
}

const flag = (k: string) => () => !!save.flags[k];

export const TASKS: DayTask[] = [
  // ---- Day 1: arrive with your luggage, get your ID, get into your dorm, eat
  {
    id: 'nyu_id', day: 1, required: true, text: '🪪 Get your NYU ID', check: flag('nyuId'),
    where: 'ID desk at Kimmel, Washington Sq South',
    todo: 'Wait, I still don’t have my NYU ID. The ID desk is at Kimmel.',
    missed: 'Dang it, I never got my NYU ID. First thing: the ID desk at Kimmel.',
  },
  {
    id: 'checkin', day: 1, required: true, text: '🧳 Check in at Goddard Hall', check: flag('goddardCheckin'),
    where: 'Goddard Hall, Washington Sq East', needs: 'nyu_id',
    todo: "Wait, I haven't checked in yet. Goddard is on Washington Sq East.",
    missed: "Dang it, I'm still dragging my luggage around. I need to check in at Goddard on Washington Sq East.",
    blocked: 'Dang it, I guess I have to get my NYU ID first before I can check in to Goddard.',
  },
  {
    id: 'lunch', day: 1, required: true, text: "🥙 Eat lunch at Sami's", check: 'halal',
    where: "Sami's cart, Washington Sq South",
    todo: "Wait, I haven't eaten anything today. Sami's cart is on Washington Sq South.",
    missed: "Dang it, I forgot to eat. Sami's cart is on Washington Sq South.",
  },
  // ---- Day 2: find your way around, register for classes
  {
    id: 'silver', day: 2, required: true, text: '🏛️ Find Silver', check: flag('foundSilver'),
    where: "Silver Center, the park's northeast corner",
    todo: "Wait, I still haven't found Silver. It's at the park's northeast corner.",
    missed: "Dang it, I still couldn't tell you which building is Silver. It's at the park's northeast corner.",
  },
  {
    id: 'albert', day: 2, required: true, text: '🗓️ Register on Albert', check: 'albert',
    where: 'Bobst computer (no US SIM yet)',
    todo: 'Wait, I haven’t registered yet. No US SIM, so it’s the computer at Bobst.',
    missed: 'Dang it, I never registered. No US SIM yet, so it has to be the computer at Bobst.',
  },
  // ---- optional, any day
  { id: 'chess', text: '♟️ Beat a chess hustler', check: 'chess' },
  { id: 'piano', text: '🎹 Play a set at the piano', check: 'piano' },
  { id: 'lunchrush', text: '🥡 Work a lunch rush shift', check: 'lunch' },
  { id: 'squirrel', text: '🐿️ Meet a squirrel', check: 'squirrel' },
  { id: 'lookalike', text: '👀 Play Look-alike', check: 'lookalike' },
];
