// Piano 101 ("MPAP-UE 1601: Keyboard for the Terrified"), Steinhardt, Pless Hall.
// The first step of the Rhapsody side quest. A short, no-fail lesson on the on-screen piano.
// The course and Prof. Ivory are fictional.
import { finishActivity, minutes } from '../../game/activities';
import { el, isTouch, modal, toast } from '../../ui/dom';
import { persist } from '../../game/state';
import { finishClass } from '../../game/pianoQuest';
import { runDrill } from './drill';

const PROF = 'Prof. Ivory';

export function openPianoClass(onDone: () => void) {
  let stop: (() => void) | null = null;
  const { card, close } = modal('piano-class', () => { stop?.(); onDone(); }, { inPlay: () => stop !== null });
  card.classList.add('jazz-card');
  const keysHow = isTouch() ? 'Tap the glowing key.' : 'Press the glowing key. The letter on each piano key is the key on your keyboard.';

  const intro = () => card.replaceChildren(
    el('div', { className: 'class-head' }, [
      el('span', { className: 'class-code', text: 'MPAP-UE 1601 · 2 credits' }),
      el('h2', { text: '🎹 Keyboard for the Terrified' }),
      el('p', { className: 'fine', text: `Steinhardt · Pless Hall, piano lab · class runs ${minutes.class} minutes` }),
    ]),
    el('p', { html: `<b>${PROF}:</b> "Welcome. Phones away. Yes, that includes you, filming this for your close friends story. Today we learn where the notes live. Nobody fails Piano 101. People have tried."` }),
    el('ul', { className: 'lr-rules' }, [
      el('li', { text: `Five short exercises. ${keysHow}` }),
      el('li', { text: 'No timing and no failing. Go at your own pace.' }),
    ]),
    el('div', { className: 'btn-row' }, [
      el('button', { className: 'primary', text: 'Take a seat ▶', onClick: lesson }),
      el('button', { text: 'Skip class (classic)', onClick: close }),
    ]),
  );

  function lesson() {
    const host = el('div', { className: 'drill' });
    card.replaceChildren(el('h2', { text: '🎹 Piano 101' }), host);
    stop = runDrill(host, {
      speaker: PROF,
      oops: [
        'Close. In the sense that it is also a piano key.',
        'That one is a different note. They are all different notes. That’s the trick.',
        'Breathe. The piano can smell fear.',
        'Bold choice. Wrong, but bold.',
      ],
      steps: [
        { say: isTouch() ? '"This is C. Home base. Everything starts here. Tap it."' : '"This is C. Home base. On your computer, it’s the <kbd>A</kbd> key. Press it."', notes: [72] },
        { say: '"White keys climb the alphabet: C D E F G A B, then C again. Walk up the stairs."', notes: [72, 74, 76, 77, 79, 81, 83, 84] },
        { say: isTouch() ? '"Black keys are the flats. B♭, E♭, A♭. Jazz lives on the black keys."' : '"Black keys are the flats, on your top row. B♭ is <kbd>U</kbd>, E♭ is <kbd>E</kbd>, A♭ is <kbd>Y</kbd>. Jazz lives on the black keys."', notes: [82, 75, 80] },
        { say: isTouch() ? '"The left half of the piano is one octave lower. Low F, G, A."' : '"Hold <kbd>Shift</kbd> and every key drops an octave. Low F, G, A: <kbd>Shift</kbd>+<kbd>F</kbd>, <kbd>G</kbd>, <kbd>H</kbd>."', notes: [65, 67, 69] },
        { say: '"Last one. E♭ F G A, up to B♭. Remember this. Someone famous is going to ask you for it."', notes: [75, 77, 79, 81, 82] },
      ],
      onDone: finished,
    });
  }

  function finished() {
    stop?.(); stop = null;
    finishActivity('class');
    finishClass();
    persist();
    toast('✅ Piano 101: passed. 2 credits of confidence.', 'good', 3600);
    card.replaceChildren(
      el('h2', { text: '🎓 Class dismissed' }),
      el('p', { html: `<b>${PROF}:</b> "That last line? E♭ F G A B♭? That’s the top of the run in <i>Rhapsody in Blue</i>. Gershwin. Homework: practice it. Not on the subway pole. On a piano. I hear there’s one by the fountain."` }),
      el('p', { className: 'fine', text: `${minutes.class} minutes later… Practice the opening at Piano Guy’s piano.` }),
      el('div', { className: 'btn-row' }, [el('button', { className: 'primary', text: 'Head out', onClick: close })]),
    );
  }

  intro();
}
