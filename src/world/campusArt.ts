import { buildings, type Building } from './mapData';

const dorm = buildings.find(b => b.id === '248166266');
const front = { name: 'Goddard Hall', host: 'goddard' };

export const campusName = (b: Building) => b === dorm ? front.name : undefined;

/** Cover the entrance and its flanks on the sidewalk west of Goddard. */
export function campusEntranceAt(x: number, z: number) {
  if (!dorm) return;
  const depth = dorm.door[0] - x;
  if (depth >= 0 && depth <= 4.5 && Math.abs(dorm.door[1] - z) <= 5) return front;
}

export function nearbyCampus(x: number, z: number) {
  if (dorm && Math.hypot(dorm.door[0] - x, dorm.door[1] - z) < 32) return dorm;
}
