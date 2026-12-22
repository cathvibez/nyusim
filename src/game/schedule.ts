import { CATALOG, conflicts, type Course } from '../content/courses';
import { advanceMinutes, bumpFriend, currentDay, dailyStats, save, session } from './state';

export const weekdays = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
export const enrolledCourses = () => CATALOG.filter(c => save.albert.schedule?.includes(c.id)).sort((a,b) => a.start-b.start);
// The welcome session meets once at Silver, even for a Mon/Wed-only schedule.
export function meetingsOn(day: number) {
  const courses = enrolledCourses();
  if (save.flags.story && day === 1) return [];
  const regular = courses.filter(c => c.days.includes('MTWRFSU'[(day - 1) % 7]));
  if (!save.flags.story || day !== 2 || !courses.length) return regular;
  const course = regular[0] ?? courses[0];
  return [{ ...course, room: course.room.startsWith('Silver ') ? course.room : 'Silver 405' }, ...regular.slice(1)];
}

export function firstSession() {
  if (save.flags.story && currentDay() === 2 && !save.flags.firstClass) return meetingsOn(2)[0];
}

export function classStatus(course: Course, day: number) {
  if (save.race.attendance?.[course.id]?.day === day) return 'Attended';
  if (day !== currentDay()) return '';
  if (session.clock >= course.end) return firstSession()?.id === course.id ? 'Make-up at Silver' : 'Missed';
  return session.clock >= course.start ? 'In progress' : '';
}

export function canAttend(course: Course) {
  const status = classStatus(course, currentDay());
  const welcome = firstSession();
  return (!welcome || welcome.id === course.id) && status !== 'Attended' && status !== 'Missed';
}

/** Use the same welcome class, make-up and attendance rules as Calendar. */
export function nextMeeting() {
  const today = currentDay();
  for (let day = today; day <= today + 7; day++) {
    const course = meetingsOn(day).find(c => day !== today || canAttend(c));
    if (course) return { course, day };
  }
}

export function classTrip(course: Course, walk: number) {
  const arrival = session.clock + walk;
  const makeup = firstSession()?.id === course.id && arrival >= course.end;
  return { arrival, makeup, dash: !makeup && arrival > course.start && walk > 0,
    end: makeup ? arrival + 15 : course.end };
}

export function scheduleReview() {
  const courses = enrolledCourses();
  const credits = courses.reduce((sum, c) => sum + c.credits, 0);
  const subject = (course: Course) => course.code.replace(/-\d+$/, '');
  const duplicate = courses.find((c, i) => courses.slice(0, i).some(other => subject(other) === subject(c)));
  if (!save.albert.runs && !courses.length) return;
  if (!duplicate && credits >= 12 && credits <= 18) return;
  const suggestion = credits < 12 ? CATALOG.find(c => c.credits === 4 &&
    courses.every(other => subject(other) !== subject(c) && !conflicts(other, c))) : undefined;
  return { credits, duplicate, suggestion };
}

export function attend(course: Course, grade: string, onTime: boolean) {
  if (firstSession()?.id === course.id) {
    save.flags.firstClass = true;
    (save.subway ??= {}).unlocked = true;
  }
  const record = save.race.attendance ??= {};
  const prior = record[course.id];
  record[course.id] = { day: currentDay(), grade, visits: (prior?.visits ?? 0) + 1 };
  dailyStats().classes++;
  advanceMinutes(Math.max(0, course.end - session.clock));
  if (onTime) bumpFriend(course.professor);
}
