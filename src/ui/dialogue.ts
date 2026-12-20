import { localize } from './language';
// Promise-based dialogue box: `await say(...)` resolves with the chosen option index.
import { speechCard } from './speech';
import { el, uiRoot } from './dom';
import { session, save } from '../game/state';

export interface Speaker {
  name: string;
  room?: 'bobst';
  color: string; // portrait accent
  emoji?: string; // tiny portrait glyph
  compact?: boolean; // keep objects and player thoughts inline
  portrait?: string; // pixel-art portrait image URL
}

let box: HTMLElement | null = null;

function ensureBox() {
  if (!box) {
    box = el('div', { className: 'dialogue hidden', attrs: { role: 'dialog', tabindex: '-1' } });
    uiRoot.append(box);
  }
  return box;
}

const isAdvanceKey = (e: KeyboardEvent) => e.key === ' ' || e.key === 'Enter' || e.key.toLowerCase() === 'e';

/** A choice, or one the player already finished: shown greyed with a ✓ and not selectable. */
export type Choice = string | { text: string; detail?: string; done?: boolean };
const choiceText = (c: Choice) => (typeof c === 'string' ? c : c.text);
const choiceDone = (c: Choice) => typeof c !== 'string' && !!c.done;

export function say(speaker: Speaker, text: string, choices: Choice[] = []): Promise<number> {
  const b = ensureBox();
  session.busy = true;
  b.classList.remove('hidden');

  b.setAttribute('aria-label', speaker.name);
  // Translate the whole line before revealing it character by character.
  text = localize(text);
  const textEl = el('span', { attrs: { translate: 'no' } });
  const choiceWrap = el('div', { className: 'dlg-choices' });
  const stage = speaker.portrait && !speaker.compact ? el('div', { className: 'dlg-stage' }) : undefined;
  const line = speechCard(speaker, textEl, undefined, stage);
  b.classList.toggle('spotlight', !!stage);
  b.classList.toggle('bobst-study', speaker.room === 'bobst');
  if (stage) {
    b.replaceChildren(stage, el('div', { className: 'dlg-panel' }, [line, choiceWrap]));
  } else {
    b.replaceChildren(line, choiceWrap);
  }
  b.scrollTop = 0;
  b.focus({ preventScroll: true });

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
        choiceWrap.append(el('button', { className: 'dlg-next primary', text: 'Continue ▸', onClick: (e) => { e.stopPropagation(); pick(0); } }));
        return;
      }
      choices.forEach((c, idx) => {
        const done = choiceDone(c);
        const reply = el('span', { className: 'dlg-reply' }, [el('span', { text: choiceText(c) })]);
        if (typeof c !== 'string' && c.detail) reply.append(el('small', { className: 'dlg-detail', text: c.detail }));
        choiceWrap.append(el('button', {
          className: `dlg-choice${done ? ' done' : ''}`,
          attrs: done ? { disabled: '', 'aria-label': `${choiceText(c)} (done)` } : { 'data-key': String(idx + 1) },
          onClick: (e) => { e.stopPropagation(); if (!done) pick(idx); },
        }, [reply]));
      });
    };

    // Reserve space so the portrait stays put when the replies become available.
    if (stage) {
      choiceWrap.style.visibility = 'hidden';
      renderChoices();
    }
    const finishTyping = () => {
      if (!typing) return;
      typing = false;
      clearInterval(tick);
      textEl.textContent = text;
      if (stage) choiceWrap.style.visibility = '';
      else renderChoices();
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
