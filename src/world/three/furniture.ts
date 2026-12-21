import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { lamps } from '../mapData';
import type { BenchSpot } from '../mapRenderer';

/** Copy the green slats and ironwork from the game's bench sprites. The map
 * has already filtered out spots that aren't usable, including the chess ring. */
export function addBenches(scene: THREE.Scene, seats: BenchSpot[]) {
  const pieces = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial(), seats.length * 20);
  const shape = new THREE.Object3D(), color = new THREE.Color();
  pieces.count = 0;
  const iron = 0x322f3e;
  for (const { x, y: z, facing } of seats) {
    const angle = facing === 'south' ? 0 : facing === 'east' ? Math.PI / 2 : -Math.PI / 2;
    function box(dx: number, y: number, dz: number, w: number, h: number, depth: number, tint: number, tilt = 0) {
      shape.rotation.set(tilt, angle, 0, 'YXZ');
      shape.position.set(x + dx * Math.cos(angle) + dz * Math.sin(angle), y, z + dz * Math.cos(angle) - dx * Math.sin(angle));
      shape.scale.set(w, h, depth);
      shape.updateMatrix();
      pieces.setMatrixAt(pieces.count, shape.matrix);
      pieces.setColorAt(pieces.count++, color.setHex(tint));
    }
    for (const side of [-1, 1]) {
      const u = side * 1.22;
      // Splayed cast-iron legs, foot plates and a turned-down arm rest.
      box(u, 0.83, -0.5, 0.14, 1.68, 0.14, iron, -0.09);
      box(u, 0.58, 0.37, 0.14, 1.16, 0.14, iron, -0.12);
      box(u, 0.06, 0.43, 0.22, 0.12, 0.26, iron);
      box(u, 1.22, -0.06, 0.16, 0.12, 0.96, iron);
      box(u, 1.14, 0.43, 0.16, 0.12, 0.23, iron, 0.84);
      box(u, 0.6, 0, 0.15, 0.16, 1.05, iron);
      box(u, 1.56, -0.4, 0.085, 0.085, 0.05, 0xd1ad79);
    }
    for (let i = 0; i < 3; i++) {
      box(0, 0.71, i * 0.35 - 0.34, 2.96, 0.14, 0.31, i === 2 ? 0x539774 : 0x437f5a);
      box(0, 0.98 + i * 0.3, -0.38 - i * 0.05, 2.96, 0.236, 0.13,
        [0x2d654b, 0x387a58, 0x4e9465][i], -0.16);
    }
  }
  pieces.castShadow = pieces.receiveShadow = true;
  scene.add(pieces);
}

/** Instance all park lights together. At dusk, one translucent radial texture
 * paints pools of light without evaluating a separate point light per lamp. */
export function addLamps(scene: THREE.Scene) {
  function repeat(geometry: THREE.BufferGeometry, material: THREE.Material, casts = true) {
    const mesh = new THREE.InstancedMesh(geometry, material, lamps.length);
    const matrix = new THREE.Matrix4();
    lamps.forEach(([x, z], i) => mesh.setMatrixAt(i, matrix.makeTranslation(x, 0, z)));
    mesh.castShadow = casts;
    scene.add(mesh);
  }
  const column = (top: number, bottom: number, y: number, h: number) =>
    new THREE.CylinderGeometry(top, bottom, h, 8).translate(0, y + h / 2, 0);
  const iron = new THREE.MeshLambertMaterial({ color: 0x342e3c });
  repeat(mergeGeometries([
    column(0.27, 0.38, 0, 0.38), column(0.17, 0.24, 0.38, 0.7), column(0.09, 0.14, 1.08, 3.35),
    column(0.29, 0.15, 4.43, 0.16), column(0.06, 0.5, 5.25, 0.34),
    column(0.4, 0.42, 0, 0.12), column(0.21, 0.2, 1.08, 0.09),
    column(0.51, 0.41, 5.15, 0.1), column(0.02, 0.1, 5.56, 0.19),
    ...[-1, 1].map(s => new THREE.BoxGeometry(0.048, 0.72, 0.055)
      .rotateZ(-s * 0.17).translate(s * 0.25, 4.89, 0.21)),
    new THREE.BoxGeometry(1.32, 0.09, 0.09).translate(0.51, 3.96, 0),
  ]), iron);
  const pennant = document.createElement('canvas');
  pennant.width = 32;
  pennant.height = 48;
  const flag = pennant.getContext('2d')!;
  flag.fillStyle = '#801dba';
  flag.fillRect(0, 0, 32, 48);
  flag.fillStyle = '#bd8adf';
  for (const y of [4, 42]) flag.fillRect(0, y, 32, 2);
  flag.fillStyle = '#ffedae';
  for (const [x, y] of [[16, 24], [8, 15], [24, 32]]) {
    const r = x === 16 ? 6 : 2;
    flag.beginPath();
    flag.moveTo(x, y - 1.6 * r);
    flag.lineTo(x + r, y);
    flag.lineTo(x, y + 1.6 * r);
    flag.lineTo(x - r, y);
    flag.fill();
  }
  const banner = new THREE.CanvasTexture(pennant);
  banner.colorSpace = THREE.SRGBColorSpace;
  repeat(new THREE.BoxGeometry(0.76, 1.12, 0.06).translate(0.68, 3.34, 0),
    new THREE.MeshLambertMaterial({ map: banner }));
  const glass = new THREE.MeshStandardMaterial({ color: 0xffe2ad, emissive: 0xffc461 });
  repeat(column(0.39, 0.25, 4.59, 0.66), glass, false);

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const g = canvas.getContext('2d')!;
  const gradient = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, '#ffb446');
  gradient.addColorStop(1, '#ffb44600');
  g.fillStyle = gradient;
  g.fillRect(0, 0, 64, 64);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const glow = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  repeat(new THREE.PlaneGeometry(12, 12).rotateX(-Math.PI / 2).translate(0, 0.04, 0), glow, false);
  repeat(new THREE.PlaneGeometry(3.7, 3.7).translate(0, 4.9, 0), glow, false);
  return (night: number) => {
    glow.opacity = night * 0.52;
    glow.visible = night > 0.02;
    glass.emissiveIntensity = 0.3 + night * 2;
  };
}
