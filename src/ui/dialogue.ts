// Promise-based dialogue box: `await say(...)` resolves with the chosen option index.
import { el, uiRoot } from './dom';
import { session, save } from '../game/state';

export interface Speaker {
  name: string;
  color: string; // portrait accent
  emoji?: string; // tiny portrait glyph
  portrait?: string; // pixel-art portrait image URL
}

let box: HTMLElement | null = null;

function ensureBox() {
  if (!box) {
    box = el('div', { className: 'dialogue hidden' });
    uiRoot.append(box);
  }
  return box;
}

const isAdvanceKey = (e: KeyboardEvent) => e.key === ' ' || e.key === 'Enter' || e.key.toLowerCase() === 'e';

/** A choice, or one the player already finished: shown greyed with a ✓ and not selectable. */
export type Choice = string | { text: string; done?: boolean };
const choiceText = (c: Choice) => (typeof c === 'string' ? c : c.text);
const choiceDone = (c: Choice) => typeof c !== 'string' && !!c.done;

export function say(speaker: Speaker, text: string, choices: Choice[] = []): Promise<number> {
  const b = ensureBox();
  session.busy = true;
  b.innerHTML = '';
  b.classList.remove('hidden');

  const portrait = el('div', { className: 'portrait', text: speaker.portrait ? '' : speaker.emoji ?? speaker.name[0] });
  portrait.style.background = speaker.color;
  if (speaker.portrait) portrait.append(el('img', { className: 'portrait-img', attrs: { src: speaker.portrait, alt: speaker.name } }));
  const textEl = el('div', { className: 'dlg-text' });
  const choiceWrap = el('div', { className: 'dlg-choices' });
  b.append(portrait, el('div', { className: 'dlg-body' }, [el('div', { className: 'dlg-name', text: speaker.name }), textEl, choiceWrap]));

  return new Promise<number>((resolve) => {
    let typing = true;
    let done = false;
    let i = 0;

    const pick = (idx: number) => {
      if (done) return;
      done = true;
      window.removeEventListener('keydown', onKey);
      b.onclick = null;
      resolve(idx);
    };

    const renderChoices = () => {
      choiceWrap.innerHTML = '';
      if (!choices.length) {
        choiceWrap.append(el('button', { className: 'dlg-next', text: 'Continue ▸', onClick: (e) => { e.stopPropagation(); pick(0); } }));
        return;
      }
      choices.forEach((c, idx) => {
        const done = choiceDone(c);
        choiceWrap.append(el('button', {
          className: `dlg-choice${done ? ' done' : ''}`,
          text: done ? `✓ ${choiceText(c)}` : `${idx + 1}. ${choiceText(c)}`,
          attrs: done ? { disabled: '', 'aria-label': `${choiceText(c)} (done)` } : {},
          onClick: (e) => { e.stopPropagation(); if (!done) pick(idx); },
        }));
      });
    };

    const finishTyping = () => {
      if (!typing) return;
      typing = false;
      clearInterval(tick);
      textEl.textContent = text;
      renderChoices();
    };

    const speed = save.settings.textSpeed;
    const tick = setInterval(() => {
      i += speed === 'slow' ? 1 : 2;
      textEl.textContent = text.slice(0, i);
      if (i >= text.length) finishTyping();
    }, speed === 'slow' ? 28 : 16);
    if (speed === 'instant') finishTyping();

    b.onclick = () => {
      if (typing) finishTyping();
      else if (!choices.length) pick(0);
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (typing) {
        if (isAdvanceKey(e)) finishTyping();
        return;
      }
      if (!choices.length && isAdvanceKey(e)) pick(0);
      const n = parseInt(e.key, 10);
      if (choices.length && n >= 1 && n <= choices.length && !choiceDone(choices[n - 1])) pick(n - 1);
    };
    // Defer so the key press that opened the dialogue doesn't also advance it.
    setTimeout(() => !done && window.addEventListener('keydown', onKey), 50);
  });
}

/** Close the dialogue box and hand input back to the world. */
export function endTalk() {
  box?.classList.add('hidden');
  session.busy = false;
}
