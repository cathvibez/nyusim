import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Pt } from '../geometry';
import { trees } from '../mapData';
import { hash } from '../mapRenderer';

const foliage = [0xb2c971, 0x84b96b, 0x72a86a, 0xa1bf60, 0xffcc69, 0xfabb59, 0x91bb77];

// Both detail levels grow from the same branch tips. Leave daylight between
// the lower boughs so the main fork reads against the park from the south.
interface Cluster {
  x: number;
  y: number;
  z: number;
  radius: number;
  gold?: boolean;
}

type Limb = Cluster & { fork: number };
type Bough = Limb | (Cluster & { parent: Limb });

const left: Limb = { x: -2.78, y: 5.28, z: 0.44, radius: 1.98, fork: 2.38 };
const right: Limb = { x: 2.54, y: 5.96, z: 0.3, radius: 1.96, fork: 2.14 };
const boughs: Bough[] = [
  left, right,
  { x: 2.14, y: 5.82, z: -1.32, radius: 1.84, parent: right, gold: true },
  { x: -2.08, y: 5.76, z: -1.24, radius: 1.86, parent: left, gold: true },
  { x: 1.86, y: 5.68, z: 1.62, radius: 1.72, parent: right },
  { x: -1.78, y: 5.72, z: 1.58, radius: 1.74, parent: left },
  { x: -2.04, y: 7.08, z: -0.78, radius: 2.24, fork: 4.35 },
  { x: 2.02, y: 7.12, z: 0.52, radius: 2.22, fork: 4.14 },
  { x: -1.42, y: 7.22, z: 1.44, radius: 1.98, fork: 4.73 },
  { x: 0.88, y: 7.75, z: -0.94, radius: 2.32, fork: 5.32 },
  { x: 0.28, y: 7.38, z: 1.48, radius: 1.94, fork: 4.98, gold: true },
  { x: -0.53, y: 8.58, z: 0.08, radius: 2.38, fork: 5.85 },
];

function limbJoint({ x, y, z, fork }: Limb) {
  return new THREE.Vector3(x * 0.55, fork + (y - 0.63 - fork) * 0.48, z * 0.58);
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

// Four sprays share one atlas. Paint in pixel-sized steps, from the shaded
// lower leaves up to the small patches of sunlight on each tuft.
function leafTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  let seed = 53;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const tones = ['#414868', '#626780', '#828591', '#a5a699', '#c9c7a3', '#e9e4ac', '#fff9cd'];

  function leaf(x: number, y: number, size: number, tone: number) {
    ctx.fillStyle = tones[THREE.MathUtils.clamp(tone, 0, tones.length - 1)];
    const lean = random() < 0.5 ? -1 : 1;
    for (let row = -size; row <= size; row++) {
      const w = size - Math.abs(row);
      ctx.fillRect(Math.round(x - w + lean * row * 0.6), Math.round(y + row), w * 2 + 1, 1);
    }
  }

  for (let tile = 0; tile < 4; tile++) {
    ctx.setTransform(1, 0, 0, 1, 64 + tile % 2 * 128, 64 + Math.floor(tile / 2) * 128);
    const tufts = Array.from({ length: 48 }, (_, i) => {
      const a = i * 2.4;
      const r = Math.sqrt(i / 48) * (39 + random() * 8);
      return { x: r * Math.cos(a), y: r * Math.sin(a), size: 11 + random() * 5 };
    });
    for (const { x, y, size } of tufts.sort((a, b) => b.y - a.y)) {
      const light = 3.5 - y / 31 - x / 48 + random() * 1.9 - 0.95;
      const leaves = Array.from({ length: 65 }, () => {
        const a = random() * Math.PI * 2, r = Math.sqrt(random()) * size;
        return { dx: Math.cos(a) * r, dy: Math.sin(a) * r };
      });
      leaf(x, y, 11, Math.floor(light - 1));
      for (const { dx, dy } of leaves.sort((a, b) => b.dy - a.dy)) {
        const tone = Math.floor(light - dy / 6 - dx / 12 + random() * 1.6 - 0.8);
        leaf(x + dx, y + dy, 2 + Math.floor(random() * 3), tone);
      }
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.NearestFilter;
  return map;
}

function crownGeometry(distant: boolean) {
  // The camera always faces north. Curve each spray over its branch tip
  // so the layers have real depth and cast shadows across one another.
  const pieces = boughs.map(({ x, y, z, radius, gold }, i) => {
    const segments = distant ? 2 : 4;
    const g = new THREE.PlaneGeometry(2, 2, segments, segments);
    const { position, normal, uv } = g.attributes;
    const colors = new THREE.BufferAttribute(new Float32Array(position.count * 3), 3);
    const tile = i % 4;
    // The back boughs fan out to catch overhead sun and fill the shadow.
    const tilt = z < 0 ? 0.92 : 0.32;
    const n = new THREE.Vector3();
    for (let k = 0; k < position.count; k++) {
      const u = position.getX(k), v = position.getY(k);
      const depth = 0.68 - 0.39 * (u * u + v * v);
      position.setXYZ(k, x + u * radius * 1.18, y + v * radius * 0.86, z + radius * (depth - v * tilt));
      n.set(u * 0.6 + x * 0.12, v * 0.65 + 0.45, 1).normalize();
      normal.setXYZ(k, n.x, n.y, n.z);
      uv.setXY(k, (tile % 2 + uv.getX(k)) / 2, (Math.floor(tile / 2) + uv.getY(k)) / 2);
      const light = 1.03 + (y - 6) * 0.16 + v * 0.34;
      colors.setXYZ(k, light * (gold ? 1.22 : 1), light, light * (gold ? 0.84 : 1.15));
    }
    g.setAttribute('color', colors);
    return g;
  });
  return mergeGeometries(pieces);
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
    map: leafTexture(), alphaTest: 0.45, side: THREE.DoubleSide, vertexColors: true,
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
  // A single instanced draw for windblown leaves. Each tree has a fixed
  // phase so crossing the edge of the camera never restarts its animation.
  const fallen = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(1).scale(0.21, 0.045, 0.115),
    new THREE.MeshLambertMaterial(), sites.length,
  );
  fallen.frustumCulled = false;
  const spin = new THREE.Euler();
  const amber = new THREE.Color(0xffad44), honey = new THREE.Color(0xffd273);
  scene.add(fallen);
  const grove = sites.map(([x, z]) => {
    const kind = hash(`kind:${z}:${x}`), seed = hash(`${x},${z}`);
    const maple = seed > 0.5 ? 0xffa655 : 0xf68949;
    // A little more gold around the park edge gives the grove the autumn rhythm
    // of the concept art without turning the playable plaza orange.
    const color = new THREE.Color(kind >= 0.76 ? maple : foliage[Math.floor(kind * foliage.length / 0.76)]);
    const nearby = npcHomes.filter(([nx, nz]) => z >= nz - 5 && z < nz + 36 && Math.abs(x - nx) < 32);
    // Face either side of the fork toward the camera with a little rotation.
    const yaw = (seed - 0.5) * 1.15;
    return {
      x, z, color, yaw, nearby, seed, height: 8 + (seed * 7 % 1) * 3, radius: (kind < 0.58 ? 2.8 : kind < 0.76 ? 3.4 : 2.95) + seed * 0.68,
      range: 65 + seed * 12, distant: false,
    };
  });

  const frustum = new THREE.Frustum(), bounds = new THREE.Sphere(new THREE.Vector3(), 19);
  const matrix = new THREE.Matrix4(), size = new THREE.Vector3();
  return (playerX: number, playerZ: number, exterior: boolean | 'window' = false, seconds = 0) => {
    const eye = camera.position;
    const viewX = Math.sin(camera.rotation.y), viewZ = Math.cos(camera.rotation.y);
    const dx = eye.x - playerX, dz = eye.z - playerZ;
    const distance = Math.max(1, Math.hypot(dx, dz));
    const slope = eye.y / Math.max(1, eye.z - playerZ);
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    near.wood.count = far.wood.count = fallen.count = 0;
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
      // Keep the trunk and crown in proportion when clearing a sightline.
      if (exterior) {
        const center = Math.abs((x - eye.x) * viewZ - (z - eye.z) * viewX);
        const door = Math.abs((x - playerX) * dz - (z - playerZ) * dx) / distance;
        const cross = Math.min(door, center);
        scale = THREE.MathUtils.lerp(exterior === 'window' ? 0.49 : 0.32, 1, THREE.MathUtils.smoothstep(cross, 6, 23));
      }
      const width = radius / 3.6 * scale ** 0.86;
      size.set(width, height / 9.5 * scale, width);
      matrix.makeRotationY(yaw + (exterior ? camera.rotation.y : 0)).scale(size).setPosition(x, 0, z);
      wood.setMatrixAt(index, matrix);
      crowns.setMatrixAt(index, matrix);
      if (!seconds || tree.distant || scale < 0.52) continue;
      const { seed } = tree;
      const t = (seconds + seed * 71) % (13 + seed * 12);
      if (t > 6) continue;
      const flutter = t * 3.8 + seed * 14;
      const y = height * scale * 0.76 * (1 - t / 6) + 0.1 * Math.sin(flutter);
      const east = (seed - 0.5) * 4 + t * 0.53 + Math.cos(flutter) * 0.47;
      const south = 0.7 + t * 0.28 + Math.sin(t * 1.8) * 0.64;
      const shrink = 1 - THREE.MathUtils.smoothstep(t, 5.45, 6);
      spin.set(0.44 + Math.cos(flutter), t * 2.6, Math.sin(flutter) * 0.77);
      matrix.makeRotationFromEuler(spin).scale(size.setScalar(shrink)).setPosition(x + east, y + 0.16, z + south);
      fallen.setMatrixAt(fallen.count, matrix);
      fallen.setColorAt(fallen.count++, seed > 0.5 ? amber : honey);
    }
    fallen.visible = fallen.count > 0;
    if (fallen.visible) fallen.instanceMatrix.needsUpdate = fallen.instanceColor!.needsUpdate = true;
    for (const { wood, crowns } of [near, far]) {
      crowns.count = wood.count;
      if (!wood.count) continue;
      wood.instanceMatrix.needsUpdate = crowns.instanceMatrix.needsUpdate = true;
      crowns.instanceColor!.needsUpdate = true;
    }
  };
}
