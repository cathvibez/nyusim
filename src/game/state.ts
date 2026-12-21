import { outfits } from '../content/dorm';
import { CATALOG } from '../content/courses';
import { examSlot } from './term';
// Persistent game state (localStorage) + a tiny event bus shared by Phaser and the DOM UI.
import { MORNING, MIDNIGHT } from '../config';
import type { Reminder } from './reminders';

export interface MetroCard {
  from: 'found' | 'machine' | 'floor';
  balance: number;
  /** Legacy minute-based expiry (migrated to unlimitedEndDay on load). */
  unlimitedUntil?: number;
  /** Inclusive calendar day when 7-Day Unlimited started (1-indexed). */
  unlimitedStartDay?: number;
  /** Inclusive calendar day when 7-Day Unlimited expires (startDay + 6). */
  unlimitedEndDay?: number;
}

export interface DaySnapshot {
  park?: import('../content/park').ParkStory;
  coursework?: SaveData['coursework'];
  grades?: SaveData['grades'];
  advising?: import('./advising').Appointment;
  attendance?: SaveData['race']['attendance'];
  prints?: import('../content/prints').PrintStory;
  day: number;
  clock: number;
  money: number;
  /** Original MetroCard state at the start of this day (null if none yet). */
  card: MetroCard | null;
  /** Whether the park's Soggy MetroCard collectible was already picked up at day start. */
  hadFoundCard: boolean;
  /** Where the player stood at the start of the day (used when a missed must-do replays the day). */
  spot?: { x: number; y: number };
}

export interface SaveData {
  outfit: number;
  /** Present until the student leaves Room 4B. Older saves resume outdoors. */
  dormMorning?: 'bed' | 'awake';
  roommateChat?: { day: number; topic: number };
  park?: import('../content/park').ParkStory;
  coursework?: Record<string, import('./coursework').Unit[]>;
  grades?: Record<string, import('./lecture').GradeRecord>;
  advising?: import('./advising').Appointment;
  week?: import('../content/orientation').WeekRecord;
  birthdayPhoto?: import('../flight/birthday').Memory;
  money: number;
  /** Current in-game day (starts at Day 1). */
  day?: number;
  /** Snapshot captured at the start of the current day, used by Redo Day. */
  dayStart?: DaySnapshot;
  today?: ReturnType<typeof newStats>;
  calendarTimes?: boolean;
  friendship: Record<string, number>;
  halalOrders: number;
  usualOrder?: string;
  /** elo and rated are missing in older saves: chessRating.ts reads them with defaults. */
  chess: { wins: number; losses: number; draws: number; beaten: string[]; elo?: number; rated?: number };
  race: { attendance?: Record<string, { day: number; grade: string; visits: number }>; best: Record<string, number>; runs: number; onTime: number };
  albert: { schedule?: string[]; bestScore: number; runs: number; bestSchedule: string[] };
  lunch: { runs: number; bestTips: number; served: number };
  piano: {
    runs: number; bestScore: number; songs?: Record<string, number>;
    /** Rhapsody side quest: Piano Guy won't let you near Gershwin until you take Piano 101 and practice. */
    prereq?: { started?: boolean; classDone?: boolean; practiceDone?: boolean; unlocked?: boolean };
  };
  lookalike: { runs: number; bestCorrect: number; net: number };
  squirrel: {
    /** Absent until a catch. The chase time excludes the walk back to Ari. */
    carry?: { id: import('../content/backpack').AriItem; seconds: number };
    heistWins: number; heistBest: number; whisperRuns: number; bestTamed: number; dex: string[];
  };
  seenIntro: boolean;
  flags: Record<string, boolean>;
  /** Orientation Week: must-do progress at the start of the current day, undone by a replay. */
  dayTasks?: { day: number; flags: Record<string, boolean>; halalOrders: number; albertRuns: number; schedule?: string[] };
  /** Phone Reminders app to-dos. */
  reminders?: Reminder[];
  /** Lost & Found collectibles: id -> timestamp first found. */
  collectibles?: Record<string, number>;
  /** Subway: unlocked once you have a way to pay (the MetroCard in the park, or any card at W 4 St). */
  subway?: { unlocked?: boolean; visited?: boolean; card?: MetroCard; rides?: number; lang?: string };
  /** Polaroid album: photo id -> timestamp taken. */
  photos?: Record<string, number>;
  /** One bounded, player-framed JPEG. Older albums keep the illustrated postcard. */
  brooklynPhoto?: { day: number; minute: number; jpeg: string };
  /** Phone contacts: saved numbers, their texts, offers and one-off hints. */
  contacts?: { saved: Record<string, number>; texts: import('./contacts').Text[]; offered: Record<string, number>; hinted: Record<string, boolean> };
  settings: Settings;
  /** Where the player was standing and what time it was, so a reload resumes in place. */
  spot?: { x: number; y: number; clock: number };
  /** Map version the saved spot is in (v2 widened the map west by 150 m). */
  mapV?: number;
}

export type WorldView = 'classic' | 'perspective';

export interface Settings {
  view: WorldView;
  textSpeed: 'slow' | 'normal' | 'instant';
  nameTags: boolean;
  hints: boolean;
  music: boolean;
  reduceFlashing: boolean;
  /** Camera zoom multiplier relative to the screen-size default. */
  zoom: number;
  /** Jazz Hands timing nudge in ms, on top of the measured audio delay. Positive if you hit late. */
  rhythmOffset: number;
}

export const DEFAULT_SETTINGS: Settings = { view: 'classic', textSpeed: 'normal', nameTags: true, hints: true, music: true, reduceFlashing: false, zoom: 1, rhythmOffset: 0 };

// Phone workshop frames must never read, persist or reset the player's save.
const phonePreview = location.pathname.endsWith('/phone.html');
const practice = import.meta.env.DEV && location.pathname.endsWith('/playtest.html');
const storyPreview = import.meta.env.DEV && new URLSearchParams(location.search).has('story');
const weekParam=new URLSearchParams(location.search).get('week');
const weekPreview=/^(?:[2-9]|1[0-9])$/.test(weekParam??'') ? Number(weekParam) : 0;
const KEY = weekPreview ? 'nyusim.weekPreview.'+weekPreview : storyPreview ? 'nyusim.storyPreview' : practice ? 'nyusim.practice' : 'nyusim.save.v1';
const storage = () => practice || storyPreview || weekPreview ? sessionStorage : localStorage;

const fresh = (): SaveData => ({
  outfit: 0,
  money: 40,
  day: 1,
  friendship: {},
  halalOrders: 0,
  chess: { wins: 0, losses: 0, draws: 0, beaten: [] },
  race: { best: {}, runs: 0, onTime: 0 },
  albert: { bestScore: 0, runs: 0, bestSchedule: [] },
  lunch: { runs: 0, bestTips: 0, served: 0 },
  piano: { runs: 0, bestScore: 0 },
  lookalike: { runs: 0, bestCorrect: 0, net: 0 },
  squirrel: { heistWins: 0, heistBest: 0, whisperRuns: 0, bestTamed: 0, dex: [] },
  seenIntro: false,
  mapV: 2,
  flags: {},
  settings: { ...DEFAULT_SETTINGS },
});

function newStats() {
  return { earned: 0, spent: 0, classes: 0, contacts: Object.keys(save.contacts?.saved ?? {}).length,
    photos: Object.keys(save.photos ?? {}).length, warning: 0, tiktokTip: false };
}

export function dailyStats() { return save.today ??= newStats(); }

function cloneCard(c?: MetroCard | null): MetroCard | null {
  return c ? { ...c } : null;
}

function migratePass(card: MetroCard | null | undefined, day: number, clock: number) {
  if (!card || card.unlimitedUntil === undefined) return;
  const daysLeft = Math.ceil((card.unlimitedUntil - clock) / MIDNIGHT);
  if (daysLeft > 0 && card.unlimitedEndDay === undefined) {
    card.unlimitedStartDay = day;
    card.unlimitedEndDay = day + daysLeft - 1;
  }
  delete card.unlimitedUntil;
}

function migrateCoursework(data: Pick<SaveData, 'grades' | 'coursework'>, day: number) {
  // examSlot walks forward one day at a time and needs a valid starting date.
  if (!Number.isSafeInteger(day)) throw new Error('Invalid save day');
  const legacyGrades = !data.coursework && data.grades;
  for (const course of CATALOG) {
    if (legacyGrades && legacyGrades[course.id]?.count > 0) {
      const slot = examSlot(course, day);
      (data.coursework ??= {})[course.id] = [{ posted: day, slot, reviewed: [], homework: [], exam: [] }];
    }
    for (const unit of data.coursework?.[course.id] ?? []) {
      if (unit.slot) continue;
      // Earlier remote exams could fall on non-teaching days. Keep historical dates.
      if (!Number.isSafeInteger(unit.posted)) throw new Error('Invalid lecture day');
      const slot = examSlot(course, unit.posted);
      if (unit.exam.length === 3 || unit.posted + 6 < day) slot.day = unit.posted + 6;
      unit.slot = slot;
    }
  }
}

export let saveLoadFailed = false;

function load(): SaveData {
  if (phonePreview) return { ...fresh(), calendarTimes: true, flags: { story: true, todoIntro: true } };
  try {
    const raw = storage().getItem(KEY);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Invalid save');
      const s: SaveData = { ...fresh(), ...parsed, settings: { ...DEFAULT_SETTINGS, ...parsed.settings } };
      if ((parsed.mapV ?? 1) < 2) {
        if (s.spot) s.spot.x += 150;
        if (s.dayStart?.spot) s.dayStart.spot.x += 150;
        s.mapV = 2;
      }
      if (!Number.isInteger(s.outfit) || !outfits[s.outfit]) s.outfit = 0;
      s.day = Math.max(1, Math.floor(s.day ?? 1));
      // Redo Day must use the original pass, clock and lecture history.
      migratePass(s.subway?.card, s.day, s.spot?.clock ?? (10 * 60 + 41));
      migrateCoursework(s, s.day);
      if (s.dayStart?.day === s.day) {
        migratePass(s.dayStart.card, s.dayStart.day, s.dayStart.clock);
        migrateCoursework(s.dayStart, s.dayStart.day);
      }
      // Older reminders and contact timestamps were relative to the current day.
      if (!s.calendarTimes) {
        const offset = (s.day - 1) * MIDNIGHT;
        for (const r of s.reminders ?? []) if (r.due !== undefined) r.due += offset;
        const numbers = s.contacts?.saved ?? {};
        for (const id of Object.keys(numbers)) numbers[id] += offset;
        s.calendarTimes = true;
      }
      return s;
    }
  } catch {
    // A fresh fallback must never overwrite the original on startup or pagehide.
    saveLoadFailed = true;
  }
  if(weekPreview) {
    const s=fresh();
    s.day=weekPreview;s.money=20040;s.seenIntro=true;s.calendarTimes=true;
    s.flags={story:true,todoIntro:true,phoneSeen:true,firstClass:true,nyuId:true,goddardCheckin:true,parkUnlocked:true,arrivedBrooklyn:true,jfkTransfer:true};
    s.albert.schedule=['expos'];s.halalOrders=1;
    s.photos={dumbo:Date.now()};s.subway={unlocked:true};
    s.contacts={saved:{june:1},texts:[],offered:{},hinted:{june_rehearsal:true}};
    s.birthdayPhoto={object:'Camera',place:'wallet'};
    s.week={choices:{}};
    for(let day=2;day<Math.min(10,weekPreview);day++)s.week.choices[day]=day===3?1:0;
    if(weekPreview>=11)s.week.call='plan';
    if(weekPreview>=12){
      s.week.prints={route:'share',day:11};
      if(weekPreview>=13)Object.assign(s.week.prints,{photo:'close',photoDay:12});
      if(weekPreview>=14)Object.assign(s.week.prints,{pan:94,submitted:13});
      if(weekPreview>=15){
        Object.assign(s.week.prints,{sentTo:'june',collected:14});
        s.money+=65;
      }
      if(weekPreview>=16)Object.assign(s.week.prints,{early:'june',late:'home',planned:15});
      if(weekPreview>=17)Object.assign(s.week.prints,{firstChoice:0,lastChoice:0,finishedEvening:16});
      if(weekPreview>=18)Object.assign(s.week.prints,{memory:'chair',asked:17});
    }
    if(weekPreview>=19)Object.assign(s.week.prints!,{edition:'family'});
    if(weekPreview>4)s.week.tune=[0,2,4,3];
    return s;
  }
  const params = new URLSearchParams(location.search);
  const story = !practice && !params.has('free') && !params.has('view') && params.get('dayretry') !== '0';
  return { ...fresh(), calendarTimes: true, flags: story ? { story: true, todoIntro: true } : {} };
}

export const save: SaveData = load();

let resetting = false;

// Position checkpoints use the same storage target without refreshing the HUD.
export function writeCheckpoint() {
  if (resetting || saveLoadFailed) return;
  try {
    if (!phonePreview) storage().setItem(KEY, JSON.stringify(save));
  } catch {
    /* storage may be unavailable (private mode) */
  }
}

export function persist() {
  if (resetting) return;
  writeCheckpoint();
  emit('state');
}

export function resetSave() {
  resetting = true;
  if (!phonePreview) storage().removeItem(KEY);
  location.reload();
}

export function addMoney(n: number) {
  const before = save.money;
  save.money = Math.max(0, Math.round((save.money + n) * 100) / 100);
  const delta = Math.round((save.money - before) * 100);
  dailyStats()[delta >= 0 ? 'earned' : 'spent'] += Math.abs(delta);
  persist();
}

export function bumpFriend(id: string, n = 1): number {
  save.friendship[id] = (save.friendship[id] ?? 0) + n;
  persist();
  return save.friendship[id];
}

// ---------------------------------------------------------------- session (not saved)
export const session = {
  /** Minutes since midnight on the in-game clock. */
  clock: MORNING,
  /** Real ms timestamp until which the halal energy buff lasts. */
  halalBuffUntil: 0,
  /** True while a modal (dialogue/minigame) owns input. */
  busy: false,
  paused: false,
  /** Run mode: sprint whenever moving (toggle with R or the 🏃 button). */
  autoRun: false,
  stamina: 1,
};

// ---------------------------------------------------------------- events
type Handler = (payload?: unknown) => void;
const handlers = new Map<string, Set<Handler>>();
export function on(evt: string, fn: Handler) {
  if (!handlers.has(evt)) handlers.set(evt, new Set());
  handlers.get(evt)!.add(fn);
  return () => handlers.get(evt)!.delete(fn);
}
export function emit(evt: string, payload?: unknown) {
  handlers.get(evt)?.forEach((fn) => fn(payload));
}

export function fmtClock(mins: number): string {
  const m = Math.floor(mins) % (24 * 60);
  const h = Math.floor(m / 60);
  const mm = m % 60;
  const h12 = ((h + 11) % 12) + 1;
  return `${h12}:${mm.toString().padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

export function currentDay(): number {
  return Math.max(1, Math.floor(save.day ?? 1));
}

/** Playground and tester links (?view=…, ?free) can switch views on any day. */
const linkParams = new URLSearchParams(location.search);
const viewOverride = linkParams.has('view') || linkParams.has('free');

/** Day 1 is Classic only. The 2.5D switch appears once the player has slept through it. */
export function viewUnlocked(): boolean {
  return viewOverride || !!save.flags.parkUnlocked || currentDay() > 1;
}

export function calendarMinutes() {
  return (currentDay() - 1) * MIDNIGHT + session.clock;
}

/** Hold at midnight until the active scene has released input for the recap. */
export function advanceMinutes(minutes: number) {
  session.clock = Math.min(MIDNIGHT, session.clock + minutes);
  if (save.spot) save.spot.clock = session.clock;
}

export function fmtDayClock(mins = session.clock): string {
  return `Day ${currentDay()} · ${fmtClock(mins)}`;
}

/** Save a snapshot of the player's wallet and MetroCard at the start of the current day. */
export function snapshotDayStart(clock = session.clock) {
  save.day = currentDay();
  save.today = newStats();
  save.dayStart = {
    day: save.day,
    advising: save.advising && { ...save.advising },
    coursework: { ...save.coursework },
    grades: { ...save.grades },
    attendance: { ...save.race.attendance },
    clock,
    money: save.money,
    park: save.park && {...save.park},
    prints: save.week?.prints && {...save.week.prints},
    card: cloneCard(save.subway?.card),
    hadFoundCard: !!save.collectibles?.metrocard,
    spot: save.spot ? { x: save.spot.x, y: save.spot.y } : undefined,
  };
}

/** Advance to the start of the next day (8:00 AM) and snapshot wallet/MetroCard for the new day. */
export function advanceToNextDay(): number {
  save.day = currentDay() + 1;
  save.dormMorning = 'bed';
  session.clock = MORNING;
  session.stamina = 1;
  session.halalBuffUntil = 0;
  snapshotDayStart(session.clock);
  if (save.spot) save.spot.clock = session.clock;
  persist();
  emit('day-changed', save.day);
  return save.day;
}

/** Redo the current day: restore clock, wallet, and MetroCard back to their original start-of-day values. */
export function redoDay(): DaySnapshot {
  if (!save.dayStart || save.dayStart.day !== currentDay()) {
    snapshotDayStart(session.clock);
  }
  const snap = save.dayStart!;
  session.clock = snap.clock;
  if (snap.day > 1 && snap.clock === MORNING) save.dormMorning = 'bed';
  save.advising = snap.advising && { ...snap.advising };
  save.coursework = { ...snap.coursework };
  save.grades = { ...snap.grades };
  save.race.attendance = snap.attendance ? { ...snap.attendance } :
    Object.fromEntries(Object.entries(save.race.attendance ?? {}).filter(([, entry]) => entry.day !== currentDay()));
  save.today = newStats();
  session.halalBuffUntil = 0;
  save.money = snap.money;
  save.park=snap.park && {...snap.park};
  if(save.week)save.week.prints=snap.prints && {...snap.prints};
  save.subway ??= {};
  if (snap.card) save.subway.card = cloneCard(snap.card)!;
  else delete save.subway.card;
  if (!snap.hadFoundCard && save.collectibles?.metrocard) {
    delete save.collectibles.metrocard;
  }
  if (save.spot) save.spot.clock = snap.clock;
  persist();
  emit('day-redo', snap);
  return snap;
}

// Ensure dayStart snapshot exists on initial load
if (!save.dayStart || save.dayStart.day !== currentDay()) {
  snapshotDayStart(save.spot?.clock ?? session.clock);
}
dailyStats();
