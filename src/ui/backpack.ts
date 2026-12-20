import { COLLECTIBLES, foundCount, isFound, SET_TITLE } from '../content/collectibles';
import { carriedItems, type PackedItem } from '../game/backpack';
import { packArt } from './backpackItems';
import { el, uiRoot } from './dom';

// Loose positions inside the lining. Any object can occupy any position.
const positions = [
  [143, 160, -15], [225, 137, 12], [317, 146, -12], [391, 188, -9],
  [123, 252, 13], [205, 240, 15], [286, 242, -14], [373, 271, -25],
];
const sparse = [[161, 164, -12], [310, 150, 13], [224, 249, -10], [363, 250, 14]];

function artwork(item: PackedItem) {
  if (item.sprite) return el('img', { attrs: { src: `sprites/${item.sprite}.png`, alt: '' } });
  const svg = item.art && packArt(item.art);
  return el('span', svg ? { html: svg } : { text: item.emoji ?? '📦' });
}

export function openBackpack(done: () => void) {
  const items = carriedItems();
  const bag = el('dialog', { className: 'backpack', attrs: { 'aria-label': 'Backpack' } });
  const pockets = el('div', { className: 'pack-pockets' });
  const note = el('div', { className: 'pack-note', attrs: { 'aria-live': 'polite' } });
  const label = el('div', { className: 'pack-label' });
  const close = el('button', { className: 'pack-close', text: '✕', attrs: { 'aria-label': 'Close backpack' }, onClick: () => bag.close() });
  const sketch = el('div', { className: 'pack-sketch' }, [close, pockets, label]);
  const missing = COLLECTIBLES.filter(c => !isFound(c.id));
  let clue = 0;

  function showNotebook() {
    const current = missing[clue];
    const next = el('button', { text: 'Next clue ›', onClick: () => {
      clue = (clue + 1) % missing.length;
      showNotebook();
      note.querySelector('button')?.focus();
    } });
    note.replaceChildren(el('b', { text: 'Park notebook' }),
      el('div', { text: current ? current.hint : `🏅 ${SET_TITLE}` }),
      el('small', { text: `Found ${foundCount()} / ${COLLECTIBLES.length}` }));
    if (missing.length > 1) note.append(next);
  }

  const pages = Math.ceil(items.length / positions.length);
  let page = 0;
  function unpack() {
    const start = page * positions.length;
    const visible = items.slice(start, start + positions.length);
    const layout = visible.length <= sparse.length ? sparse : positions;
    const buttons = visible.map((item, i) => {
      const [x, y, tilt] = layout[i];
      const style = `left:${x / 520 * 100}%;top:${y / 470 * 100}%;--tilt:${tilt}deg`;
      return el('button', {
        attrs: { style, 'aria-label': item.name },
        onClick: () => select(i),
      }, [artwork(item)]);
    });
    function select(index: number) {
      buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
      const item = visible[index];
      if (item.notebook) showNotebook();
      else note.replaceChildren(el('b', { text: item.name }), el('div', { text: item.detail }));
    }
    label.textContent = pages > 1 ? `${page + 1} / ${pages}` : 'Backpack';
    pockets.classList.toggle('sparse', layout === sparse);
    pockets.replaceChildren(...buttons);
    select(0);
  }
  if (pages > 1) {
    for (const step of [-1, 1]) sketch.append(el('button', {
      className: `pack-turn ${step < 0 ? 'prev' : 'next'}`, text: step < 0 ? '‹' : '›',
      attrs: { 'aria-label': step < 0 ? 'Previous items' : 'Next items' },
      onClick: () => { page = (page + step + pages) % pages; unpack(); },
    }));
  }
  unpack();
  bag.append(sketch, note);
  bag.onclick = e => { if (e.target === bag) bag.close(); };
  bag.onkeydown = e => {
    e.stopPropagation();
    if (e.code === 'KeyB' && !e.repeat) bag.close();
  };
  bag.onclose = () => { bag.remove(); done(); };
  uiRoot.append(bag);
  bag.showModal();
}
