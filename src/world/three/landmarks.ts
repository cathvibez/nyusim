import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { arch, fountainBasin } from '../mapData';
import { archElevation, half, height, northTablet, radius, spring, unit, width } from '../archArt';
import { carveFigure } from './archFigures';
import { pierRadius, piers, plume, poolRadius, splashRadius, spoutHeight, steps, streams, waterLevel } from '../fountainDesign';

const TAU = Math.PI * 2;

/** Bake the many small architectural details into a single colored mesh per material. */
class Parts {
  private pieces: THREE.BufferGeometry[] = [];

  add(geometry: THREE.BufferGeometry, color: number, gain = 1) {
    this.addColor(geometry, new THREE.Color(color).multiplyScalar(gain));
  }

  addColor(geometry: THREE.BufferGeometry, rgb: THREE.Color) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    const colors = new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count * 3), 3);
    for (let i = 0; i < colors.count; i++) colors.setXYZ(i, rgb.r, rgb.g, rgb.b);
    g.setAttribute('color', colors);
    this.pieces.push(g);
  }

  stonework(material: THREE.Material) {
    const g = mergeGeometries(this.pieces);
    const p = g.getAttribute('position'), n = g.getAttribute('normal'), uv = g.getAttribute('uv');
    // Project the ashlar courses at one physical scale across large walls and tiny trim.
    for (let i = 0; i < p.count; i++) {
      const side = Math.abs(n.getX(i)) > 0.7;
      const top = Math.abs(n.getY(i)) > 0.7;
      uv.setXY(i, (side ? p.getZ(i) : p.getX(i)) / 13, (top ? p.getZ(i) : p.getY(i)) / 13);
    }
    const mesh = new THREE.Mesh(g, material);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
}

/** The south elevation doubles as the texture for the stepped stonework.
 * Units match the drawing until the whole group is placed on the map. */
function archMarbleTexture() {
  const texture = new THREE.CanvasTexture(archElevation(false));
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function addArch(scene: THREE.Scene, material: THREE.Material) {
  const { minX, maxX, minY, maxY } = arch.b;
  const depth = (maxY - minY) / unit, front = depth / 2;
  const group = new THREE.Group();
  group.scale.setScalar(unit);
  group.position.set((minX + maxX) / 2, 0, (minY + maxY) / 2);
  scene.add(group);
  const facade = new Parts();
  const ivory = 0xfffefa, shade = 0xe8dbce, recess = 0xab988b;
  // Cool the diffuse bounce slightly to keep the stone ivory in warm sun.
  const add = (geometry: THREE.BufferGeometry, tint = ivory) =>
    facade.addColor(geometry, new THREE.Color(tint).multiply(new THREE.Color(1.43, 1.57, 1.76)));
  // The drawing measures down from the cap. Three measures up from the plaza.
  const block = (x: number, top: number, w: number, h: number, d: number, z = 0, tint = ivory) =>
    add(new THREE.BoxGeometry(w, h, d).translate(x, height - top - h / 2, z), tint);
  const base = height - spring;
  const pier = half - radius;
  for (const side of [-1, 1]) {
    const x = side * (radius + pier / 2);
    block(x, 94, pier, height - 94, depth);
    for (const [top, h, lip] of [[162, 5, 4], [167, 3, 2], [170, 6, 0.7], [176, 2.5, 2],
      [273, 3.5, 1], [276.5, 5.5, 2], [282, 8, 3]]) {
      block(x, top, pier + 2 * lip, h, depth + 2 * lip);
    }
    // Projecting panels and raised shield rims catch the changing sunlight.
    for (const face of [-1, 1]) {
      block(side * 90, 100, 38, 60, 2.6, face * front);
      add(new THREE.TorusGeometry(13, 1.15, 6, 40).translate(side * 90, height - 130.5, face * (front + 1.55)));
    }
    // Facing Fifth Avenue, the sword is on the east pier and the scroll on the west.
    for (const [y, h, w, d] of [[0, 0.6, 3.65, 1.75], [0.6, 2.85, 3, 1.46], [3.45, 0.26, 3.22, 1.6], [3.71, 0.38, 3.53, 1.83]]) {
      block(x, height - (y + h) / unit, w / unit, h / unit, d / unit, -front - d / (2 * unit), shade);
    }
    carveFigure((g, tint) => add(g.rotateY(Math.PI).scale(1 / unit, 1 / unit, 1 / unit), tint),
      -x * unit, front * unit, side);
  }

  // A true barrel vault, open from either end. Five rows of inset coffers
  // sit behind the concentric stone beads of the archivolt.
  const vault = new THREE.Shape();
  vault.absarc(0, 0, radius, Math.PI, 0, true);
  vault.lineTo(radius, spring - 94);
  vault.lineTo(-radius, spring - 94);
  add(new THREE.ExtrudeGeometry(vault, { depth, bevelEnabled: false, curveSegments: 28 }).translate(0, base, -front));
  for (const side of [-1, 1]) {
    for (const [r, tube] of [[radius + 1.6, 1.45], [radius + 5, 1], [radius + 10.5, 2], [radius + 13, 0.6]]) {
      add(new THREE.TorusGeometry(r, tube, 8, 56, Math.PI).translate(0, base, side * front));
    }
    block(0, 82, 13, 24, 7, side * front);
    block(0, 84, 16, 4, 9, side * front);
  }
  for (let i = 0; i < 19; i++) {
    const angle = (i + 0.5) * Math.PI / 19;
    for (let j = 0; j < 5; j++) {
      const z = (j - 2) * (depth - 6) / 5;
      const coffer = (w: number, d: number, r: number, tint: number) =>
        add(new THREE.BoxGeometry(1.6, w, d).translate(r, 0, z).rotateZ(angle).translate(0, base, 0), tint);
      coffer(6.8, 12, radius - 0.25, recess);
      coffer(4.8, 9, radius - 0.65, shade);
    }
  }

  // Entablature, dentils, projecting cornice and the three attic panels.
  block(0, 0, 2 * half, 94, depth);
  for (const [top, h, lip] of [[0, 5, 5], [5, 4, 2], [35, 5, 3], [40, 4, 6], [44, 6, 12],
    [50, 4, 8], [54, 8, 1], [62, 3, 2], [81, 6, 2], [87, 4, 1]]) {
    block(0, top, 2 * (half + lip), h, depth + 2 * lip);
  }
  for (const side of [-1, 1]) {
    block(0, 9, 138, 26, 4, side * front);
    for (let x = -115; x < 115; x += 5) block(x + 1.7, 54, 3.4, 8, 9, side * front);
    for (let z = -front + 3; z < front; z += 5) block(side * (half + 2), 54, 5.5, 8, 3.4, z);
  }
  // Project the eagles above the keystones on both faces.
  const eagle = new THREE.Shape();
  eagle.moveTo(-22, 0);
  for (const [x, y] of [[-6, -4], [0, 0], [6, -4], [22, 0], [17, -10],
    [5, -18], [0, -21], [-5, -18], [-17, -10]]) eagle.lineTo(x, y);
  const carving = new THREE.ExtrudeGeometry(eagle, { depth: 3, bevelThickness: 0.65, bevelSize: 0.6, bevelSegments: 1 });
  add(carving.translate(0, height - 59, front + 0.1));
  add(carving.clone().rotateY(Math.PI));
  const mesh = facade.stonework(material);
  const { position, normal, uv } = mesh.geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
    const north = z < 0;
    if (north && Math.abs(z + front + 2) < 0.01 && y >= height - 35 && Math.abs(x) <= 69) {
      uv.setXY(i, 0.5 - x * northTablet.scale / width, (y - northTablet.offset) / height);
    } else if (Math.abs(z) >= front - 0.1 && Math.abs(z) <= front + 12.1 && normal.getZ(i) * Math.sign(z) > 0.01) {
      uv.setXY(i, 0.5 + (north ? -x : x) / width, y / height);
    } else {
      // Reuse the plain ashlar courses of a pier for the returns and vault.
      uv.setXY(i, (width / 2 - 84 + z * 0.33) / width, (18 + y * 0.3) / height);
    }
  }
  group.add(mesh);
  return group;
}

/** Keep lighting and real shadows on the submerged floor. A second transparent
 * surface adds traveling wave fronts, caustics and aerated water below each jet. */
function addPool(group: THREE.Group, radius: number, surface: number) {
  const disc = new THREE.CircleGeometry(radius, 96).rotateX(-Math.PI / 2);
  const base = new THREE.Mesh(disc, new THREE.MeshPhongMaterial({
    color: 0x53afb0, emissive: 0x042022, specular: 0x84beba, shininess: 38,
  }));
  base.receiveShadow = true;
  base.position.y = surface - 0.04;
  const time = { value: 0 };
  const water = new THREE.Mesh(disc, new THREE.ShaderMaterial({
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), time,
      radius: { value: radius }, splash: { value: splashRadius },
    },
    transparent: true, depthWrite: false, fog: true,
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec2 pool;
      void main() {
        pool = position.xz;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      varying vec2 pool;
      uniform float time, radius, splash;
      void main() {
        float r = length(pool);
        vec2 q = pool * 3.6 + sin(pool.yx * 2.8 + vec2(time, -time) * 0.8);
        float wave = sin(q.x + q.y * 0.7 + time) + cos(q.y - time * 0.65)
                   + 0.6 * sin(q.x * 1.7 - q.y * 1.3 + time * 1.5);
        float glint = 1. - smoothstep(0., 0.34, abs(wave));
        float crest = max(0., cos(r * 6.6 + 0.48 * wave - time * 2.8));
        float light = glint * 0.42 + pow(crest, 8.) * 0.39;
        // Fold the pool into eight identical sectors to locate the nearest splash.
        float angle = mod(atan(pool.y, pool.x) + 0.392699, 0.785398) - 0.392699;
        float d = length(r * vec2(cos(angle), sin(angle)) - vec2(splash, 0.));
        float foam = 1. - smoothstep(0., 1.06, d + 0.18 * wave);
        float bubbles = 1. - smoothstep(0., 1.25, abs(r - 1.68) + 0.28 * wave);
        light += foam * 0.91 + bubbles * 0.67;
        float rim = smoothstep(radius - 2.2, radius, r + 0.25 * wave);
        vec3 teal = mix(vec3(0.16, 0.68, 0.62), vec3(0.028, 0.13, 0.16), rim);
        vec3 color = mix(teal, vec3(0.97, 1., 0.92), min(light, 1.));
        gl_FragColor = vec4(color, min(0.93, 0.19 + light * 0.73 + rim * 0.46));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  }));
  water.position.y = surface;
  water.renderOrder = -1;
  group.add(base, water);
  return time;
}

/** Backlit spray catches the sun around the narrow jets. The same soft falloff
 * draws a broad mist near the nozzle and a smaller halo at the plume's crest. */
function addMist(group: THREE.Group, surface: number) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const haze = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  haze.addColorStop(0, '#ffffefbb');
  haze.addColorStop(0.4, '#e2ffff7a');
  haze.addColorStop(1, '#dcffff00');
  ctx.fillStyle = haze;
  ctx.fillRect(0, 0, 64, 64);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const mist = new THREE.SpriteMaterial({ map, depthWrite: false });
  for (const [y, w, h] of [
    [0.76, 5.8, 1.3], [3.74, 3.85, 8.5], [4.38, 1.65, 9.2], [7.55, 2.53, 4.3],
  ]) {
    const plume = new THREE.Sprite(mist);
    plume.position.y = surface + y;
    plume.scale.set(w, h, 1);
    group.add(plume);
  }
  return mist;
}

/** Build one mesh for the low outer wall, the descending seats, the eight
 * capped piers and the nozzle disc. Granite has flecks rather than brick courses. */
function addBasin(group: THREE.Group) {
  const masonry = new Parts();
  const radius = steps[0].outer;
  const shadow = 0x665f69, granite = 0xb8aeaa, edge = 0xfff0d6;
  const profile = (points: number[][], color: number) => {
    masonry.add(new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), 96), color);
  };
  const band = (r: number, bottom: number, top: number, color: number) =>
    profile([[r, bottom], [r, top]], color);
  band(radius, 0, 0.14, shadow);
  profile([[radius, 0.14], [radius, 0.24], [radius - 0.14, 0.32]], granite);
  band(radius - 0.14, 0.32, 0.91, granite);
  band(radius - 0.14, 0.91, 1, shadow);
  profile([[radius - 0.14, 1], [radius, 1.06], [radius, 1.18], [radius - 0.04, steps[0].top]], edge);

  // Dark beds between staggered wedge stones. Slim bevels on the inner
  // edges catch the light across the far side of the pool.
  const shades = [0xe3d9c8, 0xcfc7c0, 0xeaddcc, 0xdacfc1, 0xd4cac1];
  for (const [row, { outer, inner, top }] of steps.entries()) {
    const bottom = steps[row + 1]?.top ?? 0;
    const count = 48 - 4 * row, sector = TAU / count;
    profile([[outer, top - 0.018], [inner, top - 0.018]], shadow);
    profile([[inner + 0.06, top], [inner, top - 0.06]], edge);
    band(inner, top - 0.06, bottom, row === 0 ? 0x8b8080 : 0x766e77);
    for (let i = 0; i < count; i++) {
      const a = (i + row * 0.5) * sector;
      masonry.add(new THREE.RingGeometry(inner + 0.055, outer - (row ? 0.01 : 0.04), 4, 1, a, sector - 0.004)
        .rotateX(-Math.PI / 2).translate(0, top, 0), shades[(i * 7 + row) % shades.length]);
      if (!row) {
        masonry.add(new THREE.BoxGeometry(0.04, 0.59, 0.03)
          .translate(0, 0.615, radius - 0.14).rotateY(a + Math.PI / 2), shadow);
      }
    }
  }

  for (const { angle } of piers) {
    const place = (part: THREE.BufferGeometry, y: number, color: number, offset = 0) =>
      masonry.add(part.translate(0, y, pierRadius + offset).rotateY(Math.PI / 2 - angle), color);
    const block = (y: number, h: number, width: number, color: number) =>
      place(new THREE.BoxGeometry(width, h, width), y, color);
    const taper = (y: number, h: number, bottom: number, top: number, color: number) =>
      place(new THREE.CylinderGeometry(top / Math.SQRT2, bottom / Math.SQRT2, h, 4, 1, false, Math.PI / 4), y, color);
    block(0.17, 0.34, 1.58, 0x8c8587);
    taper(0.47, 0.26, 1.56, 1.28, granite);
    block(0.65, 0.1, 1.32, shadow);
    block(1.08, 0.76, 1.18, 0xc7b7a0);
    for (const sign of [-1, 1]) {
      place(new THREE.BoxGeometry(0.91, 0.52, 0.035), 1.09, 0x85766a, sign * 0.59);
      place(new THREE.BoxGeometry(0.78, 0.41, 0.045), 1.08, 0xe0c9a4, sign * 0.61);
    }
    place(new THREE.CylinderGeometry(0.1, 0.14, 0.16, 10).rotateX(-Math.PI / 2), spoutHeight, 0x725639, -0.68);
    block(1.49, 0.12, 1.36, shadow);
    block(1.61, 0.15, 1.55, 0xd0c5b4);
    taper(1.79, 0.22, 1.42, 0.88, 0x76727a);
    place(new THREE.CylinderGeometry(0.27, 0.39, 0.14, 12), 1.97, 0x514e56);
  }
  band(1.46, 0, 0.35, 0x53525d);
  profile([[1.46, 0.35], [1.4, 0.42], [1.25, 0.42]], 0xc1b8a8);
  masonry.add(new THREE.CylinderGeometry(1.26, 1.26, 0.08, 48).translate(0, 0.37, 0), 0x71777a);

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#faf8f6';
  c.fillRect(0, 0, 128, 128);
  let seed = 631;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  c.fillStyle = '#51495724';
  for (let i = 0; i < 2100; i++) c.fillRect(rand() * 128, rand() * 128, 1 + rand() * 2, 1.5);
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(4, 4);
  map.colorSpace = THREE.SRGBColorSpace;
  group.add(masonry.stonework(new THREE.MeshLambertMaterial({ vertexColors: true, map })));
}

function addFountain(scene: THREE.Object3D) {
  const { x, z, rx, rz } = fountainBasin;
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.scale.z = rz / rx;
  scene.add(group);
  addBasin(group);
  const poolTime = addPool(group, poolRadius, waterLevel);
  const mist = addMist(group, waterLevel);

  // Draw the coherent portion of each stream in one mesh, then let
  // individual drops break away and fall along the same parabola.
  const tubes: THREE.BufferGeometry[] = [];
  const jets = [...streams, ...plume].map(({ x, z, from, to, start, arc, central, end }) => {
    const point = (r: number, h: number) => new THREE.Vector3(x * r, h, z * r);
    const curve = new THREE.QuadraticBezierCurve3(
      point(from, start), point((from + to) / 2, (start + waterLevel) / 2 + 2 * arc), point(to, waterLevel),
    );
    const stream = new THREE.QuadraticBezierCurve3(curve.v0, curve.v0.clone().lerp(curve.v1, end), curve.getPoint(end));
    tubes.push(new THREE.TubeGeometry(stream, 16, central ? 0.048 : 0.042, 5));
    return { curve, central, speed: Math.sqrt(9.81 / (8 * arc)) };
  });
  const flow = new THREE.Mesh(mergeGeometries(tubes), new THREE.MeshBasicMaterial({
    color: 0xddfaff, transparent: true, opacity: 0.68, depthWrite: false,
  }));
  const drops = 56;
  const spray = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1),
    new THREE.MeshBasicMaterial({ color: 0xf1ffff, transparent: true, opacity: 0.78, depthWrite: false }), jets.length * drops);
  const ripples = new THREE.InstancedMesh(new THREE.RingGeometry(0.95, 1, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.49, depthWrite: false }), streams.length);
  group.add(flow, spray, ripples);
  const pos = new THREE.Vector3(), matrix = new THREE.Matrix4(), tint = new THREE.Color(), white = new THREE.Color();
  return (seconds: number, playerX: number, playerZ: number) => {
    if (Math.hypot(playerX - x, playerZ - z) > 180) return;
    poolTime.value = seconds;
    mist.opacity = 0.87 + 0.07 * Math.sin(seconds * 5);
    for (const [i, { curve, central, speed }] of jets.entries()) {
      if (!central) {
        const phase = (seconds * 0.83 + i * 0.38) % 1;
        const r = 0.31 + phase * 1.44;
        ripples.setMatrixAt(i, matrix.makeScale(r, 1, r).setPosition(curve.v2.x, waterLevel + 0.03, curve.v2.z));
        ripples.setColorAt(i, tint.setHex(0x509492).lerp(white, 1 - phase ** 2));
      }
      for (let j = 0; j < drops; j++) {
        const id = i * drops + j;
        const t = (seconds * speed + i * 0.279 + j / drops) % 1;
        curve.getPoint(t, pos);
        const spread = (central ? 1.29 : 0.42) * t * Math.sin(id * 31);
        pos.x += Math.cos(id * 7) * spread;
        pos.y += Math.sin(id * 17) * t * (1 - t) * (central ? 4.1 : 0.5);
        pos.z += Math.sin(id * 7) * spread;
        const size = (central ? 0.026 : 0.019) + (j % 4) * 0.008;
        const stretch = central ? 1.48 + 8 * Math.abs(t - 0.5) : 1.5;
        spray.setMatrixAt(id, matrix.makeScale(size, size * stretch, size).setPosition(pos));
      }
    }
    spray.instanceMatrix.needsUpdate = ripples.instanceMatrix.needsUpdate = true;
    ripples.instanceColor!.needsUpdate = true;
  };
}

export function addLandmarks(scene: THREE.Scene) {
  const marbleArch = new THREE.MeshLambertMaterial({ vertexColors: true, map: archMarbleTexture() });
  const gateway = addArch(scene, marbleArch);
  const fountain = addFountain(scene);
  return (seconds: number, x: number, z: number) => {
    // Once the student exits north, the following camera would otherwise
    // pass through the cornice and hide Washington Square North entirely.
    const opacity = THREE.MathUtils.smoothstep(z, arch.b.minY - 8, arch.b.minY);
    gateway.visible = opacity > 0;
    if (marbleArch.transparent !== (opacity < 1)) {
      marbleArch.transparent = opacity < 1;
      marbleArch.needsUpdate = true;
    }
    marbleArch.opacity = opacity;
    fountain(seconds, x, z);
  };
}
