import * as THREE from 'three';
import { LINE_BY_ID, type LineId } from '../../minigames/subway/subwayData';
import type { TrackTrain } from '../../scenes/SubwayScene';
import { Masonry } from './masonry';

const ink = 0x2e2a3a;
const cars = [-9, 0, 9];
// Stop each moving car at the portal instead of covering the mezzanine with a tall roof.
const portals = [
  new THREE.Plane(new THREE.Vector3(1, 0, 0), -14.55),
  new THREE.Plane(new THREE.Vector3(-1, 0, 0), 45),
];

/** Draw the route once per arrival, sharing the destination disc across cars. */
function routeSigns(train: THREE.Group) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 96;
  const g = canvas.getContext('2d')!;
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const discs = new THREE.InstancedMesh(new THREE.CircleGeometry(0.58, 32),
    new THREE.MeshBasicMaterial({ map, clippingPlanes: portals }), cars.length);
  const matrix = new THREE.Matrix4();
  cars.forEach((cx, i) => {
    // A little extra height compensates for the angle down from the platform camera.
    discs.setMatrixAt(i, matrix.makeScale(1, 1.22, 1).setPosition(cx + 1.72, 1.34, 1.83));
  });
  train.add(discs);
  return (line: LineId) => {
    g.fillStyle = '#2e2a3a';
    g.fillRect(0, 0, 96, 96);
    for (const r of [44, 40]) {
      g.fillStyle = r === 44 ? '#fff' : LINE_BY_ID[line].color;
      g.beginPath();
      g.arc(48, 48, r, 0, 2 * Math.PI);
      g.fill();
    }
    g.fillStyle = '#fff';
    g.font = 'bold 70px Helvetica, Arial, sans-serif';
    g.textAlign = 'center';
    g.fillText(line, 48, 73);
    map.needsUpdate = true;
  };
}

/** A curved stainless roof with two ventilator housings and raised seams. */
function roof(body: Masonry, cx: number) {
  const left = cx - 4.32, right = cx + 4.32;
  const profile = [[1.78, 2.26], [1.73, 2.43], [1.51, 2.57], [1.15, 2.64]];
  body.box(left, right, 2.26, 2.64, -1.15, 1.15, 0xb2bdca);
  for (const s of [-1, 1]) {
    const a = cx - s * 4.32, b = cx + s * 4.32;
    for (let i = 1; i < profile.length; i++) {
      const [z, y] = profile[i - 1], [nz, ny] = profile[i];
      body.face([ink, 0x515c70, 0xd4dfe6, 0xacbaca][i], [a, y, s * z],
        [b, y, s * z], [b, ny, s * nz], [a, ny, s * nz]);
      for (const x of [left, right]) {
        body.face(0x5a697e, [x, y, s * z], [x, ny, s * nz], [x, 2.26, s * 1.15]);
      }
    }
    for (const z of [0.82, 1.04]) {
      body.box(left, right, 2.64, 2.69, s * z - 0.045, s * z + 0.045, 0x8895a5);
    }
    const x = cx + s * 2.35;
    body.box(x - 1.1, x + 1.1, 2.64, 2.71, -0.65, 0.65, 0x596479);
    body.box(x - 1.04, x + 1.04, 2.71, 2.8, -0.6, 0.6, 0x98a6b4);
    for (let i = -4; i <= 4; i++) {
      body.box(x + i * 0.21 - 0.06, x + i * 0.21 + 0.06, 2.8, 2.82, -0.44, 0.44, 0x455163);
    }
  }
}

function panel(mesh: Masonry, x: number, y: number, z: number, w: number, h: number, color: number) {
  const l = x - w / 2, r = x + w / 2;
  mesh.face(color, [l, y, z], [r, y, z], [r, y + h, z], [l, y + h, z]);
}

/** Warm windows, handrails and stepped pixel silhouettes behind the glass. */
function windowBay(body: Masonry, light: Masonry, x: number, passenger: number) {
  panel(body, x, 0.81, 1.8, 1.49, 1.23, ink);
  panel(light, x, 0.91, 1.81, 1.29, 1.03, 0xffcf85);
  panel(light, x, 1.14, 1.815, 1.29, 0.74, 0xffe6a4);
  panel(light, x, 1.76, 1.82, 1.13, 0.12, 0xfff8da);
  panel(light, x - 0.42, 0.91, 1.83, 0.07, 1.03, 0xbc7b55);
  if (!passenger) return;
  const head = x + 0.14 * passenger;
  panel(light, head, 0.91, 1.84, 0.62, 0.23, 0x685057);
  panel(light, head, 1.12, 1.84, 0.35, 0.44, 0x493b48);
  panel(light, head, 1.21, 1.845, 0.46, 0.26, 0x493b48);
}

/** Only the body and two sliding sets of leaves move. Phaser owns all train
 * timing, including the final departure tween after the student boards. */
export function addSubwayTrain(scene: THREE.Scene, service: TrackTrain) {
  const { dir, trackY } = service;
  const train = new THREE.Group();
  train.position.z = trackY;
  // Foreshorten the near roof in the cutaway so it clears the student's feet.
  if (dir === 'down') {
    train.scale.z = 0.72;
    train.position.z += 0.58;
  }
  scene.add(train);
  const body = new Masonry(), light = new Masonry(), stripe = new Masonry();
  const leaves = [new Masonry(), new Masonry()];
  const steel = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, clippingPlanes: portals });
  const lit = new THREE.MeshBasicMaterial({ vertexColors: true, clippingPlanes: portals });
  const livery = new THREE.MeshBasicMaterial({ clippingPlanes: portals });
  const sign = routeSigns(train);

  cars.forEach((cx, i) => {
    if (i) body.box(cx - 4.76, cx - 4.24, -0.25, 2.29, -1.38, 1.38, ink);
    body.box(cx - 4.32, cx + 4.32, -0.36, 0, -1.75, 1.75, ink);
    body.box(cx - 4.32, cx + 4.32, 0, 2.26, -1.77, 1.34, 0x788499);
    roof(body, cx);

    // Recess the doorway deep enough for both leaves to slide inside the car.
    panel(light, cx, 0, 1.35, 2.15, 2.26, 0xffe7a3);
    panel(light, cx, 0, 1.36, 2.15, 0.57, 0xe2a469);
    panel(light, cx - 0.65, 0, 1.37, 0.08, 2.26, 0xb37d5d);
    light.box(cx - 1, cx + 1, 0, 0.05, 1.34, 1.82, 0xffd55c);
    for (const s of [-1, 1]) {
      const side = cx + s * 2.69;
      body.box(side - 1.63, side + 1.63, 0, 2.26, 1.32, 1.78, 0xb7c5d2);
      body.box(side - 1.43, side + 1.43, -0.93, -0.36, -1.35, 1.35, 0x292734);
      for (const y of [0.14, 0.35, 0.56]) {
        panel(body, side, y, 1.8, 3.26, 0.08, 0x69788b);
        panel(body, side, y + 0.08, 1.8, 3.26, 0.045, 0xe5eef4);
      }
      panel(stripe, side, 2.06, 1.8, 3.26, 0.2, 0xffffff);
      panel(body, cx + s * 1.07, 0, 1.81, 0.1, 2.26, ink);
      windowBay(body, light, cx + s * 3.33, (i + s + 2) % 3 - 1);

      const leaf = leaves[s < 0 ? 0 : 1], x = cx + s * 0.53;
      panel(leaf, x, 0.05, 1.67, 1.06, 2.21, ink);
      panel(leaf, x, 0.11, 1.68, 0.96, 2.07, 0xc8d3de);
      panel(leaf, x, 0.86, 1.69, 0.69, 1.12, ink);
      panel(leaf, x, 0.94, 1.7, 0.54, 0.97, 0x668496);
      panel(leaf, x, 1.61, 1.71, 0.54, 0.18, 0xa6c6cf);
    }
    windowBay(body, light, cx - 1.83, i === 1 ? 0 : 1);
    panel(body, cx, 2.16, 1.8, 2.16, 0.1, ink);
  });

  // Black cab windshields and paired lamps wrap around the ends of the consist.
  for (const s of [-1, 1]) {
    const front = s === (dir === 'up' ? -1 : 1);
    const x = s * 13.33;
    body.box(x - 0.03, x + 0.03, 0.6, 2.25, -1.69, 1.69, ink);
    for (const z of [-1.18, 1.18]) {
      body.box(x - 0.05, x + 0.05, 0.88, 2.09, z - 0.42, z + 0.42, 0x526780);
      light.box(x - 0.08, x + 0.08, 0.18, 0.55, z - 0.19, z + 0.19, front ? 0xfff8bc : 0xff384a);
    }
    panel(light, s * 13.2, 0.25, 1.83, 0.19, 0.37, front ? 0xfff8bc : 0xff384a);
  }

  const [left, right] = leaves.map(leaf => new THREE.Mesh(leaf.geometry(), lit));
  train.add(left, right, new THREE.Mesh(body.geometry(), steel), new THREE.Mesh(light.geometry(), lit),
    new THREE.Mesh(stripe.geometry(), livery));
  let lastLine: LineId | undefined;
  function update() {
    const { x, line, doorOpen, phase } = service;
    train.visible = phase !== 'wait';
    train.position.x = x;
    left.position.x = -1.07 * doorOpen;
    right.position.x = 1.07 * doorOpen;
    if (lastLine !== line) {
      lastLine = line;
      sign(line);
      livery.color.setHex(LINE_BY_ID[line].hex);
    }
  }
  return { service, z: train.position.z, depth: 3.7 * train.scale.z, update };
}
