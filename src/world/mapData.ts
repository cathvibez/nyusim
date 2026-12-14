import raw from '../data/wsp-map.json';
import { Poly, Pt, PolyGrid, boundsOf, Bounds, centroid, closestOnPoly, polyArea } from './geometry';

export interface Building {
  id: string;
  name: string;
  kind: string;
  h: number;
  poly: Poly;
  b: Bounds;
  /** Door: point on the footprint edge facing the park (meters). */
  door: Pt;
  isNYU: boolean;
}
export interface Area { id: string; kind: string; name: string; poly: Poly }
export interface Line { id: string; w: number; kind: string; name?: string; line: Poly }

interface RawMap {
  meta: { width: number; height: number; rotationDeg: number; attribution: string };
  buildings: { id: string; name: string; kind: string; h: number; poly: Poly }[];
  roads: Line[];
  paths: Line[];
  areas: Area[];
  trees: Pt[];
  benches: Pt[];
  lamps: Pt[];
  tables: Pt[];
  pois: { name: string; kind: string; p: Pt }[];
}

const data = raw as unknown as RawMap;

export const MAP_W = data.meta.width;
export const MAP_H = data.meta.height;
export const ATTRIBUTION = data.meta.attribution;

export const park = data.areas.find((a) => a.kind === 'park')!;
export const parkBounds = boundsOf(park.poly);
export const parkCenter: Pt = [(parkBounds.minX + parkBounds.maxX) / 2, (parkBounds.minY + parkBounds.maxY) / 2];

/** Midpoint of the longest-ish wall facing the park: reads as a front door, unlike a corner. */
function doorPoint(poly: Poly): Pt {
  let best: Pt = closestOnPoly(parkCenter[0], parkCenter[1], poly);
  let bestScore = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 5) continue;
    const mid: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const score = Math.hypot(mid[0] - parkCenter[0], mid[1] - parkCenter[1]) - len * 0.3;
    if (score < bestScore) { bestScore = score; best = mid; }
  }
  return best;
}

const NYU_HINT = /NYU|University|Kimmel|Bobst|Silver|Weinstein|Lipton|Tisch|Kaufman|Furman|Wilf|Waverly|Brown Building|Pless|Goddard|Heyman|Kevorkian|Juan Carlos|Global Center|Academic Resource|Rufus|Creedon|Farkas|Bram|Loewe|Maison|Abu Dhabi/;

export const buildings: Building[] = data.buildings
  .filter((b) => Math.abs(polyArea(b.poly)) > 4)
  .map((b) => ({
    ...b,
    b: boundsOf(b.poly),
    door: doorPoint(b.poly),
    isNYU: b.kind === 'university' || b.kind === 'dormitory' || NYU_HINT.test(b.name),
  }));

export const roads = data.roads;
export const paths = data.paths;
export const areas = data.areas;
export const trees = data.trees;
export const benches = data.benches;
export const lamps = data.lamps;
export const tables = data.tables;
export const pois = data.pois;

export function findBuilding(name: string): Building {
  const b = buildings.find((x) => x.name === name);
  if (!b) throw new Error(`building not found: ${name}`);
  return b;
}

/** The arch is walkable: only its two piers collide. */
export function archPiers(b: Building): Poly[] {
  const { minX, minY, maxX, maxY } = b.b;
  const pier = (maxX - minX) * 0.27;
  return [
    [[minX, minY], [minX + pier, minY], [minX + pier, maxY], [minX, maxY]],
    [[maxX - pier, minY], [maxX, minY], [maxX, maxY], [maxX - pier, maxY]],
  ];
}

export const collision = new PolyGrid(8);
for (const b of buildings) {
  if (b.kind === 'arch') archPiers(b).forEach((p) => collision.add(p));
  else collision.add(b.poly);
}

/** Chess ring in the SW corner of the park (real picnic-table nodes from OSM). */
export const chessTables: Pt[] = tables.filter(([x, y]) => x < parkCenter[0] && y > parkCenter[1]);
export const fountain: Pt = (() => {
  const w = areas.find((a) => a.kind === 'water');
  return w ? centroid(w.poly) : parkCenter;
})();
export const arch = buildings.find((b) => b.kind === 'arch')!;

// Keep the same playable shoreline in both views. The classic 94 × 71 sprite
// includes the spray above its basin, so only its lower ellipse is solid.
const water = boundsOf(areas.find((a) => a.kind === 'water')!.poly);
export const fountainArt = { width: water.maxX - water.minX + 3, bottom: water.maxY + 1.5 };
const rx = fountainArt.width * 0.94 / 2;
const rz = fountainArt.width * (71 / 94) * 0.78 / 2;
export const fountainBasin = { x: fountain[0], z: fountainArt.bottom - rz - 0.3, rx, rz };
collision.add(Array.from({ length: 20 }, (_, i) => {
  const a = i * Math.PI / 10;
  return [fountainBasin.x + Math.cos(a) * rx, fountainBasin.z + Math.sin(a) * rz];
}));
