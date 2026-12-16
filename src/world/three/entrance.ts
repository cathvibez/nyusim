import * as THREE from 'three';
import { LINES } from '../../minigames/subway/subwayData';
import { cornerSign } from '../village';
import type { Pt } from '../geometry';

function stationSign() {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 256;
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#11141b';
  g.fillRect(0, 0, 640, 256);
  g.fillStyle = '#fffef6';
  g.fillRect(12, 12, 616, 7);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = 'bold 117px Helvetica, Arial, sans-serif';
  g.fillText('W 4 St', 320, 93);
  g.font = 'bold 58px Helvetica, Arial, sans-serif';
  LINES.forEach(({ id, color }, i) => {
    const x = 320 + (i - (LINES.length - 1) / 2) * 85;
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, 198, 39, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#fff';
    g.fillText(id, x, 202);
  });
  const map = new THREE.CanvasTexture(canvas);
  map.anisotropy = 4;
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(6.4, 2.56), new THREE.MeshBasicMaterial({ map }));
}

/** The original interaction point is the lip of the stairs. Keep the whole
 * structure inside the existing W 4 St tap target in the north-facing view. */
export function addSubwayEntrance(scene: THREE.Scene, [x, z]: Pt) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  scene.add(group);
  const depth = 6, halfWidth = 2.7, globeHeight = 3.22;
  const iron = 0x163e36, green = 0x196545, edge = 0x51936f, brass = 0xe5b464;
  const parts: { matrix: THREE.Matrix4; tint: number }[] = [];
  function box(x: number, y: number, z: number, w: number, h: number, d: number, tint: number, pitch = 0) {
    const matrix = new THREE.Matrix4().makeRotationX(pitch).scale(new THREE.Vector3(w, h, d)).setPosition(x, y, z);
    parts.push({ matrix, tint });
  }

  // A pair of enamel street blades and a pedestrian signal on the curb.
  const pole = 83.2 - x, curb = 277 - z;
  box(pole, 2.4, curb, 0.14, 4.8, 0.14, 0x414148);
  box(pole, 0.29, curb, 0.29, 0.58, 0.29, 0x2e2a3a);
  box(pole, 2.7, curb, 0.93, 0.96, 0.49, 0xe8a432);
  box(pole, 2.7, curb + 0.26, 0.8, 0.82, 0.08, 0x24212c);
  box(pole, 3.14, curb + 0.19, 0.94, 0.07, 0.53, 0x423640);
  box(pole, 2.62, curb + 0.32, 0.32, 0.26, 0.04, 0xff623b);
  for (let i = -2; i < 2; i++) box(pole + i * 0.085 + 0.04, 2.84, curb + 0.32, 0.063, 0.26 - Math.abs(i) * 0.04, 0.04, 0xff7555);
  const blades = document.createElement('canvas');
  blades.width = blades.height = 192;
  cornerSign(blades.getContext('2d')!);
  const lettering = new THREE.CanvasTexture(blades);
  lettering.colorSpace = THREE.SRGBColorSpace;
  const street = new THREE.Mesh(new THREE.PlaneGeometry(2.64, 2.64), new THREE.MeshBasicMaterial({ map: lettering, alphaTest: 0.4 }));
  street.position.set(pole, 3.63, curb + 0.1);
  group.add(street);

  // Fade the concrete and its bright tread edges into the tunnel below.
  const steps = 8, run = depth / steps, rise = 0.13;
  const tone = new THREE.Color();
  for (let i = 0; i < steps; i++) {
    const top = -(i + 1) * rise;
    const shade = Math.pow(0.74, i);
    box(0, top - 0.1, -(i + 0.5) * run, 5.5, 0.2, run, tone.setHex(0x888281).multiplyScalar(shade).getHex());
    box(0, top + 0.01, -(i + 0.88) * run, 5.5, 0.025, 0.18, tone.setHex(0xd8c8b1).multiplyScalar(shade).getHex());
  }
  box(0, -0.57, -depth, 5.6, 1.2, 0.2, 0x171423);
  box(0, -0.1, -depth + 0.11, 5.4, 0.2, 0.04, 0x395753);
  box(0, -0.24, -depth + 0.11, 5.4, 0.08, 0.04, 0x968578);
  box(0, 0.018, 0.17, 5.5, 0.036, 0.38, 0xf2be54);
  for (let i = -7; i <= 7; i++) box(i * 0.35, 0.04, 0.17, 0.16, 0.02, 0.12, 0xb87c39);

  // Tile courses in the stairwell and a brass-capped centre handrail.
  for (let i = 0; i < 5; i++) {
    for (let j = 0; j < 10; j++) {
      box((j - 4.5) * 0.53, -0.13 - i * 0.2, -depth + 0.15, 0.51, 0.18, 0.04,
        i === 1 ? 0x1e6450 : 0x9f9989);
    }
  }
  const fall = steps * rise;
  for (const t of [0.06, 0.5, 0.94]) box(0, 0.44 - t * fall, -depth * t, 0.1, 1.2, 0.1, iron);
  box(0, 1.02 - fall / 2, -3, 0.12, 0.12, Math.hypot(fall, depth), brass, -Math.atan2(fall, depth));

  // Green enamel balustrades, brass collars and sloping handrails.
  for (const side of [-1, 1]) {
    const post = side * 2.94;
    box(post, -0.5, -3, 0.56, 1.35, depth + 0.3, 0x736965);
    box(post, 0.22, -3, 0.64, 0.14, depth + 0.3, 0xe3d7be);
    for (let i = 1; i < 14; i++) box(post, 1.05, -i * depth / 14, 0.09, 1.6, 0.09, iron);
    for (const y of [0.48, 1.48, 1.86]) box(post, y, -3, 0.2, 0.13, depth, green);
    box(post, 1.96, -3, 0.26, 0.09, depth, edge);
    const drop = steps * rise;
    for (const t of [0, 0.5, 1]) box(side * 2.31, 0.53 - t * drop, -depth * t, 0.1, 1.36, 0.1, iron);
    box(side * 2.31, 1.19 - drop / 2, -3, 0.14, 0.15, Math.hypot(drop, depth), 0xc5c7bd, -Math.atan2(drop, depth));
    for (const dz of [0, -depth]) {
      box(post, 0.45, dz, 0.55, 0.9, 0.55, iron);
      box(post, 0.93, dz, 0.62, 0.16, 0.62, green);
      const top = dz ? 3 : globeHeight - 0.56;
      box(post, (top + 1) / 2, dz, 0.32, top - 1, 0.32, green);
      box(post - 0.08, (top + 1) / 2, dz + 0.16, 0.06, top - 1, 0.03, edge);
      for (const y of [1.13, 2.06, top - 0.22]) box(post, y, dz, 0.42, 0.09, 0.42, brass);
    }
    box(post, globeHeight - 0.59, 0, 0.6, 0.22, 0.6, iron);
  }
  for (let i = -6; i <= 6; i++) box(i * 0.43, 1, -depth, 0.1, 2, 0.1, iron);
  for (const y of [0.15, 1.55, 1.95]) box(0, y, -depth, 5.9, 0.17, 0.2, green);
  box(0, 3.88, -depth, 6.62, 2.76, 0.42, 0x2e2a3a);
  box(0, 2.46, -depth, 6.76, 0.12, 0.54, green);
  box(0, 5.3, -depth, 6.76, 0.13, 0.54, green);
  const sign = stationSign();
  sign.position.set(0, 3.88, -depth + 0.22);
  const metal = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial(), parts.length);
  parts.forEach(({ matrix, tint }, i) => {
    metal.setMatrixAt(i, matrix);
    metal.setColorAt(i, tone.setHex(tint));
  });
  metal.castShadow = metal.receiveShadow = true;
  group.add(metal, sign);

  // Two-tone globe lamps. Use the same dusk curve as the park lights without
  // adding per-fragment point lights to the rest of the city.
  const glass = new THREE.MeshStandardMaterial({ color: 0x26d482, emissive: 0x14f781 });
  const milk = new THREE.MeshStandardMaterial({ color: 0xfffbdc, emissive: 0xfff6bb });
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const g = canvas.getContext('2d')!;
  const glow = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  glow.addColorStop(0, '#aaffbe');
  glow.addColorStop(0.36, '#5affae76');
  glow.addColorStop(1, '#4aff9100');
  g.fillStyle = glow;
  g.fillRect(0, 0, 64, 64);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const halo = new THREE.SpriteMaterial({ map, depthWrite: false, blending: THREE.AdditiveBlending });
  const dome = new THREE.SphereGeometry(0.59, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  for (const post of [-2.94, 2.94]) {
    const top = new THREE.Mesh(dome, glass);
    const base = new THREE.Mesh(dome, milk);
    base.rotation.x = Math.PI;
    top.position.set(post, globeHeight, 0);
    base.position.copy(top.position);
    const light = new THREE.Sprite(halo);
    light.position.set(post, globeHeight + 0.05, 0.5);
    light.scale.setScalar(4.1);
    group.add(top, base, light);
  }
  return {
    opening: { minX: x - halfWidth, minY: z - depth, maxX: x + halfWidth, maxY: z },
    illuminate(night: number) {
      glass.emissiveIntensity = 0.18 + night * 1.2;
      milk.emissiveIntensity = 0.34 + night;
      halo.visible = night > 0.02;
      halo.opacity = night * 0.72;
    },
  };
}
