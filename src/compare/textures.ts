// Procedural crisp canvas textures for the Three.js Washington Square Park playground
// (hexagonal park pavers, sunlit lawn, asphalt + crosswalk, marble blocks, and lit-at-night brick facades).
import * as THREE from 'three';

function makeTex(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void, repeatX = 1, repeatY = 1, nearest = false) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  draw(ctx);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (nearest) {
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
  }
  return tex;
}

/** Iconic NYC Washington Square Park hexagonal stone pavers! */
export function makeHexPaverTexture(repeat = 10) {
  return makeTex(128, 128, (ctx) => {
    ctx.fillStyle = '#d7cbb5';
    ctx.fillRect(0, 0, 128, 128);
    const r = 16;
    const dx = r * 1.5;
    const dy = r * Math.sqrt(3);
    const tones = ['#dfd3be', '#d5c7af', '#e4d9c6', '#cfc1a8'];
    let idx = 0;
    for (let col = -1; col < 8; col++) {
      for (let row = -1; row < 7; row++) {
        const cx = col * dx;
        const cy = row * dy + (col % 2 ? dy / 2 : 0);
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (Math.PI / 3) * i;
          const x = cx + Math.cos(a) * (r - 0.8);
          const y = cy + Math.sin(a) * (r - 0.8);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fillStyle = tones[(idx++ * 7 + col * 3) % tones.length];
        ctx.fill();
        ctx.strokeStyle = '#b4a58d';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
    // Subtle autumn leaf specks
    ctx.fillStyle = 'rgba(214, 134, 52, 0.45)';
    ctx.fillRect(24, 38, 4, 3);
    ctx.fillRect(92, 84, 5, 3);
    ctx.fillStyle = 'rgba(186, 85, 48, 0.38)';
    ctx.fillRect(66, 18, 4, 3);
  }, repeat, repeat);
}

/** Lush sunlit park grass with subtle blade speckles & autumn accents. */
export function makeGrassTexture(repeat = 8) {
  return makeTex(128, 128, (ctx) => {
    ctx.fillStyle = '#7bb05c';
    ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 180; i++) {
      const x = (i * 47) % 128;
      const y = (i * 83) % 128;
      ctx.fillStyle = i % 3 === 0 ? '#8dc46c' : i % 3 === 1 ? '#6b9e4d' : '#96cc74';
      ctx.fillRect(x, y, 4, 4);
    }
    // Occasional fallen golden autumn leaves
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#e29e44' : '#c86832';
      ctx.fillRect((i * 37 + 11) % 122, (i * 61 + 7) % 122, 4, 3);
    }
  }, repeat, repeat);
}

/** Subtle cream limestone / marble ashlar blocks for the Washington Square Arch. */
export function makeMarbleTexture() {
  return makeTex(128, 128, (ctx) => {
    ctx.fillStyle = '#f2eadb';
    ctx.fillRect(0, 0, 128, 128);
    const rows = 8;
    const rh = 128 / rows;
    for (let r = 0; r < rows; r++) {
      const off = r % 2 ? 16 : 0;
      for (let c = -1; c < 5; c++) {
        ctx.fillStyle = (r + c) % 3 === 0 ? '#efe5d2' : (r + c) % 3 === 1 ? '#f6f0e4' : '#e8dec8';
        ctx.fillRect(c * 32 + off, r * rh, 31, rh - 1);
      }
    }
    ctx.strokeStyle = 'rgba(130, 114, 92, 0.28)';
    ctx.lineWidth = 1;
    for (let r = 0; r <= rows; r++) {
      ctx.beginPath();
      ctx.moveTo(0, r * rh);
      ctx.lineTo(128, r * rh);
      ctx.stroke();
    }
  }, 2, 2);
}

/** Greenwich Village brick facade + matching emissive window mask (lights up automatically at night!). */
export function makeFacadeTextures(baseHex: string, seed: number) {
  const albedo = makeTex(128, 192, (ctx) => {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 128, 192);
    // Subtle brick courses
    ctx.fillStyle = 'rgba(46, 42, 58, 0.08)';
    for (let y = 0; y < 192; y += 8) ctx.fillRect(0, y, 128, 1);
    // Stone lintels & window frames
    for (let row = 0; row < 4; row++) {
      const wy = 24 + row * 40;
      for (let col = 0; col < 3; col++) {
        const wx = 18 + col * 36;
        // White stone lintel + sill
        ctx.fillStyle = '#e8dfd0';
        ctx.fillRect(wx - 2, wy - 4, 24, 4);
        ctx.fillRect(wx - 2, wy + 24, 24, 3);
        // Dark window glass by day
        ctx.fillStyle = '#334057';
        ctx.fillRect(wx, wy, 20, 24);
        // Window muntin crossbars
        ctx.fillStyle = '#e8dfd0';
        ctx.fillRect(wx + 9, wy, 2, 24);
        ctx.fillRect(wx, wy + 11, 20, 2);
      }
    }
    // Classic brownstone front door
    ctx.fillStyle = '#472d21';
    ctx.fillRect(52, 162, 24, 30);
    ctx.fillStyle = '#e8dfd0';
    ctx.fillRect(49, 158, 30, 4);
  });

  // Emissive map: ~65% of apartment windows glow warm cozy gold at night!
  const emissive = makeTex(128, 192, (ctx) => {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, 128, 192);
    for (let row = 0; row < 4; row++) {
      const wy = 24 + row * 40;
      for (let col = 0; col < 3; col++) {
        const hash = ((row * 13 + col * 7 + seed * 19) % 10);
        if (hash < 3) continue; // some apartments dark for realistic NYC skyline
        const wx = 18 + col * 36;
        ctx.fillStyle = hash % 2 === 0 ? '#ffd275' : '#ffba52';
        ctx.fillRect(wx + 1, wy + 1, 18, 22);
        // Dark muntin silhouette against the warm lit room
        ctx.fillStyle = '#3a2c1d';
        ctx.fillRect(wx + 9, wy, 2, 24);
        ctx.fillRect(wx, wy + 11, 20, 2);
      }
    }
  });

  return { albedo, emissive };
}

/** Crisp 16-bit style spritesheet slice texture loader (for 2D & 2.5D HD-2D standees!). */
export function loadPixelTexture(path: string): THREE.Texture {
  const tex = new THREE.TextureLoader().load(path);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  return tex;
}
