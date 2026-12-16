// Shared W 4 St–Washington Sq subway line definitions, routes, stops, and jokes.
import { EXCURSIONS, excursions, type Excursion } from '../../content/excursions';
import { FARE } from '../../game/subway';

export type LineId = 'A' | 'C' | 'E' | 'B' | 'D' | 'F' | 'M';
export type SubwayDir = 'up' | 'down';

export interface SubwayLine {
  id: LineId;
  color: string;
  hex: number;
  trunk: '8th Av' | '6th Av';
  /** Short destination label shown on train rollsigns. */
  downDest: string;
  upDest: string;
}

export const LINES: SubwayLine[] = [
  { id: 'A', color: '#0039a6', hex: 0x0039a6, trunk: '8th Av', downDest: 'BROOKLYN · FAR ROCKAWAY', upDest: 'UPTOWN · INWOOD 207 ST' },
  { id: 'C', color: '#0039a6', hex: 0x0039a6, trunk: '8th Av', downDest: 'BROOKLYN · EUCLID AV', upDest: 'UPTOWN · 168 ST' },
  { id: 'E', color: '#0039a6', hex: 0x0039a6, trunk: '8th Av', downDest: 'WORLD TRADE CTR', upDest: 'QUEENS · JAMAICA CTR' },
  { id: 'B', color: '#ff6319', hex: 0xff6319, trunk: '6th Av', downDest: 'BROOKLYN · BRIGHTON BCH', upDest: 'UPTOWN · BEDFORD PK' },
  { id: 'D', color: '#ff6319', hex: 0xff6319, trunk: '6th Av', downDest: 'BROOKLYN · CONEY ISLAND', upDest: 'UPTOWN · NORWOOD 205 ST' },
  { id: 'F', color: '#ff6319', hex: 0xff6319, trunk: '6th Av', downDest: 'BROOKLYN · CONEY ISLAND', upDest: 'QUEENS · JAMAICA 179 ST' },
  { id: 'M', color: '#ff6319', hex: 0xff6319, trunk: '6th Av', downDest: 'BROOKLYN · MIDDLE VLG', upDest: 'QUEENS · FOREST HILLS' },
];

export const LINE_BY_ID: Record<LineId, SubwayLine> = Object.fromEntries(
  LINES.map((l) => [l.id, l]),
) as Record<LineId, SubwayLine>;

export interface RouteOutcome {
  visit?: Excursion;
  line: LineId;
  dir: SubwayDir;
  ok: boolean;
  min: number;
  /** Stops shown on the animated LED strip map inside the subway car. */
  stops: string[];
  /** Destination station tile sign shown when doors open. */
  stationSign: string;
  /** Whether the train crosses a bridge over the East River mid-ride. */
  bridge?: 'manhattan' | 'williamsburg';
  /** MTA PA announcement played while riding. */
  pa: string;
  /** Student's speech bubble when the doors open at the destination. */
  reaction: string;
  /** Summary text shown on DUMBO arrival or back at W 4 St platform. */
  text: string;
}

const DOWNTOWN_MAP: Record<LineId, Omit<RouteOutcome, 'line' | 'dir'>> = {
  F: {
    ok: true,
    min: 14,
    stops: ['W 4 St', 'B’way–Lafayette', '2 Av', 'Delancey St', 'East B’way', 'York St'],
    stationSign: 'YORK ST',
    pa: 'This is a Brooklyn-bound F train. The next stop is York Street.',
    reaction: 'York St! Up the stairs to DUMBO!',
    text: 'York St. Up the stairs, and there it is: the Manhattan Bridge framed between two brick buildings.',
  },
  A: {
    ok: true,
    min: 16,
    stops: ['W 4 St', 'Canal St', 'Chambers St', 'Fulton St', 'High St'],
    stationSign: 'HIGH ST',
    pa: 'This is a Brooklyn-bound A express train. Next stop: High Street–Brooklyn Bridge.',
    reaction: 'High St! Almost to Washington St!',
    text: 'High St. A short walk down Washington St and you’re in DUMBO.',
  },
  C: {
    ok: true,
    min: 18,
    stops: ['W 4 St', 'Spring St', 'Canal St', 'Chambers St', 'Fulton St', 'High St'],
    stationSign: 'HIGH ST',
    pa: 'This is a Brooklyn-bound C local train. Next stop: High Street.',
    reaction: 'Finally! High St — DUMBO is right down the hill!',
    text: 'High St (the C took its time). A short walk down to the water and you’re in DUMBO.',
  },
  E: {
    ok: false,
    min: 10,
    stops: ['W 4 St', 'Spring St', 'Canal St', 'World Trade Ctr'],
    stationSign: 'WORLD TRADE CTR',
    pa: 'This is the last stop on this train. World Trade Center. Everyone off, please.',
    reaction: 'Wait — last stop?! The E doesn’t go to Brooklyn!',
    text: 'World Trade Center. Last stop. The E doesn’t go to Brooklyn. You ride back to W 4 St.',
  },
  B: {
    ok: false,
    min: 18,
    stops: ['W 4 St', 'B’way–Lafayette', 'Grand St', 'DeKalb Av'],
    stationSign: 'DEKALB AV',
    bridge: 'manhattan',
    pa: 'This is a Brooklyn-bound B train via the Manhattan Bridge. Next stop: DeKalb Avenue.',
    reaction: 'DeKalb Av? That’s Downtown Brooklyn, not DUMBO...',
    text: 'DeKalb Av. That’s Downtown Brooklyn, not DUMBO. A Brooklynite points you back to the platform.',
  },
  D: {
    ok: false,
    min: 20,
    stops: ['W 4 St', 'B’way–Lafayette', 'Grand St', 'Atlantic Av'],
    stationSign: 'ATLANTIC AV–BARCLAYS',
    bridge: 'manhattan',
    pa: 'This is a Brooklyn-bound D express train. Next stop: Atlantic Avenue–Barclays Center.',
    reaction: 'Barclays Center?! Great for a Nets game, not DUMBO.',
    text: 'Atlantic Av–Barclays Ctr. Great for a Nets game. Not DUMBO. Back you go.',
  },
  M: {
    ok: false,
    min: 20,
    stops: ['W 4 St', 'B’way–Lafayette', 'Essex St', 'Marcy Av'],
    stationSign: 'MARCY AV',
    bridge: 'williamsburg',
    pa: 'This is a Brooklyn-bound M train via the Williamsburg Bridge. Next stop: Marcy Avenue.',
    reaction: 'Wait — Williamsburg?! Wrong bridge!',
    text: 'The M crossed the Williamsburg Bridge. Marcy Av. Cute neighborhood, wrong one. Back to W 4 St.',
  },
};

export function routeOutcome(line: LineId, dir: SubwayDir, unlocked = false): RouteOutcome {
  const visit = unlocked && excursions.find(id => EXCURSIONS[id].line === line && EXCURSIONS[id].dir === dir);
  if (visit) {
    const trip = EXCURSIONS[visit], stops = [...trip.stops];
    return { visit, line, dir, ok:true, min:trip.min, stops, stationSign:stops[stops.length-1].toUpperCase(),
      pa:`Next stop, ${stops[stops.length-1]}.`, reaction:trip.activity + '!', text:trip.name };
  }
  if (dir === 'up') {
    return {
      line,
      dir,
      ok: false,
      min: 8,
      stops: ['W 4 St', '14 St'],
      stationSign: '14 ST',
      pa: `This is an Uptown ${line} train. The next stop is 14th Street.`,
      reaction: '14 St?! Brooklyn is the OTHER way!',
      text: `${line} uptown... 14 St. Wait, Brooklyn is the other way. You hop out and cross the platform.`,
    };
  }
  return { line, dir, ...DOWNTOWN_MAP[line] };
}

export function returnOutcome(line: LineId, visit?: Excursion): RouteOutcome {
  const from = line === 'F' ? ['York St', 'East B’way', 'B’way–Lafayette', 'W 4 St'] : ['High St', 'Fulton St', 'Canal St', 'W 4 St'];
  return {
    line,
    dir: visit && EXCURSIONS[visit].dir === 'up' ? 'down' : 'up',
    ok: true,
    min: visit ? EXCURSIONS[visit].min : 14,
    stops: visit ? [...EXCURSIONS[visit].stops].reverse() : from,
    stationSign: 'W 4 ST–WASH SQ',
    pa: `This is a Manhattan-bound ${line} train. Next stop: West 4th Street–Washington Square.`,
    reaction: 'Back at Washington Square!',
    text: 'Back at W 4 St–Washington Sq.',
  };
}

export const FARE_JOKES = [
  `Fare: $${FARE.toFixed(2)}. It was $2.90 last year. $2.75 before that. $1.50 when your parents were here. It only goes up.`,
  `🔊 “Attention passengers: the fare is now $${FARE.toFixed(2)}. Please hold on to your wallets as the fare increases.”`,
  `Fare: $${FARE.toFixed(2)}. Somewhere, a subway token from 1953 that cost 15¢ is laughing at you.`,
  `Fare: $${FARE.toFixed(2)}, for now. Rumor has it the next hike is already penciled in.`,
];

export function randomFareJoke(): string {
  return FARE_JOKES[Math.floor(Math.random() * FARE_JOKES.length)];
}
