import { painting } from './parkBoards';
import { spread } from './keepsake';
import { weekendProof } from './evening';
import { advisorMail, visitTime } from './advising';
import { weekdays } from '../game/schedule';
import { openCalendar, schoolDate, type CalendarActions } from './calendar';
import type { Course } from '../content/courses';
import { formatMoney } from '../game/money';
import { languageButton } from './language';
import { issue } from './photoDesk';
import { printDue } from '../content/prints';
import { printMessage } from './prints';
import { printArt } from './printArt';
import { callDue } from '../content/orientation';
import { familyCall } from './orientation';
import { birthday, objects } from '../flight/birthday';
import { parkTracks } from '../content/parkMusic';
import type { ParkMusic } from '../game/parkMusic';
import { confirmAction } from './speech';
import { openAlbert } from '../minigames/albert/albert';
import { openTodo } from './todo';
import { PHOTO_SPOTS, photoCount, hasPhoto, polaroidHtml } from '../content/photos';
import { COLLECTIBLES, foundCount, isFound, SET_TITLE } from '../content/collectibles';
import { el } from './dom';
import { openHandset, bubble, phoneThread, messagesApp, deliver } from './handset';
import { save, session, resetSave, fmtClock, fmtDayClock, currentDay } from '../game/state';
import { CONTACT_INFO, savedContacts, textsFrom, unreadCount, markRead, spotKnown, spotsRevealed, type ContactId } from '../game/contacts';
import { daysOn, todoLeft, setStoryFlag } from '../game/days';
import { reminders, overdueCount, isOverdue, dueLabel } from '../game/reminders';

export interface PhoneApps extends Omit<CalendarActions, 'mail' | 'bobst' | 'studyRoute'> {
  music: ParkMusic;
  conversation?: ContactId;
  selected?: Course | 'advising';
  map(pin?: string): void;
}

export function openPhone(apps: PhoneApps, backToRoom?: () => void) {
  session.busy = true;
  let registration: ReturnType<typeof openAlbert> | undefined;
  const { screen, close } = openHandset('Phone', () => {
    apps.music.onChange = undefined;
    session.busy = false;
    backToRoom?.();
  }, exit => registration ? registration.requestExit(exit) : exit());
  if (daysOn() && save.flags.todoIntro) setStoryFlag('phoneSeen');

  const home = () => {
    apps.music.onChange = undefined;
    screen.scrollTop = 0;
    screen.innerHTML = '';
    screen.append(
      el('div', { className: 'phone-status', html: `<span>${fmtDayClock(session.clock)}</span><span>NYU-WiFi ▂▄▆ · $${formatMoney(save.money, 0)}</span>` }),
      el('div', { className: 'phone-hello', html: '<b>NYU Sim</b><br><small>Survive the Square</small>' }),
    );
    const next = reminders().filter((r) => !r.done).sort((a, b) => (a.due ?? Infinity) - (b.due ?? Infinity))[0];
    if (next) {
      const w = el('button', { className: `rem-widget${isOverdue(next) ? ' late' : ''}`, onClick: () => todoPage(true) }, [
        el('span', { className: 'rem-widget-k', text: '🔔 Up next' }),
        el('span', { text: next.text, attrs: { translate: next.auto ? 'yes' : 'no' } }),
      ]);
      if (next.due !== undefined) w.append(el('small', { text: dueLabel(next) }));
      screen.append(w);
    }
    if(printDue())screen.append(el('button',{className:'rem-widget',text:'June · Photos',onClick:()=>{
      close();session.busy=true;apps.music.suspend(true);
      printMessage(()=>{session.busy=false;apps.music.suspend(false);});
    }}));
    if(callDue())screen.append(el('button',{className:'rem-widget',text:'妈妈 · Call home',onClick:()=>{
      close();session.busy=true;apps.music.suspend(true);
      familyCall(()=>{session.busy=false;apps.music.suspend(false);});
    }}));
    const grid = el('div', { className: 'app-grid' });
    const app = (icon: string, label: string, color: string, fn: () => void, badge?: string) => {
      const b = el('button', { className: label === 'Albert' ? 'app app-albert' : 'app', onClick: fn }, [
        el('div', { className: 'app-icon', text: icon }),
        el('div', { className: 'app-label', text: label }),
      ]);
      (b.firstChild as HTMLElement).style.background = color;
      if (badge) b.append(el('span', { className: 'app-badge', text: badge }));
      grid.append(b);
    };
    const due = overdueCount() + (save.flags.todoIntro ? todoLeft() : 0);
    app('★', 'To-do', '#d39022', () => todoPage(), due ? String(due) : undefined);
    grid.lastElementChild!.classList.add('app-todo');
    app('🗓️', 'Albert', '#57068c', albert, daysOn() || save.albert.runs ? undefined : '!');
    app('', 'Calendar', '#fff', () => calendar());
    const icon = grid.lastElementChild!;
    icon.classList.add('app-calendar');
    icon.setAttribute('aria-label', 'Calendar');
    icon.firstElementChild!.append(el('small', { text: weekdays[(currentDay() - 1) % 7] }), String(schoolDate(currentDay()).getUTCDate()));
    grid.append(messagesApp(unreadCount() > 0, () => {
      const pending = savedContacts().filter(id => unreadCount(id));
      if (pending.length === 1) thread(pending[0]);
      else contacts();
    }));
    app('📷', 'Polaroids', '#e76f51', album, photoCount() ? `${photoCount()}/${PHOTO_SPOTS.length}` : undefined);
    app('🧳', 'Lost & Found', '#8d6e63', lostFound, foundCount() ? `${foundCount()}/${COLLECTIBLES.length}` : undefined);
    app('⚙️', 'Settings', '#6c757d', settings);
    app('💿', 'Credits', '#dc795b', credits);
    screen.append(grid);
    if (save.advising || save.albert.runs || save.albert.schedule?.length) {
      screen.append(el('button', { className: 'rem-widget advisor-mail', onClick: mail }, [
        el('b', { text: '✉ Academic Advising' }),
        el('small', { text: save.advising ? visitTime(save.advising) : 'Checking in on your schedule' }),
      ]));
    }
  };

  function mail() {
    const body = el('div', { className: 'calendar' });
    page('Mail', body);
    advisorMail(body, () => calendar('advising'), albert);
  }

  function albert() {
    screen.replaceChildren();
    registration = openAlbert(() => { registration = undefined; backToRoom ? calendar() : home(); }, screen);
  }

  function calendar(selected?: Course | 'advising') {
    openCalendar(screen, backToRoom ? close : home, albert, {
      mail,
      studyRoute: pin => { close(); apps.map(pin); },
      bobst: () => { close(); apps.map('Bobst'); },
      walkMinutes: apps.walkMinutes,
      routeMap: apps.routeMap,
      attend: (course, run) => { close(); apps.attend(course, run); },
    }, selected);
  }

  const page = (title: string, body: HTMLElement) => {
    screen.scrollTop = 0;
    screen.innerHTML = '';
    screen.append(
      el('div', { className: 'phone-page-head' }, [el('button', { className: 'back', text: '‹ Back', onClick: backToRoom ? () => calendar() : home }), el('b', { text: title })]),
      body,
    );
  };

  const todoPage = (jumpToReminders = false) => {
    openTodo(screen, home, pin => { close(); apps.map(pin); }, jumpToReminders);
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
    if (save.park?.art) grid.prepend(el('div',{className:'album-cell got'},[
      painting(save.park.art), el('small',{text:save.park.exhibit ?? 'Under the oak'}),
    ]));
    body.append(grid);
    const story=save.week?.prints;
    if(story?.edition)body.append(spread(story,story.edition));
    if(story?.sentTo){
      if((story.early==='photo' && story.firstChoice!==undefined)||(story.late==='copy' && story.lastChoice!==undefined))
        body.append(weekendProof(story));
      body.append(issue(story));
    }
    if(save.week?.prints?.photo){
      body.append(el('h4',{text:'Our first week'}),printArt(save.week.prints.photo));
    }
    if(save.birthdayPhoto){
      const {object,place}=save.birthdayPhoto;
      const photo=birthday(objects.indexOf(object));
      photo.style.width='100%';
      body.append(el('h4',{text:'抓周 · My first birthday'}),photo,el('p',{text:object+' · Kept in my '+place}));
    }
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
    page('Messages', body);
  };

  const thread = (id: ContactId) => {
    const info = CONTACT_INFO[id];
    const body = phoneThread(screen, `${info.emoji} ${info.name}`, contacts);
    const texts = textsFrom(id);
    if (!texts.length) body.append(el('p', { className: 'fine', text: `${info.name} hasn’t texted yet.` }));
    const pending = texts.filter(t => !t.read);
    const render = (t: typeof texts[number]) => bubble(t.text, { time: fmtClock(t.at), sent: t.sent });
    body.append(...texts.filter(t => t.read).map(render));
    if (pending.length) deliver(body, pending.map(render), undefined, i => markRead(pending[i]));
  };

  const lostFound = () => {
    const n = foundCount(), total = COLLECTIBLES.length;
    const body = el('div', { className: 'phone-body lost' });
    body.append(el('p', { className: 'lost-head', text: n === total ? `🏅 ${total} / ${total} · ${SET_TITLE}` : `Found ${n} / ${total}` }));
    if (!n) body.append(el('p', { className: 'fine', text: 'Things people lost around the Square. Some glint, some really don’t. Walk over one to pick it up.' }));
    for (const c of COLLECTIBLES) {
      const got = isFound(c.id);
      body.append(el('div', { className: `lost-item${got ? ' got' : ''}` }, [
        el('div', { className: 'lost-emoji', text: got ? c.emoji : '❔' }),
        el('div', {}, [
          el('b', { text: got ? c.name : `??? ${c.tier === 'hard' ? '· hard' : ''}` }),
          el('small', { text: got ? c.fact : c.hint }),
        ]),
      ]));
    }
    page('Lost & Found', body);
  };

  const musicSwitch = () => {
    const button = el('button', { className: 'phone-music', attrs: { role: 'switch', 'aria-label': 'Park music' } });
    const paint = () => {
      button.textContent = save.settings.music ? 'Park music on' : 'Park music off';
      button.setAttribute('aria-checked', String(save.settings.music));
    };
    button.onclick = () => { apps.music.enable(!save.settings.music); paint(); };
    paint();
    return { button, paint };
  };

  const credits = () => {
    const body = el('div', { className: 'phone-body credits' });
    const link = (text: string, href: string) => el('a', { text, attrs: { href, target: '_blank', rel: 'noopener noreferrer' } });
    const { button: toggle, paint: paintToggle } = musicSwitch();
    body.append(el('div', { className: 'record-sleeve' }, [
      el('b', { text: 'Washington Square' }), toggle,
    ]));
    const tracks = parkTracks.map(({ title, artist, source }, index) => {
      const play = el('button', { text: title, onClick: () => {
        apps.music.select(index);
        if (!save.settings.music) { apps.music.enable(true); paintToggle(); }
      } });
      body.append(el('div', { className: 'credit-track' }, [play, link(artist, source)]));
      return play;
    });
    const paint = () => tracks.forEach((button, i) => {
      button.setAttribute('aria-pressed', String(apps.music.playing === i));
    });
    apps.music.onChange = paint;
    paint();
    body.append(
      el('p', {}, ['All four recordings are used unchanged under ', link('CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/'), '.']),
      el('h4', { text: 'At the piano' }),
      el('p', { text: 'Rhapsody in Blue · George Gershwin and the Paul Whiteman Concert Orchestra, 1924. Library of Congress National Jukebox.' }),
      el('h4', { text: 'Map & artwork' }),
      link('© OpenStreetMap contributors (ODbL)', 'https://www.openstreetmap.org/copyright'),
      el('p', { text: 'Pixel art generated with Nano Banana.' }),
      el('p', { text: 'Fan-made and unaffiliated with NYU.' }),
    );
    page('Credits', body);
    screen.scrollTop = 0;
  };

  const settings = () => {
    const body = el('div', { className: 'phone-body' });
    body.append(
      languageButton(),
      musicSwitch().button,
      el('p', { text: 'Progress is saved in this browser automatically.' }),
      el('button', { className: 'danger', text: 'Reset save data', onClick: async () => { if (await confirmAction('Reset save data', 'Erase all progress? This reloads the game.', 'Erase progress')) resetSave(); } }),
    );
    page('Settings', body);
  };

  if (backToRoom) calendar();
  else if (apps.conversation) thread(apps.conversation);
  else if (apps.selected) calendar(apps.selected);
  else home();
  return close;
}
