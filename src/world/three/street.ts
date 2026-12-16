import * as THREE from 'three';
import { cage, shops } from '../village';
import { Masonry, type Wall } from './masonry';

export function storefront(w: Wall, row: number[], height: number) {
  const { box, panel, length } = w;
  const width = length / row.length;
  for (const [i, shop] of row.entries()) {
    const x = length - (i + 1) * width;
    const color = Number.parseInt(shops[shop][1].slice(1), 16);
    box(x, x + width, 0, 4, 0, 0.1, 0x302836);
    panel(x + 0.12, x + width - 0.12, 0.06, 3.94, 0xffffff, 0.12, 0.12, 8 + shop);
    for (const s of [x + 0.08, x + width - 0.18]) box(s, s + 0.1, 0, 4, 0.12, 0.27, 0xd7a772);
    box(x, x + width, 3.94, 4.1, 0, 0.34, 0xe8caa1);
    const strips = 13;
    for (let j = 0; j < strips; j++) {
      const a = x + width * j / strips, b = x + width * (j + 1) / strips;
      const stripe = j % 2 && shop !== 3 ? 0xffe0ac : color;
      panel(a, b, 2.56, 2.9, stripe, 1.03, 0.12);
      panel(a, b, 2.35, 2.56, stripe, 1.03);
    }
    // Iron fire escape, with offset ladders on alternate landings.
    if (i || height < 9) continue;
    for (let y = 4.7, level = 0; y < height - 2; y += 3.4, level++) {
      const end = x + Math.min(5, width - 0.4);
      box(x + 0.4, end, y, y + 0.13, 0, 1.08, 0x433b41);
      box(x + 0.4, end, y + 1, y + 1.08, 0.99, 1.08, 0x393039);
      for (let u = x + 0.4; u < end; u += 0.35) panel(u, u + 0.055, y, y + 1, 0x393039, 1.04);
      if (level === 0) continue;
      const mid = level % 2 ? x + 1 : end - 1;
      for (const u of [mid, mid + 0.6]) panel(u, u + 0.07, y - 3.4, y, 0x302936, 1.11);
      for (let r = 1; r < 10; r++) panel(mid, mid + 0.64, y - r * 0.34, y - r * 0.34 + 0.06, 0x302936, 1.11);
    }
  }
}

export function cinemaFront(w: Wall) {
  if (w.dz < 0) return;
  const n = Math.max(1, Math.round(w.length / 1.15));
  for (let i = 0; i < n; i++) {
    const x = i * w.length / n;
    w.panel(x + 0.07, x + w.length / n - 0.07, 0.12, 3, 0x537483, 0.06);
    w.panel(x + 0.12, x + 0.17, 0.94, 1.63, 0xffcc84, 0.08);
  }
  w.box(0, w.length, 3, 4.97, 0, 0.22, 0x322b39);
  w.panel(0, w.length, 3.08, 4.86, 0xffffff, 0.24, 0.24, 8 + shops.length);
}

export function addCage(scene: THREE.Scene) {
  const court = new THREE.Group();
  court.position.set(cage.x, 0, cage.z);
  court.rotation.y = -cage.angle;
  scene.add(court);
  const rails = new Masonry();
  const iron = 0x314447;
  const net = document.createElement('canvas');
  net.width = net.height = 64;
  const g = net.getContext('2d')!;
  g.strokeStyle = '#23343c'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(0, 0); g.lineTo(64, 64); g.moveTo(0, 64); g.lineTo(64, 0); g.stroke();
  const mesh = new THREE.CanvasTexture(net);
  mesh.wrapS = mesh.wrapT = THREE.RepeatWrapping;
  mesh.repeat.set(32, 9);
  const fence = new THREE.MeshBasicMaterial({ map: mesh, transparent: true, opacity: 0.54, depthWrite: false, side: THREE.DoubleSide });
  const panel = new THREE.PlaneGeometry(13.2, 3.8);
  for (const side of [-1, 1]) {
    const z = side * 10.95;
    const end = new THREE.Mesh(panel, fence);
    end.position.set(0, 1.95, z);
    court.add(end);
    for (let x = -6.6; x <= 6.61; x += 3.3) rails.box(x - 0.06, x + 0.06, 0, 3.92, z - 0.06, z + 0.06, iron);
    for (const h of [0.15, 3.77]) rails.box(-6.6, 6.6, h, h + 0.09, z - 0.05, z + 0.05, iron);
    rails.box(-0.1, 0.1, 0, 3.68, z - 0.13, z + 0.13, iron);
    rails.box(-0.09, 0.09, 3.39, 3.55, Math.min(z, side * 9.5), Math.max(z, side * 9.5), iron);
    const board = side * 9.5;
    rails.box(-1.02, 1.02, 2.9, 4.13, board - 0.06, board + 0.06, 0xeee4ca);
    for (const h of [3.04, 3.58]) rails.box(-0.39, 0.39, h, h + 0.08, board - 0.08, board + 0.08, 0xb14a30);
    for (const x of [-0.39, 0.32]) rails.box(x, x + 0.07, 3.04, 3.58, board - 0.08, board + 0.08, 0xb14a30);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.055, 5, 16), new THREE.MeshLambertMaterial({ color: 0xff5c24 }));
    rim.rotation.x = Math.PI / 2; rim.position.set(0, 3.05, side * 9.12);
    court.add(rim);
  }
  const frame = new THREE.Mesh(rails.geometry(), new THREE.MeshLambertMaterial({ vertexColors: true }));
  frame.castShadow = true;
  court.add(frame);
}
