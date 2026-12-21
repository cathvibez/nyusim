import { units, score, kinds, due, examOn } from '../../game/coursework';
import { average } from '../../game/lecture';
import { registrationNote } from '../../content/advising';
import { instructor } from '../../content/classroom';
import { localize } from '../../ui/language';
import { classStatus, enrolledCourses, nextMeeting, weekdays } from '../../game/schedule';
import { confirmAction } from '../../ui/speech';
import { finishActivity, minutes } from '../../game/activities';
import { CATALOG, Course, conflicts, coursePreviews, fmtTime, GROUP_CHAT } from '../../content/courses';
import { save, addMoney, fmtClock, fmtDayClock, persist } from '../../game/state';
import { el, modal } from '../../ui/dom';
import './albert.css';

type Screen = 'schedule' | 'search' | 'login' | 'duo' | 'cart' | 'confirm' | 'processing' | 'results' | 'summary';

interface Outcome { course: Course; status: 'enrolled' | 'full' | 'conflict' | 'waitlist'; detail: string }

const WINDOW_SEC = 70; // how long the enrollment frenzy lasts after 9:00:00
const cost = minutes.registration + ' min to register · No fee';
const days = 'MTWRF';
const creditCount = (courses: Course[]) => courses.reduce((sum, c) => sum + c.credits, 0);
const meetingTime = (course: Course) => [...course.days].map(d => weekdays[days.indexOf(d)]).join(' / ') +
  ' · ' + fmtTime(course.start) + '–' + fmtTime(course.end);

function workload(courses: Course[]) {
  const weekly = courses.reduce((sum, c) => sum + (c.end - c.start) * c.days.length, 0);
  return creditCount(courses) + ' credits · ' + weekly + ' min/week';
}

function portrait(course: Course) {
  return el('img', { className: 'alb-portrait', attrs: { src: './sprites/' + instructor(course).sprite + '.png', alt: '' } });
}

function courseList(courses: Course[]) {
  return el('div', { className: 'alb-schedule' }, courses.map(course =>
    el('div', { className: 'alb-meeting', attrs: { 'data-course': course.id } }, [
      portrait(course),
      el('div', {}, [
        el('b', { text: course.title }),
        el('span', { text: meetingTime(course) }),
        el('small', { text: course.room + ' · ' + course.professor + ' · ' + course.credits + ' credits' }),
      ]),
    ])));
}

export function openAlbert(onDone: () => void, handset?: HTMLElement) {
  // A first-year needs a course to move in. Leave the timed seat rush for replays.
  const firstRegistration = !!save.flags.story && !save.albert.schedule?.length;
  const seats = new Map<string, number>(CATALOG.map((c) => [c.id, c.seats]));
  const drain = new Map<string, number>(CATALOG.map((c) => [c.id, c.seats / (3.5 + (1 - c.pop) * 85)]));
  const cart: Course[] = [];
  const checked = new Set<string>();
  const enrolled: Course[] = [];
  const waitlisted: { course: Course; pos: number }[] = [];
  let lastResults: Outcome[] = [];
  let receipt: ReturnType<typeof saveRegistration> | undefined;
  let screen: Screen = 'search';
  let tRel = -Infinity; // seconds relative to 9:00:00 (−∞ = clock not started)
  let chatIdx = 0;
  let timedOutOnce = false;
  let highTrafficOnce = false;
  let errorMsg = '';
  let afterDuo: Screen = 'cart';

  let deciding = false;
  let pending = 0;
  let duoTimer = 0;
  function dispose() {
    clearTimeout(pending);
    clearInterval(iv);
    clearInterval(duoTimer);
  }
  const inPlay = () => screen !== 'summary' && tRel !== -Infinity;
  const { card, close } = handset ? {
    card: el('div', { className: 'mobile-albert' }),
    close: () => { dispose(); onDone(); },
  } : modal('albert in', () => { dispose(); onDone(); }, {
    button: false, inPlay, confirmText: () => 'Abandon registration? Press Esc again.',
  });
  handset?.append(card);
  async function requestExit(exit: () => void) {
    if (deciding) return;
    if (inPlay()) {
      deciding = true;
      const leave = await confirmAction('Leave Albert?', 'Abandon registration? Your cart will stay sad.', 'Leave Albert');
      deciding = false;
      if (!leave) return;
    }
    if (exit !== close) dispose();
    exit();
  }
  const clockEl = el('div', { className: 'alb-clock', text: fmtDayClock() });
  const main = el('div', { className: 'alb-main' });
  const body = el('div', { className: 'alb-body' }, [main]);
  const chat = el('div', { className: 'alb-chat' }, [el('div', { className: 'alb-chat-head', text: '💬 class of 2030 🗽 (148)' })]);
  card.append(
    el('div', { className: 'alb-top' }, [
      el('div', { className: 'alb-logo', html: '<b>ALBERT</b>' }),
      clockEl,
      el('button', { className: 'alb-x', text: handset ? '‹ Home' : '✕', attrs: { 'aria-label': 'Close Albert' }, onClick: () => requestExit(close) }),
    ]),
    body,
  );

  // ------------------------------------------------------------ clock & world simulation
  let last = performance.now();
  const iv = firstRegistration ? undefined : setInterval(() => {
    const now = performance.now();
    const dt = (now - last) / 1000;
    last = now;
    if (deciding || tRel === -Infinity || screen === 'summary') return;
    tRel += dt;
    const secs = Math.floor(tRel);
    const shown = 9 * 3600 + secs;
    const hh = Math.floor(shown / 3600), mm = Math.floor((shown % 3600) / 60), ss = ((shown % 60) + 60) % 60;
    clockEl.textContent = `${((hh + 11) % 12) + 1}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')} AM`;
    clockEl.classList.toggle('live', tRel >= 0);
    if (tRel > 0) {
      for (const c of CATALOG) {
        const s = seats.get(c.id)!;
        if (s > 0) seats.set(c.id, Math.max(0, s - drain.get(c.id)! * dt * (0.6 + Math.random() * 0.8)));
      }
    }
    while (!handset && chatIdx < GROUP_CHAT.length && GROUP_CHAT[chatIdx].at <= tRel) {
      const m = GROUP_CHAT[chatIdx++];
      chat.append(el('div', { className: 'alb-msg' }, [el('b', { text: m.from }), el('span', { text: m.text })]));
      chat.scrollTop = chat.scrollHeight;
    }
    if (tRel >= WINDOW_SEC && screen !== 'processing') { screen = 'summary'; render(); return; }
    if (screen === 'cart' || screen === 'confirm') updateSeatCells();
  }, 100);

  const seatText = (c: Course) => {
    const s = Math.floor(seats.get(c.id)!);
    return s > 0 ? `${s} open` : 'Closed';
  };
  function updateSeatCells() {
    main.querySelectorAll<HTMLElement>('[data-seats]').forEach((cell) => {
      const c = CATALOG.find((x) => x.id === cell.dataset.seats)!;
      cell.textContent = seatText(c);
      cell.classList.toggle('closed', seats.get(c.id)! < 1);
    });
    const banner = main.querySelector('.alb-countdown');
    if (banner) banner.textContent = tRel < 0 ? `Your enrollment appointment begins in ${Math.ceil(-tRel)}s` : 'Your enrollment appointment is OPEN. Go go go.';
  }

  // ------------------------------------------------------------ screens
  function render() {
    clearInterval(duoTimer);
    main.replaceChildren();
    card.querySelector('.alb-footer')?.remove();
    card.querySelector('.alb-tabs')?.remove();
    if (!handset && inPlay()) body.append(chat);
    else chat.remove();
    if (screen === 'search' || screen === 'schedule') {
      const tabs = el('div', { className: 'alb-tabs' });
      for (const id of ['search', 'schedule'] as const) {
        tabs.append(el('button', { text: id === 'search' ? 'Class Search' : 'My Schedule',
          attrs: { 'aria-pressed': String(screen === id) }, onClick: () => { screen = id; render(); } }));
      }
      body.before(tabs);
    }
    if (errorMsg) {
      main.append(el('div', { className: 'alb-error', text: `⚠️ ${errorMsg}` }));
      errorMsg = '';
    }
    ({ schedule, search, login, duo, cart: cartScreen, confirm: confirmScreen, processing, results, summary } as Record<Screen, () => void>)[screen]();
    const footer = main.querySelector<HTMLElement>('.alb-footer');
    if (footer && (handset || screen === 'search' || firstRegistration)) card.append(footer);
    main.scrollTop = 0;
  }

  function courseRow(c: Course, extra: HTMLElement) {
    return el('tr', { className: cart.some(other => other !== c && conflicts(c, other)) ? 'clash' : '' }, [
      el('td', { html: `<b>${c.code}</b><br>${c.title} · ${c.professor}${c.note ? `<br><small class="note">${c.note}</small>` : ''}` }),
      el('td', { text: `${c.days} ${fmtTime(c.start)}–${fmtTime(c.end)}` }),
      el('td', { text: c.room }),
      el('td', { text: `${c.credits}` }),
      (() => { const td = el('td', { attrs: { 'data-seats': c.id } }); td.textContent = seatText(c); return td; })(),
      el('td', {}, [extra]),
    ]);
  }

  let query = '';
  function search() {
    const purpose = el('div', { className: 'alb-purpose' }, [
      el('img', { attrs: { src: './sprites/' + (firstRegistration ? 'item_camera' : 'item_books') + '.png', alt: '' } }),
      el('div', {}, [
        el('b', { text: firstRegistration ? 'Choose a class to move into Goddard Hall.' : 'Build your week before the 9 AM rush.' }),
        el('span', { text: firstRegistration ? 'Your first class at Silver sends you to Brooklyn for a bridge photo.' :
          'Aim for 16–18 credits. Seats start filling at 9 AM.' }),
      ]),
    ]);
    const filter = el('input', { className: 'alb-filter', attrs: { type: 'search', placeholder: 'Course, code or professor', 'aria-label': 'Search classes' } });
    filter.value = query;
    filter.oninput = () => { query = filter.value; filterRows(); };
    const empty = el('p', { text: 'No matching classes.' });
    const grid = el('div', { className: 'alb-catalog' });
    const status = el('div', { className: 'alb-load', attrs: { role: 'status' } });
    const planner = el('div', { className: 'alb-planner' });
    const proceed = el('button', {
      className: 'alb-btn primary', text: firstRegistration ? 'Review classes' : '9 AM login →',
      onClick: () => {
        if (firstRegistration) {
          checked.clear();
          for (const course of cart) checked.add(course.id);
          screen = 'confirm';
        } else screen = 'login';
        render();
      },
    });
    const footer = el('div', { className: 'alb-footer alb-picks' }, [planner, status, proceed]);
    const picks = CATALOG.map(course => {
      const action = el('strong', { className: 'alb-pick' });
      const choice = el('button', { className: 'alb-course', attrs: { 'data-course': course.id }, onClick: () => {
        const index = cart.indexOf(course);
        if (index >= 0) cart.splice(index, 1);
        else if (cart.length < 7) cart.push(course);
        else {
          status.textContent = 'Seven classes selected. Remove one to make room.';
          return;
        }
        updatePicks();
      } }, [
        el('span', { className: 'alb-faculty' }, [portrait(course), el('small', { text: course.professor })]),
        el('span', { className: 'alb-subject' }, [
          el('b', { text: course.title }),
          el('span', { className: 'alb-preview', text: coursePreviews[course.id] }),
          el('span', { className: 'alb-when', text: meetingTime(course) }),
          el('small', { text: course.room + ' · ' + course.credits + ' credits' }),
        ]),
        el('span', { className: 'alb-catalog-code', text: firstRegistration ? course.code : course.code + ' · ' + seatText(course) }),
        action,
      ]);
      grid.append(choice);
      return { course, choice, action };
    });
    function filterRows() {
      const term = query.trim().toLowerCase();
      let matches = 0;
      for (const { course, choice } of picks) {
        const match = [course.code, course.title, course.professor, localize(course.title), localize(course.professor)]
          .some(value => value.toLowerCase().includes(term));
        choice.hidden = !match;
        if (match) matches++;
      }
      empty.hidden = matches > 0;
    }
    function updatePicks() {
      const clashes = cart.filter(a => cart.some(b => a !== b && conflicts(a, b)));
      for (const { course, choice, action } of picks) {
        const selected = cart.includes(course);
        choice.setAttribute('aria-pressed', String(selected));
        choice.classList.toggle('clash', clashes.includes(course));
        action.textContent = selected ? 'Remove' : 'Add to cart';
      }
      planner.replaceChildren(...[...days].map((day, i) => {
        const classes = cart.filter(c => c.days.includes(day)).sort((a, b) => a.start - b.start);
        const conflict = classes.some(c => classes.some(other => other !== c && conflicts(c, other)));
        return el('div', { className: conflict ? 'conflict' : '' }, [
          el('b', { text: weekdays[i] }),
          ...classes.map(c => el('i', { attrs: { 'data-course': c.id, title: c.title + ' · ' + fmtTime(c.start) } })),
        ]);
      }));
      status.replaceChildren(el('b', { text: workload(cart) }), el('small', { text: cost }));
      if (clashes.length) {
        status.append(el('small', { className: 'warn', text: 'Time conflicts: ' + clashes.map(c => c.title).join(' ↔ ') }));
      }
      proceed.disabled = !cart.length || (firstRegistration && clashes.length > 0);
    }
    main.append(purpose, filter, empty, grid, footer);
    updatePicks();
    filterRows();
  }

  function login() {
    main.append(
      el('div', { className: 'alb-login' }, [
        el('h2', { text: 'NYU Login' }),
        el('input', { attrs: { value: 'abc1234', 'aria-label': 'NetID', readonly: 'true' } }),
        el('input', { attrs: { value: '••••••••••', type: 'text', 'aria-label': 'Password', readonly: 'true' } }),
        el('button', { className: 'alb-btn primary', text: `Log in · ${minutes.registration} min`, onClick: () => { afterDuo = 'cart'; screen = 'duo'; render(); } }),
      ]),
    );
  }

  function duo() {
    let left = 8;
    const status = el('p', { text: `Push sent to "iPhone (the cracked one)". ${left}s…` });
    const approve = el('button', { className: 'duo-approve', text: '✓ Approve' });
    const phone = el('div', { className: 'duo-phone' }, [el('div', { className: 'duo-title', text: 'Duo Mobile' }), el('p', { text: 'Login request: NYU Albert' }), approve, el('button', { className: 'duo-deny', text: '✕ Deny', onClick: () => fail('You denied your own login. Iconic. Sending another push…') })]);
    main.append(el('h2', { text: 'Verify it\'s you' }), status, phone);
    const tick = duoTimer = window.setInterval(() => {
      if (!card.isConnected) { clearInterval(tick); return; }
      left--;
      status.textContent = `Push sent to "iPhone (the cracked one)". ${left}s…`;
      if (left <= 0) fail('Duo push timed out. Your phone was face-down. Sending another…');
    }, 1000);
    // the button teleports once, like real life
    let dodged = false;
    approve.addEventListener('pointerenter', () => {
      if (handset || dodged || Math.random() > 0.35) return;
      dodged = true;
      phone.classList.add('shuffle');
    });
    approve.addEventListener('click', () => {
      clearInterval(tick);
      if (tRel === -Infinity) tRel = -10;
      screen = afterDuo;
      render();
    });
    function fail(msg: string) {
      clearInterval(tick);
      errorMsg = msg;
      render();
    }
  }

  function cartScreen() {
    main.append(el('div', { className: 'alb-countdown' }), el('h2', { text: 'Shopping Cart' }));
    const table = el('table', { className: 'alb-table' }, [el('thead', { html: '<tr><th>Class</th><th>Days & Times</th><th>Room</th><th>Cr</th><th>Seats</th><th>Select</th></tr>' })]);
    const tbody = el('tbody');
    for (const c of cart) {
      const done = enrolled.includes(c) || waitlisted.some((w) => w.course === c);
      const box = el('input', { attrs: { type: 'checkbox', 'aria-label': `Select ${c.title}` } }) as HTMLInputElement;
      box.checked = checked.has(c.id);
      box.disabled = done;
      box.addEventListener('change', () => (box.checked ? checked.add(c.id) : checked.delete(c.id)));
      tbody.append(courseRow(c, done ? el('span', { className: 'ok', text: enrolled.includes(c) ? '✅ Enrolled' : '🕒 Waitlisted' }) : box));
    }
    table.append(tbody);
    main.append(
      table,
      el('div', { className: 'alb-footer' }, [
        el('button', { className: 'alb-btn ghost', text: 'Select all', onClick: () => { cart.forEach((c) => !enrolled.includes(c) && !waitlisted.some(w => w.course === c) && checked.add(c.id)); render(); } }),
        el('button', {
          className: 'alb-btn primary', text: 'Enroll',
          onClick: () => {
            if (tRel < 0) { errorMsg = 'You are not eligible to enroll at this time. Your enrollment appointment begins 9:00 AM.'; render(); return; }
            if (!checked.size) { errorMsg = 'You must select at least one class. (Check the boxes!)'; render(); return; }
            if (!timedOutOnce && tRel > 3 && Math.random() < 0.35) {
              timedOutOnce = true;
              errorMsg = 'Your session has expired. Please log in again. (It\'s been 40 seconds.)';
              afterDuo = 'confirm';
              screen = 'duo';
              render();
              return;
            }
            screen = 'confirm';
            render();
          },
        }),
        el('button', { className: 'alb-btn ghost', text: 'I\'m done', onClick: () => { screen = 'summary'; render(); } }),
      ]),
    );
    updateSeatCells();
  }

  function confirmScreen() {
    const sel = cart.filter((c) => checked.has(c.id));
    main.append(
      el('h2', { text: 'Review your week' }),
      el('div', { className: 'alb-load' }, [el('b', { text: workload(sel) }), el('small', { text: cost })]),
    );
    if (firstRegistration) {
      main.append(
        courseList(sel),
        el('div', { className: 'alb-footer' }, [
          el('button', { className: 'alb-btn ghost', text: 'Edit classes', onClick: () => { screen = 'search'; render(); } }),
          el('button', { className: 'alb-btn primary', text: 'Finish Enrolling', onClick: () => {
            processEnrollment();
            // The guided round is final here, even if the player closes before viewing Calendar.
            receipt = saveRegistration();
            screen = 'results';
            render();
          } }),
        ]),
      );
      return;
    }
    if (save.albert.schedule?.length) main.append(el('p', { className: 'alb-hint', text: registrationNote }));
    const table = el('table', { className: 'alb-table' }, [el('thead', { html: '<tr><th>Class</th><th>Days & Times</th><th>Room</th><th>Cr</th><th>Seats</th><th></th></tr>' })]);
    const tb = el('tbody');
    sel.forEach((c) => tb.append(courseRow(c, el('span'))));
    table.append(tb);
    main.append(table, el('div', { className: 'alb-footer' }, [
      el('button', { className: 'alb-btn ghost', text: 'Previous', onClick: () => { screen = 'cart'; render(); } }),
      el('button', { className: 'alb-btn primary', text: 'Finish Enrolling', onClick: () => { screen = 'processing'; render(); } }),
    ]));
    updateSeatCells();
  }

  function processing() {
    main.append(el('div', { className: 'alb-processing' }, [el('div', { className: 'spinner' }), el('p', { text: 'Processing… Do not refresh. Do not breathe.' })]));
    const wait = 700 + Math.random() * 2800;
    pending = window.setTimeout(() => {
      if (!highTrafficOnce && Math.random() < 0.3) {
        highTrafficOnce = true;
        errorMsg = 'Albert is experiencing high traffic. Please try again.';
        screen = 'confirm';
        render();
        return;
      }
      lastResults = processEnrollment();
      screen = 'results';
      render();
    }, wait);
  }

  function processEnrollment(): Outcome[] {
    const out: Outcome[] = [];
    for (const c of cart.filter((x) => checked.has(x.id))) {
      checked.delete(c.id);
      const clash = enrolled.find((e) => conflicts(e, c));
      if (clash) { out.push({ course: c, status: 'conflict', detail: `Time conflict with ${clash.title} (${clash.days} ${fmtTime(clash.start)}).` }); continue; }
      const s = seats.get(c.id)!;
      if (s >= 1) {
        seats.set(c.id, s - 1);
        enrolled.push(c);
        out.push({ course: c, status: 'enrolled', detail: 'Success: This class has been added to your schedule.' });
      } else {
        out.push({ course: c, status: 'full', detail: 'Error: Class is full. Unable to add class.' });
      }
    }
    return out;
  }

  function results() {
    if (firstRegistration) {
      main.append(
        el('div', { className: 'alb-enrolled' }, [
          el('img', { attrs: { src: './sprites/item_books.png', alt: '' } }),
          el('h2', { text: 'You’re enrolled!' }),
          el('p', { text: 'Saved to Calendar' }),
          ...enrolled.map(c => el('b', { text: c.title })),
          el('button', { className: 'alb-btn primary', text: 'See my schedule', onClick: () => { screen = 'summary'; render(); } }),
        ]),
      );
      return;
    }
    main.append(el('h2', { text: '3. View results' }));
    const list = el('div', { className: 'alb-results' });
    for (const r of lastResults) {
      const row = el('div', { className: `alb-result ${r.status}` }, [
        el('span', { className: 'icon', text: r.status === 'enrolled' ? '✅' : '❌' }),
        el('div', { html: `<b>${r.course.code} ${r.course.title}</b><br>${r.detail}` }),
      ]);
      if (r.status === 'full' && !waitlisted.some((w) => w.course === r.course)) {
        row.append(el('button', {
          className: 'alb-btn ghost', text: 'Join waitlist',
          onClick: (e) => {
            const pos = Math.max(1, Math.round(r.course.pop * 40 * Math.random() + tRel / 4));
            waitlisted.push({ course: r.course, pos });
            (e.target as HTMLButtonElement).replaceWith(el('span', { className: 'ok', text: `🕒 Waitlist #${pos}` }));
          },
        }));
      }
      list.append(row);
    }
    main.append(list, el('div', { className: 'alb-footer' }, [
      el('button', { className: 'alb-btn', text: 'Back to Shopping Cart', onClick: () => { screen = 'cart'; render(); } }),
      el('button', { className: 'alb-btn primary', text: 'See my schedule', onClick: () => { screen = 'summary'; render(); } }),
    ]));
  }

  function schedule() {
    const courses = enrolledCourses();
    if (!courses.length) {
      main.append(el('p', { text: 'Register in Albert for a weekly schedule.' }));
      return;
    }
    const next = nextMeeting();
    if (next) {
      const { course, day } = next;
      const status = classStatus(course, day);
      const welcome = save.flags.story && day === 2 && !save.flags.firstClass;
      const time = status === 'Make-up at Silver' || status === 'In progress' ? status : fmtClock(course.start);
      main.append(el('section', { className: 'alb-next' }, [
        portrait(course),
        el('div', {}, [
          el('strong', { text: examOn(course, day) ? 'Next exam' : 'Next class' }),
          el('b', { text: course.title }),
          el('span', { text: 'Day ' + day + ' · ' + weekdays[(day - 1) % 7] + ' · ' + time }),
          el('span', { text: course.room + ' · ' + course.professor }),
          el('small', { text: welcome ? 'One-time welcome class. Meet Reggie at Silver for your Brooklyn photo assignment.' : coursePreviews[course.id] }),
        ]),
      ]));
    }
    main.append(el('h2', { text: 'Weekly schedule' }), el('p', { text: workload(courses) }), courseList(courses));
    for (const course of courses) {
      const grade = save.grades?.[course.id];
      if (!grade) continue;
      const work = units(course);
      main.append(el('details', { className: 'alb-grades' }, [
        el('summary', { text: course.title + ' · ' + average(course) }),
        el('p', { text: 'Lectures graded · ' + grade.count + '   /   Latest · ' + grade.latest + '%' }),
        ...work.flatMap((unit, i) => kinds.map(kind => {
          const result = score(unit, kind);
          const name = kind === 'exam' ? 'Exam' : 'Homework';
          return el('p', { text: name + ' ' + (i+1) + ' · ' + (result === undefined ? 'Day ' + due(unit, kind) : result + '%') });
        })),
        ...grade.notes.map(text => el('p', { text: '✎ ' + text })),
        ...(work.length ? [el('p', { text: 'Study your notes at Goddard Hall or Bobst.' })] : []),
      ]));
    }
  }

  function saveRegistration() {
    const credits = creditCount(enrolled);
    const has8am = enrolled.some((c) => c.start < 9 * 60);
    const hasFri = enrolled.some((c) => c.days.includes('F') && c.id !== 'climb');
    const climb = enrolled.some((c) => c.id === 'climb');
    const shortWL = waitlisted.filter((w) => w.pos <= 5).length;
    let score = Math.min(credits, 18) * 10;
    const notes: string[] = [];
    if (credits >= 16) { score += 20; notes.push('+20 full-time status achieved'); }
    else if (credits < 12) { score -= 20; notes.push('−20 below 12 credits (financial aid is sweating)'); }
    if (credits > 0 && !has8am) { score += 10; notes.push('+10 no 8 AMs'); } else if (has8am) notes.push('8 AM Calc. Respect.');
    if (credits > 0 && !hasFri) { score += 10; notes.push('+10 Fridays free'); }
    if (climb) { score += 25; notes.push('+25 GOT ROCK CLIMBING (legend status)'); }
    if (shortWL) { score += shortWL * 3; notes.push(`+${shortWL * 3} promising waitlist spots`); }
    score = Math.max(0, score);
    const title =
      score >= 230 ? 'Albert Whisperer' : score >= 190 ? 'Registration Royalty' : score >= 150 ? 'Solidly Enrolled' : score >= 100 ? 'Waitlist Warrior' : score > 0 ? 'Advisor Appointment Needed' : 'Gap Semester?';
    const reward = Math.round(score / 20);

    finishActivity('registration');
    save.albert.runs++;
    if (enrolled.length) save.albert.schedule = enrolled.map(c => c.id);
    if (score > save.albert.bestScore) {
      save.albert.bestScore = score;
      save.albert.bestSchedule = enrolled.map((c) => `${c.title} (${c.days} ${fmtTime(c.start)})`);
    }
    if (reward > 0) addMoney(reward);
    persist();
    clockEl.classList.remove('live');
    clockEl.textContent = fmtDayClock();
    return { title, notes, reward, score, credits };
  }

  function summary() {
    // In a rush, enrollment can span several attempts before the player finishes.
    receipt ??= saveRegistration();
    const { title, notes, reward, score, credits } = receipt;
    if (!enrolled.length) main.append(el('p', { text: 'Your previous schedule is unchanged.' }));
    schedule();
    if (!firstRegistration) main.append(
      el('h2', { text: title }),
      el('p', { className: 'big', text: `Score ${score} · ${credits} credits` }),
      el('ul', { className: 'alb-notes', html: notes.map((n) => `<li>${n}</li>`).join('') + waitlisted.map((w) => `<li>🕒 Waitlist #${w.pos}: ${w.course.title}${w.pos <= 5 ? ' (looking good)' : ' (pray)'}</li>`).join('') }),
    );
    main.append(
      el('p', { className: 'fine', text: reward > 0 ? `+$${reward}: your parents were so relieved they Venmo'd you.` : 'No reward. Albert wins this round.' }),
      el('div', { className: 'alb-footer' }, [el('button', { className: 'alb-btn primary', text: 'Log out of Albert', onClick: close })]),
    );
  }

  render();
  return { requestExit };
}
