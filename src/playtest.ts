import { openClassroom } from './ui/classroom';
import { CATALOG } from './content/courses';
import { formatMoney } from './game/money';
import { morningWindow } from './ui/morning';
// Standalone Vite development page. Each tab has its own practice save.
import '@fontsource-variable/fredoka';
import './styles.css';
import { save, session, fmtDayClock, advanceMinutes, persist } from './game/state';
import { el } from './ui/dom';
import { openLookalike } from './minigames/lookalike/lookalike';
import { openDestinationModal } from './minigames/subway/subway';
import { openChess } from './minigames/chess/chessGame';
import { openAlbert } from './minigames/albert/albert';
import { openLunchRush } from './minigames/lunch/lunchRush';
import { openSquirrelWhisperer } from './minigames/squirrel/whisperer';
import { openClassDash } from './minigames/dash/classDash';
import { openJazzHands } from './minigames/piano/jazzHands';
import { openPianoClass } from './minigames/piano/pianoClass';
import { activateUnlimited } from './game/subway';

const query = new URLSearchParams(location.search);
const game = query.get('game') ?? 'contest';
session.clock = save.spot?.clock ?? session.clock;
save.spot ??= { x: 0, y: 0, clock: session.clock };
const done = (note = '') => {
  persist();
  document.querySelector('main')!.replaceChildren(
    el('h2', { text: 'Practice • ' + fmtDayClock() }),
    el('p', { text: '$' + formatMoney(save.money) + ' ' + note }),
    el('button', { text: 'Play again', onClick: () => location.reload() }),
    el('button', { text: 'Reset practice', onClick: () => { sessionStorage.removeItem('nyusim.practice'); location.reload(); } }),
  );
};
const games: Record<string, () => void> = {
  morning: () => { void morningWindow(async () => {}, () => {}).then(() => done()); },
  contest: () => openLookalike(() => done('• ' + save.lookalike.runs + ' contests • net $' + save.lookalike.net)),
  subway: () => {
    if (query.has('pass')) activateUnlimited();
    openDestinationModal({ line: 'F', arrival: 'Manhattan Bridge', min: 14, onRideBack: (_, note, time) => { advanceMinutes(time); done(note); } });
  },
  chess: () => openChess('teddy', done, query.has('free') ? 'practice' : undefined),
  albert: () => openAlbert(done),
  lunch: () => openLunchRush(done, query.has('friends')),
  classroom: () => {
    const course = CATALOG.find(c => c.id === query.get('course')) ?? CATALOG[1];
    const late = query.has('late');
    session.clock = course.start + (late ? 3 : -10);
    openClassroom(course, late ? 'Late' : 'Attended', !late, done);
  },
  dash: () => openClassDash(done),
  jazz: () => openJazzHands(done),
  piano: () => openPianoClass(done),
  squirrel: () => openSquirrelWhisperer(done),
};
games[game]?.();
