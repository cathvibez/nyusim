import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { arch, archPiers, fountainBasin } from '../mapData';
import { boundsOf } from '../geometry';
import { pierRadius, piers, plume, poolRadius, splashRadius, spoutHeight, steps, streams, waterLevel } from '../fountainDesign';

const TAU = Math.PI * 2;

// Bright Tuckahoe white marble tones for the Arch. Slight diffuse gain (>1) keeps
// the north-backlit south façade crisp ivory-white against the beige towers and sky
// while scaling down naturally into moonlight and uplighting at dusk and night.
// Keep the south face ivory, but leave enough headroom for the relief to read
// at gameplay distance instead of collapsing into a single white silhouette.
const archBright = 0xf7f0e4, archMarble = 0xeee5d8, archStone = 0xd8cabc;
const archCarve = 0xb4a397, archShadow = 0x91817a, archDeep = 0x786b64;

/** Crisp white Tuckahoe marble ashlar courses with subtle sunlit course edges. */
function archMarbleTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fcfaf6';
  ctx.fillRect(0, 0, 256, 256);
  const rows = 8, rh = 256 / rows;
  const blocks = ['#ffffff', '#faf7f1', '#f5f0e7', '#fdfbf7'];
  for (let r = 0; r < rows; r++) {
    const off = r % 2 ? 32 : 0;
    for (let col = -1; col < 5; col++) {
      const x = col * 64 + off, y = r * rh;
      ctx.fillStyle = blocks[(r * 3 + col + 4) % blocks.length];
      ctx.fillRect(x, y, 63, rh - 1);
      // Fine sunlit upper arris and subtle mortar seam on each ashlar block.
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.fillRect(x + 1, y + 1, 61, 1.5);
      ctx.fillStyle = 'rgba(116, 106, 98, 0.24)';
      ctx.fillRect(x + 63, y, 1, rh);
    }
    ctx.fillStyle = 'rgba(102, 92, 85, 0.3)';
    ctx.fillRect(0, r * rh, 256, 1.5);
  }
  // Delicate crystalline marble grain so large piers read as dressed stone.
  let seed = 19;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = rand() < 0.55 ? 'rgba(255,255,255,0.22)' : 'rgba(128,118,110,0.08)';
    ctx.fillRect(rand() * 256, rand() * 256, 2 + rand() * 5, 1.5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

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

function addArch(scene: THREE.Scene, material: THREE.Material) {
  const { minX, maxX, minY, maxY } = arch.b;
  const osmW = maxX - minX, osmD = maxY - minY;
  // Keep the inner archway opening aligned with archPiers(arch) collision while giving
  // the monument heroic height and bold projecting cornices so it commands the skyline.
  const collisionPier = boundsOf(archPiers(arch)[0]).maxX - minX;
  const radius = osmW / 2 - collisionPier;
  const pier = collisionPier + 0.58;
  const width = 2 * (radius + pier);
  const depth = osmD + 0.56;
  const front = depth / 2;
  const spring = 11.15;
  const archTop = 17.55;
  const group = new THREE.Group();
  group.position.set(minX + osmW / 2, 0, minY + osmD / 2);
  scene.add(group);

  const facade = new Parts();
  const gainFor = (c: number) =>
    c === archBright ? 1.22 : c === archMarble ? 1.16 : c === archStone ? 1.08 : c === archCarve ? 0.98 : c === archShadow ? 0.86 : 0.72;
  // Slightly cool-ivory balance counters the warm peach bounce light so the south
  // façade reads as bright white Tuckahoe marble rather than dusty tan sandstone.
  const add = (g: THREE.BufferGeometry, color: number) => {
    const gain = gainFor(color);
    const cool = color === archBright || color === archMarble ? 1.03 : 1;
    const tinted = new THREE.Color(color);
    tinted.setRGB(tinted.r * gain * 0.99, tinted.g * gain * 1.01, tinted.b * gain * cool);
    facade.addColor(g, tinted);
  };
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, color: number) =>
    add(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), color);

  const rosette = (x: number, y: number, z: number, r: number, dir = 1, petals = 10) => {
    const faceZ = z + dir * 0.14;
    const disc = new THREE.CircleGeometry(r * 1.05, 18);
    if (dir < 0) disc.rotateY(Math.PI);
    add(disc.translate(x, y, faceZ), archDeep);
    add(new THREE.TorusGeometry(r, 0.14 * r, 5, 18).translate(x, y, z + dir * 0.2), archBright);
    for (let i = 0; i < petals; i++) {
      add(new THREE.OctahedronGeometry(r).scale(0.42, 0.18, 0.18)
        .translate(r * 0.48, 0, 0).rotateZ(i * TAU / petals).translate(x, y, z + dir * 0.22), archBright);
    }
    add(new THREE.OctahedronGeometry(r * 0.26).scale(1, 1, 0.7).translate(x, y, z + dir * 0.26), archStone);
  };

  // Sculpted Washington statue on a stepped classical pedestal inside a framed niche.
  const addStatue = (x: number, side: number) => {
    const f = front;
    // Deep shadowed niche recess & inner framed marble surround.
    box(x, 1.9, f + 0.02, 3.65, 8.35, 0.16, archDeep);
    box(x, 2.05, f + 0.08, 3.25, 7.95, 0.14, archCarve);
    // Arched pedimented canopy above the statue head.
    box(x, 9.85, f + 0.16, 3.7, 0.28, 0.44, archShadow);
    box(x, 10.1, f + 0.22, 3.92, 0.28, 0.56, archBright);
    // Stepped molded pedestal with carved front inscription tablet.
    box(x, 1.85, f + 0.46, 2.95, 0.34, 1.32, archStone);
    box(x, 2.19, f + 0.44, 2.68, 1.38, 1.18, archMarble);
    box(x, 2.42, f + 0.99, 2.05, 0.92, 0.14, archCarve);
    box(x, 2.52, f + 1.05, 1.72, 0.72, 0.12, archBright);
    box(x, 3.57, f + 0.48, 2.86, 0.16, 1.36, archShadow);
    box(x, 3.73, f + 0.52, 3.12, 0.3, 1.54, archBright);

    // Allegorical carved wing/foliage backing relief behind Washington (as on the real Arch).
    for (const s of [-1, 1]) {
      add(new THREE.BoxGeometry(0.74, 2.55, 0.3).rotateZ(s * 0.22)
        .translate(x + s * 0.88, 6.45, f + 0.34), archCarve);
      add(new THREE.BoxGeometry(0.54, 1.95, 0.24).rotateZ(s * 0.14)
        .translate(x + s * 0.64, 7.05, f + 0.42), archStone);
    }
    // Statue figure: stepped classical cloak, boots/legs, belted coat, draped mantle & sculpted head.
    add(new THREE.CylinderGeometry(0.54, 0.94, 2.55, 10).translate(x, 5.3, f + 0.62), archStone);
    for (const s of [-1, 1]) {
      add(new THREE.CylinderGeometry(0.24, 0.28, 2.25, 8).translate(x + s * 0.28, 5.15, f + 0.88), archBright);
    }
    // Waist sash shadow crease & sculpted frock coat torso.
    add(new THREE.CylinderGeometry(0.58, 0.56, 0.18, 10).translate(x, 6.45, f + 0.8), archCarve);
    add(new THREE.CylinderGeometry(0.64, 0.5, 1.58, 10).translate(x, 7.28, f + 0.82), archBright);
    // Draped shoulder mantle & lapels.
    add(new THREE.CylinderGeometry(0.74, 0.58, 0.46, 10).scale(1.12, 1, 0.72).translate(x, 7.82, f + 0.82), archBright);
    // Arms: east statue holds a ceremonial sword, west rests in a statesman pose.
    add(new THREE.CylinderGeometry(0.2, 0.17, 1.72, 7).rotateZ(-0.18)
      .translate(x - 0.76, 7.08, f + 0.86), archBright);
    add(new THREE.CylinderGeometry(0.2, 0.17, 1.68, 7).rotateZ(side > 0 ? 0.28 : 0.14)
      .translate(x + 0.76, 7.12, f + 0.9), archBright);
    if (side > 0) {
      add(new THREE.CylinderGeometry(0.05, 0.07, 2.45, 6).rotateZ(0.14)
        .translate(x + 0.98, 6.1, f + 1.12), archStone);
    }
    // Sculpted neck shadow & classical head/hair silhouette.
    add(new THREE.CylinderGeometry(0.24, 0.3, 0.32, 8).translate(x, 8.22, f + 0.82), archCarve);
    add(new THREE.SphereGeometry(0.46, 10, 8).scale(0.92, 1.14, 0.96).translate(x, 8.76, f + 0.84), archBright);
  };

  for (const side of [-1, 1]) {
    const x = side * (radius + pier / 2);
    // Main pier core shaft.
    box(x, 0, 0, pier, archTop, depth, archMarble);

    // Heavy stepped base plinths & impost moldings wrapping all four sides of each pier.
    for (const [y, h, lip, color] of [
      [0, 0.42, 0.56, archShadow],
      [0.42, 0.72, 0.42, archStone],
      [1.14, 0.24, 0.52, archBright],
      [1.38, 0.32, 0.26, archMarble],
      [1.7, 0.2, 0.36, archShadow],
      [10.22, 0.18, 0.22, archBright],
      [10.4, 0.22, 0.14, archShadow],
      [10.62, 0.42, 0.62, archBright],
      [11.04, 0.28, 0.88, archMarble],
      [11.32, 0.14, 0.42, archStone],
    ]) {
      box(x, y, 0, pier + lip, h, depth + lip, color);
    }

    // Paired fluted classical pilasters flanking the front and rear of each pier.
    for (const dir of [1, -1]) {
      const faceZ = dir * front;
      for (const dx of [-pier * 0.41, pier * 0.41]) {
        const px = x + dx;
        // Pilaster base, shaft, flutes, and Corinthian-style stepped capital.
        box(px, 1.9, faceZ + dir * 0.24, 0.96, 0.42, 0.58, archBright);
        box(px, 2.32, faceZ + dir * 0.18, 0.78, 7.26, 0.44, archMarble);
        for (const fOff of [-0.21, 0, 0.21]) {
          box(px + fOff, 2.55, faceZ + dir * 0.39, 0.08, 6.76, 0.08, archShadow);
        }
        box(px, 9.58, faceZ + dir * 0.22, 0.92, 0.28, 0.52, archStone);
        box(px, 9.86, faceZ + dir * 0.28, 1.06, 0.36, 0.64, archBright);
      }
      // Subtle recessed inner panel on the back (north) face too.
      if (dir < 0) {
        box(x, 2.1, faceZ - 0.04, 3.2, 7.8, 0.1, archCarve);
        box(x, 2.35, faceZ - 0.1, 2.75, 7.3, 0.08, archMarble);
      }
    }

    // Recessed classical panels on the outer side walls and inner passage walls.
    const outerX = x + side * (pier / 2);
    box(outerX + side * 0.04, 2.3, 0, 0.14, 7.5, depth * 0.68, archCarve);
    box(outerX + side * 0.08, 2.6, 0, 0.12, 6.9, depth * 0.56, archMarble);
    box(outerX + side * 0.04, 12.1, 0, 0.14, 4.6, depth * 0.68, archCarve);
    box(outerX + side * 0.08, 12.4, 0, 0.12, 4.0, depth * 0.56, archMarble);
    const innerX = side * radius;
    box(innerX - side * 0.03, 2.2, 0, 0.1, 7.7, depth * 0.68, archShadow);
    box(innerX - side * 0.06, 2.55, 0, 0.08, 7.0, depth * 0.56, archStone);

    // Sculpted Washington statue on the south front of each pier.
    addStatue(x, side);

    // Upper pier carved panels, wreaths, rosettes & laurel garlands (both faces).
    for (const dir of [1, -1]) {
      const fz = dir * front;
      // Molded rectangular surround framing the upper pier panel.
      box(x, 11.72, fz + dir * 0.06, 4.46, 5.42, 0.14, archShadow);
      box(x, 11.96, fz + dir * 0.12, 4.02, 4.94, 0.14, archStone);
      for (const dx of [-2.22, 2.22]) box(x + dx, 11.62, fz + dir * 0.22, 0.28, 5.62, 0.44, archBright);
      for (const y of [11.62, 17.02]) box(x, y, fz + dir * 0.22, 4.72, 0.26, 0.44, archBright);
      // Diamond carved plaque + double molded wreath + oversized multi-petal rosette.
      add(new THREE.BoxGeometry(2.8, 2.8, 0.22).rotateZ(Math.PI / 4)
        .translate(x, 14.42, fz + dir * 0.18), archMarble);
      rosette(x, 14.42, fz + dir * 0.2, 1.08, dir, 12);
      for (const [r, tube, c] of [[1.32, 0.13, archBright], [1.58, 0.11, archStone]] as const) {
        add(new THREE.TorusGeometry(r, tube, 5, 24).translate(x, 14.42, fz + dir * 0.26), c);
      }
      // Draped carved laurel garlands above each medallion.
      for (const s of [-1, 1]) {
        add(new THREE.BoxGeometry(2.15, 0.36, 0.36).rotateZ(s * 0.42)
          .translate(x + s * 0.86, 16.4, fz + dir * 0.22), archBright);
      }
    }
  }

  // Semicircular spandrel wall above the walkable opening.
  const vault = new THREE.Shape();
  vault.absarc(0, 0, radius, Math.PI, 0, true);
  vault.lineTo(radius, archTop - spring);
  vault.lineTo(-radius, archTop - spring);
  add(new THREE.ExtrudeGeometry(vault, { depth, bevelEnabled: false }).translate(0, spring, -front), archMarble);

  // Deeply coffered Roman barrel vault along the underside of the semicircular arch.
  const zBays = 3;
  const bayDepth = (depth - 0.9) / zBays;
  for (let b = 0; b <= zBays; b++) {
    const ribZ = -front + 0.45 + b * bayDepth;
    add(new THREE.TorusGeometry(radius, 0.16, 5, 32, Math.PI).translate(0, spring, ribZ), archBright);
  }
  const radialBays = 9;
  for (let i = 0; i < radialBays; i++) {
    const a0 = (i + 0.5) * Math.PI / radialBays;
    const ca = Math.cos(a0), sa = Math.sin(a0);
    const sx = ca * (radius + 0.04), sy = spring + sa * (radius + 0.04);
    const tang = a0 - Math.PI / 2;
    for (let b = 0; b < zBays; b++) {
      const cz = -front + 0.45 + (b + 0.5) * bayDepth;
      // Dark recessed coffer box + bright molded coffer rim + raised central boss.
      add(new THREE.BoxGeometry(1.16, 0.18, bayDepth * 0.72)
        .rotateZ(tang).translate(sx, sy, cz), archDeep);
      add(new THREE.BoxGeometry(0.84, 0.24, bayDepth * 0.48)
        .rotateZ(tang).translate(sx - ca * 0.03, sy - sa * 0.03, cz), archCarve);
      add(new THREE.OctahedronGeometry(0.24).scale(1, 0.55, 1)
        .rotateZ(tang).translate(sx - ca * 0.08, sy - sa * 0.08, cz), archBright);
    }
  }

  // Stepped molded archivolt, radial voussoirs, spandrel Victory reliefs & eagle keystone.
  for (const dir of [1, -1]) {
    const fz = dir * front;
    const mkRing = (inner: number, outer: number, segs: number, aStart = 0, aLen = Math.PI) => {
      const g = new THREE.RingGeometry(inner, outer, segs, 1, aStart, aLen);
      if (dir < 0) g.rotateY(Math.PI);
      return g;
    };
    // Crisp dark inner shadow groove + outer shadow surround.
    add(mkRing(radius, radius + 1.38, 36).translate(0, spring, fz + dir * 0.07), archDeep);
    for (let i = 0; i < 19; i++) {
      const a = i * Math.PI / 19;
      add(mkRing(radius + 0.14, radius + 1.24, 3, a, Math.PI / 19 - 0.014)
        .translate(0, spring, fz + dir * 0.14), i % 2 ? archBright : archStone);
    }
    add(new THREE.TorusGeometry(radius + 0.12, 0.12, 5, 36, Math.PI).translate(0, spring, fz + dir * 0.15), archBright);
    add(new THREE.TorusGeometry(radius + 1.34, 0.16, 5, 36, Math.PI).translate(0, spring, fz + dir * 0.18), archBright);

    // Carved triangular spandrel Victory reliefs tucked into the corners above the arch curve.
    for (const s of [-1, 1]) {
      const sx = s * (radius - 0.35), sy = spring + radius - 0.38;
      add(new THREE.BoxGeometry(2.05, 0.42, 0.32).rotateZ(-s * 0.52)
        .translate(sx, sy + 0.45, fz + dir * 0.2), archBright);
      add(new THREE.BoxGeometry(1.45, 0.34, 0.26).rotateZ(-s * 0.28)
        .translate(sx + s * 0.45, sy + 0.92, fz + dir * 0.22), archStone);
      add(new THREE.OctahedronGeometry(0.42).scale(1.1, 0.75, 0.55)
        .translate(sx - s * 0.32, sy + 0.72, fz + dir * 0.24), archBright);
    }

    // Prominent sculptural keystone console + spread-winged American Eagle at the crown.
    box(0, spring + radius - 0.25, fz + dir * 0.42, 1.48, 1.58, 0.94, archStone);
    box(0, spring + radius - 0.1, fz + dir * 0.86, 1.12, 1.28, 0.22, archShadow);
    for (const k of [-0.32, 0, 0.32]) {
      box(k, spring + radius + 0.02, fz + dir * 0.93, 0.17, 1.1, 0.18, archBright);
    }
    if (dir > 0) {
      const ey = spring + radius + 1.48;
      // Subtle recessed backing pocket framed cleanly below the architrave.
      box(0, ey - 0.3, fz + 0.14, 3.4, 0.62, 0.14, archShadow);
      // Eagle body, sculpted shield breast & crest head perched cleanly atop the keystone.
      add(new THREE.SphereGeometry(0.42, 10, 8).scale(0.86, 1.15, 0.72).translate(0, ey - 0.02, fz + 0.92), archBright);
      add(new THREE.SphereGeometry(0.22, 8, 6).translate(0, ey + 0.44, fz + 0.98), archBright);
      // Swept, tapered layered feather wings arching cleanly below the architrave.
      for (const s of [-1, 1]) {
        for (const [ox, oy, w, h, rot, col] of [
          [0.68, 0.14, 0.98, 0.38, 0.2, archBright],
          [1.36, 0.22, 0.92, 0.28, 0.06, archBright],
          [1.88, 0.16, 0.56, 0.18, -0.14, archStone],
          [0.88, -0.12, 1.04, 0.22, 0.04, archStone],
        ] as const) {
          add(new THREE.BoxGeometry(w, h, 0.32).rotateZ(s * rot)
            .translate(s * ox, ey + oy, fz + 0.78), col);
        }
      }
    }
  }

  // Entablature: architrave, carved medallion frieze, modillion cornice, attic & stepped parapet.
  const band = (y: number, h: number, lip: number, color: number) =>
    box(0, y, 0, width + lip, h, depth + lip, color);

  // Architrave & dark shadow reveal.
  band(archTop, 0.24, 0.22, archShadow);
  band(archTop + 0.24, 0.34, 0.48, archBright);

  // Carved medallion & wreath frieze running the full width (both faces).
  const friezeY = archTop + 0.58;
  band(friezeY, 0.98, 0.18, archCarve);
  for (const dir of [1, -1]) {
    const fz = dir * (front + 0.1);
    for (let i = -6; i <= 6; i++) {
      const mx = i * 1.48;
      rosette(mx, friezeY + 0.49, fz, 0.34, dir, 8);
      if (i < 6) box(mx + 0.74, friezeY + 0.12, fz + dir * 0.12, 0.14, 0.74, 0.18, archStone);
    }
  }

  // Deep shadow soffit + bold row of carved modillion brackets / dentils under the main cornice.
  const dentilY = friezeY + 0.98;
  band(dentilY, 0.56, 0.34, archDeep);
  for (const dir of [1, -1]) {
    for (let i = -14; i <= 14; i++) {
      box(i * 0.69, dentilY + 0.04, dir * (front + 0.36), 0.38, 0.52, 0.58, archBright);
    }
  }
  for (const side of [-1, 1]) {
    for (let i = -4; i <= 4; i++) {
      box(side * (width / 2 + 0.36), dentilY + 0.04, i * 0.84, 0.58, 0.52, 0.38, archBright);
    }
  }

  // Grand overhanging main cornice (catches bright top sunlight + casts bold horizontal shadow).
  const corniceY = dentilY + 0.56;
  band(corniceY, 0.18, 1.32, archShadow);
  band(corniceY + 0.18, 0.54, 2.05, archBright);
  band(corniceY + 0.72, 0.16, 1.38, archStone);
  band(corniceY + 0.88, 0.24, 0.92, archMarble);

  // Monumental Attic story (3 deeply framed bays with inscribed center tablet & outer swags).
  const atticY = corniceY + 1.12;
  const atticH = 3.25;
  band(atticY, atticH, 0.08, archMarble);
  band(atticY, 0.22, 0.52, archBright);
  for (const dir of [1, -1]) {
    const fz = dir * (front + 0.06);
    // Dividing attic pilasters.
    for (const px of [-width / 2 + 0.52, -4.75, 4.75, width / 2 - 0.52]) {
      box(px, atticY + 0.22, fz + dir * 0.18, 0.82, atticH - 0.34, 0.42, archBright);
      box(px, atticY + 0.44, fz + dir * 0.38, 0.12, atticH - 0.78, 0.08, archShadow);
    }
    // Framed panels: central inscribed Washington tablet + outer garlanded swag panels.
    for (const x of [-7.35, 0, 7.35]) {
      const w = x ? 4.25 : 8.55;
      box(x, atticY + 0.38, fz + dir * 0.08, w, 2.52, 0.16, archDeep);
      box(x, atticY + 0.54, fz + dir * 0.14, w - 0.36, 2.2, 0.16, archBright);
      box(x, atticY + 0.72, fz + dir * 0.2, w - 0.74, 1.84, 0.12, archStone);
      if (x) {
        // Deeply sculpted catenary laurel swag with center rosette knot & hanging tails.
        for (let i = -5; i <= 5; i++) {
          const droop = 0.044 * i * i;
          add(new THREE.OctahedronGeometry(0.28).scale(1.12, 0.82, 0.78)
            .translate(x + i * 0.29, atticY + 1.24 + droop, fz + dir * 0.34), archBright);
        }
        rosette(x, atticY + 1.26, fz + dir * 0.24, 0.32, dir, 8);
        for (const s of [-1, 1]) {
          box(x + s * 1.48, atticY + 1.05, fz + dir * 0.29, 0.2, 1.05, 0.16, archMarble);
        }
      } else {
        // Horizontal carved inscription grooves + lower frieze of 7 classical rosettes.
        for (const row of [2.14, 1.78, 1.44]) {
          box(0, atticY + row, fz + dir * 0.28, w - 1.65, 0.09, 0.08, archShadow);
        }
        for (let i = -3; i <= 3; i++) {
          rosette(i * 1.08, atticY + 1.04, fz + dir * 0.2, 0.28, dir, 8);
        }
      }
    }
  }

  // Upper attic cornice & stepped classical parapet crown (sharp silhouette against the sky).
  const crownY = atticY + atticH;
  band(crownY, 0.24, 0.52, archDeep);
  band(crownY + 0.24, 0.54, 1.56, archBright);
  band(crownY + 0.78, 0.18, 1.08, archStone);
  const parapetY = crownY + 0.96;
  for (const sign of [-1, 1]) {
    box(0, parapetY, sign * front, width + 0.72, 0.62, 0.68, archMarble);
    box(0, parapetY + 0.62, sign * front, width + 0.92, 0.2, 0.82, archBright);
    box(sign * width / 2, parapetY, 0, 0.68, 0.62, depth - 0.68, archMarble);
    box(sign * width / 2, parapetY + 0.62, 0, 0.82, 0.2, depth - 0.68, archBright);
  }
  // Raised corner acroteria / parapet blocks to anchor the skyline silhouette.
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      box(sx * (width / 2 - 0.35), parapetY, sz * (front - 0.1), 1.45, 0.96, 1.25, archBright);
    }
  }
  group.add(facade.stonework(material));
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
