import { replies } from '../content/jfk';
import { el } from './dom';
import { arrivalHome, bubble, deliver, openHandset, phoneThread } from './handset';

export function openFamilyChat(onClose: (answered: boolean) => void, onReply: () => void) {
  let answered = false;
  const { screen, close } = openHandset('Family chat', () => onClose(answered));
  arrivalHome(screen, () => {
    const thread = phoneThread(screen, '一家人 ❤️');
    const buttons = el('footer', { className: 'phone-replies' });
    function showButtons() {
      thread.append(buttons);
      buttons.querySelector('button')!.focus({ preventScroll: true });
    }
    for (const [reply, sender, answer] of replies) {
      buttons.append(el('button', { text: reply, onClick: () => {
        answered = true;
        buttons.remove();
        buttons.replaceChildren(el('button', { text: 'Collect my luggage  →', onClick: close }));
        onReply();
        deliver(thread, [
          bubble(reply, { sent: true }),
          bubble(answer, { sender }),
          bubble('I tied red ribbons around all three handles. Don’t forget your luggage!', { sender: 'Mom' }),
          bubble('Take your time. There’s no rush.', { sender: 'Dad' }),
        ], showButtons);
      } }));
    }
    deliver(thread, [
      bubble('宝贝，到了吗？\nHoney, have you landed?', { sender: '妈妈 · Mom' }),
      bubble('The driver is already waiting for you.', { sender: '爸爸 · Dad' }),
      bubble('Remember to send us a picture!', { sender: '妈妈 · Mom' }),
    ], showButtons);
  });
}
