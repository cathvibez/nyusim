// Each iframe renders the real application in its own viewport and disposable save.
const fixture = new URLSearchParams(location.search).get('screen');
if (fixture) {
  document.body.className = 'fixture';
  void mount(fixture);
} else {
  const size = document.querySelector('select')!;
  const section = document.querySelector('section')!;
  function reset() {
    section.replaceChildren();
    for (const [id, label] of [['home','Park · Home'], ['contact','Park · Maya'], ['family','JFK · Family']]) {
      const article = document.createElement('article');
      const title = document.createElement('h2');
      title.textContent = label;
      const frame = document.createElement('iframe');
      frame.title = label;
      frame.src = '?screen=' + id;
      article.append(title, frame);
      section.append(article);
    }
    resize();
  }
  function resize() {
    const [width, height] = size.value.split(',');
    for (const frame of document.querySelectorAll('iframe')) {
      frame.width = width;
      frame.height = height;
    }
  }
  size.onchange = resize;
  document.getElementById('reset')!.onclick = reset;
  reset();
}

async function mount(id: string) {
  const { openFamilyChat } = await import('./ui/familyChat');
  const { openPhone } = await import('./ui/phone');
  const { save, session } = await import('./game/state');
  const { ParkMusic } = await import('./game/parkMusic');
  const music = new ParkMusic();
  session.clock = 8 * 60;
  if (id === 'advising') save.albert.schedule = ['cs101', 'expos'];
  if (id === 'homework' || id === 'exam' || id === 'dorm' || id === 'morning') {
    save.flags.story = false;
    save.day = id === 'exam' ? 8 : 3;
    save.albert.schedule = ['cs101'];
    save.grades = { cs101: { count: 1, total: 93, latest: 93, notes: [
      'An algorithm is a sequence of steps.', 'A loop lets a program repeat instructions.', 'An if statement tests a condition.',
    ] } };
    save.coursework = { cs101: [{ posted: 1, slot: {day:8, start:570, end:645}, reviewed: [], homework: id === 'exam' ? [true,true,false] : [], exam: [] }] };
  }
  if (id === 'calendar') {
    save.flags.story = false;
    save.albert.schedule = ['cs101', 'core', 'expos'];
    session.clock = 9 * 60 + 12;
  }
  save.contacts = { saved: { frosh: 470 }, offered: {}, hinted: {}, texts: [
    { from: 'frosh', text: 'Meet me by the fountain after you pick up your ID?', at: 475 },
    { from: 'frosh', text: 'I’ll be the one with two coffees. ☕', at: 478 },
  ] };
  const reopen = document.getElementById('reopen')!;
  const outside = () => { reopen.textContent = 'Outside phone · Reopen'; };
  if (id === 'dorm' || id === 'morning') {
    if (id === 'dorm') session.clock = 20 * 60;
    else save.dormMorning = 'bed';
    save.albert.schedule = ['cs101', 'expos'];
    const { openStudy } = await import('./ui/study');
    const home = () => openStudy('Goddard Hall', outside, () => {
      save.day = (save.day ?? 1) + 1;
      session.clock = 480;
      save.dormMorning = 'bed';
      home();
    }, {
      music, walkMinutes: () => 6, map: outside,
      attend: async course => {
        const { openClassroom } = await import('./ui/classroom');
        openClassroom(course, 'Attended', session.clock <= course.start, outside);
      },
    });
    reopen.onclick = home;
    home();
    return;
  }
  const message = save.contacts.texts[0];
  function show(conversation = id === 'contact') {
    if (document.querySelector('.phone-card')) return;
    if (id === 'family') return openFamilyChat(() => {}, () => {});
    openPhone({ music, conversation: conversation ? message.from : undefined, walkMinutes: () => 6,
      attend: async course => {
        if (id !== 'exam') return outside();
        const { openClassroom } = await import('./ui/classroom');
        openClassroom(course, 'Attended', true, outside);
      },
      map: async pin => {
        if ((id === 'exam' || id === 'homework') && (pin === 'Goddard Hall' || pin === 'Bobst')) {
          const { openStudy } = await import('./ui/study');
          openStudy(pin, outside, outside);
        } else outside();
      } });
    if (id === 'advising') document.querySelector<HTMLElement>('.advisor-mail')?.click();
    if (['calendar','homework','exam'].includes(id)) document.querySelector<HTMLElement>('.app-calendar')?.click();
    if (id === 'todo') document.querySelector<HTMLElement>('.app-todo')?.click();
    if (id === 'albert') document.querySelector<HTMLElement>('.app-albert')?.click();
  }
  reopen.onclick = () => show();
  if (id === 'notification') {
    const { textBanner } = await import('./ui/textBanner');
    const { uiRoot } = await import('./ui/dom');
    const banner = textBanner('Maya', message.text, () => {
      banner.remove();
      reopen.hidden = false;
      show(true);
    });
    reopen.hidden = true;
    uiRoot.append(banner);
  } else show();
}
