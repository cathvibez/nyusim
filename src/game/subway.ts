// Subway state: how you pay, and whether the subway is unlocked.
import { save, persist, session } from './state';

/** NYC base fare (2026). */
export const FARE = 3;
/** The MetroCard hidden in the park still has a little on it. */
export const FOUND_BALANCE = 5.8;

export const sub = () => (save.subway ??= {});
export const subwayUnlocked = () => !!sub().unlocked;
export function unlockSubway() { sub().unlocked = true; persist(); }

export function giveCard(from: 'found' | 'machine' | 'floor', balance: number) {
  const c = sub().card;
  if (c) c.balance = Math.round((c.balance + balance) * 100) / 100;
  else sub().card = { from, balance };
  sub().unlocked = true;
  persist();
}

/** Can the MetroCard pay a ride right now? */
export function cardCanPay(): boolean {
  const c = sub().card;
  if (!c) return false;
  return (c.unlimitedUntil ?? 0) > session.clock || c.balance >= FARE - 0.001;
}

export function cardPay(): boolean {
  const c = sub().card;
  if (!c) return false;
  if ((c.unlimitedUntil ?? 0) > session.clock) { sub().rides = (sub().rides ?? 0) + 1; persist(); return true; }
  if (c.balance < FARE - 0.001) return false;
  c.balance = Math.round((c.balance - FARE) * 100) / 100;
  sub().rides = (sub().rides ?? 0) + 1;
  persist();
  return true;
}

export const cardLabel = () => {
  const c = sub().card;
  if (!c) return 'No MetroCard';
  if ((c.unlimitedUntil ?? 0) > session.clock) return 'MetroCard · 7-day unlimited';
  return `MetroCard · $${c.balance.toFixed(2)}`;
};
