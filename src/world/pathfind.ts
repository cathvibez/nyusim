// Grid A* for auto-walk (tap an NPC, or "Walk there" on the map). Coordinates are meters.
import type { Pt } from './geometry';

const CELL = 0.5; // m
const MAX_EXPANDED = 400_000;

/** Path from a to b (excluding a), smoothed to straight segments, or null if unreachable. */
export function findPath(a: Pt, b: Pt, free: (x: number, y: number) => boolean, mapW: number, mapH: number): Pt[] | null {
  const gw = Math.ceil(mapW / CELL), gh = Math.ceil(mapH / CELL);
  const cache = new Uint8Array(gw * gh); // 0 unknown, 1 free, 2 blocked
  const ok = (cx: number, cy: number) => {
    if (cx < 0 || cy < 0 || cx >= gw || cy >= gh) return false;
    const i = cy * gw + cx;
    if (!cache[i]) cache[i] = free((cx + 0.5) * CELL, (cy + 0.5) * CELL) ? 1 : 2;
    return cache[i] === 1;
  };
  const sx = Math.floor(a[0] / CELL), sy = Math.floor(a[1] / CELL);
  const tx = Math.floor(b[0] / CELL), ty = Math.floor(b[1] / CELL);
  if (tx < 0 || ty < 0 || tx >= gw || ty >= gh) return null;
  // judge the goal's cell by the goal point itself: the cell's center can clip something the goal clears
  cache[ty * gw + tx] = free(b[0], b[1]) ? 1 : 2;
  if (!ok(tx, ty)) return null;
  const start = sy * gw + sx, goal = ty * gw + tx;
  if (start === goal) return [b];

  const g = new Float32Array(gw * gh).fill(Infinity);
  const from = new Int32Array(gw * gh).fill(-1);
  const closed = new Uint8Array(gw * gh);
  const h = (i: number) => {
    const dx = Math.abs((i % gw) - tx), dy = Math.abs(Math.floor(i / gw) - ty);
    return Math.max(dx, dy) + 0.414 * Math.min(dx, dy);
  };
  // binary heap of [f, index]
  const heapF: number[] = [], heapI: number[] = [];
  const push = (f: number, i: number) => {
    let k = heapF.length;
    heapF.push(f); heapI.push(i);
    while (k > 0) {
      const p = (k - 1) >> 1;
      if (heapF[p] <= heapF[k]) break;
      [heapF[p], heapF[k]] = [heapF[k], heapF[p]];
      [heapI[p], heapI[k]] = [heapI[k], heapI[p]];
      k = p;
    }
  };
  const pop = () => {
    const top = heapI[0];
    const lf = heapF.pop()!, li = heapI.pop()!;
    if (heapF.length) {
      heapF[0] = lf; heapI[0] = li;
      let k = 0;
      for (;;) {
        const l = 2 * k + 1, r = l + 1;
        let m = k;
        if (l < heapF.length && heapF[l] < heapF[m]) m = l;
        if (r < heapF.length && heapF[r] < heapF[m]) m = r;
        if (m === k) break;
        [heapF[m], heapF[k]] = [heapF[k], heapF[m]];
        [heapI[m], heapI[k]] = [heapI[k], heapI[m]];
        k = m;
      }
    }
    return top;
  };

  g[start] = 0;
  push(h(start), start);
  let expanded = 0;
  while (heapF.length) {
    const cur = pop();
    if (closed[cur]) continue;
    if (cur === goal) break;
    closed[cur] = 1;
    if (++expanded > MAX_EXPANDED) return null;
    const cx = cur % gw, cy = Math.floor(cur / gw);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = cx + dx, ny = cy + dy;
        if (!ok(nx, ny)) continue;
        if (dx && dy && (!ok(cx + dx, cy) || !ok(cx, cy + dy))) continue; // no corner cutting
        const ni = ny * gw + nx;
        if (closed[ni]) continue;
        const ng = g[cur] + (dx && dy ? 1.414 : 1);
        if (ng < g[ni]) { g[ni] = ng; from[ni] = cur; push(ng + h(ni) * 1.001, ni); }
      }
    }
  }
  if (from[goal] < 0) return null;

  // cell chain -> points
  const cells: Pt[] = [];
  for (let i = goal; i !== start && i >= 0; i = from[i]) cells.push([((i % gw) + 0.5) * CELL, (Math.floor(i / gw) + 0.5) * CELL]);
  cells.reverse();
  cells[cells.length - 1] = b;

  // string-pull: from each point, jump to the farthest one in a clear straight line
  const clear = (p: Pt, q: Pt) => {
    const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const n = Math.ceil(d / (CELL * 0.5));
    for (let k = 1; k < n; k++) {
      const x = p[0] + ((q[0] - p[0]) * k) / n, y = p[1] + ((q[1] - p[1]) * k) / n;
      if (!ok(Math.floor(x / CELL), Math.floor(y / CELL))) return false;
    }
    return true;
  };
  const out: Pt[] = [];
  let from0: Pt = a;
  let i = 0;
  while (i < cells.length) {
    let j = Math.min(cells.length - 1, i + 80);
    while (j > i && !clear(from0, cells[j])) j--;
    out.push(cells[j]);
    from0 = cells[j];
    i = j + 1;
  }
  return out;
}
