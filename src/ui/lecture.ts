import { due, units } from '../game/coursework';
import type { Course } from '../content/courses';
import { texts } from '../content/lectures';
import { CONTACT_INFO, lectureText, savedContacts, type ContactId } from '../game/contacts';
import { average, lectureSession, mark, type Activity } from '../game/lecture';
import { el } from './dom';

export function openLecture(panel: HTMLElement, course: Course, onTime: boolean, intro: string,
  paint: (topic: string, activity?: Activity) => void, finish: () => void, close: () => void) {
  const lesson = lectureSession(course, onTime);
  const button = (text: string, onClick: () => void, className = '') => el('button', { text, onClick, className });
  const title = (text: string) => el('b', { text });
  const line = (text: string) => el('div', { text, className: 'room-lesson' });
  const status = () => el('small', { text: 'Part ' + (lesson.round + 1) + '/3   ·   ' + mark(lesson.score) });
  let back = tray;
  function report() {
    back = close;
    const unit = units(course).at(-1)!;
    panel.replaceChildren(title('Today’s grade · ' + mark(lesson.score)),
      line('Course average · ' + average(course)),
      el('small', { text: lesson.notes.length === 1 ? '1 note saved in Albert' : lesson.notes.length + ' notes saved in Albert' }),
      el('small', { text: 'Calendar · Homework due Day ' + due(unit, 'homework') + ' · Exam Day ' + due(unit, 'exam') }),
      button('Head outside', close, 'room-action'));
  }
  function play(activity: Activity, feedback: string, correct = false) {
    const topic = lesson.prompt[0];
    const delta = lesson.play(activity, correct);
    paint(topic, activity);
    if (lesson.complete) {
      lesson.record();
      finish();
    }
    back = lesson.complete ? report : tray;
    panel.replaceChildren(title(mark(lesson.score) + '  (' + (delta > 0 ? '+' : '') + delta + ')'),
      line(feedback), button(lesson.complete ? 'View grade' : 'Continue', back, 'room-action'));
  }
  function quiz(activity: 'notes' | 'answer') {
    const [,note,term,wrong,question,answer,other] = lesson.prompt;
    const writing = activity === 'notes';
    const solution = writing ? term : answer;
    const choices = [solution, writing ? wrong : other];
    if (lesson.round % 2) choices.reverse();
    const options = el('div', { className: 'room-replies lecture-options' });
    for (const choice of choices) options.append(button(choice, () => {
      const correct = choice === solution;
      const explanation = writing ? note.replace('___', term) : answer;
      play(activity, (correct ? 'Exactly! ' : 'Correction — ') + explanation, correct);
    }));
    options.classList.toggle('writing', writing);
    panel.replaceChildren(status(), title(writing ? '✎  My notebook' : course.professor),
      line(writing ? note : question), options, button('Back', tray, 'room-leave'));
  }
  function chat(id: ContactId) {
    const name = CONTACT_INFO[id].name;
    panel.replaceChildren(title('Messages · ' + name), ...texts.map(([message, reply]) =>
      button(message, () => {
        lectureText(id, message, reply);
        play('text', name + '  ·  ' + reply);
      }, 'lecture-message')), button('Back', tray, 'room-leave'));
  }
  function friends() {
    const ids: ContactId[] = [...savedContacts().filter(id => id === 'june' || id === 'frosh'), 'study'];
    if (ids.length === 1) return chat(ids[0]);
    panel.replaceChildren(title('Messages'), ...ids.map(id => button(CONTACT_INFO[id].name, () => chat(id))),
      button('Back', tray, 'room-leave'));
  }
  function tray() {
    paint(lesson.prompt[0]);
    back = tray;
    const tools = el('div', { className: 'lecture-tools' });
    function tool(icon: string, name: string, click: () => void) {
      const item = button(name, click);
      item.prepend(el('span', { text: icon, attrs: { 'aria-hidden': 'true' } }));
      tools.append(item);
    }
    tool('📝', 'Take notes', () => quiz('notes'));
    tool('✋', 'Answer question', () => quiz('answer'));
    tool('📱', 'Text friends', friends);
    tool('💤', 'Fall asleep', () => play('sleep', 'You wake up rested, but you missed ' + lesson.prompt[0].toLowerCase() + '.'));
    const [topic, note, term] = lesson.prompt;
    const speech = line('“' + note.replace('___', term) + '”');
    speech.classList.add('lecture-speech');
    panel.replaceChildren(status(), title(topic), speech, tools);
  }
  panel.replaceChildren(title(course.professor), line(intro), button('Start lecture', tray, 'room-action'));
  return () => back();
}
