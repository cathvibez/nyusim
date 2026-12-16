import { buildings, type Building } from './mapData';

// Washington Square East fronts face west. Washington Square South fronts
// face north. Keep the baked footprint, heights and interaction anchors.
const fronts: Record<string, { name: string; west: boolean; host: string; halfWidth: number }> = {
  '248166266': { name: 'Goddard Hall', west: true, host: 'goddard', halfWidth: 5 },
  '248166211': { name: 'Silver', west: true, host: 'guard', halfWidth: 6 },
  '248166208': { name: 'Bobst', west: false, host: 'bobst', halfWidth: 8 },
  '155075464': { name: 'Kimmel', west: false, host: 'iddesk', halfWidth: 9 },
};
export const campusName = (b: Building) => fronts[b.id]?.name;
export const facesWest = (b: Building) => fronts[b.id]?.west;
const campus = buildings.filter(campusName);

/** Cover the doorway and its flanks, but only on the sidewalk facing the park. */
export function campusEntranceAt(x: number, z: number) {
  for (const b of campus) {
    const front = fronts[b.id];
    const dx = b.door[0] - x, dz = b.door[1] - z;
    const depth = front.west ? dx : dz;
    const along = front.west ? dz : dx;
    if (depth >= 0 && depth <= 4.5 && Math.abs(along) <= front.halfWidth) return front;
  }
}

export function nearbyCampus(x: number, z: number) {
  let closest: Building | undefined;
  let distance = 32;
  for (const b of campus) {
    const d = Math.hypot(b.door[0] - x, b.door[1] - z);
    if (d < distance) { closest = b; distance = d; }
  }
  return closest;
}
