// A pair of carved figures on the Fifth Avenue face. All parts use the Arch's
// marble shader and are merged into the same draw as the piers.
import * as THREE from 'three';

type Point = [number, number, number];
type Stone = (geometry: THREE.BufferGeometry, color: number) => void;

export function carveFigure(add: Stone, x: number, front: number, side: number) {
  const ivory = 0xf7f0e4, marble = 0xeee5d8, fold = 0xd8cabc, recess = 0xb4a397, dark = 0x91817a;
  const at = ([u, y, z]: Point) => new THREE.Vector3(x + side * u, y, front + z);
  const oval = (p: Point, w: number, h: number, depth: number, tint: number, roll = 0) => {
    const c = at(p);
    add(new THREE.SphereGeometry(1, 8, 6).scale(w, h, depth).rotateZ(side * roll).translate(c.x, c.y, c.z), tint);
  };
  const taper = (a: Point, b: Point, bottom: number, top: number, tint: number, depth = 1) => {
    const start = at(a), end = at(b);
    const axis = end.clone().sub(start);
    const center = start.lerp(end, 0.5);
    const g = new THREE.CylinderGeometry(top, bottom, axis.length(), 8).scale(1, 1, depth);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.normalize()));
    add(g.translate(center.x, center.y, center.z), tint);
  };

  // A fan of folded fabric fills the space behind the coat tails.
  for (let i = -3; i <= 3; i++) {
    const hem = 4.29 + 0.13 * Math.abs(i) + 0.16 * (i % 2);
    taper([i * 0.42, hem, 0.5], [i * 0.18, 7.86, 0.62], 0.35, 0.19, i % 2 ? fold : recess, 0.72);
  }
  for (const s of [-1, 1]) {
    const foot = s === 1 ? 0.47 : -0.38;
    const knee: Point = [s * 0.31, 5.27, s === 1 ? 1.17 : 1.29];
    taper([foot, 4.2, 1.04], knee, 0.155, 0.22, marble);
    taper(knee, [s * 0.25, 6.41, 1], 0.22, 0.33, ivory);
    oval([foot + 0.05 * s, 4.15, 1.18], 0.24, 0.15, 0.36, fold);
    taper([foot, 4.89, 1.14], [foot, 5.04, 1.14], 0.24, 0.25, recess);
    taper([s * 0.79, 5.12, 0.94], [s * 0.28, 6.5, 0.91], 0.265, 0.24, marble, 0.68);
  }
  taper([0, 6.18, 0.93], [0, 7.85, 0.84], 0.48, 0.74, marble, 0.7);
  taper([0, 6.27, 0.94], [0, 6.5, 0.94], 0.56, 0.54, recess, 0.83);
  // Turned-down lapels, a high collar and a diagonal sash.
  for (const s of [-1, 1]) {
    taper([s * 0.05, 7.02, 1.39], [s * 0.42, 7.98, 1.19], 0.045, 0.18, ivory, 0.7);
    oval([s * 0.65, 7.77, 0.93], 0.33, 0.19, 0.36, ivory, -s * 0.28);
  }
  taper([-0.57, 6.4, 1.32], [0.54, 7.8, 1.34], 0.15, 0.17, fold, 0.5);
  taper([0, 7.74, 0.88], [0, 8.34, 0.95], 0.33, 0.19, recess);
  oval([0, 7.94, 1.23], 0.29, 0.17, 0.16, ivory);

  // One hand rests on the sword hilt. Its companion cradles a scroll.
  for (const s of [-1, 1]) {
    const bent = s === -1;
    const elbow: Point = [s * 0.88, 6.93, 1.07];
    const hand: Point = bent ? [0.09, side > 0 ? 7.35 : 6.75, 1.64] : [s * 1.02, 6.12, 1.38];
    taper([s * 0.62, 7.75, 0.94], elbow, 0.26, 0.2, marble);
    taper(elbow, hand, 0.24, 0.17, ivory);
    oval(hand, 0.18, 0.2, 0.17, marble);
  }
  if (side === 1) {
    taper([0.7, 4.12, 1.37], [1.07, 6.42, 1.38], 0.045, 0.085, ivory);
    taper([0.73, 6.01, 1.4], [1.31, 5.95, 1.4], 0.064, 0.064, recess);
  } else {
    taper([-0.52, 6.9, 1.59], [0.4, 6.52, 1.59], 0.115, 0.115, ivory);
  }

  // Profile, powdered hair, brow and chin catch light at close range.
  oval([0, 8.65, 0.83], 0.48, 0.55, 0.41, fold);
  oval([-0.06, 8.54, 1.06], 0.36, 0.47, 0.34, marble, -0.11);
  oval([-0.1, 8.19, 1.21], 0.21, 0.13, 0.13, marble);
  for (const s of [-1, 1]) {
    for (let j = 0; j < 3; j++) oval([s * 0.36, 8.48 + j * 0.19, 0.97], 0.15, 0.17, 0.21, ivory);
    oval([s * 0.135 - 0.09, 8.59, 1.36], 0.085, 0.046, 0.045, dark);
    oval([s * 0.135 - 0.09, 8.68, 1.33], 0.122, 0.055, 0.09, ivory, s * 0.12);
  }
  oval([-0.03, 8.98, 1.08], 0.39, 0.18, 0.29, ivory, 0.12);
  oval([-0.115, 8.49, 1.41], 0.071, 0.14, 0.095, ivory);
}
