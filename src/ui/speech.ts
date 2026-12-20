// Standalone scenes can render speech before the park entry point loads.
import '@fontsource-variable/fredoka';
import './dialogue.css';
import type { Speaker } from './dialogue';
import { el, uiRoot } from './dom';

/** One layout for a conversation, a live instruction or a character's reaction.
 * Callers own the message node so typing and live updates don't rebuild the card. */
export function speechCard(speaker: Speaker, message: HTMLElement, detail?: HTMLElement, stage?: HTMLElement) {
  const portrait = el('span', { className: 'portrait', attrs: { 'aria-hidden': 'true' } });
  portrait.style.backgroundColor = speaker.color;
  if (speaker.portrait) portrait.append(el('img', { className: 'portrait-img', attrs: { src: speaker.portrait, alt: '' } }));
  else portrait.textContent = speaker.emoji ?? speaker.name[0];

  const name = el('span', { className: 'dlg-name', text: speaker.name });
  message.classList.add('dlg-text');
  const body = el('span', { className: 'dlg-body' }, [name, message]);
  if (detail) body.append(detail);
  stage?.append(portrait);
  return el('span', { className: 'speech-card' }, stage ? [body] : [portrait, body]);
}

/** Rich text is restricted to authored game scripts. */
export function scriptedLine(speaker: Speaker, html: string) {
  return speechCard(speaker, el('span', { html }));
}

/** Keep the invoking screen mounted. Escape and focus belong to this prompt
 * until the player has made an explicit decision. */
export function confirmAction(title: string, text: string, action: string): Promise<boolean> {
  const prompt = el('dialog', { className: 'decision', attrs: { 'aria-label': title } });
  const cancel = el('button', { text: 'Cancel', onClick: () => prompt.close() });
  const accept = el('button', { className: 'primary', text: action, onClick: () => prompt.close('yes') });
  prompt.append(
    speechCard({ name: title, color: '#57068c', emoji: '?' }, el('span', { text })),
    el('div', { className: 'btn-row' }, [cancel, accept]),
  );
  uiRoot.append(prompt);
  prompt.addEventListener('keydown', event => {
    event.stopPropagation();
    if (event.key === 'Escape') {
      event.preventDefault();
      prompt.close();
    }
  });
  prompt.showModal();
  cancel.focus();
  return new Promise(resolve => {
    prompt.addEventListener('close', () => {
      prompt.remove();
      resolve(prompt.returnValue === 'yes');
    }, { once: true });
  });
}
