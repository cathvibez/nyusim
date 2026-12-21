import { fountainBasin } from './mapData';

// Radial section in meters, before each renderer projects the map's oval.
// The coping is the high point. Four curved seats descend to the pool.
const radius = fountainBasin.rx;
export const waterLevel = 0.14;
export const poolRadius = radius - 2.93;
export const steps = [
  { outer: radius, inner: radius - 0.92, top: 1.22 },
  { outer: radius - 0.92, inner: radius - 1.59, top: 0.92 },
  { outer: radius - 1.59, inner: radius - 2.26, top: 0.63 },
  { outer: radius - 2.26, inner: poolRadius, top: 0.35 },
];
export const pierRadius = radius - 0.57;
const spoutRadius = pierRadius - 0.74;
export const spoutHeight = 1.15;
export const splashRadius = radius * 0.35;
export const piers = Array.from({ length: 8 }, (_, i) => {
  const angle = i * Math.PI / 4;
  return { angle, x: Math.cos(angle), z: Math.sin(angle) };
});

// The lower jets arc inward from the piers. Only the upright fan springs
// from the low central disc. The arc height is above the start-to-end chord.
export const streams = piers.map(({ x, z }) => ({
  x, z, central: false, from: spoutRadius, to: splashRadius, start: spoutHeight, arc: 2.56, end: 0.98,
}));
export const plume = piers.map(({ x, z }, i) => ({
  x, z, central: true, from: 0.33, to: i % 2 ? 2.82 : 1.12, start: 0.44, arc: i % 2 ? 5.68 : 8.32, end: 0.42,
}));
