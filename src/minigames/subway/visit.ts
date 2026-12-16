import { el } from '../../ui/dom';
import { addMoney, advanceMinutes, save, persist } from '../../game/state';
import { EXCURSIONS, type Excursion } from '../../content/excursions';
import { openClassDash } from '../dash/classDash';
import { openSquirrelWhisperer } from '../squirrel/whisperer';
import { takePhoto } from '../../content/photos';

// The station owns the return journey, even if the player leaves an activity early.
export function visit(card: HTMLElement, id: Excursion, back: () => void) {
  const trip = EXCURSIONS[id];
  const heading = el('h2', { text: trip.name + ' · ' + trip.activity });
  const leave = el('button', { text: 'Return to W 4 St', onClick: back });
  const prize = 'souvenir-' + id;
  const finish = (win: boolean) => {
    const first = win && !save.flags[prize];
    if (win) save.flags[prize] = true;
    advanceMinutes(10);
    if (first) addMoney(6);
    persist();
    card.replaceChildren(heading, el('p', { text: first ? 'First win! $6 and a souvenir stamp.' : win ? 'Perfect! Stamp already collected.' : 'Almost! Come back for another try.' }), leave);
  };
  function begin() {
    if (id === 'central' || id === 'tandon') {
      const wrap = card.parentElement!;
      wrap.style.display = 'none';
      const done = () => {
        wrap.style.display = '';
        back();
      };
      if (id === 'central') {
        takePhoto('bethesda');
        persist();
        openSquirrelWhisperer(done, true);
      } else openClassDash(done, true);
      return;
    }
    const board = el('div', { className: 'trip-game ' + id });
    const status = el('p');
    card.replaceChildren(heading,status,board,leave);
    if (id === 'boardwalk') {
      const wheel = el('div', { className:'trip-wheel' });
      const throwBall = el('button', { text:'⚾ Toss' });
      let balls = 5, hits = 0;
      status.textContent = 'Hit gold at the top twice · 5 balls';
      const spin = wheel.animate([{ transform:'rotate(0deg)' },{ transform:'rotate(360deg)' }], { duration:1800, iterations:Infinity });
      leave.addEventListener('click', () => spin.cancel(), { once:true });
      throwBall.onclick = () => {
        const angle = (Number(spin.currentTime) % 1800) / 5;
        if (angle < 36 || angle > 324) hits++;
        balls--;
        status.textContent = `🎯 ${hits}/2 · ${balls} balls left`;
        if (hits === 2 || balls === 0) { spin.cancel(); finish(hits === 2); }
      };
      board.append(wheel,throwBall);
      return;
    }
    const market = id === 'market';
    const items = market ? ['🍎','🍐','🍑','🥕','🍏','🍊','🌽','🥬','🍅','🍒','🍋','🍆'] : Array(9).fill('🥟') as string[];
    let count = 0, misses = 0;
    const goal = market ? 4 : 6;
    const tiles = items.map((icon,i) => el('button', { text:icon, attrs:{ 'aria-label':market ? icon : 'Dumpling ' + (i+1) }, onClick: () => {
      if (tiles[i] === target) {
        count++;
        if (market) tiles[i].disabled = true;
      } else misses++;
      if (count === goal || misses === 3) finish(count === goal);
      else choose();
    } }));
    let target: HTMLButtonElement;
    function choose() {
      target?.classList.remove('hot');
      const pool = tiles.filter(b => !b.disabled && b !== target);
      target = pool[Math.floor(Math.random()*pool.length)];
      if (!market) target.classList.add('hot');
      status.textContent = (market ? 'Find ' + target.textContent : 'Pick the steaming dumpling') + ` · ${count}/${goal} · ${3-misses} lives`;
    }
    board.append(...tiles);
    choose();
  }
  card.replaceChildren(heading,el('p',{ text: trip.stops[trip.stops.length-1] + ' · ' + trip.min + ' min from W 4 St' }),
    el('button',{ className:'primary', text:trip.activity + ' · ' + (id==='tandon'?75:id==='central'?15:10) + ' min', onClick:begin }),leave);
}
