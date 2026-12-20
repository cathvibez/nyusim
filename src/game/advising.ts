import { enrolledCourses, meetingsOn, scheduleReview } from './schedule';
import { advanceMinutes, currentDay, persist, save, session } from './state';
import { advisorPlan, workloadAdvice } from '../content/advising';

export interface Appointment {
  day: number;
  start: number;
  note?: string;
}

export const visitMinutes = 45;
const buffer = 10;

export function conflictsWithClass({ day, start }: Appointment) {
  return meetingsOn(day).some(c => c.start < start + visitMinutes + buffer && c.end + buffer > start);
}

export function availability() {
  const slots: Appointment[] = [];
  for (let day = currentDay(); day <= currentDay() + 7; day++) {
    if ((day - 1) % 7 >= 5) continue;
    for (const start of [570, 660, 780, 915]) {
      if (day === currentDay() && start < session.clock + buffer) continue;
      if (save.advising?.day === day && save.advising.start === start) continue;
      if (!conflictsWithClass({ day, start })) slots.push({ day, start });
    }
  }
  return slots;
}

export function visitStatus(visit: Appointment) {
  if (visit.note) return 'Completed';
  if (visit.day < currentDay() || (visit.day === currentDay() && session.clock >= visit.start + visitMinutes)) return 'Missed';
  if (conflictsWithClass(visit)) return 'Class conflict';
  return 'Confirmed';
}

export function bookVisit(slot: Appointment) {
  const available = availability().find(s => s.day === slot.day && s.start === slot.start);
  if (!available) return false;
  save.advising = available;
  persist();
  return true;
}

export function cancelVisit() {
  delete save.advising;
  persist();
}

export function finishVisit(visit: Appointment, workload: boolean) {
  if (visit !== save.advising || visit.day !== currentDay() || visitStatus(visit) !== 'Confirmed') return;
  const review = scheduleReview();
  const note = workload ? workloadAdvice(enrolledCourses()[0]) : review ? advisorPlan(review) :
    'Your credits look good. Keep a backup section in mind until you’ve been to every class once.';
  save.advising = { ...visit, note };
  advanceMinutes(visit.start + visitMinutes - session.clock);
  persist();
  return note;
}
