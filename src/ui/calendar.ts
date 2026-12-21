import { examOn, units, type StudyPlace } from '../game/coursework';
import { coursework, schoolDate, workEvents } from './coursework';
export { schoolDate } from './coursework';
import { average } from '../game/lecture';
import { advisorRoom } from '../content/advising';
import { visitMinutes, visitStatus, type Appointment } from '../game/advising';
import type { Course } from '../content/courses';
import { canAttend, classStatus, classTrip, enrolledCourses, meetingsOn, weekdays } from '../game/schedule';
import { currentDay, fmtClock, save, session } from '../game/state';
import { el } from './dom';
import './calendar.css';

export interface CalendarActions {
  studyRoute(place: StudyPlace): void;
  mail(): void;
  bobst(): void;
  routeMap?(course: Course): HTMLCanvasElement | undefined;
  walkMinutes(course: Course): number;
  attend(course: Course, run: boolean): void;
}

export function openCalendar(screen: HTMLElement, home: () => void, albert: () => void, actions: CalendarActions, selected?: Course | 'advising') {
  const today = currentDay();
  let day = today;
  const button = (text: string, onClick: () => void, className = '') => el('button', { text, onClick, className });
  const date = () => schoolDate(day).toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' });
  function page(title: string, back: () => void) {
    const body = el('section', { className: 'calendar' });
    screen.replaceChildren(el('div', { className: 'phone-page-head' }, [
      button('‹ Back', back, 'back'), el('b', { text: title }),
      button('Today', () => { day = today; render(); }, 'cal-today'),
    ]), body);
    screen.scrollTop = 0;
    return body;
  }
  const work = coursework(page, render, course => { day = today; detail(course); }, actions.studyRoute);
  function appointment(v: Appointment) {
    day = v.day;
    const body = page(date(), render);
    const status = visitStatus(v);
    body.append(el('div', { className: 'cal-detail visit-event' }, [
      el('small', { text: 'Academic Advising · ' + status }), el('h2', { text: 'Mr. Rivera' }),
      el('b', { text: fmtClock(v.start) + ' – ' + fmtClock(v.start + visitMinutes) }),
      el('p', { text: '📍 ' + advisorRoom }),
    ]));
    if (v.note) body.append(el('p', { text: v.note }));
    if (status === 'Confirmed') {
      body.append(el('p', { text: day === today ? 'Enter Bobst and ask for Mr. Rivera. You can wait inside if you’re early.' : 'Meet at Bobst on Day ' + day + '.' }));
      if (day === today) body.append(button('Show Bobst on map', actions.bobst, 'cal-primary'));
    }
    body.append(button(status === 'Confirmed' ? 'Manage appointment' : 'Open advisor email', actions.mail, 'cal-secondary'));
  }
  function detail(course: Course) {
    const body = page(date(), render);
    const status = classStatus(course, day);
    const exam = examOn(course, day);
    body.append(el('div', { className: 'cal-detail' }, [
      el('small', { text: (exam ? 'Exam · ' : '') + course.code }), el('h2', { text: course.title }),
      el('p', { text: course.professor + ' · ' + course.credits + ' credits' }),
      el('b', { text: fmtClock(course.start) + ' – ' + fmtClock(course.end) }),
      el('p', { text: '📍 ' + course.room }),
    ]));
    if (status) body.append(el('strong', { text: status }));
    const grade = average(course);
    if (grade) body.append(el('p', { text: 'Course average · ' + grade }));
    if (units(course).length) body.append(button('Homework & exams', work.list, 'work-link'));
    if (day !== today) return;
    if (!canAttend(course)) {
      if (!status || status === 'In progress') body.append(el('p', { text: 'Meet Reggie at Silver before attending other classes.' }));
      return;
    }
    const walk = actions.walkMinutes(course);
    const trip = classTrip(course, walk);
    const map = walk && actions.routeMap?.(course);
    if (map) body.append(map);
    body.append(el('p', { text: walk ? '🚶 ' + walk + ' min walk · Arrive ' + fmtClock(trip.arrival) : 'You’re at the entrance.' }));
    if (trip.makeup) body.append(el('p', { text: 'Reggie can get you into a 15-minute make-up session.' }));
    if (trip.dash) body.append(button('Run to class', () => actions.attend(course, true), 'cal-primary'));
    if (trip.arrival < trip.end) body.append(button(
      (trip.dash ? 'Walk in late' : trip.makeup ? 'Join make-up' : exam ? 'Attend exam' : 'Attend') + ' until ' + fmtClock(trip.end),
      () => actions.attend(course, false), trip.dash ? 'cal-secondary' : 'cal-primary'));
    else body.append(el('p', { text: 'Class will end before you get there on foot.' }));
  }
  function move(delta: number) {
    day = Math.max(1, day + delta);
    render();
  }
  function render() {
    const body = page('Calendar', home);
    const start = day - (day - 1) % 7;
    const prev = button('‹', () => move(-7));
    prev.disabled = start === 1;
    prev.ariaLabel = 'Previous week';
    const next = button('›', () => move(7));
    next.ariaLabel = 'Next week';
    body.append(el('div', { className: 'cal-month' }, [prev, el('b', { text: date() + ' · Day ' + day }), next]));
    const eventsDue = workEvents();
    const strip = el('div', { className: 'cal-week' });
    weekdays.forEach((label, i) => {
      const d = start + i;
      const tab = button('', () => { day = d; render(); });
      tab.setAttribute('aria-pressed', String(day === d));
      tab.append(el('small', { text: label }), el('b', { text: String(schoolDate(d).getUTCDate()) }));
      if (meetingsOn(d).length) tab.className = 'has-class';
      if (save.advising?.day === d) tab.classList.add('has-visit');
      for (const event of eventsDue) if (event.day === d) tab.classList.add('has-' + event.kind);
      strip.append(tab);
    });
    body.append(strip);
    if (eventsDue.length) body.append(button('Homework & exams  ›', work.list, 'work-link'));
    const deadlines = eventsDue.filter(e => e.day === day);
    for (const event of deadlines) body.append(work.entry(event));
    let x = 0, y = 0;
    body.ontouchstart = e => { x = e.touches[0].clientX; y = e.touches[0].clientY; };
    body.ontouchend = e => {
      const dx = e.changedTouches[0].clientX - x;
      if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(e.changedTouches[0].clientY - y) * 2) move(dx < 0 ? 1 : -1);
    };
    const courses = meetingsOn(day);
    const visit = save.advising?.day === day ? save.advising : undefined;
    if (!courses.length && !visit) {
      if (deadlines.length) return;
      const enrolled = enrolledCourses().length;
      body.append(el('p', { className: 'cal-empty', text: enrolled ? 'No classes scheduled' : 'Your schedule is empty' }));
      if (enrolled) {
        for (let offset = 1; offset <= 7; offset++) {
          const next = meetingsOn(day + offset)[0];
          if (!next) continue;
          const weekday = weekdays[(day + offset - 1) % 7];
          body.append(button(weekday + ' · ' + fmtClock(next.start) + ' · ' + next.title + ' →', () => move(offset), 'cal-primary'));
          break;
        }
      }
      body.append(button(enrolled ? 'View Albert' : 'Register in Albert', albert, enrolled ? 'cal-secondary' : 'cal-primary'));
      return;
    }
    const grid = el('div', { className: 'cal-grid' });
    const scale = 1.12;
    const top = (minutes: number) => (minutes - 480) * scale + 12 + 'px';
    for (let hour = 8; hour <= 16; hour++) {
      const line = el('span', { text: fmtClock(hour * 60).replace(':00', '') });
      line.style.top = top(hour * 60);
      grid.append(line);
    }
    for (const c of courses) {
      const event = button('', () => detail(c), 'cal-event');
      event.style.top = top(c.start);
      event.style.height = (c.end - c.start) * scale - 2 + 'px';
      const status = classStatus(c, day);
      if (examOn(c, day)) event.classList.add('exam');
      event.append(el('b', { text: (examOn(c, day) ? 'Exam · ' : '') + c.title }), el('small', { text: c.room + ' · ' + fmtClock(c.start) }),
        el('small', { text: status || 'Until ' + fmtClock(c.end) }));
      grid.append(event);
    }
    if (visit) {
      const event = button('', () => appointment(visit), 'cal-event visit-event');
      event.style.top = top(visit.start);
      event.style.height = visitMinutes * scale - 2 + 'px';
      event.append(el('b', { text: 'Mr. Rivera · Bobst' }), el('small', { text: fmtClock(visit.start) + ' · ' + visitStatus(visit) }));
      for (const [i, c] of courses.entries()) {
        if (c.end <= visit.start || c.start >= visit.start + visitMinutes) continue;
        (grid.querySelectorAll<HTMLElement>('.cal-event')[i]).style.right = '42%';
        event.style.left = '59%';
      }
      grid.append(event);
    }
    if (day === today && session.clock >= 480 && session.clock < 960) {
      const now = el('i', { text: fmtClock(session.clock).split(' ')[0] });
      now.style.top = top(session.clock);
      grid.append(now);
    }
    const timeline = el('div', { className: 'cal-timeline' }, [grid]);
    body.append(timeline);
    const events = visit ? [...courses, { start: visit.start, end: visit.start + visitMinutes }].sort((a, b) => a.start - b.start) : courses;
    const focus = events.find(c => day !== today || c.end > session.clock) ?? events[0];
    timeline.scrollTop = Math.max(0, (focus.start - 480) * scale - 65);
  }
  if (selected === 'advising' && save.advising) appointment(save.advising);
  else if (selected && selected !== 'advising') detail(selected);
  else render();
}
