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
  save.contacts = { saved: { frosh: 470 }, offered: {}, hinted: {}, texts: [
    { from: 'frosh', text: 'Meet me by the fountain after you pick up your ID?', at: 475 },
    { from: 'frosh', text: 'I’ll be the one with two coffees. ☕', at: 478 },
  ] };
  const reopen = document.getElementById('reopen')!;
  const outside = () => { reopen.textContent = 'Outside phone · Reopen'; };
  function show() {
    if (document.querySelector('.phone-card')) return;
    if (id === 'family') return openFamilyChat(() => {}, () => {});
    openPhone({ music, albert: outside, race: outside, map: outside });
    if (id === 'contact') {
      const contacts = [...document.querySelectorAll<HTMLElement>('.app')].find(b => b.textContent?.includes('Contacts'));
      contacts?.click();
      document.querySelector<HTMLElement>('.contact-row')?.click();
    }
  }
  reopen.onclick = show;
  show();
}
