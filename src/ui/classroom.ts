import { average, mark } from '../game/lecture';
import { available, examOn, score } from '../game/coursework';
import { currentDay } from '../game/state';
import { paper } from './coursework';
import { openLecture } from './lecture';
import type { Course } from '../content/courses';
import { assignment } from '../content/days';
import { instructor, openingLine, type Classmate } from '../content/classroom';
import { classroomSession, seats } from '../game/classroom';
import { firstSession } from '../game/schedule';
import { advanceMinutes, fmtClock, save, session } from '../game/state';
import { el, uiRoot } from './dom';
import { deskX, deskY, roomArt, type Walker } from './classroomArt';
import './classroom.css';

export function openClassroom(course: Course, grade: string, onTime: boolean, done: () => void) {
  const exam = examOn(course, currentDay());
  const lesson = classroomSession(course, grade, onTime);
  const welcome = firstSession()?.id === course.id;
  const root = el('dialog', { className: 'classroom', attrs: { 'aria-label': course.title } });
  const clock = el('strong');
  const canvas = el('canvas', { attrs: { 'aria-label': 'Classroom with three rows of desks' } });
  const targets = el('div', { className: 'room-targets' });
  const room = el('div', { className: 'room-stage' }, [canvas, targets]);
  const portraits = el('div', { className: 'room-portraits', attrs: { 'aria-hidden': 'true' } });
  function showPeople(people: { sprite: string; name: string }[]) {
    portraits.replaceChildren(...people.map(person => {
      const photo = el('div', { className: 'room-photo' });
      const img = el('img', { attrs: { src: 'sprites/' + person.sprite + '.png', alt: '' } });
      if (person.sprite.startsWith('npc_')) img.className = 'room-full';
      photo.append(el('div', {}, [img]), el('b', { text: person.name }));
      return photo;
    }));
  }
  showPeople([instructor(course)]);
  const panel = el('div', { className: 'room-panel', attrs: { 'aria-live': 'polite' } });
  const hint = el('span', { text: 'Entering ' + course.room + '…' });
  const heading = el('div', { className: 'room-heading' }, [
    el('div', {}, [el('b', { text: (exam ? 'Exam · ' : '') + course.title }), el('small', { text: course.room + ' · ' + course.professor })]), clock,
  ]);
  root.append(el('div', { className: 'room-layout' }, [heading, room, portraits, panel]));
  panel.append(hint);
  uiRoot.append(root);
  root.showModal();
  const art = roomArt(canvas, course);
  const walker: Walker = { x: 31, y: 87, direction: 0, frame: 0 };
  let raf = 0;
  let selected = -1;
  let lectureBack: (() => void) | undefined;
  let closed = false;
  function updateClock() { clock.textContent = fmtClock(session.clock); }
  updateClock();
  function close() {
    if (closed) return;
    closed = true;
    cancelAnimationFrame(raf);
    art.dispose();
    window.removeEventListener('keydown', keys, true);
    root.close();
    root.remove();
    done();
  }
  const button = (text: string, onClick: () => void, className = '') =>
    el('button', { text, onClick, className });
  const action = (text: string, onClick: () => void) => button(text, onClick, 'room-action');
  function keys(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      e.preventDefault(); e.stopImmediatePropagation();
      if (lectureBack) lectureBack();
      else if (selected >= 0 && panel.querySelector('.room-chat')) seated();
      else close();
      return;
    }
    const buttons = [...root.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
    if (!buttons.length) return;
    const index = buttons.findIndex(b => b === document.activeElement);
    const arrows: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, ArrowUp: -2, ArrowDown: 2 };
    if (e.key in arrows) {
      e.preventDefault(); e.stopImmediatePropagation();
      const delta = index < 0 ? 1 : buttons.length <= 3 ? Math.sign(arrows[e.key]) : arrows[e.key];
      buttons[(index + delta + buttons.length) % buttons.length].focus();
    } else if (['Enter', ' ', 'e', 'E'].includes(e.key)) {
      e.preventDefault(); e.stopImmediatePropagation();
      if (!e.repeat) buttons[Math.max(0, index)].click();
    }
  }
  window.addEventListener('keydown', keys, true);
  root.oncancel = e => e.preventDefault();
  function walk(x: number, y: number, after: () => void) {
    const from = { ...walker };
    const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 :
      Math.max(250, Math.hypot(x-from.x, y-from.y) * 5);
    const start = performance.now();
    walker.direction = x > from.x ? 2 : x < from.x ? 1 : y < from.y ? 3 : 0;
    const tick = (now: number) => {
      const t = duration ? Math.max(0, Math.min(1, (now-start)/duration)) : 1;
      walker.x = Math.round(from.x + (x-from.x)*t);
      walker.y = Math.round(from.y + (y-from.y)*t);
      walker.frame = t === 1 ? 0 : Math.floor(Math.max(0,now-start)/75)%8;
      art.paint(walker);
      if (t < 1) raf = requestAnimationFrame(tick);
      else after();
    };
    raf = requestAnimationFrame(tick);
  }
  function target(row: number, column: number, label: string, onClick: () => void, chat = false) {
    const b = button('', onClick, chat ? 'room-person' : 'room-seat');
    b.setAttribute('aria-label', label);
    b.title = label;
    b.dataset.desk = String(row * 5 + column);
    b.append(el('span', { text: chat ? '•••' : '↓', attrs: { 'aria-hidden': 'true' } }));
    if (!chat) {
      const seat = seats.find(s => s.row === row && s.column === column)!;
      b.onfocus = b.onpointerenter = () => showPeople(seat.neighbors);
    }
    targets.append(b);
    art.align();
  }
  function choose() {
    art.paint(walker);
    panel.replaceChildren(el('b', { text: 'Pick an open seat' }),
      el('small', { text: onTime ? 'Class starts at ' + fmtClock(course.start) : 'Class is already in session' }),
      button('Leave classroom', close, 'room-leave'));
    seats.forEach(({row, column, neighbors}, i) => {
      const label = ['Front','Middle','Back'][row] + ' row · Sit between ' + neighbors[0].name + ' and ' + neighbors[1].name;
      target(row, column, label, () => {
        targets.replaceChildren();
        panel.replaceChildren(el('b', { text: 'Finding your seat…' }));
        const aisle = deskY(row) - 39;
        const x = deskX(column);
        showPeople(neighbors);
        const cross = () => walk(x, aisle, () => walk(x, deskY(row) - 4, () => {
          selected = i;
          seated();
        }));
        if (Math.abs(walker.y - aisle) < 5) cross();
        else walk(31, aisle, cross);
      });
    });
  }
  function seated() {
    updateClock();
    targets.replaceChildren();
    const seat = seats[selected];
    art.paint(undefined, seat.row * 5 + seat.column);
    showPeople(seat.neighbors);
    const available = lesson.canChat() && seat.neighbors.some(c => !lesson.talked.has(c.id));
    if (available) seat.neighbors.forEach((person, i) => {
      if (!lesson.talked.has(person.id)) target(seat.row, seat.column + (i ? 1 : -1),
        'Talk to ' + person.name, () => talk(person), true);
    });
    panel.replaceChildren(el('b', { text: available ? 'Say hi to a neighbor' : onTime ? 'Ready for class?' : 'You slip into your seat.' }),
      el('small', { text: available ? 'Class starts at ' + fmtClock(course.start) : course.professor + ' · ' + course.room }),
      exam ? action(exam.exam.length || exam.retry ? 'Resume exam' : 'Start exam', takeExam)
        : action(session.clock < course.start ? 'Wait for class' : 'Join lecture', lecture));
  }
  function talk(person: Classmate) {
    targets.replaceChildren();
    showPeople([person]);
    const line = el('div', { className: 'room-chat' }, [
      el('b', { text: person.name }),
      el('span', { text: save.friendship[person.id] ? person.again : person.hello }),
    ]);
    const replies = el('div', { className: 'room-replies' });
    for (const [reply, response] of person.replies) replies.append(button(reply, () => {
      lesson.chat(person.id);
      updateClock();
      line.lastElementChild!.textContent = response;
      replies.replaceChildren(action('Back to my seat', seated));
    }));
    panel.replaceChildren(line, replies);
  }
  function takeExam() {
    targets.replaceChildren();
    advanceMinutes(Math.max(0, course.start - session.clock));
    const seat = seats[selected];
    const desk = { place: 'classroom' } as const;
    root.classList.add('taking-exam');
    const paint = () => {
      if (!available(examOn(course, currentDay())!, 'exam', desk)) lesson.finish();
      updateClock();
      art.paint(undefined, seat.row * 5 + seat.column, 'notes', 'Exam · ' + fmtClock(course.end));
    };
    const report = () => {
      lesson.finish();
      updateClock();
      const result = score(examOn(course, currentDay())!, 'exam')!;
      panel.replaceChildren(el('b', { text: 'Exam · ' + mark(result) }),
        el('small', { text: 'Course average · ' + average(course) }), action('Head outside', close));
    };
    lectureBack = close;
    paint();
    paper(panel, course, desk, report, paint);
  }
  function lecture() {
    targets.replaceChildren();
    advanceMinutes(Math.max(0, course.start - session.clock));
    updateClock();
    const seat = seats[selected];
    art.paint(undefined, seat.row * 5 + seat.column);
    showPeople([instructor(course)]);
    lectureBack = openLecture(panel, course, onTime, welcome ? assignment : openingLine(course), (topic, activity) => {
      updateClock();
      art.paint(undefined, seat.row * 5 + seat.column, activity, topic);
    }, lesson.finish, close);
  }
  art.paint();
  void art.ready.then(() => { if (!closed) walk(31, 114, choose); });
  return close;
}
