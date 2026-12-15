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
  gold?: boolean;
}

type Limb = Cluster & { fork: number };
type Bough = Limb | (Cluster & { parent: Limb });

const left: Limb = { x: -2.62, y: 5.42, z: 0.44, radius: 1.98, fork: 2.38 };
const right: Limb = { x: 2.66, y: 5.5, z: 0.3, radius: 1.96, fork: 2.14 };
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
  { x: -0.22, y: 8.32, z: 0.08, radius: 2.38, fork: 5.85 },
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

/** Painterly cluster of crisp overlapping maple/oak leaves. Deep leaf shadows
 * sit beneath brighter sunlit leaves, with individual lobed leaves radiating
 * around the edge so canopy silhouettes read as lush foliage, never smooth blobs. */
function leafTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.translate(128, 128);
  let seed = 53;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;

  const drawLeaf = (cx: number, cy: number, angle: number, len: number, wid: number, fill: string, rim: string, vein?: string) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    // Soft underside drop shadow so overlapping leaves separate smoothly.
    ctx.fillStyle = 'rgba(34, 40, 24, 0.22)';
    ctx.beginPath();
    ctx.ellipse(len * 0.42, 2.5, len * 0.46, wid * 0.54, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    // Broad 3-lobed maple / London plane silhouette.
    ctx.moveTo(-len * 0.18, 0);
    ctx.quadraticCurveTo(len * 0.02, -wid * 0.76, len * 0.32, -wid * 0.94);
    ctx.quadraticCurveTo(len * 0.46, -wid * 0.5, len * 0.62, -wid * 0.62);
    ctx.quadraticCurveTo(len * 0.84, -wid * 0.34, len, 0);
    ctx.quadraticCurveTo(len * 0.84, wid * 0.34, len * 0.62, wid * 0.62);
    ctx.quadraticCurveTo(len * 0.46, wid * 0.5, len * 0.32, wid * 0.94);
    ctx.quadraticCurveTo(len * 0.02, wid * 0.76, -len * 0.18, 0);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = rim;
    ctx.lineWidth = 1.1;
    ctx.stroke();
    if (vein) {
      ctx.strokeStyle = vein;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(len * 0.78, 0);
      ctx.moveTo(len * 0.25, 0);
      ctx.lineTo(len * 0.48, -wid * 0.46);
      ctx.moveTo(len * 0.25, 0);
      ctx.lineTo(len * 0.48, wid * 0.46);
      ctx.stroke();
    }
    ctx.restore();
  };

  // Small opaque deep-shadow core so inner canopy puffs never show holes.
  ctx.fillStyle = '#5f6b4d';
  ctx.beginPath();
  ctx.arc(0, 0, 56, 0, Math.PI * 2);
  ctx.fill();

  // Back ring: darker shaded outer leaves establishing deep leafy edges.
  const backLeaves = 18;
  for (let i = 0; i < backLeaves; i++) {
    const a = (i + (random() - 0.5) * 0.4) * Math.PI * 2 / backLeaves;
    const dist = 54 + random() * 18;
    drawLeaf(Math.cos(a) * dist, Math.sin(a) * dist, a + (random() - 0.5) * 0.45,
      50 + random() * 14, 24 + random() * 7, '#899371', 'rgba(82, 92, 64, 0.52)');
  }

  // Mid ring: rich mid-tone overlapping foliage leaves filling out the cluster.
  const midLeaves = 22;
  for (let i = 0; i < midLeaves; i++) {
    const a = (i + 0.5 + (random() - 0.5) * 0.5) * Math.PI * 2 / midLeaves;
    const dist = 28 + random() * 44;
    const tone = i % 2 ? '#b7c291' : '#9eae79';
    drawLeaf(Math.cos(a) * dist, Math.sin(a) * dist, a + (random() - 0.5) * 0.9,
      44 + random() * 14, 21 + random() * 7, tone, 'rgba(98, 108, 78, 0.44)', 'rgba(255,255,235,0.28)');
  }

  // Top sunlit leaves: crisp bright broad leaves catching top-left light.
  const topLeaves = 20;
  for (let i = 0; i < topLeaves; i++) {
    const a = random() * Math.PI * 2;
    const dist = Math.sqrt(random()) * 66;
    const bright = i > 9 ? '#e7edcb' : '#d5dfb9';
    drawLeaf(Math.cos(a) * dist, Math.sin(a) * dist, a + (random() - 0.5) * 1.1,
      36 + random() * 14, 18 + random() * 6, bright, 'rgba(128, 138, 104, 0.4)', 'rgba(255,255,244,0.52)');
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

function crownGeometry(distant: boolean) {
  const pieces: THREE.BufferGeometry[] = [];
  const crownCenter = new THREE.Vector3(0, 6.75, 0);
  const up = new THREE.Vector3(0, 0, 1);
  const tmpPos = new THREE.Vector3();
  const crownN = new THREE.Vector3();
  const localN = new THREE.Vector3();
  const finalN = new THREE.Vector3();
  const q = new THREE.Quaternion();

  // Unified smooth canopy shading so overlapping leafy clusters blend into one
  // lush, billowy sunlit crown with deep shadowed underside and bough separation.
  const shadeVertex = (
    vx: number, vy: number, vz: number,
    lx: number, ly: number, lz: number,
    gold: boolean, clusterTone: number,
  ) => {
    crownN.set((vx - crownCenter.x) / 3.9, (vy - crownCenter.y) / 2.65, (vz - crownCenter.z) / 3.8);
    if (crownN.lengthSq() < 1e-4) crownN.set(0, 1, 0);
    else crownN.normalize();
    localN.set(lx, ly, lz);
    if (localN.lengthSq() < 1e-4) localN.copy(crownN);
    else localN.normalize();
    finalN.copy(crownN).multiplyScalar(0.76).addScaledVector(localN, 0.24).normalize();

    const heightT = THREE.MathUtils.clamp((vy - 4.2) / 5.2, 0, 1);
    const radial = THREE.MathUtils.clamp(
      Math.hypot((vx - crownCenter.x) / 4.0, (vy - crownCenter.y) / 2.8, (vz - crownCenter.z) / 3.9),
      0, 1.25,
    );
    const topLight = THREE.MathUtils.clamp(0.45 + 0.55 * (-0.38 * finalN.x + 0.86 * finalN.y + 0.24 * finalN.z), 0, 1);
    const ao = 0.42 + 0.58 * THREE.MathUtils.smoothstep(radial, 0.22, 0.96);
    const lum = (0.46 + heightT * 0.52 + topLight * 0.48) * ao * clusterTone;
    const warm = 0.08 * topLight * heightT;
    const goldR = gold ? 1.18 : 1;
    const goldG = gold ? 1.05 : 1;
    const goldB = gold ? 0.8 : 1;
    return {
      nx: finalN.x, ny: finalN.y, nz: finalN.z,
      r: (lum + warm * 1.45) * goldR,
      g: (lum + warm * 0.72) * goldG,
      b: (lum - warm * 0.85) * goldB,
    };
  };

  // 1. Tucked deep-shadow interior volume: hidden well inside the outer leaves
  // so no polygon facets ever show on the silhouette, while blocking empty holes.
  boughs.forEach(({ x, y, z, radius, gold }, i) => {
    if (distant && i % 2 === 1) return;
    const g = new THREE.IcosahedronGeometry(1, 0);
    const pos = g.attributes.position;
    const norm = g.attributes.normal;
    const uv = g.attributes.uv;
    const colors = new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3);
    const coreR = radius * 0.58;
    for (let k = 0; k < pos.count; k++) {
      const dx = pos.getX(k), dy = pos.getY(k), dz = pos.getZ(k);
      const vx = x + dx * coreR, vy = y + dy * coreR * 0.78, vz = z + dz * coreR;
      pos.setXYZ(k, vx, vy, vz);
      uv.setXY(k, 0.5 + dx * 0.14, 0.5 + dz * 0.14);
      const s = shadeVertex(vx, vy, vz, dx, dy, dz, !!gold, 0.56);
      norm.setXYZ(k, s.nx, s.ny, s.nz);
      colors.setXYZ(k, s.r, s.g, s.b);
    }
    g.setAttribute('color', colors);
    pieces.push(g);
  });

  // 2. Lush shell of overlapping, gently cupped broad-leaf clusters distributed
  // around every bough's exterior hemisphere (full rounded leafy volume, zero
  // flat pagoda plates and zero faceted clay blobs).
  const addCluster = (
    cx: number, cy: number, cz: number,
    dir: THREE.Vector3, cardRadius: number, rollAngle: number,
    gold: boolean, tone: number,
  ) => {
    const raw = new THREE.CircleGeometry(cardRadius, distant ? 5 : 6);
    const g = raw.index ? raw.toNonIndexed() : raw;
    const pos = g.attributes.position;
    const norm = g.attributes.normal;
    const uv = g.attributes.uv;
    const colors = new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3);

    q.setFromUnitVectors(up, dir);
    q.premultiply(new THREE.Quaternion().setFromAxisAngle(dir, rollAngle));

    for (let k = 0; k < pos.count; k++) {
      const px = pos.getX(k), py = pos.getY(k);
      const r2 = (px * px + py * py) / (cardRadius * cardRadius);
      // Gentle dome curvature so each leafy bunch has soft 3D volume from any angle.
      tmpPos.set(px, py, (1 - r2) * cardRadius * 0.28).applyQuaternion(q);
      const vx = cx + tmpPos.x, vy = cy + tmpPos.y, vz = cz + tmpPos.z;
      pos.setXYZ(k, vx, vy, vz);
      uv.setXY(k, 0.5 + px / (cardRadius * 2), 0.5 + py / (cardRadius * 2));

      const s = shadeVertex(vx, vy, vz, dir.x, dir.y, dir.z, gold, tone * (0.94 + 0.12 * (1 - r2)));
      norm.setXYZ(k, s.nx, s.ny, s.nz);
      colors.setXYZ(k, s.r, s.g, s.b);
    }
    g.setAttribute('color', colors);
    pieces.push(g);
  };

  // Golden-angle exterior cluster offsets around each bough.
  const clusterCount = distant ? 3 : 6;
  boughs.forEach(({ x, y, z, radius, gold }, i) => {
    const boughOut = new THREE.Vector3(x - crownCenter.x, (y - crownCenter.y) * 1.1, z - crownCenter.z);
    if (boughOut.lengthSq() < 0.05) boughOut.set(0, 1, 0);
    else boughOut.normalize();

    for (let c = 0; c < clusterCount; c++) {
      const a = i * 2.13 + c * 2.39996;
      const elev = c === 0 ? 0.55 : -0.18 + (c / clusterCount) * 0.92;
      const horiz = Math.sqrt(Math.max(0.08, 1 - elev * elev));
      const dir = new THREE.Vector3(
        Math.cos(a) * horiz * 0.72 + boughOut.x * 0.65,
        elev * 0.72 + boughOut.y * 0.5 + 0.16,
        Math.sin(a) * horiz * 0.72 + boughOut.z * 0.65,
      ).normalize();

      const dist = radius * (c === 0 ? 0.42 : 0.68 + (c % 2) * 0.14);
      const cx = x + dir.x * dist;
      const cy = y + dir.y * dist * 0.78;
      const cz = z + dir.z * dist;
      const cardR = radius * (distant ? 0.88 : 0.68 + (c % 3) * 0.08);
      // Subtle painterly per-cluster tonal variety so overlapping leafy boughs separate cleanly.
      const tone = 0.9 + 0.22 * Math.sin(i * 4.7 + c * 2.9) * 0.5 + 0.11;

      // Tilt the leaf card slightly upward toward the 23° viewing camera while staying
      // radially varied so clusters never stack into horizontal shelves or vanish edge-on.
      const faceDir = dir.clone().add(new THREE.Vector3(0, 0.28, 0)).normalize();
      addCluster(cx, cy, cz, faceDir, cardR, a * 1.37, !!gold, tone);

      // On near trees, add an angled cross-tuft on outer shoulder clusters so
      // silhouettes stay thickly leafy from every side and foreground angle.
      if (!distant && c > 0 && c <= 3) {
        const cross = new THREE.Vector3(-dir.z * 0.55 + dir.x * 0.7, dir.y * 0.45 + 0.42, dir.x * 0.55 + dir.z * 0.7).normalize();
        addCluster(cx, cy, cz, cross, cardR * 0.86, a * 2.1 + 1.1, !!gold, tone * 0.96);
      }
    }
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
    map: leafTexture(), alphaTest: 0.45, side: THREE.DoubleSide, shadowSide: THREE.FrontSide, vertexColors: true,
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
    // A little more gold around the park edge gives the grove the autumn rhythm
    // of the concept art without turning the playable plaza orange.
    const color = new THREE.Color(kind >= 0.76 ? maple : foliage[Math.floor(kind * foliage.length / 0.76)]);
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
