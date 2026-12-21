import { panels, paintSquare, sheetHeight, sheetWidth, type Panel } from '../squareArt';
import { shops, shopArt, cinemaArt } from '../village';
import * as THREE from 'three';
import { polyArea, type Poly } from '../geometry';

type Point = [number, number, number];

// Matching color and emission atlases. Cell zero preserves the vertex color.
// Two sets of three hold sash and modern windows at three light levels.
// Cell seven holds brickwork, followed by the storefronts and marquee.
const CELLS = sheetWidth / 128;
const rowBottom = 1 - 127 / sheetHeight;
export function facadeTexture(emissive: boolean) {
  const canvas = document.createElement('canvas');
  canvas.width = sheetWidth;
  canvas.height = sheetHeight;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(4, 4);
  ctx.fillStyle = emissive ? '#000' : '#fff';
  ctx.fillRect(0, 0, CELLS * 32, 32);
  for (const modern of [false, true]) {
    const glass = modern ? ['#293544', '#486679', '#7e9ba7'] : ['#2e3543', '#465868', '#687e85'];
    for (const tint of emissive ? ['#000', '#dc8e46', '#ffd175'] : glass) {
      ctx.translate(32, 0);
      if (!emissive) {
        ctx.fillStyle = modern ? '#263041' : '#443644';
        ctx.fillRect(0, 0, 32, 32);
        ctx.fillStyle = modern ? '#4b5260' : '#e7d7ba';
        ctx.fillRect(3, 3, 26, 27);
      }
      ctx.fillStyle = tint;
      for (const x of [4, 17]) {
        if (modern) ctx.fillRect(x - 1, 3, 12, 26);
        else for (const y of [5, 17]) ctx.fillRect(x + 1, y, 10, 10);
        if (!emissive) {
          ctx.fillStyle = '#d1edf72e';
          ctx.fillRect(x + 1, 5, 10, 7);
          ctx.fillStyle = '#17182770';
          ctx.fillRect(x + 1, 5, 10, 2);
          ctx.fillStyle = tint;
        }
      }
    }
  }
  if (!emissive) {
    ctx.setTransform(1, 0, 0, 1, 7 * 128, 0);
    ctx.fillStyle = '#ceced5';
    ctx.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 3) {
      for (let x = y % 2 ? -4 : 0; x < 128; x += 8) {
        ctx.fillStyle = ['#fff', '#f7f6f3', '#eae8e7', '#fcfaf8'][Math.floor(2 + 1.99 * Math.sin(x * 13 + y * 19))];
        ctx.fillRect(x, y, 7.5, 2.5);
      }
    }
  }
  for (let i = 0; i <= shops.length; i++) {
    // A street wall runs right to left as viewed from outside.
    ctx.setTransform(-1, 0, 0, 1, (9 + i) * 128, 0);
    if (i === shops.length) cinemaArt(ctx);
    else shopArt(ctx, i, emissive);
  }
  ctx.resetTransform();
  paintSquare(ctx, emissive);
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 4;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Batch walls, roofs, windows and trim in a single indexed mesh per footprint.
 * The renderer can still cull each building and lower it as a unit. */
export class Masonry {
  private positions: number[] = [];
  private colors: number[] = [];
  private indices: number[] = [];
  private uvs: number[] = [];
  private color = new THREE.Color();

  face = (tint: number, a: Point, b: Point, c: Point, d?: Point, tile: number | Panel = 0) => {
    const i = this.positions.length / 3;
    const { r, g, b: blue } = this.color.setHex(tint);
    this.positions.push(...a, ...b, ...c);
    this.colors.push(r, g, blue, r, g, blue, r, g, blue);
    this.indices.push(i, i + 1, i + 2);
    if (d) {
      this.positions.push(...d);
      this.colors.push(r, g, blue);
      this.indices.push(i, i + 2, i + 3);
    }
    if (typeof tile === 'string') {
      // The outside edge runs right to left. Inset the sampling rectangle
      // slightly to keep adjacent windows out of the distant mip levels.
      const [x, y, w, h] = panels[tile];
      const l = (x + 1) / sheetWidth, r = (x + w - 1) / sheetWidth;
      const top = 1 - (y + 1) / sheetHeight, bottom = 1 - (y + h - 1) / sheetHeight;
      this.uvs.push(r, bottom, r, top, l, top, l, bottom);
    } else if (tile) {
      const left = (tile + 1 / 32) / CELLS, right = (tile + 31 / 32) / CELLS;
      this.uvs.push(left, rowBottom, left, 1, right, 1, right, rowBottom);
    } else {
      for (let j = 0; j < (d ? 4 : 3); j++) this.uvs.push(0.5 / CELLS, 1 - 64 / sheetHeight);
    }
  };

  volume(poly: Poly, bottom: number, top: number, tint: number, roof: number, decorate?: (wall: Wall) => void) {
    // A positive ring puts the wall normal (dz, -dx) on the outside.
    const ring = polyArea(poly) > 0 ? poly : [...poly].reverse();
    const cap: Point[] = ring.map(([x, z]) => [x, top, z]);
    const outline = ring.map(([x, z]) => new THREE.Vector2(x, z));
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(outline, [])) {
      this.face(roof, cap[k], cap[j], cap[i]);
    }
    ring.forEach(([x, z], index) => {
      const [ex, ez] = ring[(index + 1) % ring.length];
      const length = Math.hypot(ex - x, ez - z);
      if (!length) return;
      const wall = new Wall(this.face, index, x, z, (ex - x) / length, (ez - z) / length, length);
      wall.panel(0, length, bottom, top, tint);
      decorate?.(wall);
    });
  }

  box(x1: number, x2: number, y1: number, y2: number, z1: number, z2: number, tint: number) {
    this.volume([[x1, z1], [x2, z1], [x2, z2], [x1, z2]], y1, y2, tint, tint);
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setIndex(this.indices);
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
}

/** All distances in meters along, above and out from a footprint edge. */
export class Wall {
  constructor(
    readonly face: Masonry['face'], readonly index: number,
    readonly x: number, readonly z: number, readonly dx: number, readonly dz: number, readonly length: number,
  ) {}

  at = (s: number, h: number, out: number): Point =>
    [this.x + this.dx * s + this.dz * out, h, this.z + this.dz * s - this.dx * out];

  panel = (s: number, t: number, y: number, top: number, tint: number, out = 0, lip = out, tile: number | Panel = 0) => {
    const { at } = this;
    this.face(tint, at(s, y, out), at(s, top, lip), at(t, top, lip), at(t, y, out), tile);
  };

  elevation = (name: Panel, y: number, top: number, s = 0, end = this.length, out = 0.055) => {
    this.panel(s, end, y, top, 0xffffff, out, out, name);
  };

  box = (s: number, t: number, y: number, top: number, back: number, front: number, tint: number) => {
    const { at, panel } = this;
    panel(s, t, y, top, tint, front);
    panel(t, s, y, top, tint, back);
    panel(s, t, top, top, tint, front, back);
    panel(t, s, y, y, tint, front, back);
    this.face(tint, at(s, y, back), at(s, top, back), at(s, top, front), at(s, y, front));
    this.face(tint, at(t, y, front), at(t, top, front), at(t, top, back), at(t, y, back));
  };
}
