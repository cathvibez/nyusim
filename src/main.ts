import Phaser from 'phaser';
import '@fontsource-variable/fredoka';
import './styles.css';
import { WorldScene } from './scenes/WorldScene';
import { SubwayScene } from './scenes/SubwayScene';
import { SubwayCutscene } from './scenes/SubwayCutscene';
import { save, persist, session } from './game/state';
import { el, modal } from './ui/dom';
import { ATTRIBUTION } from './world/mapData';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#d9d2c3',
  scale: { mode: Phaser.Scale.RESIZE, width: window.innerWidth, height: window.innerHeight },
  render: { antialias: true, roundPixels: false },
  input: { activePointers: 3 },
  scene: [WorldScene, SubwayScene, SubwayCutscene],
});
(window as unknown as { __game: Phaser.Game }).__game = game;

// Phaser's RESIZE mode misses rotations on phones (and some browser-bar changes), leaving a blank strip.
// Resize to the container explicitly whenever the window, the visual viewport or the orientation changes.
const fitGame = () => requestAnimationFrame(() => {
  const host = document.getElementById('game')!;
  const w = host.clientWidth, h = host.clientHeight;
  if (w && h && (w !== game.scale.width || h !== game.scale.height)) game.scale.resize(w, h);
});
window.addEventListener('resize', fitGame);
window.addEventListener('orientationchange', fitGame);
window.visualViewport?.addEventListener('resize', fitGame);

document.getElementById('ui')!.append(el('div', { className: 'attribution', text: `${ATTRIBUTION} · fan-made, not affiliated with NYU` }));

function intro() {
  if (save.seenIntro) return;
  session.busy = true;
  const { card, close } = modal('intro', () => {
    session.busy = false;
    save.seenIntro = true;
    persist();
  });
  card.append(
    el('div', { className: 'intro-badge', text: 'NYU SIM' }),
    el('h1', { text: 'Survive the Square' }),
    el('p', { text: 'Washington Square Park, mapped at real street scale. You\'re a student with $40, a cracked phone, and a 10:41 AM that is rapidly becoming 11:00.' }),
    el('ul', { className: 'intro-list', html: `
      <li>♟️ <b>Chess corner</b> (southwest of the park): beat the hustlers for cash</li>
      <li>⏱️ <b>Next Class</b> (📱 phone): race across the Square before :00</li>
      <li>🗓️ <b>Albert</b> (Bobst computer or 📱): survive registration day</li>
      <li>🥙 <b>Sami's cart</b> on Washington Sq South: food is fuel</li>
      <li>🛡️ <b>Officer Reggie</b> at Silver: he'll warm up to you</li>` }),
    el('p', { className: 'fine', text: 'WASD/arrows to move · Shift sprint · E talk · P phone · M map. On mobile: joystick + buttons.' }),
    el('button', { className: 'primary big-btn', text: 'Walk into the park →', onClick: close }),
  );
}

game.events.once('ready', () => setTimeout(intro, 300));
