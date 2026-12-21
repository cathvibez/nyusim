import { shopRow, marquee } from '../village';
import { storefront, cinemaFront } from './street';
import * as THREE from 'three';
import { campusName, facesWest } from '../campusArt';
import { campusRoof, entrance, goddardWall, kimmel, nameplate } from './campus';
import { elevation } from '../squareArt';
import { COLORS } from '../../config';
import { centroid, closestOnPoly, pointInPoly } from '../geometry';
import { buildings, MAP_H, MAP_W, type Building } from '../mapData';
import { houseCount, TWO_FIFTH, twoFifthUpper, WING_HEIGHT } from '../northSide';
import { facadeTexture, Masonry } from './masonry';
import { oneFifth, parkWing, townhouses, twoFifth, villageBlock } from './fifthAvenue';
import { perimeterRoof, perimeterWall } from './perimeter';
import { buildingColor, hash, shortName, visualHeight } from '../mapRenderer';

type Point = [number, number, number];

function buildingGeometry(b: Building, fullHeight: number) {
  const mesh = new Masonry();
  const ring = b.poly;
  const wing = b.id === TWO_FIFTH;
  const height = wing ? WING_HEIGHT : fullHeight;
  const base = buildingColor(b);
  const dark = new THREE.Color(base).multiplyScalar(0.62).getHex();
  const stone = b.isNYU ? 0xf6dbb3 : 0xe0bd9a;
  const floors = Math.max(1, Math.round(height / 3.6));
  const story = height / floors;
  const campus = campusName(b);
  if (b.id === marquee) {
    mesh.volume(ring, 0, 5, 0x352d38, 0x725653, cinemaFront);
    return mesh.geometry();
  }
  if (campus) entrance(mesh, b);
  if (campus && !facesWest(b)) campusRoof(mesh, b, height);
  if (campus === 'Kimmel') {
    kimmel(mesh, b, height);
    return mesh.geometry();
  }
  mesh.volume(ring, 0, height, base, 0x91827a, wall => {
    const { length, panel, index, at } = wall;
    const [x, , z] = at(length / 2, 0, 0);
    const row = wall.dx < -0.98 ? shopRow(b, z, length) : undefined;
    if (row) storefront(wall, row, height);
    const hasDoor = !row && Math.hypot(x - b.door[0], z - b.door[1]) < 0.01;
    const houses = wall.dx < -0.98 && z > b.b.maxY - 1 ? houseCount(b.id, length) : 0;
    if (wing && z > b.b.maxY - 1 && length > 5) return parkWing(wall, height);
    if (houses) return townhouses(wall, height, houses, base);
    if (campus === 'Goddard Hall') return goddardWall(wall, height, b);
    if (perimeterWall(wall, b, height, hasDoor && !campus)) return;
    // The base and cornice shade the brickwork. A recessed course under each
    // row of windows gives the taller façades a readable floor rhythm.
    panel(0, length, height - 1.03, height - 0.62, dark, 0.02);
    for (let floor = 1; floor < floors; floor++) {
      const y = floor * story;
      panel(0, length, y, y + 0.14, dark, 0.02);
    }
    panel(0, length, 0, 0.45, 0x826e64, 0.04);
    panel(0, length, height - 0.62, height - 0.51, stone, 0.1);
    panel(0, length, height - 0.51, height - 0.28, 0x785652, 0.04);
    panel(0, length, height - 0.28, height + 0.12, stone, 0.25);
    panel(0, length, height + 0.12, height, stone, 0.25, -0.35);

    const bays = Math.floor(length / (b.kind === 'church' ? 4.6 : 3.1));
    for (let col = 0; col < bays; col++) {
      const mid = length * (col + 0.5) / bays;
      const left = mid - 0.73, right = mid + 0.73;
      const aboveDoor = hasDoor && Math.abs(mid - length / 2) < 2.8;
      for (let floor = aboveDoor || row ? 1 : 0; floor < floors; floor++) {
        const y = floor * story + story * 0.2, top = y + story * 0.55;
        const lit = hash(`${floor}-${col}-${index}-${b.id}`);
        const tile = lit < 0.35 ? 1 : lit < 0.72 ? 2 : 3;
        panel(left, right, y, top, 0xffffff, 0.045, 0.045, tile);
        panel(left - 0.12, right + 0.12, top - 0.03, top + 0.15, stone, 0.13);
        panel(left - 0.09, right + 0.09, y - 0.1, y + 0.04, stone, 0.13);
      }
    }
    if (hasDoor) {
      const mid = length / 2;
      panel(mid - 1.35, mid + 1.35, 0, 2.8, 0x383444, 0.09);
      for (const s of [mid - 1.16, mid + 0.1]) panel(s, s + 1.06, 0.24, 2.4, 0x58748a, 0.13);
      const awning = b.isNYU ? COLORS.violet : 0x38705a;
      panel(mid - 2, mid + 2, 2.55, 2.9, awning, 1.25);
      panel(mid - 2, mid + 2, 2.9, 3.22, awning, 1.25, 0);
    }
  });

  if (wing) {
    twoFifth(mesh, twoFifthUpper(ring), height, fullHeight);
    mesh.box(318, 346, fullHeight, fullHeight + 1.15, 3, 11, 0xd9ceb7);
    mesh.box(328, 336, fullHeight + 1.15, fullHeight + 2.2, 4, 10, 0xac9e8e);
  }
  if (wing || perimeterRoof(mesh, b, height)) return mesh.geometry();

  // A few rooftop water tanks break up the Village skyline.
  const [cx, cz] = centroid(ring);
  const [edgeX, edgeZ] = closestOnPoly(cx, cz, ring);
  if (!b.isNYU && b.kind !== 'church' && height > 8 && hash(b.id + 'roof') > 0.45 &&
      pointInPoly(cx, cz, ring) && Math.hypot(edgeX - cx, edgeZ - cz) > 1.8) {
    waterTower(mesh, cx, cz, height, 1.5);
  }

  return mesh.geometry();
}

function campusSign(b: Building) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  const name = shortName(b.name);
  const font = '600 42px "Fredoka Variable", sans-serif';
  ctx.font = font;
  canvas.width = Math.ceil(ctx.measureText(name).width) + 48;
  canvas.height = 64;
  ctx.fillStyle = '#57068c';
  ctx.beginPath();
  ctx.roundRect(0, 0, canvas.width, canvas.height, 16);
  ctx.fill();
  ctx.fillStyle = 'white';
  ctx.font = font;
  ctx.textBaseline = 'middle';
  ctx.fillText(name, 24, 33);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthWrite: false }));
  sign.scale.set(canvas.width / 40, canvas.height / 40, 1);
  return sign;
}

/** Staved cedar tank on an open iron stand. Reuse the building batch so
 * even the hoops and roof cap can be drawn without extra materials. */
function waterTower(mesh: Masonry, x: number, z: number, height: number, radius: number) {
  const point = (n: number, r: number, h: number): Point =>
    [x + Math.cos(n * Math.PI / 6) * r * radius, height + h * radius, z + Math.sin(n * Math.PI / 6) * r * radius];
  const wood = [0x875038, 0x985a39, 0xad7448, 0x8b573c];
  const iron = 0x433d49;
  for (const sign of [-1, 1]) for (const end of [-1, 1]) {
    const a = x + radius * sign * 0.62, b = z + radius * end * 0.62;
    mesh.box(a - 0.1, a + 0.1, height, height + radius, b - 0.1, b + 0.1, iron);
  }
  for (let i = 0; i < 12; i++) {
    const band = (r: number, y: number, h: number, color: number) =>
      mesh.face(color, point(i, r, y), point(i, r, y + h), point(i + 1, r, y + h), point(i + 1, r, y));
    band(1, 0.95, 2.05, wood[i % 4]);
    for (const y of [0.95, 1.45, 2.29, 2.94]) band(1.025, y, 0.078, iron);
    mesh.face(0x505362, point(i, 1.14, 3), [x, height + 3.76 * radius, z], point(i + 1, 1.14, 3));
  }
}

/** Scenery beyond the playable edge. Leave a corridor for Fifth Avenue
 * between the lower Village blocks instead of closing the street with towers. */
function skyline(scene: THREE.Scene, material: THREE.Material) {
  const mesh = new Masonry();
  oneFifth(mesh, 391, -26);

  // The park-side views look out beyond the south and east limits of the map.
  // Continue the cross streets into lower Village blocks behind the campus.
  for (let i = 0; i < 10; i++) {
    villageBlock(mesh, MAP_W + 19 + i % 3, 14 + i * 29, 24, 12 + hash('east' + i) * 18);
    villageBlock(mesh, 298 + i * 26, MAP_H + 51 + i % 4, 25, 10 + hash('south' + i) * 21);
  }
  mesh.box(MAP_W, MAP_W + 110, -1, -0.1, -30, MAP_H + 110, 0x817878);
  mesh.box(260, MAP_W, -1, -0.1, MAP_H, MAP_H + 110, 0x817878);

  for (let i = -5; i < Math.ceil(MAP_W / 22) + 5; i++) {
    const x = i * 22;
    if (x + 22 <= 308 || x >= 418) {
      // Keep the first cross street and the mouths of MacDougal and University open.
      if (x <= 206 && x + 22 >= 205 || x <= 513 && x + 22 >= 512) continue;
      const z = -22 - hash('setback' + i) * 13;
      const h = 13 + hash('loft' + i) * 14;
      villageBlock(mesh, x, z, 22, h);
      if (i % 3 === 1 || i === 12) waterTower(mesh, x + (i === 12 ? 18 : 8), z - 8, h, 2.05);
    }
  }
  for (const z of [-66, -96, -136, -166, -206]) {
    const center = 366 + z * 0.063;
    for (const offset of [-59, -34, 10, 35]) {
      villageBlock(mesh, center + offset, z, 25, 15 + hash(`apt${offset},${z}`) * 15);
    }
  }

  // Continue the angle and width of the baked avenue and its dashed stripe.
  const road = (left: number, right: number, near: number, far: number, h: number, color: number) => {
    const x = (z: number) => 365.9 + z * 0.063;
    mesh.face(color, [x(near) + left, h, near], [x(near) + right, h, near],
      [x(far) + right, h, far], [x(far) + left, h, far]);
  };
  road(-MAP_W, MAP_W, 0, -260, -0.1, 0xd6cdbc);
  for (const z of [-51, -124, -194]) road(-200, 200, z, z - 10, -0.08, 0x666572);
  for (const x of [205.5, 512.6]) {
    mesh.face(0x646674, [x - 5, -0.05, 0], [x + 5, -0.05, 0], [x + 5, -0.05, -160], [x - 5, -0.05, -160]);
  }
  road(-5.38, 5.38, 0, -260, -0.06, 0xbab4ab);
  road(-5, 5, 0, -260, -0.05, 0x646674);
  for (let z = -1; z > -240; z -= 6) road(-0.12, 0.12, z, z - 3, 0, 0xf6ce70);
  scene.add(new THREE.Mesh(mesh.geometry(), material));
}

export async function addBuildings(scene: THREE.Scene, checkpoint: () => Promise<void>) {
  const material = new THREE.MeshLambertMaterial({
    vertexColors: true, map: facadeTexture(false), emissiveMap: facadeTexture(true),
    emissive: 0xffffff, emissiveIntensity: 0,
  });
  skyline(scene, material);
  const blocks: {
    mesh: THREE.Mesh;
    height: number;
    sign: ReturnType<typeof campusSign> | undefined;
    bounds: Building['b'];
    east: boolean;
  }[] = [];
  for (const b of buildings) {
    if (b.kind === 'arch') continue;
    await checkpoint();
    const campus = campusName(b);
    const panel = elevation(b.id);
    const highRise = panel === 'lipton' || panel === 'west' || b.id === TWO_FIFTH;
    const height = b.id === marquee ? 5 : campus || panel === 'judson' || panel === 'pless' ? b.h
      : highRise ? Math.max(visualHeight(b.h), b.h * 0.67) : visualHeight(b.h);
    const mesh = new THREE.Mesh(buildingGeometry(b, height), material);
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
    if (campus) mesh.add(nameplate(b));
    const sign = !campus && b.name && b.isNYU && b.h > 6 ? campusSign(b) : undefined;
    if (sign) {
      const [x, z] = centroid(b.poly);
      const [dx, dz] = b.door;
      const inset = Math.min(1, 7 / Math.hypot(x - dx, z - dz));
      sign.position.set(dx + (x - dx) * inset, height + 1.7, dz + (z - dz) * inset);
      scene.add(sign);
    }
    blocks.push({ mesh, height, sign, bounds: b.b, east: !!campus && facesWest(b) });
  }

  return (x: number, z: number, nightGlow = 0, exterior = false) => {
    material.emissiveIntensity = 1.45 * nightGlow;
    for (const { mesh, height, bounds, sign, east } of blocks) {
      // The camera looks north. Cut away roofs on the player's sightline, easing
      // over the outer few meters so the effect works at any travel speed.
      const side = Math.max(bounds.minX - x, x - bounds.maxX);
      const beyond = bounds.minY - z - height * 1.55;
      const westSide = east ? THREE.MathUtils.smoothstep(bounds.minX - x, -1, 0.25) : 0;
      const clear = exterior ? 1 : THREE.MathUtils.smoothstep(Math.max(side + 4.6 + 1.4 * westSide, beyond, z - bounds.maxY + 5), 2, 6);
      mesh.scale.y = THREE.MathUtils.lerp(0.6 / height, 1, clear);
      if (sign) {
        sign.position.y = height * mesh.scale.y + 1.7;
        const distance = Math.hypot(sign.position.x - x, sign.position.z - z);
        sign.material.opacity = 1 - THREE.MathUtils.smoothstep(distance, 35, 65);
        sign.visible = !exterior && sign.material.opacity > 0;
      }
    }
  };
}
