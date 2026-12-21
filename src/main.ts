import { languageButton } from './ui/language';
import { fitClassicDisplay } from './world/resolution';
import Phaser from 'phaser';
import '@fontsource-variable/fredoka';
import './styles.css';
import './ui/dialogue.css';
import { speechCard } from './ui/speech';
import { SPEAKERS } from './content/speakers';
import { WorldScene } from './scenes/WorldScene';
import { SubwayScene } from './scenes/SubwayScene';
import { SubwayCutscene } from './scenes/SubwayCutscene';
import { save, saveLoadFailed, persist, session, on } from './game/state';
import { el, modal } from './ui/dom';
import { ATTRIBUTION } from './world/mapData';
import { initialView } from './world/worldView';
import { watchForUpdates } from './ui/updates';

const cover = document.getElementById('loading')!;
const status = document.getElementById('loading-status')!;
const showLoading = () => {
  status.textContent = initialView() === 'perspective' ? 'Loading 2.5D…' : 'Loading Classic…';
  cover.classList.remove('ready');
  cover.removeAttribute('aria-hidden');
};
showLoading();
if (import.meta.hot) {
  import.meta.hot.on('vite:beforeFullReload', ({ path }) => {
    // Vite also announces edits to compare.html without reloading the game.
    if (!path?.endsWith('.html') || path === '/index.html') showLoading();
  });
}

session.busy = true;
const game = new Phaser.Game({
  type: Phaser.AUTO,
  callbacks: { postBoot: fitClassicDisplay },
  parent: 'game',
  backgroundColor: '#d9d2c3',
  scale: { mode: Phaser.Scale.RESIZE, width: window.innerWidth, height: window.innerHeight },
  render: { antialias: true, roundPixels: true },
  // No pre/post FX are used; skipping them saves shader compiles and render targets at startup
  disablePreFX: true,
  disablePostFX: true,
  input: { activePointers: 3 },
  // load images as plain <img>, so the sprites index.html preloads are reused instead of fetched again
  loader: { imageLoadType: 'HTMLImageElement' },
  // the game makes its own sounds with Web Audio; skip Phaser's sound system at startup
  audio: { noAudio: true },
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
    (game.scene.getScene('world') as WorldScene).music.start();
    persist();
  });
  card.append(
    el('div', { className: 'intro-head' }, [
      el('div', { className: 'intro-badge', text: 'NYU SIM' }),
      languageButton(),
    ]),
    el('h1', { text: 'Survive the Square' }),
    el('p', { text: 'It\'s orientation week. You just got to NYU.' }),
    save.flags.story
      ? speechCard(SPEAKERS.leader, el('span', { text: 'First stop, the NYU ID desk at Kimmel. Tap the gold star to find it.' }))
      : el('p', { text: 'The park is the middle of everything.' }),
  );
  if (saveLoadFailed) card.append(el('p', {
    attrs: { role: 'alert' },
    text: 'Your save couldn’t load. The original is protected. Progress in this session is temporary.',
  }));
  card.append(el('button', { className: 'primary big-btn', text: 'Walk into the park →', onClick: close }));
}

// Let the selected renderer draw before revealing the HUD or intro.
on('world-ready', () => {
  watchForUpdates();
  session.busy = false;
  intro();
  requestAnimationFrame(() => {
    cover.setAttribute('aria-hidden', 'true');
    cover.classList.add('ready');
  });
});
