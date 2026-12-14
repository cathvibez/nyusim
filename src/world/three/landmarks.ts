import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { arch, archPiers, fountainBasin } from '../mapData';
import { boundsOf } from '../geometry';
import { makeMarbleTexture } from '../../compare/textures';

const TAU = Math.PI * 2;
const marble = 0xfffdf9, trim = 0xffffff, stone = 0xded5c9, joint = 0x9f948c;

/** Bake the many small architectural details into a single colored mesh per material. */
class Parts {
  private pieces: THREE.BufferGeometry[] = [];

  add(geometry: THREE.BufferGeometry, color: number) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    const rgb = new THREE.Color(color);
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

function addArch(scene: THREE.Scene, material: THREE.Material) {
  const { minX, maxX, minY, maxY } = arch.b;
  const width = maxX - minX, depth = maxY - minY, front = depth / 2;
  const pier = boundsOf(archPiers(arch)[0]).maxX - minX;
  const radius = width / 2 - pier, spring = 8.9;
  const group = new THREE.Group();
  group.position.set(minX + width / 2, 0, minY + front);
  scene.add(group);

  const facade = new Parts();
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, color: number) =>
    facade.add(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), color);
  const rosette = (x: number, y: number, r: number) => {
    facade.add(new THREE.CircleGeometry(r, 16).translate(x, y, front + 0.14), joint);
    facade.add(new THREE.TorusGeometry(r, 0.12 * r, 4, 16).translate(x, y, front + 0.18), trim);
    for (let i = 0; i < 8; i++) {
      facade.add(new THREE.OctahedronGeometry(r).scale(0.41, 0.17, 0.15)
        .translate(r * 0.5, 0, 0).rotateZ(i * TAU / 8).translate(x, y, front + 0.17), marble);
    }
  };
  for (const side of [-1, 1]) {
    const x = side * (width - pier) / 2;
    box(x, 0, 0, pier, 14.8, depth, marble);
    for (const [y, h, lip, color] of [[0, 0.35, 0.25, joint], [0.35, 0.55, 0.18, stone],
      [0.9, 0.22, 0.27, trim], [1.12, 0.16, 0.13, stone], [7.88, 0.13, 0.18, trim],
      [8.25, 0.17, 0.1, joint], [8.42, 0.33, 0.44, trim], [8.75, 0.16, 0.61, marble]]) {
      box(x, y, 0, pier + lip, h, depth + lip, color);
    }

    // Recessed niches with carved figures, pilasters and wreaths above.
    box(x, 1.12, front, 3.2, 6.7, 0.08, 0xd6ccc5);
    for (const dx of [-1.85, 1.85]) box(x + dx, 1.12, front, 0.48, 7.13, 0.42, trim);
    box(x, 1.12, front, 2.45, 1.12, 1.4, stone);
    box(x, 2.13, front, 2.56, 0.12, 1.55, joint);
    box(x, 2.24, front, 2.72, 0.24, 1.68, trim);
    facade.add(new THREE.CylinderGeometry(0.56, 1.06, 3.24, 7).translate(x, 4.13, front + 0.12), stone);
    facade.add(new THREE.CylinderGeometry(0.7, 0.49, 1.52, 7).translate(x, 5.09, front + 0.65), marble);
    facade.add(new THREE.DodecahedronGeometry(0.57).translate(x, 6.38, front + 0.57), trim);
    for (const s of [-1, 1]) {
      box(x + s * 0.29, 2.48, front + 0.94, 0.46, 2, 0.67, marble);
      facade.add(new THREE.BoxGeometry(0.48, 1.63, 0.62).rotateZ(s * 0.22)
        .translate(x + s * 0.76, 5.02, front + 0.81), trim);
    }
    for (const dx of [-1.85, 1.85]) box(x + dx, 9, front, 0.18, 5.4, 0.43, trim);
    for (const y of [9, 14.2]) box(x, y, front, 3.88, 0.18, 0.43, trim);
    facade.add(new THREE.BoxGeometry(2.45, 2.45, 0.2).rotateZ(Math.PI / 4).translate(x, 11.7, front), stone);
    rosette(x, 11.7, 0.95);
    for (const r of [1.17, 1.41]) {
      facade.add(new THREE.TorusGeometry(r, 0.12, 5, 24).translate(x, 11.7, front + 0.13), trim);
    }
    for (const s of [-1, 1]) {
      facade.add(new THREE.BoxGeometry(1.96, 0.38, 0.36).rotateZ(s * 0.44)
        .translate(x + s * 0.78, 13.64, front + 0.12), marble);
    }
  }

  // A semicircular opening goes all the way through, directly above the collision gap.
  const vault = new THREE.Shape();
  vault.absarc(0, 0, radius, Math.PI, 0, true);
  vault.lineTo(radius, 14.8 - spring);
  vault.lineTo(-radius, 14.8 - spring);
  facade.add(new THREE.ExtrudeGeometry(vault, { depth, bevelEnabled: false }).translate(0, spring, -front), marble);
  facade.add(new THREE.RingGeometry(radius, radius + 1.13, 32, 1, 0, Math.PI).translate(0, spring, front + 0.05), joint);
  for (let i = 0; i < 17; i++) {
    facade.add(new THREE.RingGeometry(radius + 0.12, radius + 1, 3, 1, i * Math.PI / 17, Math.PI / 17 - 0.012)
      .translate(0, spring, front + 0.09), i % 2 ? marble : trim);
  }
  box(0, 13, front, 1.26, 1.68, 0.86, stone);
  for (let i = -1; i <= 1; i++) box(i * 0.32, 13.1, front + 0.44, 0.16, 1.4, 0.15, trim);
  for (const z of [-front + 0.15, 0, front - 0.15]) {
    facade.add(new THREE.TorusGeometry(radius, 0.15, 5, 28, Math.PI).translate(0, spring, z), stone);
  }
  facade.add(new THREE.TorusGeometry(radius + 1.1, 0.13, 5, 32, Math.PI).translate(0, spring, front + 0.09), trim);

  // Dentils, cornice, attic and capped parapet.
  const band = (y: number, h: number, lip: number, color: number) =>
    box(0, y, 0, width + lip, h, depth + lip, color);
  band(14.8, 0.63, 0.12, joint);
  for (let i = -15; i <= 15; i++) box(i * 0.61, 14.83, front + 0.13, 0.38, 0.6, 0.4, marble);
  band(15.43, 0.46, 1.18, trim);
  band(15.89, 0.11, 0.73, joint);
  band(16, 0.21, 0.52, stone);
  band(16.21, 2.7, 0, marble);
  band(16.22, 0.18, 0.38, trim);
  for (const x of [-6.73, 0, 6.73]) {
    const w = x ? 4.29 : 8;
    box(x, 16.5, front, w, 2.04, 0.12, stone);
    box(x, 16.74, front, w - 0.48, 1.56, 0.2, trim);
    if (x) {
      // Swags carved into each end of the attic.
      for (let i = -5; i <= 5; i++) {
        facade.add(new THREE.OctahedronGeometry(0.27).scale(1, 0.74, 0.7)
          .translate(x + i * 0.28, 17.06 + i * i * 0.038, front + 0.16), stone);
      }
    } else {
      for (let i = -3; i <= 3; i++) rosette(i * 1.02, 17.52, 0.39);
    }
  }
  band(18.91, 0.22, 0.37, joint);
  band(19.13, 0.46, 0.86, trim);
  for (const sign of [-1, 1]) {
    box(0, 19.59, sign * front, width + 0.54, 0.45, 0.54, trim);
    box(sign * width / 2, 19.59, 0, 0.54, 0.45, depth - 0.54, trim);
  }
  group.add(facade.stonework(material));
  return group;
}

/** Keep lighting and real shadows on the submerged floor. A second transparent
 * surface adds traveling wave fronts, caustics and aerated water below each jet. */
function addPool(group: THREE.Group, radius: number, surface: number) {
  const disc = new THREE.CircleGeometry(radius, 64).rotateX(-Math.PI / 2);
  const base = new THREE.Mesh(disc, new THREE.MeshPhongMaterial({
    color: 0x328282, emissive: 0x001118, specular: 0x7fc4cc, shininess: 42,
  }));
  base.receiveShadow = true;
  base.position.y = surface - 0.04;
  const time = { value: 0 };
  const water = new THREE.Mesh(disc, new THREE.ShaderMaterial({
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), time },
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
      uniform float time;
      void main() {
        float r = length(pool);
        vec2 q = pool * 3.6 + sin(pool.yx * 2.8 + vec2(time, -time) * 0.8);
        float wave = sin(q.x + q.y * 0.7 + time) + cos(q.y - time * 0.65)
                   + 0.6 * sin(q.x * 1.7 - q.y * 1.3 + time * 1.5);
        float glint = 1. - smoothstep(0., 0.34, abs(wave));
        float crest = max(0., cos(r * 6.6 + 0.48 * wave - time * 2.8));
        float light = glint * 0.31 + pow(crest, 10.) * 0.48;
        // Fold the pool into eight identical sectors to locate the nearest splash.
        float angle = mod(atan(pool.y, pool.x), 0.785398) - 0.392699;
        float d = length(r * vec2(cos(angle), sin(angle)) - vec2(4.2, 0.));
        float foam = 1. - smoothstep(0., 1.28, d + 0.21 * wave);
        float bubbles = 1. - smoothstep(0., 1.55, abs(r - 2.15) + 0.28 * wave);
        light += foam * 0.78 + bubbles * 0.43;
        float rim = smoothstep(8.3, 10.4, r);
        vec3 teal = mix(vec3(0.18, 0.55, 0.49), vec3(0.02, 0.11, 0.15), rim);
        vec3 color = mix(teal, vec3(0.97, 1., 0.92), min(light, 1.));
        gl_FragColor = vec4(color, min(0.93, 0.14 + light * 0.73 + rim * 0.38));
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
  haze.addColorStop(0.4, '#e2ffff55');
  haze.addColorStop(1, '#dcffff00');
  ctx.fillStyle = haze;
  ctx.fillRect(0, 0, 64, 64);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const mist = new THREE.SpriteMaterial({ map, depthWrite: false });
  for (const [y, w, h] of [[1.72, 5.8, 3.2], [7.15, 2.5, 2.8]]) {
    const plume = new THREE.Sprite(mist);
    plume.position.y = surface + y;
    plume.scale.set(w, h, 1);
    group.add(plume);
  }
  return mist;
}

function addFountain(scene: THREE.Scene, material: THREE.Material) {
  const { x, z, rx, rz } = fountainBasin;
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  // Build circularly, then match the basin's existing elliptical collision footprint.
  group.scale.z = rz / rx;
  scene.add(group);

  const masonry = new Parts();
  const surface = 0.54;
  // Revolve the stepped stone profile around the pool, leaving the water recessed.
  const rim = [
    [rx, 0], [rx, 0.25], [rx - 0.38, 0.33], [rx - 0.49, 0.44], [rx - 0.49, 1.25],
    [rx - 0.28, 1.34], [rx - 0.28, 1.5], [rx - 1.43, 1.5], [rx - 1.43, 1.34],
    [rx - 1.31, 1.25], [rx - 1.31, 0.81], [rx - 2.08, 0.78], [rx - 2.08, 0.05],
  ];
  masonry.add(new THREE.LatheGeometry(rim.map(([r, y]) => new THREE.Vector2(r, y)), 64), stone);
  // Projecting lips catch highlights, with narrow dark reveals below the ledges.
  const course = (radius: number, y: number, h: number, color: number) =>
    masonry.add(new THREE.CylinderGeometry(radius, radius, h, 64, 1, true).translate(0, y, 0), color);
  course(rx + 0.01, 0.09, 0.18, 0x807574);
  course(rx - 0.44, 0.53, 0.14, joint);
  course(rx - 0.46, 1.17, 0.14, joint);
  course(rx - 0.25, 1.41, 0.13, trim);
  for (const [r, y] of [[rx - 0.38, 0.35], [rx - 0.28, 1.48], [rx - 1.4, 1.46], [rx - 2.04, 0.77]]) {
    masonry.add(new THREE.TorusGeometry(r, 0.066, 5, 64).rotateX(Math.PI / 2).translate(0, y, 0), trim);
  }
  for (let i = 0; i < 32; i++) {
    const a = TAU * i / 32;
    masonry.add(new THREE.RingGeometry(rx - 1.46, rx - 0.26, 4, 1, a, TAU / 32 - 0.008)
      .rotateX(-Math.PI / 2).translate(0, 1.52, 0), i % 3 ? marble : 0xf2eae2);
    masonry.add(new THREE.BoxGeometry(0.054, 0.6, 0.06).translate(0, 0.86, rx - 0.49).rotateY(a), joint);
  }
  for (let i = 0; i < 8; i++) {
    const a = TAU * (i + 0.5) / 8;
    for (const [y, h, span, color] of [[0.9, 1.8, 1.66, stone], [0.2, 0.26, 1.91, joint],
      [0.4, 0.14, 1.78, trim], [1.67, 0.15, 1.8, joint], [1.83, 0.18, 1.92, marble], [2, 0.16, 1.45, trim]]) {
      masonry.add(new THREE.BoxGeometry(span, h, span + 0.33).translate(0, y, rx - 0.96).rotateY(a), color);
    }
  }
  masonry.add(new THREE.CylinderGeometry(2, 1.93, 0.8, 36).translate(0, surface + 0.19, 0), stone);
  course(2.01, surface + 0.17, 0.25, joint);
  masonry.add(new THREE.CylinderGeometry(2.09, 2.1, 0.13, 36).translate(0, surface + 0.61, 0), marble);
  masonry.add(new THREE.CylinderGeometry(0.3, 0.42, 0.41, 12).translate(0, surface + 0.8, 0), 0x916a47);
  group.add(masonry.stonework(material));

  const poolTime = addPool(group, rx - 2, surface);
  const mist = addMist(group, surface);

  // A tall central plume and a corona of smaller parabolic jets. The fine jets
  // separate into droplets at the crest, then splash into widening rings.
  const jets: THREE.QuadraticBezierCurve3[] = [];
  const streams: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 11; i++) {
    const high = i < 3;
    const a = (i + 0.5) * TAU / (high ? 3 : 8);
    const point = (r: number, h: number) => new THREE.Vector3(Math.cos(a) * r, surface + h, Math.sin(a) * r);
    const r = high ? 1.04 : 4.2;
    const jet = new THREE.QuadraticBezierCurve3(
      point(0, 1), point(r / 2, high ? 14.4 - i * 0.68 : 7 + 0.4 * Math.sin(i)), point(r, 0),
    );
    jets.push(jet);
    const length = high ? 0.28 : 0.49;
    const stream = new THREE.QuadraticBezierCurve3(jet.v0, jet.v0.clone().lerp(jet.v1, length), jet.getPoint(length));
    streams.push(new THREE.TubeGeometry(stream, 10, high ? 0.044 : 0.052, 5));
  }
  const flow = new THREE.Mesh(mergeGeometries(streams), new THREE.MeshBasicMaterial({
    color: 0xf3ffff, transparent: true, opacity: 0.58, depthWrite: false,
  }));
  const drops = 42;
  const spray = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1),
    new THREE.MeshBasicMaterial({ color: 0xedffff, transparent: true, opacity: 0.82, depthWrite: false }), jets.length * drops);
  const ripples = new THREE.InstancedMesh(new THREE.RingGeometry(0.96, 1, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.45, depthWrite: false }), jets.length);
  group.add(flow, spray, ripples);
  const pos = new THREE.Vector3(), matrix = new THREE.Matrix4(), tint = new THREE.Color(), white = new THREE.Color();
  return (seconds: number, playerX: number, playerZ: number) => {
    if (Math.hypot(playerX - x, playerZ - z) > 180) return;
    poolTime.value = seconds;
    mist.opacity = 0.47 + 0.08 * Math.sin(seconds * 5);
    for (const [i, jet] of jets.entries()) {
      const phase = seconds * 0.8 + i * 0.38;
      const r = 0.35 + (phase % 1) * 2.1;
      ripples.setMatrixAt(i, matrix.makeScale(r, 1, r).setPosition(jet.v2.x, surface + 0.05, jet.v2.z));
      ripples.setColorAt(i, tint.setHex(0x56a9b1).lerp(white, 1 - (phase % 1) ** 3));
      for (let j = 0; j < drops; j++) {
        const id = i * drops + j;
        const t = (phase * (i < 3 ? 0.51 : 0.76) + j / drops) % 1;
        jet.getPoint(t, pos);
        const spread = t * (0.42 + 0.68 * Math.sin(id * 31));
        pos.x += Math.cos(id * 7) * spread;
        pos.y += Math.sin(id * 17) * t * (1 - t) * 1.8;
        pos.z += Math.sin(id * 7) * spread;
        const size = 0.033 + (j % 4) * 0.012;
        spray.setMatrixAt(id, matrix.makeScale(size, size * 1.6, size).setPosition(pos));
      }
    }
    spray.instanceMatrix.needsUpdate = ripples.instanceMatrix.needsUpdate = true;
    ripples.instanceColor!.needsUpdate = true;
  };
}

export function addLandmarks(scene: THREE.Scene) {
  const stonework = new THREE.MeshLambertMaterial({ vertexColors: true, map: makeMarbleTexture() });
  const marbleArch = stonework.clone();
  const gateway = addArch(scene, marbleArch);
  const fountain = addFountain(scene, stonework);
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
