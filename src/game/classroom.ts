import { classmates } from '../content/classroom';
import type { Course } from '../content/courses';
import { attend } from './schedule';
import { advanceMinutes, persist, save, session } from './state';

export const seats = Array.from({ length: 6 }, (_, i) => {
  const row = Math.floor(i / 2);
  const side = i % 2;
  return { row, column: 1 + 2 * side, neighbors: classmates.slice(row * 3 + side, row * 3 + side + 2) };
});

export function classroomSession(course: Course, grade: string, onTime: boolean) {
  const talked = new Set<string>();
  let finished = false;
  return {
    talked,
    canChat: () => !finished && onTime && session.clock < course.start,
    chat(id: string) {
      if (finished || !onTime || session.clock >= course.start || talked.has(id)) return;
      talked.add(id);
      advanceMinutes(Math.min(1, course.start - session.clock));
    },
    finish() {
      if (finished) return;
      finished = true;
      for (const id of talked) save.friendship[id] = (save.friendship[id] ?? 0) + 1;
      attend(course, grade, onTime);
      persist();
    },
  };
}
