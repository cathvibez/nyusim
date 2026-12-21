// Low beds and iron chains follow the lawn edges, leaving the walkways open.
import * as THREE from 'three';
import { areas, fountain, trees } from '../mapData';
import { boundsOf, pointInPoly, polyArea, type Pt } from '../geometry';

const POST_SPACING = 4.8;

/** One cutout per clump. Work up from the dark lower leaves to the lit tips,
 * then scatter small groups of daisies and blush roses over the crown. */
function flowerTexture(random: () => number) {
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 128;
  const g = canvas.getContext('2d')!;
  function oval(x: number, y: number, w: number, h: number, a: number, color: string) {
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(x, y, w, h, a, 0, 2 * Math.PI);
    g.fill();
  }
  oval(96, 78, 79, 44, 0, '#304c28');
  const greens = ['#1f482e', '#305331', '#386132', '#507b37', '#749441', '#96b755'];
  for (let i = 0; i < 380; i++) {
    const a = random() * Math.PI * 2, r = Math.sqrt(random());
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    const shade = Math.floor(1.6 - y * 1.6 + random() * 2.7);
    oval(96 + 84 * x, 69 + 49 * y, 6 + random() * 7, 5, a + random(), greens[shade]);
  }
  for (let i = 0; i < 16; i++) {
    const x = random() * 132 - 66, y = 26 + x * x * 0.006 + random() * 47;
    const color = ['#fffef4', '#ffb1ab', '#ff786d', '#ffe178'][i % 4];
    for (let j = 0; j < 5; j++) {
      const a = j * Math.PI * 0.4;
      oval(96 + x + 6.4 * Math.cos(a), y + 6.4 * Math.sin(a), 5, 4.7, a, color);
    }
    oval(96 + x, y, 3, 3, 0, '#edab33');
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

export function addPlantings(scene: THREE.Scene) {
  let seed = 173;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const clumps: THREE.Matrix4[] = [], posts: THREE.Matrix4[] = [], spans: THREE.Matrix4[] = [];
  const wells: THREE.Matrix4[] = [];
  const part = new THREE.Object3D();
  function plant(x: number, z: number, width: number) {
    part.rotation.set(-0.46, random() * 0.9 - 0.45, 0, 'YXZ');
    part.scale.set(width, width * (0.51 + random() * 0.2), 1);
    part.position.set(x, 0, z);
    part.updateMatrix();
    clumps.push(part.matrix.clone());
  }

  // Tuck a few flowers around the eight small tree wells on the fountain plaza.
  for (const [x, z] of trees) {
    if (Math.hypot(x - fountain[0], z - fountain[1]) > 31) continue;
    wells.push(new THREE.Matrix4().makeTranslation(x, 0, z));
    for (let i = 0; i < 5; i++) {
      const a = i * 2 * Math.PI / 5;
      plant(x + Math.cos(a) * 1.12, z + Math.sin(a) * 1.12, 1.78 + random() * 0.62);
    }
  }

  const lawns = areas.filter(a => a.kind === 'grass' && polyArea(a.poly) > 80);
  for (const lawn of lawns) {
    const p = lawn.poly;
    if (polyArea(p) < 300) continue;
    let next = 1;
    let previous: Pt | undefined;
    for (let i = 0; i < p.length; i++) {
      const [ax, az] = p[i], [bx, bz] = p[(i + 1) % p.length];
      const length = Math.hypot(bx - ax, bz - az);
      if (!length) continue;
      const dx = (bx - ax) / length, dz = (bz - az) / length;
      // The baked rings run clockwise in map coordinates. Offset posts into
      // the grass and skip seams where adjacent lawn polygons meet.
      for (; next < length; next += POST_SPACING) {
        const x = ax + dx * next - dz * 0.85, z = az + dz * next + dx * 0.85;
        if (!pointInPoly(x, z, p) || lawns.some(l => pointInPoly(x + dz * 1.4, z - dx * 1.4, l.poly))) {
          previous = undefined;
          continue;
        }
        posts.push(new THREE.Matrix4().makeTranslation(x, 0, z));
        if (previous) {
          const [px, pz] = previous;
          const span = Math.hypot(px - x, pz - z);
          if (span > 2 && span < 6 && pointInPoly((px + x) / 2, (pz + z) / 2, p)) {
            part.position.set(px, 0, pz);
            part.rotation.set(0, Math.atan2(pz - z, x - px), 0);
            part.scale.set(span / POST_SPACING, 1, 1);
            part.updateMatrix();
            spans.push(part.matrix.clone());
          }
        }
        previous = [x, z];

        const plaza = Math.hypot(x - fountain[0], z - fountain[1]) < 45;
        if (random() > (plaza ? 0.84 : 0.36)) continue;
        for (let j = -1; j <= 1; j++) {
          const inset = 1 + random() * 1.2;
          const sx = x + j * dx * 1.48 - dz * inset, sz = z + j * dz * 1.48 + dx * inset;
          if (pointInPoly(sx, sz, p)) plant(sx, sz, 2 + random() * 1.3);
        }
      }
      next -= length;
    }
  }

  // Fill the low rectangular planting strips between rows of benches.
  // Keep their flowers below the backrests and inside the plot boundaries.
  for (const area of areas) {
    if (area.kind !== 'grass' && area.kind !== 'flowerbed') continue;
    const { minX, minY, maxX, maxY } = boundsOf(area.poly);
    if (area.kind === 'grass' && !(maxY - minY < 5 && maxX - minX > 8)) continue;
    for (let x = minX + 0.74; x < maxX - 0.45; x += 1.08) {
      for (let z = minY + 0.68; z < maxY - 0.5; z += 1.02) {
        const px = x + random() * 0.32, pz = z + random() * 0.23;
        if (pointInPoly(px, pz, area.poly)) plant(px, pz, 1.3 + random() * 0.47);
      }
    }
  }

  function batch(geometry: THREE.BufferGeometry, mat: THREE.Material, transforms: THREE.Matrix4[]) {
    const group = new THREE.InstancedMesh(geometry, mat, transforms.length);
    transforms.forEach((m, i) => group.setMatrixAt(i, m));
    group.castShadow = group.receiveShadow = true;
    scene.add(group);
    return group;
  }

  // A low, bevelled limestone coping on each of the eight planted circles.
  // The lathed profile shares its seam, avoiding overlapping coplanar caps.
  const curb = [[1.87, 0], [1.92, 0.1], [1.92, 0.24], [1.98, 0.27], [1.98, 0.34],
    [1.93, 0.39], [1.66, 0.39], [1.63, 0.33], [1.63, 0.06], [0, 0.06]];
  const lip = new THREE.LatheGeometry(curb.map(([r, y]) => new THREE.Vector2(r, y)), 24);
  const limestone = [0x78605b, 0xb39a83, 0xb39a83, 0xac947e, 0xe4c9a3,
    0xffeac5, 0xf4dbb5, 0x847058, 0x644535, 0x604332].map(tint => new THREE.Color(tint));
  const tint = new THREE.BufferAttribute(new Float32Array(lip.attributes.position.count * 3), 3);
  for (let i = 0; i < tint.count; i++) {
    const color = limestone[i % limestone.length];
    tint.setXYZ(i, color.r, color.g, color.b);
  }
  lip.setAttribute('color', tint);
  batch(lip, new THREE.MeshLambertMaterial({ vertexColors: true }), wells);
  const iron = new THREE.MeshLambertMaterial({ color: 0x302d36 });
  const profile = [[0.2, 0], [0.1, 0.25], [0.1, 1.12], [0.18, 1.25], [0, 1.42]];
  batch(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 4), iron, posts);
  const sag = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0, 1.12, 0), new THREE.Vector3(POST_SPACING / 2, 0.06, 0), new THREE.Vector3(POST_SPACING, 1.12, 0),
  );
  batch(new THREE.TubeGeometry(sag, 6, 0.05, 3), iron, spans);
  const flowers = batch(new THREE.PlaneGeometry().translate(0, 0.5, 0), new THREE.MeshLambertMaterial({
    map: flowerTexture(random), color: new THREE.Color(1.28, 1.19, 1.08), alphaTest: 0.48, side: THREE.DoubleSide,
  }), clumps);
  const varieties = [0xffffff, 0xffe39c, 0xffd8d0, 0xe1f2d6].map(c => new THREE.Color(c));
  clumps.forEach((_, i) => flowers.setColorAt(i, varieties[Math.floor(random() * varieties.length)]));
}
