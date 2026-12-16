import { CATALOG, type Course } from '../content/courses';
import { advanceMinutes, bumpFriend, currentDay, dailyStats, save, session } from './state';

export const weekdays = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
export const enrolledCourses = () => CATALOG.filter(c => save.albert.schedule?.includes(c.id)).sort((a,b) => a.start-b.start);
export function nextMeeting() {
  const courses = enrolledCourses();
  const day = currentDay();
  for (let offset = 0; offset <= 7; offset++) {
    const index = (day - 1 + offset) % 7;
    const course = courses.find(c => c.days.includes('MTWRFSU'[index])
      && (offset > 0 || (session.clock < c.end && save.race.attendance?.[c.id]?.day !== day)));
    if (course) return { course, offset, weekday: weekdays[index] };
  }
}

export function attend(course: Course, grade: string, onTime: boolean) {
  const record = save.race.attendance ??= {};
  const prior = record[course.id];
  record[course.id] = { day: currentDay(), grade, visits: (prior?.visits ?? 0) + 1 };
  dailyStats().classes++;
  advanceMinutes(Math.max(0, course.end - session.clock));
  if (onTime) bumpFriend(course.professor);
}
