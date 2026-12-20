import type { Course } from '../content/courses';

export function examSlot(course: Course, posted: number) {
  let day = posted + 6;
  while (!course.days.includes('MTWRFSU'[(day - 1) % 7])) day++;
  return { day, start: course.start, end: course.end };
}
