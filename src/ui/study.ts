import { openPhone, type PhoneApps } from './phone';
import { schoolDate } from './calendar';
import { chats, morningGreetings, outfits, roommate } from '../content/dorm';
import { chatWithNoor, homeSpots, type HomeSpot } from '../game/dorm';
import { goToSleep, sleepWarning } from '../game/days';
import { studyWalk } from './studyWalk';
import { promptsFor } from '../content/lectures';
import { classmates } from '../content/classroom';
import type { Course } from '../content/courses';
import { studyHints, studyLines } from '../content/study';
import { available, due, minutes, notesFor, review, score, units, type StudyPlace } from '../game/coursework';
import { average } from '../game/lecture';
import { enrolledCourses, meetingsOn, weekdays } from '../game/schedule';
import { MIDNIGHT } from '../config';
import { currentDay, fmtClock, fmtDayClock, persist, save, session } from '../game/state';
import { paper, studyDeck } from './coursework';
import { el, uiRoot } from './dom';
import './study.css';

export function openStudy(place: StudyPlace, done: () => void, sleep = goToSleep, phone?: PhoneApps) {
  const library = place === 'Bobst';
  const morning = !library && save.dormMorning;
  const desk = { place, friends: [] as string[] };
  const friends: { id: string; name: string; sprite: string }[] =
    classmates.filter((c, i) => i < 2 || save.friendship[c.id] > 0);
  if (save.contacts?.saved.june !== undefined) friends.push({ id: 'june', name: 'June', sprite: 'portrait_june' });
  const name = (id: string) => friends.find(c => c.id === id)!.name;
  const button = (text: string, onClick: () => void, className = '') => el('button', { text, onClick, className });
  const heading = (text: string) => el('h3', { text });
  const message = el('div', { className: 'desk-talk', attrs: { 'aria-live': 'polite' } });
  const clock = el('small');
  const scene = el('div', { className: 'study-stage' });
  const move = button('Change seats', roam, 'desk-move');
  const room = studyWalk(scene, library, spot => {
    root.classList.remove('roaming');
    move.hidden = false;
    move.title = spot.name;
    invite();
  }, atHome);
  const content = el('section', { className: 'desk-page calendar' });
  const back = button('‹ Back', () => previous());
  const leave = button(morning ? 'Head outside' : 'Leave', close);
  const root = el('dialog', { className: 'study-room', attrs: { 'aria-label': library ? 'Study at Bobst' : studyLines.dorm } }, [
    el('header', {}, [el('b', { text: library ? studyLines.library : studyLines.dorm }), clock, leave]),
    el('div', { className: 'desk-view' }, [scene, message]),
    el('div', { className: 'desk-work' }, [el('div', {className:'desk-actions'}, [back, move]), content]),
  ]);
  let previous = close;
  let closed = false;
  let putAway: (() => void) | undefined;
  function calendar() {
    if (!phone || putAway || closed) return;
    room.pause();
    // Keep the room behind the handset, outside the native modal top layer.
    root.close();
    root.inert = true;
    root.show();
    putAway = openPhone({
      ...phone,
      attend: (course, run) => { close(); phone.attend(course, run); },
      map: pin => {
        if (pin === place) return;
        close();
        phone.map(pin);
      },
    }, () => {
      putAway = undefined;
      if (closed) return;
      session.busy = true;
      root.close();
      root.inert = false;
      root.showModal();
      room.resume();
      today();
    });
  }
  function today() {
    if (library || !phone) return;
    const day = currentDay();
    const next = meetingsOn(day).find(c => c.end > session.clock && save.race.attendance?.[c.id]?.day !== day);
    const check = button('', calendar, 'dorm-calendar');
    check.ariaLabel = 'Calendar';
    check.append(el('span', { className:'dorm-date' }, [
      el('small', { text:weekdays[(day-1)%7] }), String(schoolDate(day).getUTCDate()),
    ]), el('span', {}, [
      el('b', {text:'Calendar'}),
      el('small', {text:next ? fmtClock(next.start) + ' · ' + next.room : 'View today’s schedule'}),
    ]), el('b', {text:'›'}));
    message.replaceChildren(check);
  }
  let bedtime: number | undefined;
  function close() {
    if (closed) return;
    closed = true;
    putAway?.();
    if (morning) { delete save.dormMorning; persist(); }
    window.clearTimeout(bedtime);
    room.dispose();
    root.close();
    root.remove();
    done();
  }
  function page(parent: () => void) {
    previous = parent;
    back.hidden = parent === close;
    content.replaceChildren();
    content.scrollTop = 0;
    clock.textContent = fmtDayClock();
  }
  function sprite(id: string) {
    return friends.find(c => c.id === id)!.sprite;
  }
  function portrait(id: string) {
    const file = sprite(id);
    return el('img', { className: file.startsWith('npc_') ? 'full' : '', attrs: {
      src: 'sprites/' + file + '.png', alt: name(id),
    } });
  }
  function roam() {
    page(close);
    move.hidden = true;
    root.classList.add('roaming');
    room.reset();
    message.textContent = library ? 'Tap the floor to walk or choose a table.' : 'My bed · Wardrobe · Talk to Noor';
    today();
  }
  function atHome(spot: HomeSpot) {
    root.classList.remove('roaming');
    move.hidden = true;
    page(roam);
    if (spot === homeSpots[0]) {
      const warning = sleepWarning();
      message.textContent = warning ?? 'Ready to call it a night?';
      content.append(heading('My bed'), button(warning ? 'Redo Day ' + currentDay() : 'Sleep until morning', () => {
        if (bedtime !== undefined) return;
        leave.disabled = true;
        room.sleep();
        root.classList.add('lights-out', 'roaming');
        message.textContent = 'Goodnight…';
        previous = () => {};
        bedtime = window.setTimeout(() => {
          close();
          sleep();
        }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 250 : 1450);
      }, 'cal-primary'), button('Stay up', roam, 'cal-secondary'));
    } else if (spot === homeSpots[1]) {
      message.textContent = 'What should I wear?';
      const rail = el('div', { className:'outfit-rail' });
      outfits.forEach((outfit, i) => {
        const preview = el('canvas');
        preview.width = preview.height = 128;
        room.showOutfit(i, preview);
        const item = button('', () => {
          save.outfit = i;
          persist();
          room.showOutfit(i);
          for (const b of rail.children) b.setAttribute('aria-pressed', String(b === item));
          message.textContent = 'Wearing ' + outfit.name;
        });
        item.setAttribute('aria-pressed', String(i === save.outfit));
        item.append(preview, el('span', { text:outfit.name }));
        rail.append(item);
      });
      content.append(heading('Wardrobe'), rail, button('Done', roam, 'cal-primary'));
    } else {
      const last = save.roommateChat;
      const index = last ? (last.topic + 1) % chats.length : 0;
      const chat = chats[index];
      message.textContent = 'Noor · ' + chat.topic;
      const line = el('p', { text: chat.line });
      const bubble = el('div', { className:'roommate-line' }, [portrait(roommate.id), line]);
      content.append(heading('Noor · Roommate'), bubble);
      for (const [reply, response] of chat.replies) {
        content.append(button(reply, () => {
          const closer = chatWithNoor(index);
          message.textContent = closer ? 'Noor · Friendship +1' : 'Noor · Roommate';
          line.textContent = response;
          content.replaceChildren(bubble, button('Keep talking', () => atHome(spot), 'cal-primary'), button('See you later', roam, 'cal-secondary'));
        }, 'work-option'));
      }
    }
  }
  function gather() {
    page(invite);
    message.textContent = desk.friends.map(name).join(' & ') + ' · On the way…';
    content.append(heading('Saving seats…'));
    room.gather(desk.friends.map(sprite), courses);
  }
  function invite() {
    page(roam);
    room.cancelGather();
    message.textContent = move.title + ' · ' + studyLines.welcome;
    const row = el('div', { className: 'desk-buddies' });
    for (const friend of friends) {
      const chosen = desk.friends.includes(friend.id);
      const b = button('', () => {
        if (chosen) desk.friends.splice(desk.friends.indexOf(friend.id), 1);
        else desk.friends.push(friend.id);
        invite();
      });
      b.setAttribute('aria-pressed', String(chosen));
      b.ariaLabel = 'Invite ' + friend.name;
      b.disabled = !chosen && desk.friends.length === 2;
      b.append(el('span', {}, [portrait(friend.id)]), el('b', { text: friend.name }));
      row.append(b);
    }
    content.append(heading('Invite up to two friends'), row,
      button(desk.friends.length ? 'Study with ' + desk.friends.map(name).join(' & ') : 'Study alone', desk.friends.length ? gather : courses, 'cal-primary'));
  }
  function courses() {
    page(invite);
    if(!desk.friends.length) room.alone();
    message.textContent = desk.friends.length ? name(desk.friends[0]) + ' · ' + studyLines.join : 'My notebooks';
    content.append(heading('Choose a notebook'));
    for (const course of enrolledCourses()) {
      const unit = units(course).at(-1);
      const item = button('', () => notebook(course), 'desk-book');
      item.append(el('b', { text: course.title }), el('small', { text: !unit ? 'Attend a lecture first' :
        score(unit, 'homework') === undefined ? 'Homework due Day ' + due(unit, 'homework') : 'Exam · Day ' + due(unit, 'exam') }));
      item.disabled = !unit;
      content.append(item);
    }
  }
  function notebook(course: Course) {
    page(courses);
    const index = units(course).length - 1;
    const unit = units(course)[index];
    const grade = score(unit, 'homework');
    message.textContent = desk.friends.length ? name(desk.friends.at(-1)!) + ' · ' + studyLines.review : course.title;
    content.append(heading(course.title), el('small', { text: 'Exam · Day ' + due(unit,'exam') + ' · ' + course.room }));
    if (grade !== undefined) content.append(el('p', { text: 'Homework · ' + grade + '%   /   Course · ' + average(course) }));
    else if (available(unit, 'homework', desk)) content.append(button(unit.homework.length ? 'Resume homework' : 'Start homework', () => {
      const leave = () => notebook(course);
      page(leave);
      message.textContent = 'Open notes · 5 min per question';
      paper(content, course, desk, leave, update, desk.friends.length ? topic => {
        const partner = name(desk.friends[units(course)[index].homework.length % desk.friends.length]);
        return button('Ask ' + partner + ' for a hint', () => {
          message.textContent = partner + ' · ' + studyHints[topic];
        }, 'desk-hint');
      } : undefined);
    }, 'cal-primary'));
    else content.append(el('p', { text: 'Too late for homework tonight.' }));
    function update() {
      clock.textContent = fmtDayClock();
      if (desk.friends.length) message.textContent = desk.friends.map(name).join(' & ') + ' · Studying together';
    }
    content.append(heading('Study my notes'));
    const cards = notesFor(course);
    if (cards.length && desk.friends.length && !unit.exam.length && !unit.retry && score(unit, 'exam') === undefined) {
      content.append(button('Quiz me', () => quiz(0), 'desk-hint'));
    }
    content.append(studyDeck(course, index, desk, update));
    function quiz(position: number) {
      const leave = () => notebook(course);
      page(leave);
      const card = cards[position];
      const partner = name(desk.friends[position % desk.friends.length]);
      const current = units(course)[index];
      const cost = current.reviewed.includes(card.index) ? 0 : minutes.review;
      if (session.clock + cost >= MIDNIGHT) {
        message.textContent = 'Too late to study tonight.';
        return;
      }
      const [,,,,prompt,answer,other] = promptsFor(course.id)[card.index];
      message.textContent = partner + ' · ' + prompt;
      const choices = position % 2 ? [other, answer] : [answer, other];
      content.append(heading(card.topic + ' · ' + cost + ' min'));
      for (const choice of choices) content.append(button(choice, () => {
        review(course, current, card.index, desk);
        update();
        message.textContent = partner + ' · ' + (choice === answer ? 'You got it!' : 'I got “' + answer + '”. Let’s check your notes.');
        const more = position + 1 < cards.length;
        content.replaceChildren(heading('From my notes'), el('p', { text: card.text }),
          el('small', { text: '✓ Second try earned' }),
          button(more ? 'Next card' : 'Back to my notebook', more ? () => quiz(position + 1) : leave, 'cal-primary'));
      }, 'work-option'));
    }
  }
  root.oncancel = e => { e.preventDefault(); previous(); };
  uiRoot.append(root);
  roam();
  if (morning) {
    if (morning === 'bed') {
      room.sleep();
      leave.hidden = true;
      previous = () => {};
      const rise = button('Get up', () => {
        save.dormMorning = 'awake';
        persist();
        rise.remove();
        leave.hidden = false;
        roam();
        room.getUp(true);
      }, 'dorm-rise');
      scene.append(rise);
      message.textContent = roommate.name + ' · ' + morningGreetings[currentDay() % morningGreetings.length];
    } else room.getUp();
  }
  root.showModal();
  return close;
}
