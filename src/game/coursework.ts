import { examSlot } from './term';
import { MIDNIGHT } from '../config';
import type { Course } from '../content/courses';
import { examFor } from '../content/exams';
import { promptsFor } from '../content/lectures';
import { enrolledCourses } from './schedule';
import { advanceMinutes, currentDay, persist, save, session } from './state';

export type Kind = 'homework' | 'exam';
export type StudyPlace = 'Goddard Hall' | 'Bobst';
export type Desk = { place: StudyPlace; friends: string[] } | { place: 'classroom' };
export interface Unit {
  slot: ReturnType<typeof examSlot>;
  partners?: string[];
  posted: number;
  reviewed: number[];
  homework: boolean[];
  exam: boolean[];
  retry?: string;
}
export const newUnit = (posted: number, course: Course): Unit => ({ posted, slot: examSlot(course, posted), reviewed: [], homework: [], exam: [] });
export const kinds: Kind[] = ['homework', 'exam'];
export const due = (unit: Unit, kind: Kind) => kind === 'homework' ? unit.posted + 2 : unit.slot.day;
export const units = (course: Course) => save.coursework?.[course.id] ?? [];
/** A completed lecture posts a unit. Enrollment alone does not unlock study. */
export const studyCourses = () => enrolledCourses().filter(course => units(course).length);
export const minutes = { homework: 5, exam: 10, review: 5 };
export const notesFor = (course: Course) => promptsFor(course.id).flatMap(([topic, blank, term], index) => {
  const text = blank.replace('___', term);
  return save.grades?.[course.id]?.notes.includes(text) ? [{ topic, blank, text, index }] : [];
});

export function examOn(course: Course, day: number) {
  return units(course).find(unit => unit.slot.day === day);
}

export function postWork(course: Course) {
  const past = units(course);
  const last = past.at(-1);
  if (last && due(last, 'exam') >= currentDay()) return;
  (save.coursework ??= {})[course.id] = [...past, newUnit(currentDay(), course)];
}

export function score(unit: Unit, kind: Kind) {
  const answers = unit[kind];
  if (answers.length === 3) return Math.round(100 * answers.filter(Boolean).length / answers.length);
  const cutoff = kind === 'exam' ? unit.slot.end : MIDNIGHT;
  if (currentDay() > due(unit, kind) || (currentDay() === due(unit, kind) && session.clock >= cutoff)) return 0;
}

export function courseScore(course: Course, lecture: number) {
  let total = lecture * 30, weights = 30;
  for (const kind of kinds) {
    const marks = units(course).map(u => score(u, kind)).filter(n => n !== undefined);
    if (!marks.length) continue;
    const weight = kind === 'exam' ? 50 : 20;
    total += weight * marks.reduce((sum, n) => sum + n, 0) / marks.length;
    weights += weight;
  }
  return Math.round(total / weights);
}

// Replace the unit and its array so the morning checkpoint stays immutable.
function commit(course: Course, unit: Unit, changes: Partial<Unit>, cost: number, desk: Desk) {
  if (desk.place !== 'classroom' && desk.friends.length) {
    const partners = new Set(unit.partners);
    for (const id of desk.friends) {
      if (partners.has(id)) continue;
      partners.add(id);
      save.friendship[id] = (save.friendship[id] ?? 0) + 1;
    }
    changes.partners = [...partners];
  }
  save.coursework![course.id] = units(course).map(u => u === unit ? { ...u, ...changes } : u);
  advanceMinutes(cost);
  persist();
}

export function review(course: Course, unit: Unit, index: number, desk: Desk) {
  if (desk.place === 'classroom' || units(course).at(-1) !== unit || unit.exam.length || unit.retry || score(unit, 'exam') !== undefined ||
    unit.reviewed.includes(index) || !notesFor(course).some(n => n.index === index) ||
    session.clock + minutes.review >= MIDNIGHT) return;
  commit(course, unit, { reviewed: [...unit.reviewed, index] }, minutes.review, desk);
}

export function available(unit: Unit, kind: Kind, desk: Desk) {
  if (score(unit, kind) !== undefined || currentDay() < unit.posted) return false;
  if (kind === 'homework') return desk.place !== 'classroom' && session.clock + minutes.homework < MIDNIGHT;
  return desk.place === 'classroom' && currentDay() === unit.slot.day && session.clock >= unit.slot.start &&
    session.clock + minutes.exam <= unit.slot.end;
}

export function question(course: Course, unit: Unit, kind: Kind) {
  const i = unit[kind].length;
  const [topic, blank, term, wrong] = promptsFor(course.id)[i];
  const [prompt, answer, ...others] = kind === 'exam' ? examFor(course.id)[i] : [blank, term, wrong];
  const choices = [...others];
  choices.splice((unit.posted + i + course.id.length) % (others.length + 1), 0, answer);
  return { topic, prompt, answer, choices };
}

export function respond(course: Course, unit: Unit, kind: Kind, choice: string, desk: Desk) {
  if (units(course).at(-1) !== unit || !available(unit, kind, desk)) return;
  const { answer, choices } = question(course, unit, kind);
  if (!choices.includes(choice) || (kind === 'exam' && choice === unit.retry)) return;
  const correct = choice === answer;
  // A reviewed question keeps its retry inside the same ten-minute block.
  if (kind === 'exam' && !correct && !unit.retry && unit.reviewed.includes(unit.exam.length)) {
    commit(course, unit, { retry: choice }, 0, desk);
    return;
  }
  commit(course, unit, { [kind]: [...unit[kind], correct], ...(kind === 'exam' && { retry: undefined }) },
    minutes[kind], desk);
}
