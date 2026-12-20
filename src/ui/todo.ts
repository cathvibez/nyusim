import { foundCount } from '../content/collectibles';
import { TASKS } from '../content/days';
import { meetings, weekGoal } from '../content/orientation';
import { daysOn, isDone, nextGoal } from '../game/days';
import { addReminder, clearDone, deleteReminder, dueLabel, isOverdue, reminders, SUGGESTIONS, toggleReminder, type AutoKey, type Reminder } from '../game/reminders';
import { calendarMinutes, currentDay, fmtClock, save } from '../game/state';
import { el } from './dom';
import './todo.css';

const icons: Record<string, string> = {
  nyu_id: 'pin_kimmel', lunch: 'pin_halal', albert: 'pin_bobst', silver: 'pin_silver',
  photo: 'item_camera', brooklyn: 'item_camera', checkin: 'pin_arch', sleep: 'pin_arch',
};

function group(title: string) {
  return el('details', {}, [el('summary', { text: title })]);
}

export function openTodo(screen: HTMLElement, home: () => void, map: (pin?: string) => void, jump = false) {
  const day = currentDay();
  const story = daysOn() && save.flags.todoIntro;
  const goal = story ? nextGoal() : undefined;
  const body = el('section', { className: 'todo' });
  const heading = el('div', { className: 'phone-page-head' }, [
    el('button', { className: 'back', text: '‹ Back', onClick: home }),
    el('b', { text: 'To-do' }),
    el('small', { text: 'Day ' + day }),
  ]);
  screen.replaceChildren(heading, body);
  screen.scrollTop = 0;

  if (goal) {
    body.append(el('button', { className: 'story-next', onClick: () => map(goal.pin) }, [
      el('img', { attrs: { src: 'sprites/' + (icons[goal.id] ?? 'pin_fountain') + '.png', alt: '' } }),
      el('strong', { text: goal.text }),
      el('span', { text: goal.where }),
      el('b', { text: 'Show on map →' }),
    ]));
  }

  const list = el('div', { className: 'todo-active' });
  const completed = group('');
  const add = el('button', { className: 'todo-new', text: 'New reminder', onClick: editor });
  body.append(list, add);
  if (story) {
    const invitation = weekGoal();
    const side = TASKS.filter(t => !t.day && (save.flags['met_' + t.id] || (t.id === 'lost' && foundCount()) || isDone(t)));
    const quests = group('Side quests · optional');
    if (invitation && invitation.id !== goal?.id) quests.append(el('button', {
      text: 'June · ' + invitation.text + ' →', onClick: () => map(invitation.pin),
    }));
    for (const task of side) quests.append(el('p', { text: (isDone(task) ? '✓ ' : '') + task.text }));
    if (quests.childElementCount > 1) body.append(quests);
    appendNotes(body);
  }
  body.append(completed);
  const history = story ? TASKS.filter(t => t.day && t.day <= day && isDone(t)) : [];

  function row(r: Reminder) {
    const meta = [r.auto ? 'auto ✓' : '', dueLabel(r)].filter(Boolean).join(' · ');
    return el('div', { className: 'todo-row' + (isOverdue(r) ? ' late' : '') }, [
      el('button', { className: 'todo-check', attrs: { 'aria-label': r.done ? 'Mark not done' : 'Mark done' },
        onClick: () => { toggleReminder(r.id); draw(); } }, [
        el('span', { text: r.done ? '✓' : '' }),
      ]),
      el('div', {}, [
        el('span', { text: r.text, attrs: { translate: r.auto ? 'yes' : 'no' } }),
        ...(meta ? [el('small', { text: meta })] : []),
      ]),
      el('button', { className: 'todo-delete', text: '×', attrs: { 'aria-label': 'Delete reminder' },
        onClick: () => { deleteReminder(r.id); draw(); } }),
    ]);
  }

  function draw() {
    const active = reminders().filter(r => !r.done).sort((a, b) => (a.due ?? Infinity) - (b.due ?? Infinity));
    const done = reminders().filter(r => r.done);
    list.replaceChildren(...active.map(row));
    if (!active.length && !goal) list.append(el('p', { className: 'todo-empty', text: 'No reminders yet.' }));
    completed.hidden = !done.length && !history.length;
    completed.replaceChildren(el('summary', { text: 'Completed · ' + (done.length + history.length) }),
      ...done.map(row), ...history.map(t => el('p', { text: '✓ ' + t.text })));
    if (done.length) completed.append(el('button', { text: 'Clear completed', onClick: () => { clearDone(); draw(); } }));
  }

  function editor() {
    const form = el('form', { className: 'todo-editor' });
    const input = el('input', { attrs: { maxlength: '80', placeholder: 'e.g. Return Bobst book', 'aria-label': 'New reminder', required: '' } });
    const time = el('select', { attrs: { 'aria-label': 'Reminder time' } });
    const now = calendarMinutes();
    const hour = Math.floor(now / 60) * 60 + 60;
    const times: [string, number][] = [['No time', 0], ['+15m', now + 15], ['+30m', now + 30], ['+1h', now + 60], [fmtClock(hour), hour]];
    for (const [label, due] of times) time.append(el('option', { text: label, attrs: { value: String(Math.round(due)) } }));
    function finish() {
      screen.replaceChildren(heading, body);
      screen.scrollTop = 0;
      add.focus({ preventScroll: true });
    }
    function saveReminder(text: string, auto?: AutoKey) {
      if (!text.trim()) { input.focus(); return; }
      addReminder(text, Number(time.value) || undefined, auto);
      draw();
      finish();
    }
    form.onsubmit = e => { e.preventDefault(); saveReminder(input.value); };
    form.append(el('div', { className: 'todo-actions' }, [
      el('button', { text: 'Cancel', attrs: { type: 'button' }, onClick: finish }),
      el('button', { text: 'Add', attrs: { type: 'submit' } }),
    ]), el('label', { text: 'New reminder' }, [input]), time);
    const suggestions = group('Suggested');
    for (const item of SUGGESTIONS) {
      if (reminders().some(r => !r.done && r.auto?.key === item.key)) continue;
      suggestions.append(el('button', { text: item.text, attrs: { type: 'button' }, onClick: () => saveReminder(item.text, item.key) }));
    }
    if (suggestions.childElementCount > 1) form.append(suggestions);
    screen.replaceChildren(form);
    screen.scrollTop = 0;
    input.focus();
  }

  draw();
  if (jump) body.scrollTop = list.getBoundingClientRect().top - body.getBoundingClientRect().top;
}

function appendNotes(parent: HTMLElement) {
  const body = group('Notes');
  if(save.week){
    const week=save.week;
    const entries=meetings.filter(e=>week.choices[e.day]!==undefined);
    if(entries.length)body.append(el('details',{className:'story-history'},[
      el('summary',{text:'Concert notebook · '+entries.length+' / 8'}),
      ...entries.map(e=>el('div',{text:'Day '+e.day+' · '+e.options[week.choices[e.day]]})),
    ]));
    if(week.call)body.append(el('p',{text:{
      plan:'Call Dad tomorrow about tuition. Write down rent and meals.',
      stay:'Call Grandma in the morning. Stay in New York for class.',
      listen:'Make tea and call home again when the park gets quiet.',
    }[week.call]}));
  }
  if (body.childElementCount > 1) parent.append(body);
}
