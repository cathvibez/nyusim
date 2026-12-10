// Small 2D geometry helpers + a spatial grid for polygon collision. Units: meters.

export type Pt = [number, number];
export type Poly = Pt[];

export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export function boundsOf(poly: Poly): Bounds {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of poly) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  return { minX, minY, maxX, maxY };
}

export function centroid(poly: Poly): Pt {
  let x = 0, y = 0;
  for (const p of poly) { x += p[0]; y += p[1]; }
  return [x / poly.length, y / poly.length];
}

export function pointInPoly(x: number, y: number, poly: Poly): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Closest point on segment ab to p. */
export function closestOnSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): Pt {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 ? ((px - ax) * dx + (py - ay) * dy) / len2 : 0;
  t = Math.max(0, Math.min(1, t));
  return [ax + dx * t, ay + dy * t];
}

export function closestOnPoly(px: number, py: number, poly: Poly): Pt {
  let best: Pt = poly[0];
  let bd = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const c = closestOnSegment(px, py, a[0], a[1], b[0], b[1]);
    const d = (c[0] - px) ** 2 + (c[1] - py) ** 2;
    if (d < bd) { bd = d; best = c; }
  }
  return best;
}

export function distToPoly(px: number, py: number, poly: Poly): number {
  if (pointInPoly(px, py, poly)) return 0;
  const c = closestOnPoly(px, py, poly);
  return Math.hypot(c[0] - px, c[1] - py);
}

export function circleHitsPoly(x: number, y: number, r: number, poly: Poly): boolean {
  if (pointInPoly(x, y, poly)) return true;
  const c = closestOnPoly(x, y, poly);
  return (c[0] - x) ** 2 + (c[1] - y) ** 2 < r * r;
}

export function polyArea(poly: Poly): number {
  let s = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    s += a[0] * b[1] - b[0] * a[1];
  }
  return s / 2;
}

/** Uniform grid bucketing polygons by their bounding boxes for fast collision lookups. */
export class PolyGrid {
  private cells = new Map<number, number[]>();
  readonly polys: { poly: Poly; b: Bounds }[] = [];
  constructor(private cell = 10) {}

  add(poly: Poly) {
    const b = boundsOf(poly);
    const idx = this.polys.push({ poly, b }) - 1;
    for (let cx = Math.floor(b.minX / this.cell); cx <= Math.floor(b.maxX / this.cell); cx++)
      for (let cy = Math.floor(b.minY / this.cell); cy <= Math.floor(b.maxY / this.cell); cy++) {
        const k = cx * 100003 + cy;
        let arr = this.cells.get(k);
        if (!arr) this.cells.set(k, (arr = []));
        arr.push(idx);
      }
  }

  hitsCircle(x: number, y: number, r: number): boolean {
    const seen = new Set<number>();
    for (let cx = Math.floor((x - r) / this.cell); cx <= Math.floor((x + r) / this.cell); cx++)
      for (let cy = Math.floor((y - r) / this.cell); cy <= Math.floor((y + r) / this.cell); cy++) {
        const arr = this.cells.get(cx * 100003 + cy);
        if (!arr) continue;
        for (const i of arr) {
          if (seen.has(i)) continue;
          seen.add(i);
          const { poly, b } = this.polys[i];
          if (x + r < b.minX || x - r > b.maxX || y + r < b.minY || y - r > b.maxY) continue;
          if (circleHitsPoly(x, y, r, poly)) return true;
        }
      }
    return false;
  }
}
