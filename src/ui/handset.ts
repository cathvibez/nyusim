import '@fontsource-variable/fredoka';
import '../styles.css';
import { el, modal } from './dom';

// All phone entry points own one modal and scroll only the screen inside it.
export function openHandset(label: string, onClose: () => void, requestClose?: (exit: () => void) => void) {
  const { backdrop, card, close: exit } = modal('phone', () => {
    window.removeEventListener('keydown', onKey, true);
    screen.dispatchEvent(new Event('leave-thread'));
    onClose();
  });
  const close = () => requestClose ? requestClose(exit) : exit();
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
  if (back) head.append(el('button', { className: 'back', text: '‹ Messages', onClick: () => {
    screen.dispatchEvent(new Event('leave-thread'));
    back();
  } }));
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

export function messagesApp(unread: boolean, open: () => void) {
  return el('button', { className: 'app messages-app', onClick: open,
    attrs: unread ? { 'aria-description': 'Unread messages' } : {} }, [
    el('div', { className: 'app-icon messages-icon' + (unread ? ' has-unread' : '') }),
    el('div', { className: 'app-label', text: 'Messages' }),
  ]);
}

// During arrival only Messages is available. Keep the story in its own handset.
export function arrivalHome(screen: HTMLElement, open: () => void) {
  const app = messagesApp(true, open);
  screen.replaceChildren(el('div', { className: 'arrival-home' }, [
    el('b', { text: 'New York' }),
    el('img', { attrs: { src: 'sprites/pin_arch.png', alt: '' } }),
    app,
  ]));
  app.focus({ preventScroll: true });
}

export function deliver(thread: HTMLElement, messages: HTMLElement[], done?: () => void,
  onShow?: (index: number) => void) {
  const screen = thread.parentElement!;
  const typing = el('div', { className: 'bubble typing', attrs: { 'aria-hidden': 'true' }, text: '•••' });
  thread.setAttribute('role', 'log');
  let index = 0;
  let timer: number;
  function next() {
    typing.remove();
    const message = messages[index];
    message.classList.add('incoming');
    thread.append(message);
    onShow?.(index);
    index++;
    if (index < messages.length) {
      thread.append(typing);
      timer = window.setTimeout(next, 850);
    } else {
      screen.removeEventListener('leave-thread', cancel);
      done?.();
    }
    screen.scrollTop = screen.scrollHeight;
  }
  function cancel() { clearTimeout(timer); }
  screen.addEventListener('leave-thread', cancel, { once: true });
  next();
}
