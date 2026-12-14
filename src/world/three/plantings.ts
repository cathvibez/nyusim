// Low beds and iron chains follow the lawn edges, leaving the walkways open.
import * as THREE from 'three';
import { areas, fountain, trees } from '../mapData';
import { pointInPoly, polyArea, type Pt } from '../geometry';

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
  for (let i = 0; i < 12; i++) {
    const x = random() * 132 - 66, y = 26 + x * x * 0.006 + random() * 47;
    const color = ['#fffce8', '#ffb8ae', '#ef7a76', '#fff6cc'][i % 4];
    for (let j = 0; j < 5; j++) {
      const a = j * Math.PI * 0.4;
      oval(96 + x + 5 * Math.cos(a), y + 5 * Math.sin(a), 4, 3.6, a, color);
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

  function batch(geometry: THREE.BufferGeometry, mat: THREE.Material, transforms: THREE.Matrix4[]) {
    const group = new THREE.InstancedMesh(geometry, mat, transforms.length);
    transforms.forEach((m, i) => group.setMatrixAt(i, m));
    group.castShadow = group.receiveShadow = true;
    scene.add(group);
  }

  const iron = new THREE.MeshLambertMaterial({ color: 0x302d36 });
  const profile = [[0.2, 0], [0.1, 0.25], [0.1, 1.12], [0.18, 1.25], [0, 1.42]];
  batch(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 4), iron, posts);
  const sag = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0, 1.12, 0), new THREE.Vector3(POST_SPACING / 2, 0.06, 0), new THREE.Vector3(POST_SPACING, 1.12, 0),
  );
  batch(new THREE.TubeGeometry(sag, 6, 0.05, 3), iron, spans);
  batch(new THREE.PlaneGeometry().translate(0, 0.5, 0), new THREE.MeshLambertMaterial({
    map: flowerTexture(random), alphaTest: 0.48, side: THREE.DoubleSide,
  }), clumps);
}
