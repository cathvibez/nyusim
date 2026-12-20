import type { Course } from '../content/courses';
import { available, due, kinds, minutes, notesFor, question, respond, review, score, units, type Desk, type Kind, type Unit, type StudyPlace } from '../game/coursework';
import { average } from '../game/lecture';
import { enrolledCourses } from '../game/schedule';
import { currentDay, fmtClock, session } from '../game/state';
import { MIDNIGHT } from '../config';
import { el } from './dom';
import './coursework.css';

const label = { homework: 'Homework', exam: 'Exam' };
const button = (text: string, onClick: () => void, className = '') => el('button', { text, onClick, className });
const small = (text: string) => el('small', { text });
const line = (text: string) => el('p', { text });
const date = (day: number) => schoolDate(day).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
// Day 1 is Monday, September 1. Keep dates independent of local DST.
export const schoolDate = (day: number) => new Date(Date.UTC(2025, 8, day));

export function workEvents() {
  return enrolledCourses().flatMap(course => units(course).flatMap((unit, index) =>
    kinds.map(kind => ({ course, index, kind, day: due(unit, kind) })))).sort((a,b) => a.day - b.day);
}
type Event = ReturnType<typeof workEvents>[number];

function status(unit: Unit, kind: Kind) {
  const result = score(unit, kind);
  if (result !== undefined) return unit[kind].length === 3 ? 'Graded · ' + result + '%' : 'Missed · 0%';
  if (unit[kind].length || (kind === 'exam' && unit.retry)) return 'In progress';
  if (currentDay() === due(unit, kind)) return kind === 'exam' ? 'In class today' : 'Due today';
  return kind === 'exam' ? 'In class' : 'Due';
}

export function studyDeck(course: Course, index: number, desk: Desk, changed: () => void) {
  let unit = units(course)[index];
  const deck = el('section', { className: 'study-deck' });
  const cards = notesFor(course);
  if (!cards.length) return line('No notes yet. Choose Take notes in a lecture to make study cards.');
  const locked = unit.exam.length > 0 || !!unit.retry || score(unit, 'exam') !== undefined;
  let position = Math.max(0, cards.findIndex(c => !unit.reviewed.includes(c.index)));
  function draw() {
    const note = cards[position];
    const ready = unit.reviewed.includes(note.index);
    const card = button('', () => {
      if (card.classList.contains('flipped')) return draw();
      if (!ready && !locked) {
        if (session.clock + minutes.review >= MIDNIGHT) return;
        review(course, unit, note.index, desk);
        unit = units(course)[index];
      }
      card.replaceChildren(small(note.topic), line(note.text), small(locked ? 'From your notebook' : '✓ Second try earned'));
      card.classList.add('flipped');
      changed();
    }, 'study-card');
    const tooLate = !ready && !locked && session.clock + minutes.review >= MIDNIGHT;
    card.disabled = tooLate;
    card.append(small(note.topic), line(note.blank), small(tooLate ? 'Too late to study tonight' :
      ready || locked ? 'Flip card' : 'Flip & study · ' + minutes.review + ' min'));
    const nav = el('div', { className: 'study-nav' });
    const step = (n: number) => { position = (position + n + cards.length) % cards.length; draw(); };
    if (cards.length > 1) {
      const prev = button('‹', () => step(-1));
      const next = button('›', () => step(1));
      prev.ariaLabel = 'Previous note';
      next.ariaLabel = 'Next note';
      nav.append(prev, small('Note ' + (position+1) + ' / ' + cards.length), next);
    }
    deck.replaceChildren(card, nav);
    if (!locked) deck.append(small('Studying a card earns a second try on that exam topic.'));
  }
  draw();
  return deck;
}

export function coursework(page: (title: string, back: () => void) => HTMLElement, calendar: () => void,
  attend: (course: Course) => void, route: (place: StudyPlace) => void) {
  function list() {
    const body = page('Coursework', calendar);
    const events = workEvents();
    for (const done of [false,true]) {
      const group = events.filter(e => (score(units(e.course)[e.index], e.kind) !== undefined) === done);
      if (group.length) body.append(el('h3', { text: done ? 'Results' : 'Upcoming' }), ...group.map(e => entry(e, list)));
    }
    body.append(small('Course grade · Lectures 30% · Homework 20% · Exams 50%. Only graded categories count.'));
  }

  function entry(event: Event, back = calendar) {
    const { course, index, kind, day } = event;
    const unit = units(course)[index];
    const item = button('', () => detail(event, back), 'work-entry ' + kind);
    item.append(el('b', { text: label[kind] + ' ' + (index+1) + ' · ' + course.title }),
      small(status(unit, kind) + ' · ' + date(day)));
    return item;
  }

  function detail(event: Event, back: () => void) {
    const { course, index, kind, day } = event;
    const unit = units(course)[index];
    const body = page(label[kind] + ' ' + (index+1), back);
    const time = small('Now · ' + fmtClock(session.clock));
    body.classList.add('work-detail');
    body.append(el('div', { className: 'cal-detail ' + kind }, [
      el('h2', { text: course.title }),
      el('b', { text: date(day) + ' · ' + (kind === 'exam' ? 'Exam day' : 'Due date') }),
      line(status(unit, kind) + ' · ' + average(course) + ' course average'), time,
    ]));
    if (score(unit, kind) !== undefined) {
      body.append(line(unit[kind].length === 3 ? unit[kind].filter(Boolean).length + ' of 3 correct' : 'Deadline passed before submission.'));
      return;
    }
    if (kind === 'exam') {
      body.append(line(course.room + ' · ' + fmtClock(course.start) + ' – ' + fmtClock(course.end)),
        line('Closed book · Three questions. Take your seat and finish before class ends.'));
      if (day === currentDay()) body.append(button('Go to exam', () => attend(course), 'cal-primary'));
    } else body.append(line('Open notes · Finish before midnight on ' + date(day) + '.'));
    body.append(el('h3', { text: 'Study or do homework' }),
      button('Show Goddard Hall on map', () => route('Goddard Hall'), 'cal-secondary'),
      button('Show Bobst on map', () => route('Bobst'), 'cal-secondary'));
  }
  return { list, entry };
}

export function paper(body: HTMLElement, course: Course, desk: Desk, back: () => void,
  changed: () => void, hint?: (topic: string) => HTMLElement) {
  const kind = desk.place === 'classroom' ? 'exam' : 'homework';
  const unit = units(course).at(-1)!;
  if (!available(unit, kind, desk)) return back();
  const { topic, prompt, choices, answer } = question(course, unit, kind);
  const retry = kind === 'exam' && unit.retry;
  const sheet = el('section', { className: 'work-sheet' }, [
    small(course.code.split('-')[0] + '  ·  ' + (unit[kind].length+1) + ' / 3  ·  ' + fmtClock(session.clock)),
    el('h3', { text: topic }), line(prompt),
  ]);
  body.replaceChildren(sheet);
  if (hint) sheet.append(hint(topic));
  if (retry) sheet.append(line('Your review earned another try. Pick a different answer.'));
  for (const choice of choices) {
    const option = button(choice, () => {
      respond(course, unit, kind, choice, desk);
      changed();
      const next = units(course).at(-1)!;
      if (kind === 'exam' && next.retry) return paper(body, course, desk, back, changed, hint);
      const finished = !available(next, kind, desk);
      sheet.replaceChildren(small(topic + ' · ' + fmtClock(session.clock)), el('h3', { text: choice === answer ? '✓ Correct' : 'Correction' }),
        line(kind === 'homework' ? prompt.replace('___', answer) : answer),
        button(finished ? next[kind].length === 3 ? 'View grade' : 'Time’s up' : 'Next question', finished ? back : () => paper(body, course, desk, back, changed, hint), 'cal-primary'));
    }, 'work-option');
    option.disabled = choice === retry;
    sheet.append(option);
  }
  if (kind === 'homework') {
    const notes = notesFor(course);
    if (notes.length) sheet.append(el('details', { className: 'work-notes' }, [
      el('summary', { text: '✎ My lecture notes' }), ...notes.map(n => line(n.text)),
    ]));
  }
}
