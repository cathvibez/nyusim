import { roads } from './mapData';
import type { Pt } from './geometry';

type Line = (a: Pt, b: Pt, width: number, color: number) => void;

/** Street furniture painted into the ground, so neither view needs per-frame
 * objects or extra collision bodies. All dimensions are in map metres. */
export function paving(line: Line, cover: (p: Pt) => void, sidewalk: boolean) {
  for (const road of roads) {
    if (road.w < 6 || road.kind === 'pedestrian') continue;
    for (let i = 1; i < road.line.length; i++) {
      const [x, z] = road.line[i - 1], [ex, ez] = road.line[i];
      const len = Math.hypot(ex - x, ez - z);
      if (len < 4) continue;
      const dx = (ex - x) / len, dz = (ez - z) / len;
      const at = (s: number, offset: number): Pt => [x + dx * s - dz * offset, z + dz * s + dx * offset];
      const edge = road.w / 2;
      for (const sign of [-1, 1]) {
        if (sidewalk) {
          const near = sign * (edge + 0.36), far = sign * (edge + 3.4);
          line(at(0, far), at(len, far), 0.12, 0xc9bead);
          for (let j = 0; j < len; j += 2.7) line(at(j, near), at(j, far), 0.1, 0xc5bdaf);
          continue;
        }
        if (len < 18) continue;
        const curb = (edge - 0.2) * sign;
        line(at(6, curb), at(len - 6, curb), 0.29, 0x514f59);
        for (let j = sign > 0 ? 9 : 15; j < len - 7; j += 32) {
          const center = (edge - 0.54) * sign;
          line(at(j, center), at(j + 1, center), 0.58, 0x383944);
          for (let bar = 0; bar <= 5; bar++) {
            const s = j + bar * 0.2;
            line(at(s, center - 0.3), at(s, center + 0.3), 0.08, 0x89868a);
          }
        }
      }
      if (!sidewalk) for (let j = 13; j < len - 7; j += 37) cover(at(j, 1.5));
    }
  }
}

// The smaller handball courts share a service line and two side boxes.
export function handball(line: Line) {
  for (const [x, z, width, length] of [[104, 252, 10.8, 20], [94, 267.8, 9.7, 6.3]]) {
    const at = (a: number, b: number): Pt => [x + a + b * 0.07, z + b - a * 0.07];
    for (const a of [0, width]) line(at(a, 0), at(a, length), 0.15, 0xf6e7bd);
    for (const b of [0, length * 0.5, length * 0.65, length]) line(at(0, b), at(width, b), 0.15, 0xf6e7bd);
    for (const a of [1, width - 1]) line(at(a, length * 0.5), at(a, length * 0.65), 0.15, 0xf6e7bd);
  }
}
