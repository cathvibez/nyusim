import '@fontsource-variable/fredoka';
import '../styles.css';
import { el, modal } from './dom';

// All phone entry points own one modal and scroll only the screen inside it.
export function openHandset(label: string, onClose: () => void) {
  const { backdrop, card, close } = modal('phone', () => {
    window.removeEventListener('keydown', onKey, true);
    onClose();
  });
  const onKey = (e: KeyboardEvent) => {
    if ((e.target as HTMLElement)?.closest?.('dialog, input, textarea')) return;
    if (e.key === 'Escape' || e.key.toLowerCase() === 'p') {
      e.preventDefault();
      e.stopPropagation();
      close();
    }
  };
  window.addEventListener('keydown', onKey, true);
  backdrop.onclick = e => { if (e.target === backdrop) close(); };
  card.classList.add('phone-card');
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-label', label);
  const screen = el('div', { className: 'phone-screen' });
  card.append(
    el('button', { className: 'phone-x', text: '✕', attrs: { 'aria-label': 'Close phone', title: 'Close phone' }, onClick: close }),
    el('div', { className: 'phone-notch' }), screen,
  );
  return { screen, close };
}

export function phoneThread(screen: HTMLElement, title: string, back?: () => void) {
  const head = el('div', { className: 'phone-page-head' });
  if (back) head.append(el('button', { className: 'back', text: '‹ Contacts', onClick: back }));
  head.append(el('b', { text: title }));
  const body = el('div', { className: 'phone-body thread' });
  screen.replaceChildren(head, body);
  screen.scrollTop = 0;
  return body;
}

export function bubble(text: string, options: { sender?: string; time?: string; sent?: boolean } = {}) {
  const node = el('div', { className: options.sent ? 'bubble sent' : 'bubble' });
  if (options.sender) node.append(el('b', { text: options.sender }));
  node.append(el('span', { text }));
  if (options.time) node.append(el('small', { text: options.time }));
  return node;
}
