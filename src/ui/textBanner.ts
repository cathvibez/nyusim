import { el } from './dom';
import './textBanner.css';

/** The caller owns the banner so it disappears with its scene or phone. */
export function textBanner(sender: string, preview: string, open: () => void) {
  const avatar = el('span', { className: 'text-avatar', attrs: { 'aria-hidden': 'true' } }, [
    el('span', { text: Array.from(sender)[0], attrs: { translate: 'no' } }),
    el('span', { className: 'messages-icon' }),
  ]);
  return el('button', {
    className: 'text-banner', attrs: { type: 'button', 'aria-live': 'polite', 'aria-description': 'Open phone' },
    onClick: open,
  }, [
    avatar,
    el('strong', { text: sender }),
    el('small', { text: 'now' }),
    el('span', { className: 'text-preview', text: preview }),
  ]);
}
