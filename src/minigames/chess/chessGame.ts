// Mini-game 3: blitz chess against a Washington Square Park hustler, for money, with time odds.
import { finishActivity, minutes, bedtime } from '../../game/activities';
import { HUSTLER_ELO, BADGES, rateGame, type Badge } from '../../game/chessRating';
import { Chess, Square } from 'chess.js';
import { HUSTLERS, HustlerId } from '../../content/npcs';
import { save, addMoney, persist } from '../../game/state';
import { el, modal, toast } from '../../ui/dom';
import type { EngineReply, EngineRequest } from './engine.worker';

const GLYPH: Record<string, string> = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
const FILES = 'abcdefgh';

export function openChess(id: HustlerId | string, onDone: () => void, mode?: 'practice' | 'final') {
  const H = HUSTLERS[id as HustlerId];
  const stake = mode ? 0 : H.stake;
  const label = mode === 'practice' ? 'Free practice' : mode === 'final' ? '🏆 Park final' : `🪙 $${stake} on the line`;
  let sound: AudioContext | undefined;
  let replyTimer = 0;
  const short = H.speaker.name.replace(/\s*".*"/, '');
  const game = new Chess();
  const worker = new Worker(new URL('./engine.worker.ts', import.meta.url), { type: 'module' });
  let selected: Square | null = null;
  let lastMove: { from: string; to: string } | null = null;
  let over = false;
  let thinking = false;
  let myTime = H.myClock * 1000;
  let theirTime = H.theirClock * 1000;
  let lastTick = performance.now();
  let rematching = false;

  const { card, close } = modal('chess', () => {
    worker.terminate();
    clearTimeout(replyTimer);
    void sound?.close();
    clearInterval(clockIv);
    if (rematching) setTimeout(() => openChess(id, onDone, mode), 220);
    else onDone();
  }, {
    // walking away after the first move costs the stake, same as resigning
    inPlay: () => !over && game.history().length > 0,
    confirmText: () => mode ? 'Leave match?' : `Resign & leave (−$${stake})?`,
    beforeQuit: () => { finish('resign'); if (stake) toast(`You walked away from the board. −$${stake}`, 'bad'); },
  });

  // ------------------------------------------------ layout
  const bubble = el('div', { className: 'chess-bubble', text: mode ? 'White moves first. Make it count.' : pick(H.talk.start) });
  const head = el('div', { className: 'chess-head' }, [
    (() => {
      const p = el('div', { className: 'portrait', text: H.speaker.portrait ? '' : H.speaker.emoji });
      p.style.background = H.speaker.color;
      if (H.speaker.portrait) p.append(el('img', { className: 'portrait-img', attrs: { src: H.speaker.portrait, alt: H.speaker.name } }));
      return p;
    })(),
    el('div', {}, [el('div', { className: 'dlg-name', text: H.speaker.name }), el('div', { className: 'fine', text: `${label} · you have white` + (mode === 'practice' ? '' : ` · rated ${HUSTLER_ELO[H.id]}`) })]),
  ]);
  const theirClock = el('div', { className: 'clock' });
  const myClock = el('div', { className: 'clock mine' });
  const boardEl = el('div', { className: 'board' });
  const status = el('div', { className: 'chess-status' });
  const resignBtn = el('button', { text: 'Resign', onClick: () => finish('resign') });
  const leaveBtn = el('button', { className: 'hidden', text: 'Leave table', onClick: close });
  const rematchBtn = el('button', { className: 'primary hidden', onClick: () => { rematching = true; close(); } });
  card.append(head, bubble, el('div', { className: 'clock-row' }, [el('span', { text: short }), theirClock]), boardEl,
    el('div', { className: 'clock-row' }, [el('span', { text: 'You' }), myClock]), status, el('div', { className: 'btn-row' }, [resignBtn, rematchBtn, leaveBtn]));

  const squares: Record<string, HTMLButtonElement> = {};
  for (let r = 8; r >= 1; r--)
    for (let f = 0; f < 8; f++) {
      const sq = `${FILES[f]}${r}`;
      const b = el('button', { className: `sq ${(f + r) % 2 ? 'light' : 'dark'}`, attrs: { 'aria-label': sq } });
      b.addEventListener('click', () => clickSquare(sq as Square));
      squares[sq] = b;
      boardEl.append(b);
    }

  function render() {
    const legal = selected ? game.moves({ square: selected, verbose: true }).map((m) => m.to) : [];
    const kingInCheck = game.inCheck() ? findKing(game.turn()) : null;
    for (const [sq, b] of Object.entries(squares)) {
      const piece = game.get(sq as Square);
      b.textContent = piece ? GLYPH[piece.type] + '︎' : '';
      b.classList.toggle('w', piece?.color === 'w');
      b.classList.toggle('b', piece?.color === 'b');
      b.classList.toggle('sel', sq === selected);
      b.classList.toggle('dot', legal.includes(sq as Square) && !piece);
      b.classList.toggle('cap', legal.includes(sq as Square) && !!piece);
      b.classList.toggle('last', !!lastMove && (lastMove.from === sq || lastMove.to === sq));
      b.classList.toggle('check', sq === kingInCheck);
    }
    if (!over) status.textContent = thinking ? `${short} is thinking…` : game.inCheck() ? 'You\'re in check!' : 'Your move';
  }

  function findKing(color: 'w' | 'b') {
    for (const sq of Object.keys(squares)) {
      const p = game.get(sq as Square);
      if (p?.type === 'k' && p.color === color) return sq;
    }
    return null;
  }

  function clickSquare(sq: Square) {
    if (over || thinking || game.turn() !== 'w') return;
    if (!sound && window.AudioContext) sound = new AudioContext();
    const piece = game.get(sq);
    if (selected) {
      const mv = game.moves({ square: selected, verbose: true }).find((m) => m.to === sq);
      if (mv) {
        const res = game.move({ from: selected, to: sq, promotion: 'q' });
        movePiece(res);
        selected = null;
        if (res.captured) talk(H.talk.lost_piece, 0.6);
        render();
        if (!checkEnd()) engineMove();
        return;
      }
    }
    selected = piece?.color === 'w' ? sq : null;
    render();
  }

  function movePiece(res: { from: string; to: string; captured?: string }) {
    lastMove = { from: res.from, to: res.to };
    const target = squares[res.to];
    if (!save.settings.reduceFlashing) {
      const a = squares[res.from].getBoundingClientRect(), b = target.getBoundingClientRect();
      const ghost = el('span', { text: squares[res.from].textContent ?? '' });
      ghost.className = 'chess-fly ' + (game.turn() === 'b' ? 'white' : '');
      target.animate([{ color: 'transparent', textShadow: 'none' }, { color: 'transparent', textShadow: 'none' }], 155);
      boardEl.append(ghost);
      ghost.style.left = target.offsetLeft + 'px'; ghost.style.top = target.offsetTop + 'px';
      ghost.style.width = b.width + 'px'; ghost.style.height = b.height + 'px';
      const anim = ghost.animate([{ transform: `translate(${a.x-b.x}px,${a.y-b.y}px)` }, { transform: 'none' }], 160);
      anim.onfinish = () => ghost.remove();
    }
    if (sound && res.captured) {
      const osc = sound.createOscillator(), gain = sound.createGain();
      osc.frequency.value = 310;
      gain.gain.value = 0.08;
      gain.gain.exponentialRampToValueAtTime(0.001, sound.currentTime + 0.12);
      osc.connect(gain).connect(sound.destination);
      osc.start(); osc.stop(sound.currentTime + 0.13);
    }
  }

  function engineMove() {
    thinking = true;
    render();
    const started = performance.now();
    const req: EngineRequest = { fen: game.fen(), depth: H.depth, blunder: H.blunder, timeMs: Math.min(2500, theirTime / 12) };
    worker.onmessage = (e: MessageEvent<EngineReply>) => {
      const minDelay = 350 + Math.random() * 700;
      const elapsed = performance.now() - started;
      replyTimer = window.setTimeout(() => {
        if (over) return;
        const res = game.move({ from: e.data.from, to: e.data.to, promotion: e.data.promotion ?? 'q' });
        movePiece(res);
        thinking = false;
        if (game.inCheck()) talk(H.talk.check, 0.8);
        else if (res.captured) talk(H.talk.capture, 0.6);
        render();
        checkEnd();
      }, Math.max(0, minDelay - elapsed));
    };
    worker.postMessage(req);
  }

  function talk(lines: readonly string[], chance: number) {
    if (Math.random() < chance) bubble.textContent = pick(lines);
  }

  function checkEnd(): boolean {
    if (game.isCheckmate()) { finish(game.turn() === 'w' ? 'lose' : 'win'); return true; }
    if (game.isDraw() || game.isStalemate() || game.isThreefoldRepetition() || game.isInsufficientMaterial()) { finish('draw'); return true; }
    return false;
  }

  function finish(kind: 'win' | 'lose' | 'draw' | 'resign' | 'flag-me' | 'flag-them') {
    if (over) return;
    over = true;
    finishActivity('chess');
    thinking = false;
    const won = kind === 'win' || kind === 'flag-them';
    const lost = kind === 'lose' || kind === 'resign' || kind === 'flag-me';
    const rating = mode === 'practice' ? null : rateGame(HUSTLER_ELO[H.id], won ? 1 : lost ? 0 : 0.5);
    let badge: Badge | null = null;
    if (won && mode === 'final' && !save.flags.parkChampion) badge = BADGES.final;
    if (won && !mode && !save.chess.beaten.includes(H.id)) badge = BADGES[H.id];
    if (mode) {
      if (mode === 'final' && won) save.flags.parkChampion = true;
      bubble.textContent = mode === 'final' && won ? '🏆 Washington Square Park Champion!' : 'Good game. No money changes hands.';
    } else if (won) {
      addMoney(stake);
      save.chess.wins++;
      if (!save.chess.beaten.includes(H.id)) save.chess.beaten.push(H.id);
      bubble.textContent = pick(H.talk.lose);
    } else if (lost) {
      addMoney(-stake);
      save.chess.losses++;
      bubble.textContent = pick(H.talk.win);
    } else {
      save.chess.draws++;
      bubble.textContent = pick(H.talk.draw);
    }
    if (!mode && won && save.chess.beaten.length >= 3) bubble.textContent = '🏆 You’re invited to the park final. Ask at any chess table.';
    persist();
    const reason = {
      win: 'Checkmate! You won', lose: 'Checkmated. You lost', draw: 'Draw', resign: 'You resigned',
      'flag-me': 'Your flag fell. Lost on time', 'flag-them': 'Their flag fell! Won on time',
    }[kind];
    status.innerHTML = `<b>${reason}${mode ? '' : won ? ` +$${stake}` : lost ? ` −$${stake}` : ''}</b>`;
    if (rating) {
      const sign = rating.delta > 0 ? '+' : rating.delta < 0 ? '−' : '±';
      const trend = rating.delta > 0 ? ' up' : rating.delta < 0 ? ' down' : '';
      status.append(el('div', { className: `chess-elo${trend}`, text: `Elo ${rating.before} → ${rating.after} (${sign}${Math.abs(rating.delta)})` }));
    }
    if (badge) {
      status.append(el('div', { className: 'chess-badge', attrs: { role: 'status' } }, [
        el('span', { className: 'chess-badge-icon', text: badge.icon }),
        el('span', { html: `<small>New badge</small><b>${badge.name}</b>` }),
      ]));
    }
    resignBtn.classList.add('hidden');
    leaveBtn.classList.remove('hidden');
    rematchBtn.textContent = stake ? `Rematch $${stake} · Lose → $${(save.money - stake).toFixed(2)}` : `Play again · ${minutes.chess} min`;
    if (!bedtime() && save.money >= stake) rematchBtn.classList.remove('hidden');
    render();
    status.scrollIntoView({ block: 'nearest' });
  }

  const fmt = (ms: number) => {
    const s = Math.max(0, Math.ceil(ms / 1000));
    return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`;
  };
  const clockIv = setInterval(() => {
    const now = performance.now();
    const d = now - lastTick;
    lastTick = now;
    if (over) return;
    if (game.turn() === 'w') myTime -= d;
    else theirTime -= d;
    myClock.textContent = fmt(myTime);
    theirClock.textContent = fmt(theirTime);
    myClock.classList.toggle('active', game.turn() === 'w');
    theirClock.classList.toggle('active', game.turn() === 'b');
    myClock.classList.toggle('low', myTime < 20000);
    if (myTime <= 0) finish('flag-me');
    if (theirTime <= 0) finish('flag-them');
  }, 100);

  render();
}

function pick<T>(a: readonly T[]): T {
  return a[Math.floor(Math.random() * a.length)];
}
