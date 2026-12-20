import { localize } from '../../ui/language';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { COLORS } from '../../config';
import { Masonry } from './masonry';

const ink = COLORS.outline, steel = 0xa6b2c0, trim = 0xe4e8e6, slate = 0x526178;
const green = 0x235542, gold = 0xffbf29;

/** Backlit signs and touchscreens stay readable in the station's shadows. */
function screen(width: number, height: number, paint: (g: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext('2d')!;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  paint(g);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map });
}

function addKiosks(scene: THREE.Scene, parts: Masonry) {
  // Blue cabinet, deep return tray, recessed LCD and a bank of card and cash slots.
  const x = 11.4;
  parts.box(x - 1.24, x + 1.24, 0, 0.26, 7.45, 8.59, ink);
  parts.box(x - 1.34, x + 1.34, 0.2, 3.52, 7.39, 8.55, ink);
  parts.box(x - 1.29, x + 1.29, 0.26, 3.38, 8.49, 8.6, 0x115296);
  parts.box(x - 1.16, x + 1.16, 0.51, 2.86, 8.58, 8.64, steel);
  parts.box(x - 1.11, x + 0.39, 1.33, 2.74, 8.61, 8.7, ink);
  const lcd = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 1.23), screen(144, 128, g => {
    g.fillStyle = '#187ad5';
    g.fillRect(0, 0, 144, 128);
    g.fillStyle = '#b6eeff';
    g.fillRect(0, 0, 144, 20);
    for (const col of [10, 77]) for (const row of [32, 79]) {
      g.fillStyle = '#053f82';
      g.fillRect(col, row + 4, 57, 34);
      g.fillStyle = '#ffe44f';
      g.fillRect(col, row, 57, 34);
    }
  }));
  lcd.position.set(x - 0.36, 2.04, 8.71);
  for (const y of [2.41, 1.95, 1.49]) {
    parts.box(x + 0.5, x + 1.06, y - 0.15, y + 0.15, 8.63, 8.74, slate);
    parts.box(x + 0.55, x + 1.01, y - 0.06, y + 0.04, 8.72, 8.76, ink);
    parts.box(x + 0.55, x + 0.72, y + 0.05, y + 0.11, 8.74, 8.77, 0x81ff98);
  }
  parts.box(x - 1.03, x + 1.03, 0.61, 1.18, 8.63, 8.71, ink);
  parts.box(x - 0.92, x + 0.92, 0.68, 0.84, 8.68, 8.84, gold);
  parts.box(x - 1.39, x + 1.39, 2.87, 3.72, 7.41, 8.72, ink);
  parts.box(x - 1.31, x + 1.31, 3.68, 3.76, 7.47, 8.62, steel);
  const header = new THREE.Mesh(new THREE.PlaneGeometry(2.64, 0.72), screen(384, 96, g => {
    g.fillStyle = '#ffd32d';
    g.fillRect(0, 0, 384, 96);
    g.font = 'italic 900 77px Helvetica, Arial, sans-serif';
    g.fillStyle = '#063674';
    g.fillText(localize('MetroCard'), 192, 53, 358);
  }));
  header.position.set(x, 3.29, 8.74);

  // The arrivals kiosk carries the same amber and green LED bars as Classic.
  const t = 22.4;
  parts.box(t - 0.89, t + 0.89, 0, 0.2, 12.61, 13.59, ink);
  parts.box(t - 0.76, t + 0.76, 0.16, 0.69, 12.78, 13.42, slate);
  parts.box(t - 0.98, t + 0.98, 0.58, 3.24, 12.73, 13.47, ink);
  parts.box(t - 0.91, t + 0.91, 3.22, 3.3, 12.78, 13.41, slate);
  parts.box(t - 0.9, t + 0.9, 0.69, 0.78, 13.45, 13.53, gold);
  const board = new THREE.Mesh(new THREE.PlaneGeometry(1.78, 2.24), screen(192, 240, g => {
    g.fillStyle = '#0a1728';
    g.fillRect(0, 0, 192, 240);
    g.fillStyle = '#ffd35f';
    g.fillRect(0, 0, 192, 66);
    g.font = 'bold 55px Helvetica, Arial, sans-serif';
    g.fillStyle = '#11151d';
    g.fillText(localize('Trains'), 96, 38);
    ['#69efa5', '#ffcf4e', '#a9bdd8'].forEach((color, i) => {
      const y = 100 + i * 53;
      g.fillStyle = i === 1 ? '#2981ed' : '#ff6319';
      g.beginPath();
      g.arc(28, y, 16, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = color;
      g.fillRect(59, y - 8, 74 - i * 9, 16);
      g.fillRect(149, y - 8, 29, 16);
    });
  }));
  board.position.set(t, 2, 13.49);
  scene.add(lcd, header, board);
}

function addTurnstiles(scene: THREE.Scene, parts: Masonry) {
  const x = 14.5, rows = [9.4, 11.6, 13.8];
  // The angled spindle leaves one arm across the aisle and the other two pointing down.
  const spindle = new THREE.Vector3(0, -1, 1).normalize();
  const tripod = mergeGeometries([-1, 0, 1].map(i => {
    const turn = new THREE.Matrix4().makeRotationAxis(spindle, i * Math.PI * 2 / 3);
    return new THREE.CylinderGeometry(0.07, 0.09, 1.25, 8).rotateX(Math.PI / 2).translate(0, 0, 0.625).applyMatrix4(turn);
  }));
  const material = new THREE.MeshLambertMaterial({ color: trim });
  const arms = rows.map(z => {
    // Brushed steel pedestal with a dark swipe groove, tap pad and tripod hub.
    parts.box(x - 0.84, x + 0.84, 0, 0.13, z - 0.34, z + 0.34, ink);
    parts.box(x - 0.74, x + 0.74, 0.1, 1.26, z - 0.26, z + 0.26, steel);
    parts.box(x - 0.98, x + 0.98, 1.19, 1.48, z - 0.39, z + 0.39, slate);
    parts.box(x - 0.92, x + 0.92, 1.47, 1.56, z - 0.35, z + 0.35, trim);
    parts.box(x - 0.91, x + 0.91, 1.55, 1.59, z - 0.35, z - 0.22, ink);
    parts.box(x - 0.88, x - 0.21, 1.55, 1.67, z - 0.19, z + 0.36, ink);
    parts.box(x - 0.8, x - 0.29, 1.66, 1.7, z - 0.12, z + 0.29, 0x19bfea);
    parts.box(x + 0.25, x + 0.82, 1.55, 1.68, z - 0.19, z + 0.36, ink);
    parts.box(x - 0.24, x + 0.24, 0.74, 1.19, z + 0.24, z + 0.52, slate);
    const bar = new THREE.Mesh(tripod, material);
    bar.position.set(x, 1.01, z + 0.47);
    return bar;
  });
  const lights = new THREE.Mesh(mergeGeometries(rows.map(z =>
    new THREE.CircleGeometry(0.206, 12).rotateX(-Math.PI / 2).translate(x + 0.54, 1.69, z + 0.08),
  )), new THREE.MeshBasicMaterial());

  // Emergency exit on the last aisle. Swing around the end post towards the platform.
  for (const z of [7.6, 8.88, 15.74, 16.07, 18.43]) {
    parts.box(x - 0.12, x + 0.12, 0, 1.91, z - 0.12, z + 0.12, green);
    parts.box(x - 0.15, x + 0.15, 1.87, 1.98, z - 0.15, z + 0.15, trim);
  }
  for (const y of [0.5, 1.54]) parts.box(x - 0.07, x + 0.07, y, y + 0.12, 7.6, 8.88, green);
  const leaf = new Masonry();
  for (const y of [0.17, 1.61]) leaf.box(-0.07, 0.07, y, y + 0.13, -2.2, -0.1, green);
  for (let i = 0; i < 7; i++) {
    const z = -0.2 - i * 0.32;
    leaf.box(-0.05, 0.05, 0.18, 1.67, z - 0.05, z + 0.05, green);
  }
  leaf.box(-0.14, 0.14, 0.94, 1.24, -2.19, -0.12, 0xd64545);
  const gate = new THREE.Mesh(leaf.geometry(), new THREE.MeshLambertMaterial({ vertexColors: true }));
  gate.position.set(x, 0, 18.43);
  scene.add(...arms, lights, gate);

  let openedAt: number | undefined;
  return (paid: boolean, seconds: number) => {
    if (!paid) openedAt = undefined;
    else openedAt ??= seconds;
    const progress = openedAt === undefined ? 0 : THREE.MathUtils.smoothstep(seconds - openedAt, 0, 0.32);
    lights.material.color.setHex(paid ? 0x61ff96 : 0xff4148);
    gate.rotation.y = -1.48 * progress;
    for (const bar of arms) {
      bar.setRotationFromAxisAngle(spindle, -Math.PI / 3 * progress);
      bar.scale.setScalar(1 - 0.69 * progress);
    }
  };
}

function addFloorCard(scene: THREE.Scene) {
  const card = new THREE.Mesh(new THREE.PlaneGeometry(1.26, 0.82), screen(144, 92, g => {
    g.fillStyle = '#2e2a3a';
    g.fillRect(0, 0, 144, 92);
    g.fillStyle = '#ffce1e';
    g.fillRect(5, 5, 134, 82);
    g.fillStyle = '#003581';
    g.fillRect(5, 13, 134, 19);
    g.font = 'italic 900 26px Helvetica, Arial, sans-serif';
    g.fillText(localize('MetroCard'), 72, 60, 126);
  }));
  card.rotation.set(-Math.PI / 2, 0, 0.23);
  card.position.set(8.5, 0.045, 17.5);
  const star = new THREE.Shape();
  star.moveTo(0, 0.44);
  for (let i = 1; i < 8; i++) {
    const r = i % 2 ? 0.095 : 0.44;
    star.lineTo(r * Math.sin(i * Math.PI / 4), r * Math.cos(i * Math.PI / 4));
  }
  const glint = new THREE.Mesh(new THREE.ShapeGeometry(star), new THREE.MeshBasicMaterial({ color: 0xffffe9 }));
  glint.position.set(8.96, 0.42, 17.19);
  glint.rotation.x = -0.7;
  scene.add(card, glint);
  return (tried: boolean, seconds: number, still: boolean) => {
    card.visible = glint.visible = !tried;
    glint.scale.setScalar(still ? 0.8 : 0.75 + 0.44 * Math.sin(seconds * 4.8));
  };
}

/** Keep the fixed cabinets in one mesh. Only the moving pieces and screens need separate draws. */
export function addSubwayFixtures(scene: THREE.Scene) {
  const parts = new Masonry();
  addKiosks(scene, parts);
  const turnstiles = addTurnstiles(scene, parts);
  const floorCard = addFloorCard(scene);
  const fixtures = new THREE.Mesh(parts.geometry(), new THREE.MeshLambertMaterial({ vertexColors: true }));
  fixtures.castShadow = fixtures.receiveShadow = true;
  scene.add(fixtures);
  return (paid: boolean, floorTried: boolean, seconds: number, reduceFlashing: boolean) => {
    turnstiles(paid, seconds);
    floorCard(floorTried, seconds, reduceFlashing);
  };
}
