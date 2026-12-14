import type { Poly } from './geometry';

// Washington Square North, keyed by the existing OSM ways. Several house
// fronts share a single university building and a single collision polygon.
export const TWO_FIFTH = '248166292';
export const THE_ROW = '248166273';
export const WING_HEIGHT = 13.5;
export const HOUSE_BRICK = [0xa44c38, 0xb35d42, 0x9c4336, 0xb25a43, 0x974738, 0xab513b, 0xb45c43];
export const WING_BRICK = 0x985041;
const northHouses = [
  THE_ROW, '248166213', '248166217', '248166252', '248166216', '248166214', '248166215',
  '248166238', '248166274', '248166290', '248166242', '248166243', '248166282', '248166245', '248166248',
];

/** Count the three-bay houses along a south-facing edge, east to west. */
export function houseCount(id: string, length: number) {
  if (id === THE_ROW) return length > 60 ? 7 : 0;
  if (northHouses.includes(id) && length >= 7) return Math.round(length / 9);
  return 0;
}

export function northBrick(id: string, house = 0) {
  const index = northHouses.indexOf(id);
  return index < 0 ? undefined : HOUSE_BRICK[(index + house) % HOUSE_BRICK.length];
}

/** The low red wing shares a footprint with the pale H-shaped tower.
 * Join the two ends of its central spine behind the park-facing wing. */
export function twoFifthUpper(ring: Poly) {
  return ring.filter(([, z]) => z < 20);
}
