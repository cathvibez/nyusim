// Side quest: "Prereq: Piano 101".
// Rhapsody in Blue is locked on Piano Guy's setlist. Try to play it and he sends you to take
// Piano 101 at Steinhardt (Pless Hall, east side of the park), then to practice the opening line.
// Come back after both and he hands you the bench.
import { save, persist } from './state';
import { addReminder, reminders } from './reminders';

export type QuestStep = 'not-started' | 'class' | 'practice' | 'return' | 'done';

const pq = () => (save.piano.prereq ??= {});

/** Anyone who already played Rhapsody before the lock existed keeps it. */
export function rhapsodyUnlocked(): boolean {
  const p = save.piano.prereq;
  if (p?.unlocked) return true;
  const songs = save.piano.songs ?? {};
  return !p?.started && (songs.rhapsody !== undefined || songs.opening !== undefined);
}

export function questStep(): QuestStep {
  if (rhapsodyUnlocked()) return 'done';
  const p = save.piano.prereq;
  if (!p?.started) return 'not-started';
  if (!p.classDone) return 'class';
  if (!p.practiceDone) return 'practice';
  return 'return';
}

export function startQuest() {
  if (pq().started) return;
  pq().started = true;
  // Show up in the phone's Reminders app; each one ticks itself off when done.
  const have = new Set(reminders().map((r) => r.auto?.key));
  if (!have.has('pianoClass')) addReminder('🎹 Take Piano 101 at Steinhardt (Pless Hall, east side)', undefined, 'pianoClass');
  if (!have.has('pianoPractice')) addReminder('🎼 Practice the Rhapsody opening at the piano', undefined, 'pianoPractice');
  if (!have.has('rhapsody')) addReminder('🎆 Show Piano Guy you’re ready for Gershwin', undefined, 'rhapsody');
  persist();
}

export function finishClass() { pq().classDone = true; persist(); }
export function finishPractice() { pq().practiceDone = true; persist(); }
export function unlockRhapsody() { pq().started = true; pq().unlocked = true; persist(); }
