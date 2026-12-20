// Contacts: people in the Square give you their number once they like you.
// Saved numbers live in the phone's Messages app, along with the texts they send.
import { save, session, calendarMinutes, persist } from './state';
import { toast } from '../ui/dom';
import { PHOTO_SPOTS, hasPhoto } from '../content/photos';

export type ContactId = 'tourist' | 'frosh' | 'halal' | 'guard' | 'june' | 'study';

export const CONTACT_INFO: Record<ContactId, { name: string; emoji: string; color: string }> = {
  study: { name: 'Study group', emoji: '📚', color: '#6847a2' },
  june: { name: 'June', emoji: '🎻', color: '#167369' },
  tourist: { name: 'Tourist Dad', emoji: '📸', color: '#e76f51' },
  frosh: { name: 'Maya', emoji: '🎒', color: '#2469a1' },
  halal: { name: 'Sami', emoji: '🥙', color: '#c0392b' },
  guard: { name: 'Officer Reggie', emoji: '🛡️', color: '#1e2a44' },
};

export interface Text { sent?: boolean; from: ContactId; text: string; at: number; read?: boolean }
interface ContactsSave {
  /** Saved numbers: contact id → in-game clock when saved. */
  saved: Record<string, number>;
  texts: Text[];
  /** Friendship level at the last time they offered (so "Maybe later" isn't asked every chat). */
  offered: Record<string, number>;
  /** One-off hint texts already sent. */
  hinted: Record<string, boolean>;
}

const cs = (): ContactsSave => {
  const c = (save.contacts ??= { saved: {}, texts: [], offered: {}, hinted: {} });
  c.saved ??= {}; c.texts ??= []; c.offered ??= {}; c.hinted ??= {};
  return c;
};

export const hasNumber = (id: ContactId) => cs().saved[id] !== undefined;
export const savedContacts = (): ContactId[] =>
  (Object.keys(cs().saved) as ContactId[]).sort((a, b) => cs().saved[a] - cs().saved[b]);
export const textsFrom = (id: ContactId) => cs().texts.filter((t) => t.from === id);
export const unreadCount = (id?: ContactId) => cs().texts.filter((t) => !t.read && (!id || t.from === id)).length;
export function markRead(message: Text) {
  if (message.read) return;
  message.read = true;
  persist();
}

// Hold deliveries during conversations, travel and loading. Only the inbox is saved.
const arrivals: Text[] = [];
export function takeIncomingText() {
  while (arrivals.length) {
    const message = arrivals.shift()!;
    if (!message.read && save.contacts?.texts.includes(message)) return message;
  }
}

export function sendText(from: ContactId, text: string) {
  const message = { from, text, at: session.clock };
  cs().texts.push(message);
  arrivals.push(message);
  persist();
}

/** Should this person offer their number now? Only once per two friendship points after a "Maybe later". */
export function wantsToOffer(id: ContactId, friendship: number) {
  if (hasNumber(id)) return false;
  const last = cs().offered[id];
  return last === undefined || friendship >= last + 2;
}
export function declineOffer(id: ContactId, friendship: number) { cs().offered[id] = friendship; persist(); }

export function saveNumber(id: ContactId) {
  if (hasNumber(id)) return;
  cs().saved[id] = calendarMinutes();
  persist();
  toast(`📇 Saved ${CONTACT_INFO[id].name}`, 'good');
  const hello = WELCOME[id]();
  setTimeout(() => sendText(id, hello), 1600);
}

// ---------------------------------------------------------------- photo spots, courtesy of Tourist Dad
/** Tourist Dad's list: until you have his number, unphotographed spots are "???". */
export const spotsRevealed = () => hasNumber('tourist');
export const spotKnown = (id: string) => spotsRevealed() || hasPhoto(id);

const WELCOME: Record<ContactId, () => string> = {
  study: () => 'Welcome to the group!',
  june: () => 'June here! The cello made it to campus too 🎻',
  tourist: () => `Hi!! It's the dad from the park. Our list:\n${PHOTO_SPOTS.map((p, i) => `${i + 1}. ${p.title}`).join('\n')}\nPictures or it didn't happen! 📸`,
  frosh: () => 'it\'s maya!! I found Silver. now I can\'t find the exit 😭',
  halal: () => 'Sami here. Text before you come, I save you the good rice.',
  guard: () => 'Reggie. Don\'t text during class.',
};

// ---------------------------------------------------------------- the occasional hint text
// Each fires once ever, only when nothing else is unread, so it never piles up.
const HINTS: { id: string; from: ContactId; when: () => boolean; text: string }[] = [
  {
    id: 'june_rehearsal', from: 'june', when: () => save.day === 2 && save.week?.choices[2]===undefined,
    text: 'Open rehearsal today. Meet me by the piano at the fountain after class?',
  },
  {
    id: 'sami_lunch', from: 'halal', text: 'Line is short right now. Come before the 12:30 rush 🥙',
    when: () => { const t = session.clock % 1440; return t >= 11 * 60 + 30 && t < 12 * 60 + 30; },
  },
  {
    id: 'reggie_stairs', from: 'guard', text: 'Class change at :50. Elevators are hopeless. Take the stairs.',
    when: () => { const m = session.clock % 60; return m >= 44 && m < 50 && !save.flags.stairsTip; },
  },
  {
    id: 'dad_dumbo', from: 'tourist', text: 'We made it to DUMBO! Took the F train from W 4 St. Get the bridge shot on Washington St!!',
    when: () => !hasPhoto('dumbo') && calendarMinutes() - (cs().saved.tourist ?? Infinity) >= 90,
  },
];

let lastCheck = -1;
/** Call every frame; it only looks once per in-game minute. */
export function checkContactTexts() {
  const minute = Math.floor(calendarMinutes());
  if (minute === lastCheck) return;
  lastCheck = minute;
  if (!save.contacts || unreadCount() > 0) return;
  const c = cs();
  for (const h of HINTS) {
    if (c.hinted[h.id] || !hasNumber(h.from) || !h.when()) continue;
    c.hinted[h.id] = true;
    if (h.id === 'reggie_stairs') save.flags.stairsTip = true;
    sendText(h.from, h.text);
    return;
  }
}

if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__contacts = { saveNumber, sendText, cs, save, session };

export function lectureText(id: ContactId, message: string, reply: string) {
  const contacts = cs();
  contacts.saved[id] ??= calendarMinutes();
  contacts.texts.push({ from: id, text: message, at: session.clock, read: true, sent: true },
    { from: id, text: reply, at: session.clock, read: true });
}
