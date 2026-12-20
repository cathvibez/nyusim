import { formatMoney } from './money';
// Subway state: how you pay, day-based 7-Day Unlimited tracking, and whether the subway is unlocked.
import { save, persist, currentDay } from './state';

/** NYC base fare (2026). */
export const FARE = 3;
/** The MetroCard hidden in the park still has a little on it. */
export const FOUND_BALANCE = 5.8;

export const sub = () => (save.subway ??= {});
export const subwayUnlocked = () => save.flags.story ? !!save.flags.firstClass : !!sub().unlocked;
export function unlockSubway() { sub().unlocked = true; persist(); }

export function giveCard(from: 'found' | 'machine' | 'floor', balance: number) {
  const c = sub().card;
  if (c) c.balance = Math.round((c.balance + balance) * 100) / 100;
  else sub().card = { from, balance };
  sub().unlocked = true;
  persist();
}

/** True while a 7-Day Unlimited pass is valid for the given calendar day. */
export function isCardUnlimited(day = currentDay()): boolean {
  const c = sub().card;
  if (!c || c.unlimitedStartDay === undefined || c.unlimitedEndDay === undefined) return false;
  return day >= c.unlimitedStartDay && day <= c.unlimitedEndDay;
}

/** How many days remain on an active 7-Day Unlimited pass (inclusive of today), or 0 if inactive/expired. */
export function unlimitedDaysLeft(day = currentDay()): number {
  const c = sub().card;
  if (!c || !isCardUnlimited(day)) return 0;
  return c.unlimitedEndDay! - day + 1;
}

/** Activate a 7-Day Unlimited pass starting today (Days D through D+6), preserving any cash balance. */
export function activateUnlimited(days = 7) {
  const day = currentDay();
  if (!sub().card) sub().card = { from: 'machine', balance: 0 };
  const c = sub().card!;
  c.unlimitedStartDay = day;
  c.unlimitedEndDay = day + days - 1;
  sub().unlocked = true;
  persist();
}

/** Can the MetroCard pay a ride right now? */
export function cardCanPay(): boolean {
  const c = sub().card;
  if (!c) return false;
  return isCardUnlimited() || c.balance >= FARE - 0.001;
}

/** Pay one ride with the MetroCard. 7-Day Unlimited deducts $0.00! */
export function cardPay(): boolean {
  const c = sub().card;
  if (!c) return false;
  if (isCardUnlimited()) {
    sub().rides = (sub().rides ?? 0) + 1;
    persist();
    return true;
  }
  if (c.balance < FARE - 0.001) return false;
  c.balance = Math.round((c.balance - FARE) * 100) / 100;
  sub().rides = (sub().rides ?? 0) + 1;
  persist();
  return true;
}

export const cardLabel = () => {
  const c = sub().card;
  if (!c) return 'No MetroCard';
  if (isCardUnlimited()) {
    const left = unlimitedDaysLeft();
    const extra = c.balance > 0 ? ` + $${formatMoney(c.balance)}` : '';
    return `MetroCard · 7-Day Unlimited (${left}d left${extra})`;
  }
  if (c.unlimitedEndDay !== undefined && currentDay() > c.unlimitedEndDay) {
    return `MetroCard · $${formatMoney(c.balance)} (pass expired)`;
  }
  return `MetroCard · $${formatMoney(c.balance)}`;
};

/** Compact label for the Subway HUD pill. */
export const cardShortLabel = () => {
  const c = sub().card;
  if (!c) return 'No card';
  if (isCardUnlimited()) return `Unlimited (${unlimitedDaysLeft()}d)`;
  return `$${formatMoney(c.balance)}`;
};
