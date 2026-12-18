import { ariItem } from '../content/ariItems';
import { myElo, earnedBadges } from '../game/chessRating';
import './backpack.css';
import { TASKS } from '../content/days';
import { enrolledCourses, nextMeeting } from '../game/schedule';
import { PHOTO_SPOTS, photoCount, hasPhoto, polaroidHtml } from '../content/photos';
import { COLLECTIBLES, foundCount, isFound, SET_TITLE } from '../content/collectibles';
// The in-game phone: hub for mini-games, stats and help.
import { el, modal, isTouch } from './dom';
import { save, session, resetSave, fmtClock, fmtDayClock, calendarMinutes, currentDay } from '../game/state';
import { CONTACT_INFO, savedContacts, textsFrom, unreadCount, markRead, spotKnown, spotsRevealed, type ContactId } from '../game/contacts';
import { daysOn, nextGoal, isDone, todoLeft, setStoryFlag } from '../game/days';
import { reminders, addReminder, toggleReminder, deleteReminder, clearDone, overdueCount, isOverdue, dueLabel, SUGGESTIONS, type AutoKey } from '../game/reminders';

export interface PhoneApps {
  albert(): void;
  race(): void;
  map(pin?: string): void;
}

export function openPhone(apps: PhoneApps) {
  session.busy = true;
  // Put the phone away: the ✕, tapping outside the phone, or P / Esc on a keyboard
  const onKey = (e: KeyboardEvent) => {
    if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
    if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') { e.preventDefault(); e.stopPropagation(); close(); }
  };
  const { backdrop, card, close } = modal('phone', () => {
    session.busy = false;
    window.removeEventListener('keydown', onKey, true);
  });
  window.addEventListener('keydown', onKey, true);
  backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });
  if (daysOn() && save.flags.todoIntro) setStoryFlag('phoneSeen');
  card.classList.add('phone-card');
  card.append(el('button', { className: 'phone-x', text: '✕', attrs: { 'aria-label': 'Close phone', title: 'Close phone' }, onClick: close }));
  const screen = el('div', { className: 'phone-screen' });
  card.append(el('div', { className: 'phone-notch' }), screen);

  const home = () => {
    screen.innerHTML = '';
    screen.append(
      el('div', { className: 'phone-status', html: `<span>${fmtDayClock(session.clock)}</span><span>NYU-WiFi ▂▄▆ · $${save.money.toFixed(0)}</span>` }),
      el('div', { className: 'phone-hello', html: '<b>NYU Sim</b><br><small>Survive the Square</small>' }),
    );
    const next = reminders().filter((r) => !r.done).sort((a, b) => (a.due ?? Infinity) - (b.due ?? Infinity))[0];
    if (next) {
      const w = el('button', { className: `rem-widget${isOverdue(next) ? ' late' : ''}`, onClick: remindersPage }, [
        el('span', { className: 'rem-widget-k', text: '🔔 Up next' }),
        el('span', { text: next.text }),
      ]);
      if (next.due !== undefined) w.append(el('small', { text: dueLabel(next) }));
      screen.append(w);
    }
    const grid = el('div', { className: 'app-grid' });
    const app = (icon: string, label: string, color: string, fn: () => void, badge?: string) => {
      const b = el('button', { className: 'app', onClick: fn }, [
        el('div', { className: 'app-icon', text: icon }),
        el('div', { className: 'app-label', text: label }),
      ]);
      (b.firstChild as HTMLElement).style.background = color;
      if (badge) b.append(el('span', { className: 'app-badge', text: badge }));
      grid.append(b);
    };
    if (daysOn() && save.flags.todoIntro) app('★', 'To-do', '#d39022', todoPage, todoLeft() ? String(todoLeft()) : undefined);
    app('🗓️', 'Albert', '#57068c', () => { close(); apps.albert(); }, daysOn() || save.albert.runs ? undefined : '!');
    app('⏱️', 'Next Class', '#e63946', () => { close(); apps.race(); });
    app('🗺️', 'Map & Bike', '#2a9d8f', () => { close(); apps.map(); });
    const late = overdueCount();
    app('🔔', 'Reminders', '#ffb703', remindersPage, late ? String(late) : undefined);
    const unread = unreadCount();
    app('📇', 'Contacts', '#264653', contacts, unread ? String(unread) : undefined);
    app('📷', 'Polaroids', '#e76f51', album, photoCount() ? `${photoCount()}/${PHOTO_SPOTS.length}` : undefined);
    app('🎒', 'Backpack', '#b24e47', backpack, save.squirrel.carryingForAri ? '!' : foundCount() ? `${foundCount()}/${COLLECTIBLES.length}` : undefined);
    app('📊', 'Stats', '#f4a261', stats);
    app('❓', 'How to play', '#457b9d', help);
    app('⚙️', 'Settings', '#6c757d', settings);
    screen.append(grid);
  };

  const page = (title: string, body: HTMLElement) => {
    screen.innerHTML = '';
    screen.append(
      el('div', { className: 'phone-page-head' }, [el('button', { className: 'back', text: '‹ Back', onClick: home }), el('b', { text: title })]),
      body,
    );
  };

  /** A single main destination, completed history and discovered side quests. */
  const todoPage = () => {
    const day = currentDay();
    const goal = nextGoal();
    const body = el('div', { className: 'phone-body todo' });
    const title = day === 1 ? 'Moving in' : save.flags.firstClass ? 'Beyond the Square' : 'Finding your place';
    body.append(el('p', { className: 'todo-day', text: `Day ${day} · ${title}` }));
    if (goal) body.append(el('button', { className: 'story-next', onClick: () => {
      close();
      apps.map(goal.pin);
    } }, [
      el('small', { text: '★  MAIN STORY' }),
      el('strong', { text: goal.text }),
      el('span', { text: goal.where }),
      el('b', { text: 'Show on map →' }),
    ]));
    else body.append(el('p', { text: '★ Photo saved · Phone → Polaroids' }));
    const history = TASKS.filter(t => t.day && t.day <= day && isDone(t));
    if (history.length) body.append(el('details', { className: 'story-history' }, [
      el('summary', { text: `Completed · ${history.length}` }),
      ...history.map(t => el('div', { text: '✓ ' + t.text })),
    ]));
    const side = TASKS.filter(t => !t.day && (save.flags['met_' + t.id] || (t.id === 'lost' && foundCount()) || isDone(t)));
    body.append(el('h4', { text: 'Side quests · optional' }));
    if (!side.length) body.append(el('small', { text: 'Meet people around the Square to discover more.' }));
    for (const task of side) body.append(el('p', { className: 'story-side', text: (isDone(task) ? '✓ ' : '') + task.text }));
    page('To-do', body);
  };

  const remindersPage = () => {
    const body = el('div', { className: 'phone-body rem' });
    const draw = () => {
      body.innerHTML = '';
      // ---- add form
      const input = el('input', { className: 'rem-input', attrs: { type: 'text', maxlength: '80', placeholder: 'e.g. Return Bobst book', 'aria-label': 'New reminder' } }) as HTMLInputElement;
      const now = calendarMinutes();
      const nextHour = Math.floor(now / 60) * 60 + 60;
      const times: [string, number | undefined][] = [['No time', undefined], ['+15m', now + 15], ['+30m', now + 30], ['+1h', now + 60], [fmtClock(nextHour).replace(' ', ''), nextHour]];
      let due: number | undefined;
      const chips = el('div', { className: 'rem-chips' });
      times.forEach(([label, t], i) => {
        const c = el('button', { className: `rem-chip${i === 0 ? ' on' : ''}`, text: label, onClick: () => {
          due = t;
          chips.querySelectorAll('.rem-chip').forEach((x) => x.classList.toggle('on', x === c));
          input.focus();
        } });
        chips.append(c);
      });
      const add = () => {
        if (!input.value.trim()) { input.focus(); return; }
        addReminder(input.value, due === undefined ? undefined : Math.round(due));
        draw();
      };
      input.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') add(); });
      body.append(el('div', { className: 'rem-add' }, [input, el('button', { className: 'rem-add-btn', text: 'Add', onClick: add })]), chips);

      // ---- list
      const list = [...reminders()].sort((a, b) => Number(a.done) - Number(b.done) || (a.due ?? Infinity) - (b.due ?? Infinity));
      if (!list.length) body.append(el('p', { className: 'rem-empty', text: 'Nothing to do. Suspicious. Add something, or pick a suggestion below.' }));
      const ul = el('ul', { className: 'rem-list' });
      for (const r of list) {
        const meta = [r.auto ? 'auto ✓' : '', dueLabel(r)].filter(Boolean).join(' · ');
        ul.append(el('li', { className: `rem-item${r.done ? ' done' : ''}${isOverdue(r) ? ' late' : ''}` }, [
          el('button', { className: 'rem-check', text: r.done ? '✓' : '', attrs: { 'aria-label': r.done ? 'Mark not done' : 'Mark done' }, onClick: () => { toggleReminder(r.id); draw(); } }),
          el('div', { className: 'rem-text' }, [el('span', { text: r.text }), ...(meta ? [el('small', { text: meta })] : [])]),
          el('button', { className: 'rem-del', text: '×', attrs: { 'aria-label': 'Delete reminder' }, onClick: () => { deleteReminder(r.id); draw(); } }),
        ]));
      }
      body.append(ul);
      if (list.some((r) => r.done)) body.append(el('button', { className: 'rem-clear', text: 'Clear completed', onClick: () => { clearDone(); draw(); } }));

      // ---- suggestions that check themselves off
      const active = new Set(reminders().filter((r) => !r.done && r.auto).map((r) => r.auto!.key));
      const sugg = SUGGESTIONS.filter((x) => !active.has(x.key));
      if (sugg.length) {
        body.append(el('h4', { text: 'Suggested' }), el('p', { className: 'rem-hint', text: 'These tick themselves off when you do them.' }));
        const wrap = el('div', { className: 'rem-sugg' });
        for (const x of sugg) wrap.append(el('button', { className: 'rem-sugg-btn', text: `+ ${x.text}`, onClick: () => { addReminder(x.text, due === undefined ? undefined : Math.round(due), x.key as AutoKey); draw(); } }));
        body.append(wrap);
      }
    };
    draw();
    page('Reminders', body);
  };

  const stats = () => {
    const meeting = nextMeeting();
    const schedule = enrolledCourses().map(c => {
      const record = save.race.attendance?.[c.id];
      return `<li>${c.title} · ${c.days} ${fmtClock(c.start)} · ${c.room}<br>${c.professor} · ${record ? record.grade + ' · ' + record.visits + ' visits' : 'No grade yet'}</li>`;
    }).join('');
    const best = Object.entries(save.race.best).map(([k, v]) => `<li>${k}: ${v.toFixed(0)}s to spare</li>`).join('') || '<li>No classes made yet</li>';
    page('Stats', el('div', { className: 'phone-body', html: `
      <h4>💵 Wallet</h4><p>$${save.money.toFixed(2)}</p>
      <h4>♟️ Chess corner ${save.flags.parkChampion ? '🏆 Champion' : ''}</h4><p>Elo ${myElo()}${save.chess.rated ? '' : ' (no rated games yet)'} · ${save.chess.wins}W · ${save.chess.losses}L · ${save.chess.draws}D<br>Badges: ${earnedBadges().map((b) => `${b.icon} ${b.name}`).join(' · ') || 'beat a hustler to earn one'}</p>
      <h4>⏱️ Next Class</h4>${meeting ? `<b>${meeting.weekday} · ${fmtClock(meeting.course.start)} · ${meeting.course.title}</b><ul>${schedule}</ul>` : 'Register in Albert for a weekly schedule.'}<p>${save.race.onTime}/${save.race.runs} on time</p><ul>${best}</ul>
      <h4>🥙 Lunch Rush</h4><p>${save.lunch.served} customers served · best shift $${save.lunch.bestTips.toFixed(2)}</p>
      <h4>🎹 Jazz Hands</h4><p>${save.piano.runs} sets played · best score ${save.piano.bestScore}</p>
      <h4>🎤 Look-alike judging</h4><p>Best ${save.lookalike.bestCorrect}/5 · lifetime ${save.lookalike.net >= 0 ? '+' : '−'}$${Math.abs(save.lookalike.net)}</p>
      <h4>🗓️ Albert</h4><p>Best schedule score: ${save.albert.bestScore}<br>${save.albert.bestSchedule.join('<br>')}</p>
      <h4>🐿️ Squirrel Dex</h4><p>${save.squirrel.dex.length}/6 breeds · ${save.squirrel.heistWins} rescues</p>
      <h4>🎟️ Invitations</h4><p>${[save.flags.sunsetSet && 'Sunset encore',save.flags.archFinal && 'Arch Invitational', save.chess.beaten.length >= 3 && 'Park chess final', save.lunch.served >= 20 && 'Staff meals'].filter(Boolean).join(' · ') || 'Keep playing to unlock events.'}</p>
      <h4>🤝 Friends</h4><p>${Object.entries(save.friendship).map(([k, v]) => `${k} ×${v}`).join(' · ') || 'Go say hi to people'}</p>
    ` }));
  };

  const album = () => {
    const n = photoCount();
    const body = el('div', { className: 'phone-body album' });
    body.append(el('p', { className: 'lost-head', text: `Welcome Week album · ${n} / ${PHOTO_SPOTS.length}` }));
    if (!n) body.append(el('p', { className: 'fine', text: spotsRevealed() ? 'Tourist Dad’s list: five famous NYC spots. Start at the 📸 sign by the Arch.' : 'Five famous NYC spots. Tourists always have a list. Ask the dad by the Arch.' }));
    const grid = el('div', { className: 'album-grid' });
    for (const p of PHOTO_SPOTS) {
      const got = hasPhoto(p.id), known = spotKnown(p.id);
      grid.append(el('div', { className: `album-cell${got ? ' got' : ''}` }, [
        el('div', { className: 'polaroid', html: polaroidHtml(p, got, known) }),
        el('small', { text: got ? p.where : known ? p.hint : 'Somewhere famous. Who’d have a list?' }),
      ]));
    }
    body.append(grid);
    page('Polaroids', body);
  };

  const contacts = () => {
    const body = el('div', { className: 'phone-body contacts' });
    const ids = savedContacts();
    if (!ids.length) body.append(el('p', { className: 'fine', text: 'No numbers yet. Talk to people. Some of them will give you theirs.' }));
    for (const id of ids) {
      const info = CONTACT_INFO[id];
      const last = textsFrom(id).at(-1);
      const n = unreadCount(id);
      body.append(el('button', { className: `contact-row${n ? ' unread' : ''}`, onClick: () => thread(id) }, [
        el('span', { className: 'contact-av', text: info.emoji, attrs: { style: `background:${info.color}` } }),
        el('span', { className: 'contact-main' }, [el('b', { text: info.name }), el('small', { text: last ? last.text : 'No texts yet' })]),
        ...(n ? [el('span', { className: 'contact-dot', text: String(n) })] : []),
      ]));
    }
    page('Contacts', body);
  };

  const thread = (id: ContactId) => {
    markRead(id);
    const info = CONTACT_INFO[id];
    const body = el('div', { className: 'phone-body thread' });
    const texts = textsFrom(id);
    if (!texts.length) body.append(el('p', { className: 'fine', text: `${info.name} hasn’t texted yet.` }));
    for (const t of texts) body.append(el('div', { className: 'bubble' }, [el('span', { text: t.text }), el('small', { text: fmtClock(t.at) })]));
    screen.innerHTML = '';
    screen.append(
      el('div', { className: 'phone-page-head' }, [el('button', { className: 'back', text: '‹ Contacts', onClick: contacts }), el('b', { text: `${info.emoji} ${info.name}` })]),
      body,
    );
  };

  const backpack = () => {
    const packed = COLLECTIBLES.filter(c => isFound(c.id))
      .sort((a, b) => save.collectibles![b.id] - save.collectibles![a.id]);
    const pocket = el('div', { className: 'pack-pocket' });
    if (save.squirrel.carryingForAri) {
      const item = ariItem(save.squirrel.heistWins - 1);
      pocket.append(el('details', {}, [
        el('summary', {}, [
          el('img', { attrs: { src: `sprites/${item.sprite}.png`, width: '28', alt: '' } }),
          el('span', { text: ` Ari’s ${item.name}` }),
        ]),
        el('p', { text: 'Return to Ari southeast of the fountain.' }),
      ]));
    } else if (!packed.length) pocket.append(el('p', { text: 'Empty for now. Walk over a find in the Square to pack it.' }));
    for (const item of packed) {
      pocket.append(el('details', {}, [
        el('summary', { text: item.name }),
        el('p', { text: item.fact }),
      ]));
    }
    const clues = el('details', { className: 'pack-clues' }, [
      el('summary', { text: 'Lost & Found · ' + packed.length + ' / ' + COLLECTIBLES.length }),
    ]);
    for (const item of COLLECTIBLES) {
      if (!isFound(item.id)) clues.append(el('p', { text: item.hint }));
    }
    if (packed.length === COLLECTIBLES.length) clues.append(el('b', { text: SET_TITLE }));
    page('Backpack', el('div', { className: 'phone-body pack' }, [
      el('b', { className: 'pack-patch', text: 'NYU' }), pocket, clues,
    ]));
  };


  const help = () => {
    page('How to play', el('div', { className: 'phone-body', html: `
      ${isTouch() ? '<p><b>Move:</b> drag the stick. Tap 🏃 to run (uses energy).</p>\n      <p><b>Talk:</b> walk up to someone and tap 💬.</p>' : '<p><b>Move:</b> WASD / arrows. Hold <b>Shift</b> to run (uses energy).</p>\n      <p><b>Talk:</b> walk up to someone and press <b>E</b>.</p>'}
      <p><b>♟️ Chess:</b> the hustlers in the southwest corner of the park play for money.</p>
      <p><b>⏱️ Next Class:</b> race across the Square before the clock hits :00. Dodge tourists and TikTokers. Sami's halal boosts your run.</p>
      <p><b>🗓️ Albert:</b> log in at Bobst (or from here) and survive registration day.</p>
      <p><b>🎒 Backpack:</b> 8 things are hidden around the Square, some behind buildings. Walk over one to grab it.</p>
      <p><b>🔔 Reminders:</b> jot to-dos with an in-game time and your phone pings you when it's due. Suggested tasks check themselves off.</p>
      <p class="fine">Fan-made and unofficial. Not affiliated with New York University. Map data © OpenStreetMap contributors (ODbL). Pixel sprites: custom Nano Banana set · Rhapsody in Blue recording: Paul Whiteman Concert Orchestra with George Gershwin, 1924 (public domain, Library of Congress National Jukebox). All characters are fictional.</p>
    ` }));
  };

  const settings = () => {
    const body = el('div', { className: 'phone-body' });
    body.append(
      el('p', { text: 'Progress is saved in this browser automatically.' }),
      el('button', { className: 'danger', text: 'Reset save data', onClick: () => { if (confirm('Erase all progress?')) resetSave(); } }),
    );
    page('Settings', body);
  };

  home();
  return close;
}
