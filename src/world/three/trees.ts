import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Pt } from '../geometry';
import { trees } from '../mapData';
import { hash } from '../mapRenderer';

const foliage = [0xa0ae63, 0x7d9b5c, 0x749056, 0x91a763, 0xe6b56a, 0xdba558, 0x8aa165];

// Both detail levels grow from the same branch tips. Leave daylight between
// the lower boughs so the main fork reads against the park from the south.
interface Cluster {
  x: number;
  y: number;
  z: number;
  radius: number;
  layers?: number;
  gold?: boolean;
}

type Limb = Cluster & { fork: number };
type Bough = Limb | (Cluster & { parent: Limb });

const left: Limb = { x: -2.61, y: 5.32, z: 0.48, radius: 2.14, fork: 2.38, layers: 3 };
const right: Limb = { x: 2.67, y: 5.43, z: 0.31, radius: 2.1, fork: 2.14, layers: 3 };
const boughs: Bough[] = [
  left, right,
  { x: 2.04, y: 5.75, z: -1.05, radius: 1.72, parent: right, gold: true },
  { x: -1.91, y: 7.35, z: -0.89, radius: 2.39, fork: 4.35 },
  { x: 1.83, y: 7.46, z: 0.55, radius: 2.28, fork: 4.14 },
  { x: -1.44, y: 7.64, z: 1.55, radius: 1.97, fork: 4.73 },
  { x: 0.64, y: 8.38, z: -0.74, radius: 2.83, fork: 5.62 },
  { x: -0.33, y: 9.14, z: 0.18, radius: 2.79, fork: 6.1, layers: 3 },
  { x: -1.96, y: 5.69, z: -0.85, radius: 1.82, parent: left, gold: true },
  { x: 1.86, y: 5.6, z: 1.62, radius: 1.46, parent: right },
  { x: 0.36, y: 8.07, z: 1.65, radius: 1.44, fork: 5.21, gold: true },
];

function limbJoint({ x, y, z, fork }: Limb) {
  return new THREE.Vector3(x * 0.62, fork + (y - 0.63 - fork) * 0.35, z * 0.58);
}

function trunkGeometry(distant: boolean) {
  const wood: THREE.BufferGeometry[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  function branch(start: THREE.Vector3, end: THREE.Vector3, bottom: number, top: number, sides: number) {
    const axis = end.clone().sub(start);
    const g = new THREE.CylinderGeometry(top, bottom, axis.length(), sides, 1, true);
    const center = start.clone().lerp(end, 0.5);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, axis.normalize()));
    g.translate(center.x, center.y, center.z);
    const tint = new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3);
    for (let i = 0; i < tint.count; i++) {
      const grain = 0.96 + 0.35 * Math.cos(i % (sides + 1) * 4);
      const value = grain * (1 - 0.55 * THREE.MathUtils.smoothstep(g.attributes.position.getY(i), 1, 6));
      tint.setXYZ(i, value, value, value);
    }
    g.setAttribute('color', tint);
    wood.push(g);
  }
  const base = new THREE.Vector3(0, -0.06, 0);
  const fork = new THREE.Vector3(0.08, 2.5, 0.05);
  const bend = new THREE.Vector3(-0.14, 5.17, 0);
  if (distant) {
    branch(base, fork, 0.47, 0.31, 5);
  } else {
    // Flare every third vertex at the ground into a buttress root. The
    // ribs taper continuously into the trunk, with no seams at the foot.
    const rings = [
      { y: fork.y, radius: 0.32, flare: 0 },
      { y: 0.96, radius: 0.37, flare: 0.04 },
      { y: 0.25, radius: 0.41, flare: 0.18 },
      { y: base.y, radius: 0.47, flare: 0.64 },
    ];
    const sides = 18;
    const trunk = new THREE.CylinderGeometry(1, 1, 1, sides, rings.length - 1, true);
    const { position } = trunk.attributes;
    const tint = new THREE.BufferAttribute(new Float32Array(position.count * 3), 3);
    for (let i = 0; i < position.count; i++) {
      const column = i % (sides + 1), row = Math.floor(i / (sides + 1));
      const root = column % 3 === 0 ? 1 + 0.25 * Math.cos(column * Math.PI / 9) : 0;
      const { y, radius, flare } = rings[row];
      const r = radius + flare * root;
      const grain = (0.82 + 0.44 * root + 0.16 * Math.cos(column * 2)) * (1 - row * 0.09);
      position.setXYZ(i, r * position.getX(i) + fork.x * y / fork.y, y, r * position.getZ(i) + fork.z * y / fork.y);
      tint.setXYZ(i, grain, grain, grain);
    }
    trunk.setAttribute('color', tint);
    trunk.computeVertexNormals();
    wood.push(trunk);
  }
  branch(fork, bend, 0.32, 0.23, distant ? 4 : 8);
  branch(bend, new THREE.Vector3(0.13, 8.48, 0), 0.24, 0.09, distant ? 4 : 7);
  for (const bough of boughs) {
    const { x, y, z } = bough;
    const tip = new THREE.Vector3(x, y - 0.63, z);
    // The smaller sprays on each side share a limb with the outer cluster.
    if ('parent' in bough) {
      if (!distant) branch(limbJoint(bough.parent), tip, 0.14, 0.03, 4);
      continue;
    }
    const h = bough.fork;
    const start = new THREE.Vector3(h < 3 ? 0.07 : -0.06, h, 0);
    if (distant) {
      branch(start, tip, 0.21, 0.055, 3);
      continue;
    }
    const elbow = limbJoint(bough);
    branch(start, elbow, h < 3 ? 0.24 : 0.19, 0.14, 5);
    branch(elbow, tip, 0.15, 0.045, 4);
    branch(elbow, new THREE.Vector3(x * 0.47, y - 0.56, z + 0.44), 0.11, 0.035, 4);
  }
  return mergeGeometries(wood);
}

/** A shared cutout for a spray of overlapping maple leaves. Use broad lobes
 * for the silhouette and reserve the fine texture for the sunlit surfaces. */
function leafTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.translate(128, 128);
  let seed = 37;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const profile = [0.835, 0.934, 0.939, 0.931, 0.994, 1, 0.961, 0.93, 0.95, 0.914];
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const size = 113 + 13 * random();
    profile.forEach((r, j) => {
      const a = (i + (j + random() * 0.46) / profile.length) * Math.PI * 2 / 16;
      ctx.lineTo(Math.cos(a) * size * r, Math.sin(a) * size * r);
    });
  }
  ctx.closePath();
  ctx.fillStyle = '#dbdece';
  ctx.fill();
  ctx.strokeStyle = '#fffad6';
  ctx.lineWidth = 4.2;
  ctx.stroke();
  ctx.clip();
  // Layer small flecks at several scales once, off the per-frame path.
  for (let i = 0; i < 3100; i++) {
    const size = i < 160 ? 13 : i < 910 ? 5.3 : 2.15;
    ctx.fillStyle = random() < 0.55 ? '#fffdea96' : '#45341a30';
    ctx.beginPath();
    ctx.ellipse(random() * 256 - 128, random() * 256 - 128, size, size * 0.65, random() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

function crownGeometry(distant: boolean) {
  const sprays: THREE.BufferGeometry[] = [];
  boughs.forEach(({ x, y, z, radius, layers = 2, gold }, i) => {
    for (let j = 0; j < layers; j++) {
      const phase = i * 2.4 + j * 1.45;
      const width = radius * (j === 0 ? 0.83 : j === 1 ? 1 : 0.92);
      const droop = width * (radius > 2.5 ? 0.84 : 1);
      // Only the visible top of a cluster needs a second ring of vertices.
      const g = j > 0 || (distant && radius < 2.1)
        ? new THREE.CircleGeometry(1, distant ? 8 : 11).rotateX(-Math.PI / 2)
        : new THREE.SphereGeometry(1, distant ? 6 : 10, 2, 0, Math.PI * 2, 0, Math.PI / 2);
      const shade = (1.09 + (y - 5) * 0.17 + 0.29 * Math.cos(phase)) * 0.43 ** j;
      const warmth = gold && j === 0 ? 1.64 : 1;
      const { position, normal, uv } = g.attributes;
      const tint = new THREE.BufferAttribute(new Float32Array(position.count * 3), 3);
      const n = new THREE.Vector3();
      for (let k = 0; k < position.count; k++) {
        const u = position.getX(k), v = position.getZ(k), r2 = u * u + v * v;
        const ripple = Math.sin(phase + 4 * Math.atan2(v, u));
        position.setXYZ(k, u * width, -droop * r2 * (0.46 + 0.07 * ripple), v * width);
        n.set(u * 1.12, 1, v * 1.12).normalize();
        normal.setXYZ(k, n.x, n.y, n.z);
        uv.setXY(k, 0.5 + u / 2, 0.5 + v / 2);
        const edge = r2 * (j === 0 ? 1.18 : 0.44) * (0.78 + u * 0.73);
        tint.setXYZ(k, warmth * shade + edge, shade * 0.98 + edge * 0.71, shade + edge * 0.44);
      }
      g.setAttribute('color', tint);
      g.rotateY(phase).scale(1, 1, 0.92).rotateZ(0.12 * Math.cos(phase)).rotateX(0.12 * Math.sin(phase));
      sprays.push(g.translate(x + 0.29 * Math.cos(phase), y - j * 0.5, z + 0.24 * Math.sin(phase)));
    }
  });
  return mergeGeometries(sprays);
}

/** Keep foreground foliage below the sightline. Fade the adjustment at the
 * sides of the path and just behind the walker, where there's no overlap. */
function clearance(dx: number, dz: number, height: number, sightHeight: number) {
  const clear = THREE.MathUtils.smoothstep(Math.max(Math.abs(dx), 1.5 - dz), 2.5, 6.5);
  const limit = THREE.MathUtils.clamp(sightHeight / height, 0.12, 1);
  return THREE.MathUtils.lerp(limit, 1, clear);
}

export function addTrees(scene: THREE.Scene, npcHomes: readonly Pt[], camera: THREE.Camera) {
  const bark = new THREE.MeshLambertMaterial({ color: 0x714931, vertexColors: true });
  const leaves = new THREE.MeshLambertMaterial({
    map: leafTexture(), alphaTest: 0.42, shadowSide: THREE.FrontSide, vertexColors: true,
  });
  // Continue the street trees up Fifth beyond the playable map.
  const sites = [...trees];
  for (const z of [-12, -28, -43, -70, -86, -105, -118, -144]) {
    const x = 365.9 + z * 0.063;
    sites.push([x - 6.9, z], [x + 7, z - 3]);
  }
  // One pair of instanced draws per detail level. Populate them from the
  // camera frustum plus a margin for trees casting shadows into the frame.
  function batch(distant: boolean) {
    const wood = new THREE.InstancedMesh(trunkGeometry(distant), bark, sites.length);
    const crowns = new THREE.InstancedMesh(crownGeometry(distant), leaves, sites.length);
    wood.castShadow = wood.receiveShadow = crowns.castShadow = crowns.receiveShadow = true;
    wood.frustumCulled = crowns.frustumCulled = false;
    scene.add(wood, crowns);
    return { wood, crowns };
  }
  const near = batch(false), far = batch(true);
  const grove = sites.map(([x, z]) => {
    const kind = hash(`kind:${z}:${x}`), seed = hash(`${x},${z}`);
    const maple = seed > 0.5 ? 0xe09954 : 0xd88a4b;
    const color = new THREE.Color(kind >= 0.88 ? maple : foliage[Math.floor(kind * foliage.length / 0.88)]);
    const nearby = npcHomes.filter(([nx, nz]) => z >= nz - 5 && z < nz + 36 && Math.abs(x - nx) < 32);
    // Face either side of the fork toward the camera with a little rotation.
    const yaw = (seed > 0.5 ? Math.PI : 0) + (seed % 0.5 - 0.25) * 1.96;
    return {
      x, z, color, yaw, nearby, height: 8 + (seed * 7 % 1) * 3, radius: 3.03 + seed * 0.76,
      range: 65 + seed * 12, distant: false,
    };
  });

  const frustum = new THREE.Frustum(), bounds = new THREE.Sphere(new THREE.Vector3(), 19);
  const matrix = new THREE.Matrix4(), size = new THREE.Vector3();
  return (playerX: number, playerZ: number) => {
    const eye = camera.position;
    const slope = eye.y / Math.max(1, eye.z - playerZ);
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    near.wood.count = far.wood.count = 0;
    for (const tree of grove) {
      const { x, z, height, radius, yaw, nearby } = tree;
      bounds.center.set(x, 5, z);
      if (!frustum.intersectsSphere(bounds)) continue;
      // Stagger transitions between neighboring trees and avoid toggling
      // repeatedly when the player stands near a detail boundary.
      const range = tree.range + (tree.distant ? -3 : 3);
      tree.distant = eye.distanceToSquared(bounds.center) > range * range;
      const { wood, crowns } = tree.distant ? far : near;
      const index = wood.count++;
      crowns.setColorAt(index, tree.color);
      let scale = clearance(x - playerX, z - playerZ, height, (z - playerZ) * slope * 0.85);
      // The camera can look past one side of a tree to an off-center NPC.
      // Sample their sightline at trunk depth so it stays clear during travel.
      for (const [nx, nz] of nearby) {
        if (eye.z <= z) continue;
        const t = Math.max(z - nz, 0) / Math.max(eye.z - nz, 1);
        const dx = x - nx - t * (eye.x - nx);
        scale = Math.min(scale, clearance(dx, z - nz, height, t * eye.y * 0.86));
      }
      const width = radius / 3.6 * Math.sqrt(scale);
      size.set(width, height / 9.5 * scale, width);
      matrix.makeRotationY(yaw).scale(size).setPosition(x, 0, z);
      wood.setMatrixAt(index, matrix);
      crowns.setMatrixAt(index, matrix);
    }
    for (const { wood, crowns } of [near, far]) {
      crowns.count = wood.count;
      if (!wood.count) continue;
      wood.instanceMatrix.needsUpdate = crowns.instanceMatrix.needsUpdate = true;
      crowns.instanceColor!.needsUpdate = true;
    }
  };
}
