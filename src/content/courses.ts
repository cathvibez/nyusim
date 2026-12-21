// Fictional course catalog for the Albert registration rush (codes styled after real NYU subjects).

export interface Course {
  id: string;
  professor: string;
  code: string;
  title: string;
  days: string; // e.g. "MW", "TR", "MWF"
  start: number; // minutes from midnight
  end: number;
  credits: number;
  seats: number;
  /** 0..1: how fast seats vanish once enrollment opens. */
  pop: number;
  room: string;
  note?: string;
}

const t = (h: number, m = 0) => h * 60 + m;

export const CATALOG: Course[] = [
  { id: 'cs101', professor: 'Prof. Chen', code: 'CSCI-UA 101-001', title: 'Intro to Computer Science', days: 'MW', start: t(9, 30), end: t(10, 45), credits: 4, seats: 14, pop: 0.85, room: 'WWH 102' },
  { id: 'expos', professor: 'Prof. Brooks', code: 'EXPOS-UA 1-024', title: 'Writing as Exploration', days: 'TR', start: t(11), end: t(12, 15), credits: 4, seats: 12, pop: 0.45, room: 'Silver 405' },
  { id: 'core', professor: 'Prof. Ortiz', code: 'CORE-UA 400-001', title: 'Texts & Ideas: Antiquity', days: 'MW', start: t(14), end: t(15, 15), credits: 4, seats: 30, pop: 0.3, room: 'Silver 703' },
  { id: 'calc8', professor: 'Prof. Kim', code: 'MATH-UA 121-001', title: 'Calculus I', days: 'MWF', start: t(8), end: t(9, 15), credits: 4, seats: 25, pop: 0.25, room: 'Silver 207', note: '8 AM. Yes, Friday too.' },
  { id: 'calc12', professor: 'Prof. Kim', code: 'MATH-UA 121-003', title: 'Calculus I', days: 'TR', start: t(12, 30), end: t(13, 45), credits: 4, seats: 9, pop: 0.9, room: 'CIWW 109' },
  { id: 'psych', professor: 'Prof. Shah', code: 'PSYCH-UA 1-001', title: 'Intro to Psychology', days: 'TR', start: t(9, 30), end: t(10, 45), credits: 4, seats: 40, pop: 0.75, room: 'Kimmel 914' },
  { id: 'econ', professor: 'Prof. Ellis', code: 'ECON-UA 1-002', title: 'Intro to Macroeconomics', days: 'MW', start: t(9, 30), end: t(10, 45), credits: 4, seats: 28, pop: 0.55, room: 'KMC 2-60' },
  { id: 'arth', professor: 'Prof. Lane', code: 'ARTH-UA 10-001', title: 'History of Western Art I', days: 'TR', start: t(14), end: t(15, 15), credits: 4, seats: 20, pop: 0.3, room: 'Silver 206' },
  { id: 'french', professor: 'Prof. Laurent', code: 'FREN-UA 1-005', title: 'Elementary French I', days: 'MTWR', start: t(11), end: t(11, 50), credits: 4, seats: 15, pop: 0.45, room: 'La Maison Française' },
  { id: 'climb', professor: 'Prof. Vega', code: 'PE-UA 15-001', title: 'Rock Climbing', days: 'F', start: t(10), end: t(11, 30), credits: 2, seats: 4, pop: 1, room: 'Palladium Wall', note: 'Fills in seconds. Legendary.' },
];

// Each prompt previews something the student can do in the lecture.
export const coursePreviews: Record<string, string> = {
  cs101: 'Find the loop that greets every student.',
  expos: 'Choose the line that brings a city street to life.',
  core: 'Hunt for firsthand clues in a sailor’s story.',
  calc8: 'Read the slope at the top of a hill.',
  calc12: 'Connect changes in position to velocity.',
  psych: 'Follow one voice through a noisy café.',
  econ: 'Weigh a paid shift against study time.',
  arth: 'Spot the detail that pulls your eye into a painting.',
  french: 'Introduce yourself to a classmate in French.',
  climb: 'Learn how to check your partner’s gear.',
};

export function conflicts(a: Course, b: Course): boolean {
  const shareDay = [...a.days].some((d) => b.days.includes(d));
  return shareDay && a.start < b.end && b.start < a.end;
}

export function fmtTime(m: number) {
  const h = Math.floor(m / 60), mm = m % 60;
  return `${((h + 11) % 12) + 1}:${mm.toString().padStart(2, '0')}${h < 12 ? 'am' : 'pm'}`;
}

export const GROUP_CHAT: { at: number; from: string; text: string }[] = [
  { at: -9, from: 'jess 🌸', text: 'its almost 9 everyone LOCK IN' },
  { at: -6, from: 'devin', text: 'my appointment is 9:00 too and my wifi is 1 bar in Lipton' },
  { at: -3, from: 'priya', text: 'refreshing is a sin. do NOT refresh' },
  { at: 0.5, from: 'jess 🌸', text: 'GO GO GO' },
  { at: 2, from: 'devin', text: 'the wheel is spinning 💀' },
  { at: 3.5, from: 'marco', text: 'ROCK CLIMBING ALREADY GONE?? it\'s been 3 seconds' },
  { at: 6, from: 'priya', text: 'got psych!!!!' },
  { at: 9, from: 'devin', text: 'duo push never came. i\'m going to live in the woods' },
  { at: 13, from: 'marco', text: 'waitlist #47 for intro to CS lmaooo' },
  { at: 18, from: 'jess 🌸', text: 'who keeps scheduling calc at 8am. who hurt them' },
  { at: 24, from: 'priya', text: 'edit swap is the only thing albert does right' },
  { at: 32, from: 'marco', text: 'ok i have 12 credits and a dream' },
  { at: 42, from: 'devin', text: 'IT WORKED. i love albert. i take everything back' },
];

/**
 * Where you arrive after a class dash, keyed by the first word of the room (and the dash's
 * bonus routes). Most are buildings on the map. Warren Weaver Hall (WWH, CIWW) and the
 * Palladium are just off the map, so you arrive where the street toward them leaves it.
 */
export const CLASS_PLACES: Record<string, { building: string } | { street: string; toward: 'east' | 'north' }> = {
  Silver: { building: 'Silver Center for Arts and Science' },
  Bobst: { building: 'Elmer Holmes Bobst Library' },
  Kimmel: { building: 'Helen and Martin Kimmel Center for University Life' },
  KMC: { building: 'Henry Kaufman Management Center' },
  Waverly: { building: 'Waverly Building' },
  Brown: { building: 'Brown Building' },
  Tisch: { building: 'Tisch Hall' },
  GCASL: { building: 'Global Center for Academic and Spiritual Life' },
  La: { building: 'NYU - La Maison Française' },
  WWH: { street: 'West 4th Street', toward: 'east' },
  CIWW: { street: 'West 4th Street', toward: 'east' },
  Palladium: { street: 'University Place', toward: 'north' },
};
