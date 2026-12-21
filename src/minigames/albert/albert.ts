import { units, score, kinds, due } from '../../game/coursework';
import { average } from '../../game/lecture';
// Mini-game 1: the Albert course registration rush.
// Plan a cart → survive Duo → wait for 9:00:00 → check boxes, Enroll, Finish Enrolling
// while seats evaporate, the wheel spins, and the group chat melts down.
import { localize } from '../../ui/language';
import { enrolledCourses } from '../../game/schedule';
import { confirmAction } from '../../ui/speech';
import { finishActivity, minutes } from '../../game/activities';
import { CATALOG, Course, conflicts, fmtTime, GROUP_CHAT } from '../../content/courses';
import { save, addMoney, persist } from '../../game/state';
import { el, modal } from '../../ui/dom';

type Screen = 'schedule' | 'search' | 'login' | 'duo' | 'cart' | 'confirm' | 'processing' | 'results' | 'summary';

interface Outcome { course: Course; status: 'enrolled' | 'full' | 'conflict' | 'waitlist'; detail: string }

const WINDOW_SEC = 70; // how long the enrollment frenzy lasts after 9:00:00

export function openAlbert(onDone: () => void, handset?: HTMLElement) {
  const seats = new Map<string, number>(CATALOG.map((c) => [c.id, c.seats]));
  const drain = new Map<string, number>(CATALOG.map((c) => [c.id, c.seats / (3.5 + (1 - c.pop) * 85)]));
  const cart: Course[] = [];
  const checked = new Set<string>();
  const enrolled: Course[] = [];
  const waitlisted: { course: Course; pos: number }[] = [];
  let lastResults: Outcome[] = [];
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
  const clockEl = el('div', { className: 'alb-clock' });
  const main = el('div', { className: 'alb-main' });
  const chat = el('div', { className: 'alb-chat' }, [el('div', { className: 'alb-chat-head', text: '💬 class of 2030 🗽 (148)' })]);
  card.append(
    el('div', { className: 'alb-top' }, [
      el('div', { className: 'alb-logo', html: handset ? '<b>ALBERT</b>' : '<b>ALBERT</b> <span>Student Center › Enrollment › Shopping Cart</span>' }),
      clockEl,
      el('button', { className: 'alb-x', text: handset ? '‹ Home' : '✕', attrs: { 'aria-label': 'Close Albert' }, onClick: () => requestExit(close) }),
    ]),
    el('div', { className: 'alb-body' }, handset ? [main] : [main, chat]),
  );

  // ------------------------------------------------------------ clock & world simulation
  let last = performance.now();
  const iv = setInterval(() => {
    const now = performance.now();
    const dt = (now - last) / 1000;
    last = now;
    if (deciding) return;
    if (tRel === -Infinity) { clockEl.textContent = handset ? 'Spring 2027' : '8:41 AM · appointment 9:00 AM'; return; }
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
    if (tRel >= WINDOW_SEC && screen !== 'summary' && screen !== 'processing') { screen = 'summary'; render(); return; }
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
    const scroll = screen === 'search' && main.querySelector('.alb-table') && !errorMsg ? main.scrollTop : 0;
    clearInterval(duoTimer);
    main.innerHTML = '';
    if (handset) {
      card.querySelector('.alb-footer')?.remove();
      card.querySelector('.alb-tabs')?.remove();
      if (screen === 'search' || screen === 'schedule') {
        const tabs = el('div', { className: 'alb-tabs' });
        for (const id of ['search', 'schedule'] as const) {
          tabs.append(el('button', { text: id === 'search' ? 'Class Search' : 'My Schedule',
            attrs: { 'aria-pressed': String(screen === id) }, onClick: () => { screen = id; render(); } }));
        }
        main.parentElement!.before(tabs);
      }
    }
    if (errorMsg) {
      main.append(el('div', { className: 'alb-error', text: `⚠️ ${errorMsg}` }));
      errorMsg = '';
    }
    ({ schedule, search, login, duo, cart: cartScreen, confirm: confirmScreen, processing, results, summary } as Record<Screen, () => void>)[screen]();
    const footer = main.querySelector<HTMLElement>('.alb-footer');
    if (handset && footer) card.append(footer);
    main.scrollTop = scroll;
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
    if (handset) {
      const filter = el('input', { className: 'alb-filter', attrs: { type: 'search', placeholder: 'Course, code or professor', 'aria-label': 'Search classes' } });
      filter.value = query;
      filter.oninput = () => { query = filter.value; filterRows(); };
      main.append(filter);
    } else main.append(
      el('h2', { text: 'Class Search · Spring 2027' }),
      el('p', { className: 'alb-hint', html: 'Add classes to your <b>Shopping Cart</b> before your 9:00 AM appointment. Pro tip: the cart does <b>not</b> reserve a seat. Watch for time conflicts. Aim for 16–18 credits.' }),
    );
    const table = el('table', { className: 'alb-table' }, [
      el('thead', { html: '<tr><th>Class</th><th>Days & Times</th><th>Room</th><th>Cr</th><th>Seats</th><th></th></tr>' }),
    ]);
    const tbody = el('tbody');
    for (const c of CATALOG) {
      const inCart = cart.includes(c);
      const btn = el('button', {
        className: inCart ? 'alb-btn ghost' : 'alb-btn',
        text: inCart ? 'Remove' : 'Add to cart',
        onClick: () => {
          if (inCart) cart.splice(cart.indexOf(c), 1);
          else if (cart.length >= 7) errorMsg = 'Your Shopping Cart is full. (Max 7.) Even Albert has limits.';
          else cart.push(c);
          render();
        },
      });
      tbody.append(courseRow(c, btn));
    }
    table.append(tbody);
    const empty = el('p', { text: 'No matching classes.' });
    function filterRows() {
      const term = query.trim().toLowerCase();
      let matches = 0;
      CATALOG.forEach((c, i) => {
        const match = [c.code, c.title, c.professor, localize(c.title), localize(c.professor)].some(value => value.toLowerCase().includes(term));
        tbody.rows[i].hidden = !match;
        if (match) matches++;
      });
      empty.hidden = matches > 0;
    }
    if (handset) { filterRows(); main.append(empty); }
    const cr = cart.reduce((s, c) => s + c.credits, 0);
    const clashes = cart.flatMap((a, i) => cart.slice(i + 1).filter((b) => conflicts(a, b)).map((b) => `${a.title} ↔ ${b.title}`));
    const calendar = el('div', { className: 'alb-planner' }, [...'MTWRF'].map((day, i) => {
      const classes = cart.filter(c => c.days.includes(day));
      const clash = classes.some(c => classes.some(other => other !== c && conflicts(c, other)));
      return el('span', { className: clash ? 'conflict' : '', text: ['Mon','Tue','Wed','Thu','Fri'][i] + ' ' + (clash ? '!' : classes.length) });
    }));
    main.append(
      table,
      el('div', { className: 'alb-footer' }, [
        calendar,
        el('div', { html: `🛒 ${cart.length} ${cart.length === 1 ? 'class' : 'classes'} · ${cr} credits${clashes.length ? `<br><span class="warn">Time conflicts: ${clashes.join('; ')}</span>` : ''}` }),
        el('button', {
          className: 'alb-btn primary', text: '9 AM login →',
          onClick: () => {
            if (!cart.length) { errorMsg = 'Your cart is empty. Bold strategy.'; render(); return; }
            screen = 'login';
            render();
          },
        }),
      ]),
    );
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
    main.append(el('h2', { text: '2. Confirm classes' }), el('p', { className: 'alb-hint', text: 'Click Finish Enrolling to process your request for the classes listed below.' }));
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
    main.append(el('h2', { text: courses.reduce((total, c) => total + c.credits, 0) + ' credits' }), timetable(courses));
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

  function timetable(courses: Course[]) {
    const week = el('div', { className: 'alb-week' });
    for (const d of ['M', 'T', 'W', 'R', 'F']) {
      const col = el('div', { className: 'alb-day' }, [el('b', { text: { M: 'Mon', T: 'Tue', W: 'Wed', R: 'Thu', F: 'Fri' }[d]! })]);
      courses.filter((c) => c.days.includes(d)).sort((a, b) => a.start - b.start)
        .forEach((c) => col.append(el('div', { className: 'alb-block', html: `<b>${c.title}</b><br>${fmtTime(c.start)} · ${c.room}` })));
      week.append(col);
    }
    return week;
  }

  function summary() {
    const credits = enrolled.reduce((s, c) => s + c.credits, 0);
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

    if (!(card as HTMLElement).dataset.scored) {
      (card as HTMLElement).dataset.scored = '1';
      finishActivity('registration');
      save.albert.runs++;
      if (enrolled.length) save.albert.schedule = enrolled.map(c => c.id);
      if (score > save.albert.bestScore) {
        save.albert.bestScore = score;
        save.albert.bestSchedule = enrolled.map((c) => `${c.title} (${c.days} ${fmtTime(c.start)})`);
      }
      if (reward > 0) addMoney(reward);
      persist();
    }

    main.append(
      el('h2', { text: `${title}` }),
      el('p', { className: 'big', text: `Score ${score} · ${credits} credits` }),
      timetable(enrolled),
      el('p', { text: enrolled.length ? 'Saved to Calendar. Day 1 is Monday.' : 'Your previous schedule is unchanged.' }),
      el('ul', { className: 'alb-notes', html: notes.map((n) => `<li>${n}</li>`).join('') + waitlisted.map((w) => `<li>🕒 Waitlist #${w.pos}: ${w.course.title}${w.pos <= 5 ? ' (looking good)' : ' (pray)'}</li>`).join('') }),
      el('p', { className: 'fine', text: reward > 0 ? `+$${reward}: your parents were so relieved they Venmo'd you.` : 'No reward. Albert wins this round.' }),
      el('div', { className: 'alb-footer' }, [el('button', { className: 'alb-btn primary', text: 'Log out of Albert', onClick: close })]),
    );
  }

  render();
  return { requestExit };
}
