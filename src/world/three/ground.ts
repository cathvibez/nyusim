// Bake the ground in meters. Perspective filtering handles the distant
// streets without needing a mesh or a draw call for every strip of paint.
import { cage, paintCourt } from '../village';
import { addCage } from './street';
import { paving, handball } from '../paving';
import type { Pt } from '../geometry';
import * as THREE from 'three';
import { MAP_W, MAP_H, areas, roads, paths, lamps, trees, chessTables, buildings, archPiers, fountainBasin } from '../mapData';
import { boundsOf, type Bounds, type Poly } from '../geometry';
import { hash } from '../mapRenderer';

// The plaza needs finer joints and bevels than the distant streets. Bake a
// small high-resolution inset instead of increasing resolution citywide.
export async function addGround(scene: THREE.Scene, stairs: Bounds, checkpoint: () => Promise<void>) {
  addCage(scene);
  await addSurface(scene, checkpoint, MAP_W / 2, MAP_H / 2, MAP_W, MAP_H, 3072, { stairs });
  await addSurface(scene, checkpoint, fountainBasin.x, fountainBasin.z, 80, 80, 1536, { inset: true });
}

// Cut the stairwell out of the pavement in UV space. The existing baked street
// texture still spans the whole map, without a transparency pass or mask.
function streetGeometry(stairs: Bounds) {
  const corner = (x: number, z: number) => new THREE.Vector2(x / MAP_W, 1 - z / MAP_H);
  const street = new THREE.Shape([corner(0, 0), corner(MAP_W, 0), corner(MAP_W, MAP_H), corner(0, MAP_H)]);
  const { minX, maxX, minY, maxY } = stairs;
  street.holes.push(new THREE.Path([corner(minX, minY), corner(minX, maxY), corner(maxX, maxY), corner(maxX, minY)]));
  return new THREE.ShapeGeometry(street).translate(-0.5, -0.5, 0).scale(MAP_W, MAP_H, 1);
}

async function addSurface(scene: THREE.Scene, checkpoint: () => Promise<void>,
  cx: number, cz: number, width: number, height: number, resolution: number,
  { inset = false, stairs }: { inset?: boolean; stairs?: Bounds }) {
  await checkpoint();
  const canvas = document.createElement('canvas');
  canvas.width = resolution;
  canvas.height = Math.ceil(resolution * height / width);
  const g = canvas.getContext('2d')!;
  g.scale(canvas.width / width, canvas.height / height);
  g.translate(width / 2 - cx, height / 2 - cz);
  let seed = 451;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  g.lineJoin = g.lineCap = 'round';
  g.fillStyle = '#e5dccc';
  g.fillRect(0, 0, MAP_W, MAP_H);

  function trace(points: Poly) {
    g.beginPath();
    for (const [x, z] of points) g.lineTo(x, z);
  }
  function stroke(color: string, width: number) {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.stroke();
  }
  function dot(x: number, z: number, rx: number, rz: number, color: string) {
    g.beginPath();
    g.ellipse(x, z, rx, rz, 0, 0, 2 * Math.PI);
    g.fillStyle = color;
    g.fill();
  }

  const line = (a: Pt, b: Pt, w: number, color: number) => {
    trace([a, b]); stroke('#' + color.toString(16), w);
  };
  const cover = ([x, z]: Pt) => {
    dot(x, z, 0.68, 0.68, '#40414d');
    dot(x, z, 0.53, 0.53, '#827e80');
    dot(x, z, 0.4, 0.4, '#555362');
  };
  if (!inset) paving(line, cover, true);
  for (const r of roads) { trace(r.line); stroke('#bab4ab', r.w + 1); }
  for (const r of roads) { trace(r.line); stroke(r.kind === 'pedestrian' ? '#d5c9b9' : '#646674', r.w); }
  if (!inset) paving(line, cover, false);
  g.lineCap = 'butt';
  for (const r of roads) {
    if (r.kind === 'pedestrian' || r.kind === 'service' || r.w < 10) continue;
    g.setLineDash([3, 3]);
    trace(r.line);
    stroke('#f6ce70', 0.23);
  }
  g.setLineDash([]);
  for (const p of paths) {
    if (p.kind === 'crossing') {
      g.setLineDash([0.65, 0.65]);
      trace(p.line);
      stroke('#f5f1e8', 3.4);
    }
    if (p.kind === 'steps') {
      g.setLineDash([0.28, 0.12]);
      trace(p.line);
      stroke('#c4b6a7', p.w);
    }
  }
  g.setLineDash([]);

  // Sandstone with offset joints, chipped edges and a fine grain.
  const tile = document.createElement('canvas');
  tile.width = tile.height = 384;
  const t = tile.getContext('2d')!;
  t.fillStyle = '#908678';
  t.fillRect(0, 0, 384, 384);
  const tones = ['#d4c9b8', '#d8cebe', '#cdc3b8', '#e0d2bc', '#d4c6b6', '#c9b9aa'];
  for (let y = 0; y < 384; y += 32) {
    for (let x = (y % 64 ? -24 : 0); x < 384; x += 48) {
      t.fillStyle = '#f5ead5';
      t.fillRect(x + 1, y + 1, 47, 31);
      t.fillStyle = tones[Math.floor(rand() * tones.length)];
      t.fillRect(x + 2, y + 2, 46, 30);
      t.fillStyle = '#80695055';
      t.fillRect(x + 2, y + 31, 46, 1);
    }
  }
  for (let i = 0; i < 24000; i++) {
    t.fillStyle = i % 3 ? '#75605518' : '#fff6eb3d';
    t.fillRect(rand() * 384, rand() * 384, rand() * 4, 1 + rand());
  }
  const pattern = g.createPattern(tile, 'repeat')!;
  pattern.setTransform(new DOMMatrix().scale(1 / 28));
  const colors: Record<string, string> = {
    park: '#efdfc5', grass: '#93a551', shrub: '#6ca35a', flowerbed: '#82b761',
    playground: '#e5ab80', dogrun: '#d6b489', pitch: '#80ae91', sand: '#edcd8e',
  };
  for (const a of areas) {
    await checkpoint();
    if (a.kind === 'water') continue;
    const { minX, minY, maxX, maxY } = boundsOf(a.poly);
    if (maxX < cx - width / 2 || minX > cx + width / 2 || maxY < cz - height / 2 || minY > cz + height / 2) continue;
    g.save();
    trace(a.poly);
    g.closePath();
    stroke('#fff1d5', 0.86);
    stroke(a.kind === 'grass' ? '#78a557' : '#c9b99f', 0.46);
    g.fillStyle = colors[a.kind] ?? colors.grass;
    g.fill();
    g.clip();
    if (a.id === '370073472') {
      g.translate(cage.x, cage.z);
      g.rotate(cage.angle);
      paintCourt(g);
    }
    if (a.kind === 'park') {
      g.fillStyle = pattern;
      g.fillRect(minX, minY, maxX - minX, maxY - minY);
      g.save();
      const { x, z, rx, rz } = fountainBasin;
      g.translate(x, z);
      g.scale(1, rz / rx);
      // Stagger individual stones in concentric courses around the pool.
      for (let row = 0; row < 13; row++) {
        const r = rx - 0.5 + row * 1.12, n = Math.floor(3.75 * r);
        for (let i = 0; i < n; i++) {
          const start = (i + row * 0.5) * 2 * Math.PI / n, end = start + 2 * Math.PI / n;
          g.beginPath();
          g.arc(0, 0, r, start, end);
          g.arc(0, 0, r + 1.12, end, start, true);
          g.closePath();
          g.fillStyle = row === 12 || row === 2 ? '#bca893' : tones[Math.floor(rand() * tones.length)];
          g.fill();
          stroke('#fbebd3', 0.14);
          stroke('#8d7c70', 0.056);
        }
      }
      const shade = g.createRadialGradient(0, 0, rx - 0.6, 0, 0, rx + 1.3);
      shade.addColorStop(0, '#302435a6');
      shade.addColorStop(1, '#30243500');
      g.fillStyle = shade;
      g.fillRect(-17, -17, 34, 34);
      g.restore();
    } else if (a.kind === 'grass' || a.kind === 'flowerbed') {
      stroke('#58422e29', 2.2);
      stroke('#52402747', 0.7);
      let seed = hash(a.id);
      const random = () => seed = (seed * 9301 + 0.49297) % 1;
      const n = Math.min(5000, (maxX - minX) * (maxY - minY) * 3);
      for (let i = 0; i < n; i++) {
        const x = minX + random() * (maxX - minX), z = minY + random() * (maxY - minY);
        dot(x, z, 0.13 + random() * 0.3, 0.14, random() > 0.5 ? '#cbe47d' : '#78ad58');
        if (a.kind === 'flowerbed' || random() < 0.08) {
          dot(x, z, 0.15, 0.15, random() < 0.5 ? '#fff4bc' : '#ffc562');
        }
      }
    }
    g.restore();
  }

  if (!inset) handball(line);
  for (const b of buildings) {
    for (const poly of b.kind === 'arch' ? archPiers(b) : [b.poly]) {
      trace(poly);
      g.closePath();
      stroke('#301e3221', 2.8);
      stroke('#301e3233', 0.82);
    }
  }
  if (stairs) {
    const { minX, maxX, minY, maxY } = stairs;
    trace([[minX, maxY + 0.3], [minX, minY], [maxX, minY], [maxX, maxY + 0.3]]);
    stroke('#301e3221', 1.8);
    stroke('#301e3233', 1.3);
  }
  await checkpoint();
  // Contact shadows and scattered leaves around the roots.
  for (const [x, z] of trees) {
    if (Math.abs(x - cx) > width / 2 + 4 || Math.abs(z - cz) > height / 2 + 4) continue;
    const shade = g.createRadialGradient(x, z, 0, x, z, 3.4);
    shade.addColorStop(0, '#2f2331ac');
    shade.addColorStop(1, '#2f233100');
    g.fillStyle = shade;
    g.fillRect(x - 3.4, z - 3.4, 6.8, 6.8);
    dot(x, z, 1.15, 0.92, '#41324838');
    for (let i = 0; i < 12; i++) {
      const a = i * 2.4 + x, r = 0.8 + hash(`${z}-${i}`) * 3;
      dot(x + Math.cos(a) * r, z + Math.sin(a) * r, 0.19, 0.12, i % 3 ? '#dfa044' : '#c06c30');
    }
  }
  for (const [x, z] of chessTables) dot(x, z, 1.27, 0.66, '#45323938');
  for (const [x, z] of lamps) dot(x, z, 0.5, 0.5, '#47324a44');

  if (inset) {
    // Grit on the plaza stone. Keep each fleck at least two texels wide: finer
    // flecks than the texture can hold sparkle as the camera moves.
    const texel = width / resolution;
    for (let i = 0; i < 12000; i++) {
      const x = cx + (rand() - 0.5) * width, z = cz + (rand() - 0.5) * height;
      g.fillStyle = i % 2 ? '#483a3912' : '#fff7cf2e';
      g.fillRect(x, z, texel * (2 + rand() * 1.5), texel * 2);
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const geometry = stairs ? streetGeometry(stairs) : new THREE.PlaneGeometry(width, height);
  const ground = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ map }));
  ground.rotation.x = -Math.PI / 2;
  // Lift the plaza inset clear of the street plane under it. A depth offset alone
  // let the two fight at the shallow angles toward the Arch.
  ground.position.set(cx, inset ? 0.015 : 0, cz);
  ground.receiveShadow = true;
  scene.add(ground);
}
