import { localize } from '../../ui/language';
import * as THREE from 'three';
import { LINES, LINE_BY_ID } from '../../minigames/subway/subwayData';
import type { TrackTrain } from '../../scenes/SubwayScene';
import { Masonry } from './masonry';
import { addBenches } from './furniture';

const ink = 0x2e2a3a, iron = 0x173d39, enamel = 0x24644f, trim = 0x468d6a;
const tile = '#f5eddb', green = '#206451';

function texture(width: number, height: number, paint: (g: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d')!);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

/** Warm terrazzo flecked with stone chips, inset borders and pools of light.
 * Paint the small details once rather than giving every paver a mesh. */
function platform(scene: THREE.Scene) {
  const map = texture(2048, 552, g => {
    g.scale(46, 46);
    let seed = 19;
    const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let x = 0; x < 45; x++) {
      for (let z = 0; z < 12; z++) {
        g.fillStyle = x < 14 ? ((x + z) % 2 ? '#dfcfbb' : '#f3e3ca') : '#c4b8ab';
        g.fillRect(x, z, 1, 1);
        g.fillStyle = `rgba(81,67,71,${rand() * 0.1})`;
        g.fillRect(x, z, 1, 1);
        g.fillStyle = '#6d5f6344';
        if (x < 14 || x % 2 === 0) g.fillRect(x, z, 0.026, 1);
        if (x < 14 || z % 2 === 0) g.fillRect(x, z, 1, 0.026);
      }
    }
    for (let i = 0; i < 19500; i++) {
      g.fillStyle = i % 2 ? '#fffce536' : '#66505d25';
      g.fillRect(rand() * 45, rand() * 12, 0.04 * rand() + 0.02, 0.038);
    }
    for (const offset of [0, 0.32]) {
      g.strokeStyle = green;
      g.lineWidth = offset ? 0.06 : 0.21;
      g.strokeRect(1.4 + offset, 0.8 + offset, 12 - offset * 2, 10.4 - offset * 2);
    }
    // The yellow raised-dot edge is also the visual boundary of the walkable floor.
    for (const z of [0, 11.15]) {
      g.fillStyle = '#754c26';
      g.fillRect(14, z, 31, 0.85);
      for (let x = 14; x < 45; x++) {
        g.fillStyle = '#ffbf26';
        g.fillRect(x, z + 0.04, 0.97, 0.77);
        for (let i = 0.14; i < 1; i += 0.24) for (const j of [0.19, 0.42, 0.65]) {
          g.fillStyle = '#bd721c';
          g.fillRect(x + i - 0.05, z + j - 0.04, 0.11, 0.13);
          g.fillStyle = '#ffe785';
          g.fillRect(x + i - 0.05, z + j - 0.06, 0.09, 0.08);
        }
      }
    }
    g.fillStyle = '#33223845';
    g.fillRect(0, 0, 45, 12);
    for (const x of [4, 11, 19, 29.5, 40]) for (const z of [3, 9]) {
      const gradient = g.createRadialGradient(x, z, 0, x, z, 6.5);
      gradient.addColorStop(0, '#fff9cd83');
      gradient.addColorStop(1, '#ffcf7300');
      g.fillStyle = gradient;
      g.fillRect(x - 6.5, z - 6.5, 13, 13);
    }
    for (const [x, z, w] of [[20, 6, 1], [22.4, 6, 1.3], [25.8, 6, 2], [30, 6, 1], [35.4, 6, 2], [40, 6, 1],
      [11.4, 1.05, 2.7], [14.5, 2.1, 1.4], [14.5, 4.3, 1.4], [14.5, 6.5, 1.4]]) {
      g.save();
      g.translate(x - 0.5, z);
      g.scale(w, 1);
      const shade = g.createRadialGradient(0, 0, 0.15, 0, 0, 1.42);
      shade.addColorStop(0, '#382435a0');
      shade.addColorStop(1, '#38243500');
      g.fillStyle = shade;
      g.fillRect(-1.5, -1.5, 3, 3);
      g.restore();
    }
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(44.5, 11.6), new THREE.MeshLambertMaterial({ map }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(22.75, 0, 13.1);
  floor.receiveShadow = true;
  scene.add(floor);
}

function sign(scene: THREE.Scene, map: THREE.Texture, x: number, y: number, z: number, w: number, h: number) {
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map }));
  panel.position.set(x, y, z);
  scene.add(panel);
  return panel;
}

function arrivals(scene: THREE.Scene, frame: Masonry, train: TrackTrain, x: number) {
  const up = train.dir === 'up', y = 4.12;
  frame.box(x - 5.62, x + 5.62, y - 0.85, y + 0.85, 2.52, 2.95, ink);
  for (const sx of [x - 4.6, x + 4.6]) frame.box(sx, sx + 0.12, y + 0.8, 6.3, 2.66, 2.84, ink);
  const map = texture(896, 115, () => {});
  sign(scene, map, x, y, 2.97, 11.1, 1.55);
  const g = (map.image as HTMLCanvasElement).getContext('2d')!;
  let last = '';
  return () => {
    const { line, state } = train.statusSummary();
    if (last === line + state) return;
    last = line + state;
    g.fillStyle = '#111420';
    g.fillRect(0, 0, 896, 115);
    g.fillStyle = '#fffef7';
    g.fillRect(8, 6, 880, 4);
    g.textAlign = 'left';
    g.font = 'bold 58px Helvetica, Arial, sans-serif';
    g.fillText(localize(up ? '↑ Uptown' : '↓ Downtown'), 18, 80);
    g.fillStyle = LINE_BY_ID[line].color;
    g.beginPath();
    g.arc(417, 63, 43, 0, 2 * Math.PI);
    g.fill();
    g.textAlign = 'center';
    g.fillStyle = '#fff';
    g.fillText(line, 417, 85);
    g.fillStyle = train.isBoarding() ? '#82ffae' : '#ffbd58';
    g.font = 'bold 51px Menlo, monospace';
    g.fillText(localize(state), 675, 80, 395);
    map.needsUpdate = true;
  };
}

/** Tiled IND walls, enamel name tablets, suspended fluorescent tubes and
 * exposed service pipes at the edges of the station cutaway. */
function walls(scene: THREE.Scene, frame: Masonry, lit: Masonry) {
  const ceramic = texture(400, 600, g => {
    g.fillStyle = '#b9ad99';
    g.fillRect(0, 0, 400, 600);
    for (let i = 0; i < 12; i++) for (let j = -1; j < 4; j++) {
      const x = 100 * j + (i % 2) * 50;
      g.fillStyle = i === 2 || i === 10 ? green : tile;
      g.fillRect(x + 1, i * 50 + 1, 97, 47);
      g.fillStyle = '#ffffff55';
      g.fillRect(x + 2, i * 50 + 2, 95, 4);
    }
    for (const y of [84, 155, 482]) {
      g.fillStyle = '#163d3b';
      g.fillRect(0, y, 400, 10);
      for (let i = 0; i < 400; i += 20) {
        g.fillStyle = '#ecb75b';
        g.fillRect(i, y, 9, 9);
      }
    }
    const shade = g.createLinearGradient(0, 0, 0, 600);
    shade.addColorStop(0, '#211937af');
    shade.addColorStop(0.25, '#fffac900');
    shade.addColorStop(0.7, '#fffac900');
    shade.addColorStop(1, '#241f3899');
    g.fillStyle = shade;
    g.fillRect(0, 0, 400, 600);
  });
  ceramic.wrapS = THREE.RepeatWrapping;
  const material = new THREE.MeshLambertMaterial({ map: ceramic });
  const lamps: THREE.Matrix4[] = [];

  function wall(start: number, end: number, z: number) {
    const width = end - start;
    const geo = new THREE.PlaneGeometry(width, 5.7);
    const uv = geo.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * width / 3.8);
    const face = new THREE.Mesh(geo, material);
    face.position.set((start + end) / 2, 2.85, z);
    scene.add(face);
    frame.box(start, end, -1.6, 5.84, z - 1.05, z - 0.03, ink);
    frame.box(start, end, 5.6, 5.85, z, z + 0.3, iron);
    frame.box(start, end, 0, 0.22, z, z + 0.13, iron);
    for (const h of [6.05, 6.41]) frame.box(start, end, h, h + 0.18, z - 0.6, z - 0.32, 0x635561);
    for (let x = start + 0.4; x + 4 < end; x += 4.45) {
      frame.box(x, x + 0.18, 5.77, 6.69, z - 0.75, z - 0.23, 0x242836);
      frame.box(x + 0.35, x + 3.92, 5.32, 5.55, z, z + 0.48, 0x514952);
      lit.box(x + 0.5, x + 3.77, 5.31, 5.45, z + 0.42, z + 0.5, 0xfff7cb);
      lamps.push(new THREE.Matrix4().makeScale(7.2, 3.2, 1).setPosition(x + 2.13, 5.35, z + 0.54));
    }
  }
  wall(0.5, 14.55, 7.35);
  wall(13.6, 45.5, 2.44);
  const glow = texture(128, 128, g => {
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, '#ffe999a5');
    grad.addColorStop(0.48, '#ffce7347');
    grad.addColorStop(1, '#ffbb3d00');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
  });
  const halos = new THREE.InstancedMesh(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial({
    map: glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }), lamps.length);
  lamps.forEach((m, i) => halos.setMatrixAt(i, m));
  scene.add(halos);

  const tablet = texture(536, 156, g => {
    g.fillStyle = '#113932';
    g.fillRect(0, 0, 536, 156);
    g.strokeStyle = '#edc477';
    g.lineWidth = 6;
    g.strokeRect(10, 10, 516, 136);
    g.fillStyle = tile;
    g.font = 'bold 108px Georgia, serif';
    g.textAlign = 'center';
    g.fillText(localize('W 4 ST'), 268, 118);
    g.fillStyle = '#241c342f';
    for (let i = 0; i < 536; i += 13) g.fillRect(i, 0, 2, 156);
    for (let i = 0; i < 156; i += 13) g.fillRect(0, i, 536, 2);
  });
  sign(scene, tablet, 29.65, 4.04, 2.5, 4.9, 1.65);
  for (const x of [21.25, 37.95]) sign(scene, tablet, x, 1.52, 2.5, 4.9, 1.65);

  const main = texture(800, 250, g => {
    g.fillStyle = '#101319';
    g.fillRect(0, 0, 800, 250);
    g.fillStyle = tile;
    g.fillRect(14, 12, 772, 6);
    g.font = 'bold 78px Helvetica, Arial, sans-serif';
    g.fillText(localize('W 4 St–Washington Sq'), 28, 104, 740);
    g.font = 'bold 72px Helvetica, Arial, sans-serif';
    g.textAlign = 'center';
    LINES.forEach(({ id, color }, i) => {
      const x = 82 + i * 106;
      g.fillStyle = color;
      g.beginPath();
      g.arc(x, 181, 49, 0, 2 * Math.PI);
      g.fill();
      g.fillStyle = '#fff';
      g.fillText(id, x, 207);
    });
  });
  frame.box(3.14, 9.5, 1.96, 4.44, 7.35, 7.54, ink);
  sign(scene, main, 6.32, 3.2, 7.55, 6.2, 2.35);
}

function stairs(scene: THREE.Scene, frame: Masonry) {
  for (let i = 0; i < 10; i++) {
    const x = 3.88 - i * 0.42, top = 0.2 * (i + 1);
    frame.box(x - 0.42, x, 0, top, 10.7, 15.3, 0x978f89);
    frame.box(x - 0.12, x + 0.01, top - 0.06, top + 0.02, 10.7, 15.3, 0xf4d59c);
  }
  for (const z of [10.65, 15.35]) {
    for (let i = 0; i <= 5; i++) {
      const x = 3.95 - 0.84 * i;
      frame.box(x - 0.08, x + 0.08, 0, 1.48 + 0.4 * i, z - 0.08, z + 0.08, iron);
    }
    const rail = new THREE.Mesh(new THREE.BoxGeometry(4.86, 0.17, 0.22), new THREE.MeshLambertMaterial({ color: enamel }));
    rail.rotation.z = -Math.atan2(2, 4.2);
    rail.position.set(1.85, 2.4, z);
    scene.add(rail);
  }
  const exit = texture(390, 128, g => {
    g.fillStyle = '#151521';
    g.fillRect(0, 0, 390, 128);
    g.fillStyle = '#e34742';
    g.fillRect(5, 5, 380, 118);
    g.fillStyle = '#fff';
    g.font = 'bold 103px Helvetica, Arial, sans-serif';
    g.fillText(localize('← Exit'), 24, 101);
  });
  frame.box(0.42, 3.76, 3.28, 4.65, 10.42, 10.74, ink);
  sign(scene, exit, 2.09, 3.96, 10.75, 3.18, 1.22);
  frame.box(3.56, 3.74, 0, 4.12, 10.49, 10.66, iron);
}

function tracks(frame: Masonry, lit: Masonry) {
  for (const z of [4.9, 21.1]) {
    frame.box(13.6, 46.2, -1.8, -1.42, z - 2.55, z + 2.55, 0x201e2b);
    for (let x = 14; x < 46; x++) frame.box(x, x + 0.42, -1.42, -1.22, z - 1.65, z + 1.65, 0x513f3c);
    for (const offset of [-1.08, 1.08]) {
      frame.box(13.6, 46.2, -1.22, -1, z + offset - 0.11, z + offset + 0.11, 0x788194);
      frame.box(13.6, 46.2, -1.03, -1, z + offset - 0.09, z + offset + 0.04, 0xcdd1cd);
    }
    // Shallow cutaway portals leave the machines and the floor card in view.
    for (const x of [14.65, 45]) {
      if (z > 13 && x < 15) continue; // Keep the emergency gate clear on the near side.
      frame.box(x - 0.2, x + 0.2, -1.55, 3.1, z - 2.32, z + 2.32, 0x171928);
      frame.box(x - 0.26, x + 0.26, 3.1, 3.47, z - 2.35, z + 2.35, iron);
      for (const side of [-2.22, 2.22]) {
        frame.box(x - 0.26, x + 0.26, -1.55, 3.4, z + side - 0.18, z + side + 0.18, iron);
        lit.box(x - 0.28, x + 0.28, 1.72, 2.1, z + side + 0.17, z + side + 0.21, 0xf85d41);
      }
    }
  }
  frame.box(0.5, 45, -1.55, -0.02, 7.3, 18.9, 0x4a4147);
  frame.box(0.5, 14.5, -1.55, 0.3, 18.91, 19.13, iron);
  frame.box(0.5, 14.45, -1.55, -0.36, 19.12, 23.63, 0x282533);
  for (const z of [19.64, 20.17, 21.7, 22.3]) {
    frame.box(0.5, 14.45, -0.38, -0.12, z, z + 0.27, 0x534858);
  }
  for (const x of [1, 5.26, 9.52, 13.78]) {
    frame.box(x, x + 0.42, -0.39, 0.02, 19.12, 23.63, iron);
    for (const z of [19.48, 22.87]) frame.box(x + 0.1, x + 0.3, 0.02, 0.08, z, z + 0.2, 0x8c7a72);
  }
  for (const z of [23.55, 23.94, 24.26]) frame.box(0.5, 45.3, -0.1, 0.2, z, z + 0.2, 0x443c4a);
}

function columns(scene: THREE.Scene, frame: Masonry) {
  const plaque = texture(180, 99, g => {
    g.fillStyle = '#11141c';
    g.fillRect(0, 0, 180, 99);
    g.fillStyle = '#fff';
    g.fillRect(5, 4, 170, 4);
    g.font = 'bold 68px Helvetica, Arial, sans-serif';
    g.fillText(localize('W 4'), 24, 78);
  });
  for (const x of [20, 30, 40]) {
    frame.box(x - 0.18, x + 0.18, 0, 4.65, 12.73, 13.47, enamel);
    for (const z of [12.76, 13.44]) {
      frame.box(x - 0.38, x + 0.38, 0, 4.6, z - 0.09, z + 0.09, iron);
      frame.box(x - 0.34, x - 0.12, 0, 4.6, z + 0.08, z + 0.11, trim);
    }
    for (const y of [0.12, 3.68, 4.52]) {
      frame.box(x - 0.51, x + 0.51, y - 0.11, y + 0.11, 12.64, 13.56, enamel);
      for (const s of [-0.33, 0.33]) {
        frame.box(x + s - 0.065, x + s + 0.065, y - 0.06, y + 0.06, 13.55, 13.59, 0xb7ae87);
      }
    }
    frame.box(x - 0.84, x + 0.84, 2.37, 3.45, 13.5, 13.65, ink);
    sign(scene, plaque, x, 2.91, 13.66, 1.61, 1.01);
  }
  for (const z of [7.4, 10.26, 13.1, 15.98, 18.8]) {
    frame.box(44.6, 44.85, 0, 1.5, z - 0.12, z + 0.12, ink);
  }
  for (const y of [0.42, 1.43]) frame.box(44.62, 44.8, y, y + 0.18, 7.4, 18.8, 0xffbc2c);
  addBenches(scene, [25.8, 35.4].map(x => ({ x, y: 13.1, facing: 'south' })));
}

export function addStation(scene: THREE.Scene, up: TrackTrain, down: TrackTrain) {
  const frame = new Masonry(), lit = new Masonry();
  platform(scene);
  tracks(frame, lit);
  walls(scene, frame, lit);
  stairs(scene, frame);
  columns(scene, frame);
  const upper = arrivals(scene, frame, up, 21.25);
  const lower = arrivals(scene, frame, down, 37.95);
  const shell = new THREE.Mesh(frame.geometry(), new THREE.MeshLambertMaterial({ vertexColors: true }));
  shell.castShadow = shell.receiveShadow = true;
  scene.add(shell, new THREE.Mesh(lit.geometry(), new THREE.MeshBasicMaterial({ vertexColors: true })));
  return () => { upper(); lower(); };
}
