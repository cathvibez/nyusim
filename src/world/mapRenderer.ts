// Renders the baked OSM map in a flat 2.5D "illustrated map" style.
// Static ground art is baked into chunked RenderTextures; buildings and trees are
// depth-sorted objects so characters can walk behind them.
import { classicCourt, classicShop } from './classicStreet';
import { shopRow, marquee } from './village';
import { paving, handball } from './paving';
import Phaser from 'phaser';
import { S, HEIGHT_K, COLORS } from '../config';
import { Pt, Poly, centroid } from './geometry';
import { classicFacade, classicRoof, classicRoofRise } from './classicBuildings';
import { campusName, facesWest } from './campusArt';
import { northBrick, TWO_FIFTH, WING_BRICK, WING_HEIGHT } from './northSide';
import {
  collision, MAP_W, MAP_H, areas, roads, paths, buildings, trees, benches, lamps, chessTables, Building, fountain, fountainArt,
} from './mapData';
import { ensureBenchTextures, BENCH_TEX_H, BENCH_TEX_E, BENCH_TEX_W } from './benchArt';

export interface BenchSpot {
  x: number;
  y: number;
  facing: 'south' | 'east' | 'west';
}

const CHUNK = 1024;

export interface BuildingSprite {
  b: Building;
  g: Phaser.GameObjects.Graphics;
  shops?: Phaser.GameObjects.Image[];
  label?: Phaser.GameObjects.Text;
  /** Screen-space bounds (px) of the whole extruded building. */
  rect: Phaser.Geom.Rectangle;
  depth: number;
}

export interface TreeSprite {
  canopy: Phaser.GameObjects.Image;
  /** Stays see-through because it stands in front of an NPC people need to find. */
  coversNpc?: boolean;
  x: number;
  y: number;
  r: number;
}

const px = (p: Pt): Pt => [p[0] * S, p[1] * S];
const lift = (h: number) => h * S * HEIGHT_K;
/** Compress tall buildings so they don't swallow the street in front of them (map-game style). */
export const visualHeight = (h: number) => (h <= 12 ? h : 12 + (h - 12) * 0.4);

export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967295;
}

function shade(color: number, f: number): number {
  const c = Phaser.Display.Color.IntegerToColor(color);
  const k = (v: number) => Math.max(0, Math.min(255, Math.round(v * f)));
  return Phaser.Display.Color.GetColor(k(c.red), k(c.green), k(c.blue));
}

/** The few drawing calls the ground uses (Phaser Graphics names, pixel coordinates). */
interface Painter {
  fillStyle(color: number, alpha?: number): Painter;
  fillRect(x: number, y: number, w: number, h: number): Painter;
  fillPoints(points: Phaser.Types.Math.Vector2Like[], closeShape?: boolean): Painter;
  fillTriangle(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number): Painter;
  fillCircle(x: number, y: number, r: number): Painter;
  fillEllipse(x: number, y: number, w: number, h: number): Painter;
}

type Op = (ctx: CanvasRenderingContext2D) => void;
interface GroundTile { i: number; x: number; y: number; w: number; h: number; ops: Op[]; shadowOps: Op[]; style?: string; shadowStyle?: string }

const css = (color: number, alpha: number) => `rgba(${(color >> 16) & 255},${(color >> 8) & 255},${color & 255},${alpha})`;

/**
 * Records ground shapes per 1024 px tile, keeping only the shapes that overlap each tile, so a
 * tile can be painted later with the plain 2D canvas. The ground used to be drawn on the GPU into
 * 28 render targets, with every shape of the map replayed into each one; that was most of the
 * game's startup time.
 */
class TilePainter implements Painter {
  private style = 'rgba(0,0,0,1)';
  constructor(private tiles: GroundTile[], private layer: 'ops' | 'shadowOps') {}
  private to(x0: number, y0: number, x1: number, y1: number, op: Op) {
    const sk = this.layer === 'ops' ? 'style' : 'shadowStyle';
    for (const t of this.tiles) {
      if (x1 < t.x - 4 || x0 > t.x + t.w + 4 || y1 < t.y - 4 || y0 > t.y + t.h + 4) continue;
      if (t[sk] !== this.style) {
        const style = this.style;
        t[this.layer].push((ctx) => { ctx.fillStyle = style; });
        t[sk] = style;
      }
      t[this.layer].push(op);
    }
    return this;
  }
  fillStyle(color: number, alpha = 1) { this.style = css(color, alpha); return this; }
  fillRect(x: number, y: number, w: number, h: number) { return this.to(x, y, x + w, y + h, (c) => c.fillRect(x, y, w, h)); }
  fillPoints(points: Phaser.Types.Math.Vector2Like[]) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const pts = points.map((p) => [p.x ?? 0, p.y ?? 0] as Pt);
    for (const [x, y] of pts) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    return this.to(x0, y0, x1, y1, (c) => {
      c.beginPath();
      c.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
      c.closePath();
      c.fill();
    });
  }
  fillTriangle(ax: number, ay: number, bx: number, by: number, cx: number, cy: number) {
    return this.to(Math.min(ax, bx, cx), Math.min(ay, by, cy), Math.max(ax, bx, cx), Math.max(ay, by, cy), (c) => {
      c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.lineTo(cx, cy); c.closePath(); c.fill();
    });
  }
  fillCircle(x: number, y: number, r: number) {
    return this.to(x - r, y - r, x + r, y + r, (c) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); });
  }
  fillEllipse(x: number, y: number, w: number, h: number) {
    return this.to(x - w / 2, y - h / 2, x + w / 2, y + h / 2, (c) => { c.beginPath(); c.ellipse(x, y, w / 2, h / 2, 0, 0, Math.PI * 2); c.fill(); });
  }
}

function fillPoly(g: Painter, poly: Poly, color: number, alpha = 1) {
  g.fillStyle(color, alpha);
  g.fillPoints(poly.map(([x, y]) => new Phaser.Math.Vector2(x * S, y * S)), true);
}

/** Thick polyline built from quads + round joints (meters in, px out). */
function thickLine(g: Painter, line: Poly, w: number, color: number, alpha = 1) {
  g.fillStyle(color, alpha);
  const hw = (w * S) / 2;
  for (let i = 0; i < line.length - 1; i++) {
    const [ax, ay] = px(line[i]);
    const [bx, by] = px(line[i + 1]);
    const dx = bx - ax, dy = by - ay;
    const len = Math.hypot(dx, dy) || 1;
    const nx = (-dy / len) * hw, ny = (dx / len) * hw;
    g.fillTriangle(ax + nx, ay + ny, bx + nx, by + ny, bx - nx, by - ny);
    g.fillTriangle(ax + nx, ay + ny, bx - nx, by - ny, ax - nx, ay - ny);
  }
  for (const p of line) {
    const [x, y] = px(p);
    g.fillCircle(x, y, hw);
  }
}

const BUILDING_PALETTE: Record<string, number[]> = {
  university: [0xc98d6d, 0xd8c3a0, 0xcfc4b2, 0xb7765e, 0xe0d2b8, 0xa86b58],
  dormitory: [0xb9745c, 0xc48868, 0xa9654f],
  church: [0xcdb894, 0xbfa883, 0xd6c6a6],
  apartments: [0xb7705a, 0xc78a68, 0xa45f4c, 0xd2a07d, 0x9c6a5a],
  default: [0xc9a688, 0xb88a72, 0xd4bea0, 0xa77b66, 0xbfb3a3],
};
const SPECIAL_COLOR: Record<string, number> = {
  'Paulette Goddard Hall': 0xdec39f,
  'Elmer Holmes Bobst Library': 0xa9533e,
  'Silver Center for Arts and Science': 0xe0d4ba,
  'Helen and Martin Kimmel Center for University Life': 0xcab193,
  'King Juan Carlos I of Spain Center': 0xd9b98a,
  'Lipton Hall': 0xa55e49,
  'Lipton Dining Hall': 0x984e3c,
  'Washington Square Arch': 0xf4f1ea,
  'Judson Memorial Church': 0xd9b98a,
  'Washington Square Park House': 0xd8cdb8,
};

// The bake also includes unnamed buildings along the Square.
const STREET_COLOR: Record<string, number> = {
  [TWO_FIFTH]: WING_BRICK,
  '247858040': 0x955843, // One University Place
  '248166288': 0xd9b98a, // Judson porch
  '248163467': 0x935341, // 29 Washington Square West
  '248163465': 0xb77c58,
  '248163469': 0x934e3d,
};

export function buildingColor(b: Building): number {
  if (SPECIAL_COLOR[b.name]) return SPECIAL_COLOR[b.name];
  const brick = STREET_COLOR[b.id] ?? northBrick(b.id);
  if (brick) return brick;
  const pal = BUILDING_PALETTE[b.kind] ?? BUILDING_PALETTE.default;
  return pal[Math.floor(hash(b.id) * pal.length) % pal.length];
}

export class MapRenderer {
  buildingSprites: BuildingSprite[] = [];
  treeSprites: TreeSprite[] = [];
  benchSpots: BenchSpot[] = [];
  private groundReady = false;
  /** The painted ground, one image per tile; a WebGL reset repaints them in place. */
  readonly groundImages: Phaser.GameObjects.Image[] = [];
  readonly props: Phaser.GameObjects.Image[] = [];
  readonly widthPx = MAP_W * S;
  readonly heightPx = MAP_H * S;

  constructor(private scene: Phaser.Scene) {}

  build() {
    this.makePropTextures();
    this.drawBuildings();
    classicCourt(this.scene);
    this.placeTrees();
    this.placeProps();
    this.placeFountain();
  }

  // ---------------------------------------------------------------- textures
  private makePropTextures() {
    const g = this.scene.make.graphics({ x: 0, y: 0 }, false);
    // fountain spray droplet
    g.clear();
    g.fillStyle(0xffffff, 0.85);
    g.fillCircle(6, 6, 6);
    g.generateTexture('drop', 12, 12);
    // generic pin marker
    g.clear();
    g.fillStyle(COLORS.violet, 1);
    g.fillCircle(20, 20, 18);
    g.fillTriangle(6, 28, 34, 28, 20, 52);
    g.fillStyle(0xffffff, 1);
    g.fillCircle(20, 20, 8);
    g.generateTexture('pin', 40, 54);
    g.destroy();
  }

  // ---------------------------------------------------------------- ground
  // Phaser restores the textures after a GPU reset, but not always their contents.
  // Repaint the tiles when Classic next needs them.
  invalidateGround() {
    this.groundReady = false;
  }

  /** Records the ground and paints it: the tiles in view first, the rest over the next frames. */
  ensureGround(view?: Phaser.Geom.Rectangle) {
    if (this.groundReady) return;
    const renderer = this.scene.game.renderer;
    if ('contextLost' in renderer && renderer.contextLost) return;
    this.groundReady = true;
    this.stopPainting?.();
    this.bakeGround();
    if (!view) {
      const cam = this.scene.cameras.main;
      view = new Phaser.Geom.Rectangle(cam.worldView.x - 300, cam.worldView.y - 300, cam.worldView.width + 600, cam.worldView.height + 600);
    }
    this.paintGround(view);
  }

  private bakeGround() {
    const tiles: GroundTile[] = [];
    for (let cx = 0; cx < this.widthPx; cx += CHUNK) {
      for (let cy = 0; cy < this.heightPx; cy += CHUNK) {
        // 2px overlap hides seams from texture filtering at chunk edges
        const w = Math.min(CHUNK + 2, Math.ceil(this.widthPx - cx));
        const h = Math.min(CHUNK + 2, Math.ceil(this.heightPx - cy));
        tiles.push({ i: tiles.length, x: cx, y: cy, w, h, ops: [], shadowOps: [] });
      }
    }
    const g = new TilePainter(tiles, 'ops');
    const shadowG = new TilePainter(tiles, 'shadowOps');

    // base sidewalk
    g.fillStyle(COLORS.ground, 1);
    g.fillRect(0, 0, this.widthPx, this.heightPx);

    const line = (a: Pt, b: Pt, w: number, color: number) => thickLine(g, [a, b], w, color);
    const cover = ([x, y]: Pt) => {
      for (const [r, color] of [[0.68, 0x40414d], [0.53, 0x827e80], [0.4, 0x555362]]) {
        g.fillStyle(color).fillCircle(x * S, y * S, r * S);
      }
    };
    paving(line, cover, true);
    // roads: curb, asphalt, lane paint
    for (const r of roads) thickLine(g, r.line, r.w + 0.8, 0xc9c2b4);
    for (const r of roads) thickLine(g, r.line, r.w, r.kind === 'pedestrian' ? 0xd9d0c0 : COLORS.asphalt);
    for (const r of roads) {
      if (r.kind === 'pedestrian' || r.kind === 'service' || r.w < 10) continue;
      this.dashedLine(g, r.line, 0.18, 3, 3, COLORS.laneLine, 0.75);
    }

    paving(line, cover, false);

    // areas (park paving first, then lawns etc.)
    const fills: Record<string, number> = {
      park: COLORS.plaza, grass: COLORS.grass, flowerbed: COLORS.flowerbed, shrub: COLORS.shrub,
      water: COLORS.water, sand: COLORS.sand, playground: COLORS.playground, dogrun: COLORS.dogrun, pitch: COLORS.pitch,
    };
    for (const a of areas) {
      if (a.kind === 'water') continue; // drawn as a sprite (placeFountain)
      if (a.kind === 'grass' || a.kind === 'flowerbed' || a.kind === 'shrub') {
        fillPoly(g, this.inflate(a.poly, 0.35), COLORS.grassDark);
      }
      fillPoly(g, a.poly, fills[a.kind] ?? COLORS.grass);
      if (a.kind === 'playground') this.speckle(g, a.poly, 0xf2cfa9, 0.4, 0.5);
      if (a.kind === 'grass') this.speckle(g, a.poly, 0xb4dc93, 0.25, 0.012);
    }

    handball(line);
    // crosswalks & steps
    for (const p of paths) {
      if (p.kind === 'crossing') this.crosswalk(g, p.line);
      else if (p.kind === 'steps') thickLine(g, p.line, p.w, 0xd4c9b6);
    }

    // chess table & lamp ground shadows (benches are now depth-sorted sit-able sprites in placeProps)
    for (const [x, y] of chessTables) g.fillStyle(0x000000, 0.12).fillEllipse(x * S, y * S + 2, 40, 12);
    for (const [x, y] of lamps) g.fillStyle(0x000000, 0.15).fillEllipse(x * S + 2, y * S + 1, 12, 5);

    // building + tree shadows (cast toward the north-east)
    shadowG.fillStyle(0x000000, 1);
    for (const b of buildings) if (b.kind !== 'arch') this.castShadow(shadowG, b.poly, visualHeight(b.h) * 0.3);
    for (const [x, y] of trees) shadowG.fillEllipse(x * S + 18, y * S - 4, 70, 44);

    // street name labels
    const labels = this.streetLabels();

    this.groundTiles = tiles;
    this.groundLabels = labels;
  }

  private groundTiles: GroundTile[] = [];
  private groundLabels: Phaser.GameObjects.Text[] = [];
  private shadowCanvas?: HTMLCanvasElement;
  private stopPainting?: () => void;

  /**
   * Paints the ground tiles: the ones in view now, so the park shows straight away, and the rest
   * one per frame after that.
   */
  private paintGround(view: Phaser.Geom.Rectangle) {
    const inView = (t: GroundTile) => t.x < view.right && t.x + t.w > view.x && t.y < view.bottom && t.y + t.h > view.y;
    const cx = view.centerX, cy = view.centerY;
    const later = this.groundTiles.filter((t) => !inView(t));
    later.sort((a, b) => Math.hypot(a.x + a.w / 2 - cx, a.y + a.h / 2 - cy) - Math.hypot(b.x + b.w / 2 - cx, b.y + b.h / 2 - cy));
    for (const t of this.groundTiles) if (inView(t)) this.paintTile(t);
    if (!later.length) return this.finishGround();
    const step = () => {
      const t = later.shift();
      if (t) this.paintTile(t);
      if (!later.length) this.finishGround();
    };
    this.stopPainting = () => {
      this.scene.events.off(Phaser.Scenes.Events.POST_UPDATE, step);
      this.stopPainting = undefined;
    };
    this.scene.events.on(Phaser.Scenes.Events.POST_UPDATE, step);
  }

  private paintTile(t: GroundTile) {
    const canvas = document.createElement('canvas');
    canvas.width = t.w;
    canvas.height = t.h;
    const ctx = canvas.getContext('2d')!;
    ctx.translate(-t.x, -t.y);
    for (const op of t.ops) op(ctx);
    // shadows go through a scratch canvas first so overlaps don't double-darken
    if (t.shadowOps.length) {
      const sc = (this.shadowCanvas ??= document.createElement('canvas'));
      sc.width = CHUNK + 2;
      sc.height = CHUNK + 2;
      const sx = sc.getContext('2d')!;
      sx.translate(-t.x, -t.y);
      for (const op of t.shadowOps) op(sx);
      ctx.globalAlpha = 0.17;
      ctx.drawImage(sc, t.x, t.y);
      ctx.globalAlpha = 1;
    }
    for (const label of this.groundLabels) {
      const r = Math.max(label.width, label.height);
      if (label.x + r < t.x || label.x - r > t.x + t.w || label.y + r < t.y || label.y - r > t.y + t.h) continue;
      ctx.save();
      ctx.translate(label.x, label.y);
      ctx.rotate(label.rotation);
      ctx.globalAlpha = label.alpha;
      ctx.drawImage(label.canvas, -label.width * label.originX, -label.height * label.originY, label.width, label.height);
      ctx.restore();
    }
    t.ops = [];
    t.shadowOps = [];
    const key = `ground-${t.i}`;
    if (this.scene.textures.exists(key)) this.scene.textures.remove(key);
    this.scene.textures.addCanvas(key, canvas);
    const image = this.groundImages[t.i];
    if (image) image.setTexture(key);
    else this.groundImages[t.i] = this.scene.add.image(t.x, t.y, key).setOrigin(0, 0).setDepth(-100000);
  }

  private finishGround() {
    this.stopPainting?.();
    this.groundLabels.forEach((t) => t.destroy());
    this.groundLabels = [];
    this.groundTiles = [];
    this.shadowCanvas = undefined;
  }

  private dashedLine(g: Painter, line: Poly, w: number, dash: number, gap: number, color: number, alpha: number) {
    let carry = 0;
    for (let i = 0; i < line.length - 1; i++) {
      const [ax, ay] = line[i];
      const [bx, by] = line[i + 1];
      const len = Math.hypot(bx - ax, by - ay);
      let t = carry;
      while (t < len) {
        const t2 = Math.min(len, t + dash);
        const p0: Pt = [ax + ((bx - ax) * t) / len, ay + ((by - ay) * t) / len];
        const p1: Pt = [ax + ((bx - ax) * t2) / len, ay + ((by - ay) * t2) / len];
        thickLine(g, [p0, p1], w, color, alpha);
        t += dash + gap;
      }
      carry = t - len;
    }
  }

  private crosswalk(g: Painter, line: Poly) {
    g.fillStyle(0xf7f5ef, 0.92);
    for (let i = 0; i < line.length - 1; i++) {
      const [ax, ay] = line[i];
      const [bx, by] = line[i + 1];
      const len = Math.hypot(bx - ax, by - ay);
      const ux = (bx - ax) / len, uy = (by - ay) / len;
      const nx = -uy, ny = ux;
      for (let t = 0.3; t < len - 0.3; t += 1.2) {
        const cx = ax + ux * t, cy = ay + uy * t;
        const hw = 1.6, hl = 0.3;
        const pts = [
          [cx + nx * hw - ux * hl, cy + ny * hw - uy * hl],
          [cx + nx * hw + ux * hl, cy + ny * hw + uy * hl],
          [cx - nx * hw + ux * hl, cy - ny * hw + uy * hl],
          [cx - nx * hw - ux * hl, cy - ny * hw - uy * hl],
        ].map(([x, y]) => [x * S, y * S]);
        g.fillTriangle(pts[0][0], pts[0][1], pts[1][0], pts[1][1], pts[2][0], pts[2][1]);
        g.fillTriangle(pts[0][0], pts[0][1], pts[2][0], pts[2][1], pts[3][0], pts[3][1]);
      }
    }
  }

  private speckle(g: Painter, poly: Poly, color: number, r: number, density: number) {
    const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const n = Math.min(400, Math.floor((maxX - minX) * (maxY - minY) * density));
    g.fillStyle(color, 1);
    let seed = hash(poly.length + ':' + minX);
    const rnd = () => (seed = (seed * 9301 + 0.49297) % 1);
    const shape = new Phaser.Geom.Polygon(poly.flat());
    for (let i = 0; i < n; i++) {
      const x = minX + rnd() * (maxX - minX), y = minY + rnd() * (maxY - minY);
      if (Phaser.Geom.Polygon.Contains(shape, x, y)) g.fillCircle(x * S, y * S, r * S);
    }
  }

  /** Approximate polygon offset (positive = grow) by pushing vertices from the centroid. */
  private inflate(poly: Poly, d: number): Poly {
    const c = centroid(poly);
    return poly.map(([x, y]) => {
      const dx = x - c[0], dy = y - c[1];
      const l = Math.hypot(dx, dy) || 1;
      return [x + (dx / l) * d, y + (dy / l) * d];
    });
  }

  private castShadow(g: Painter, poly: Poly, len: number) {
    const ox = len * S * 0.8, oy = -len * S * 0.55;
    const pts = poly.map(px);
    g.fillPoints(pts.map(([x, y]) => new Phaser.Math.Vector2(x + ox, y + oy)), true);
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      g.fillTriangle(a[0], a[1], b[0], b[1], b[0] + ox, b[1] + oy);
      g.fillTriangle(a[0], a[1], b[0] + ox, b[1] + oy, a[0] + ox, a[1] + oy);
    }
  }

  private streetLabels(): Phaser.GameObjects.Text[] {
    const byName = new Map<string, { len: number; a: Pt; b: Pt }>();
    for (const r of roads) {
      if (!r.name || r.kind === 'service') continue;
      for (let i = 0; i < r.line.length - 1; i++) {
        const a = r.line[i], b = r.line[i + 1];
        const mid: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        if (mid[0] < 5 || mid[1] < 5 || mid[0] > MAP_W - 5 || mid[1] > MAP_H - 5) continue;
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const cur = byName.get(r.name);
        if (!cur || len > cur.len) byName.set(r.name, { len, a, b });
      }
    }
    const out: Phaser.GameObjects.Text[] = [];
    for (const [name, { len, a, b }] of byName) {
      if (len < 18) continue;
      let ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      if (ang > Math.PI / 2) ang -= Math.PI;
      if (ang < -Math.PI / 2) ang += Math.PI;
      const t = this.scene.make.text({
        x: ((a[0] + b[0]) / 2) * S,
        y: ((a[1] + b[1]) / 2) * S,
        text: name.replace('Washington Square', 'Washington Sq').replace('Street', 'St').replace('Place', 'Pl').replace('Avenue', 'Ave').toUpperCase(),
        style: { fontFamily: 'Fredoka Variable, system-ui, sans-serif', fontSize: '22px', color: '#ffffff', fontStyle: '600' },
      }, false);
      t.setOrigin(0.5).setRotation(ang).setAlpha(0.55).setLetterSpacing(3);
      out.push(t);
    }
    return out;
  }

  // ---------------------------------------------------------------- buildings
  private drawBuildings() {
    for (const b of buildings) {
      if (b.kind === 'arch') { this.placeArch(b); continue; }
      const g = this.scene.add.graphics();
      const base = buildingColor(b);
      const fullHeight = lift(b.id === marquee ? 5 : visualHeight(b.h));
      const vh = b.id === TWO_FIFTH ? WING_HEIGHT : visualHeight(b.h);
      const H = b.id === marquee ? fullHeight : lift(vh);
      const pts = b.poly.map(px);
      {
        // walls: sort edges back-to-front so near walls paint last
        const edges = pts.map((a, i) => ({ a, b: pts[(i + 1) % pts.length] }));
        edges.sort((e1, e2) => Math.max(e1.a[1], e1.b[1]) - Math.max(e2.a[1], e2.b[1]));
        for (const { a, b: c } of edges) {
          const dx = c[0] - a[0], dy = c[1] - a[1];
          const len = Math.hypot(dx, dy);
          if (len < 0.5) continue;
          // outward normal for a clockwise (screen) ring: (dy, -dx) rotated; pick the one facing +y
          const ny = -dx / len; // +1 = faces the viewer (south)
          const nx = dy / len;
          if (ny < -0.05) continue; // back-facing, hidden under roof
          const f = 0.62 + 0.22 * ny + 0.08 * nx;
          const col = shade(base, f);
          g.fillStyle(col, 1);
          g.fillTriangle(a[0], a[1], c[0], c[1], c[0], c[1] - H);
          g.fillTriangle(a[0], a[1], c[0], c[1] - H, a[0], a[1] - H);
          if (!classicFacade(g, b, a, c, H)) {
            this.drawWindows(g, a, c, b.h, vh, shade(base, f * 0.62), b.kind);
          }
          g.lineStyle(1.5, shade(base, 0.45), 0.6);
          g.lineBetween(a[0], a[1], c[0], c[1]);
        }
        // roof
        const roof = pts.map(([x, y]) => new Phaser.Math.Vector2(x, y - H));
        const roofColor = b.id === TWO_FIFTH || northBrick(b.id) ? 0x907d73 : shade(base, 1.06);
        g.fillStyle(roofColor, 1);
        g.fillPoints(roof, true);
        g.lineStyle(2, shade(roofColor, 0.62), 1);
        g.strokePoints(roof, true);
        // parapet inset
        const c = centroid(pts);
        g.lineStyle(1.5, shade(roofColor, 1.14), 0.9);
        g.strokePoints(roof.map((v) => new Phaser.Math.Vector2(c[0] + (v.x - c[0]) * 0.94, c[1] - H + (v.y - c[1] + H) * 0.94)), true);
        if (b.id !== marquee && !classicRoof(g, b, H, fullHeight)) this.roofDetails(g, b, roof, base);
      }

      const minX = Math.min(...pts.map((p) => p[0]));
      const maxX = Math.max(...pts.map((p) => p[0]));
      const minY = Math.min(...pts.map((p) => p[1])) - fullHeight - classicRoofRise(b);
      const maxY = Math.max(...pts.map((p) => p[1]));
      const depth = b.id === marquee ? maxY + 6 * S : maxY;
      g.setDepth(depth);
      const sprite: BuildingSprite = { b, g, rect: new Phaser.Geom.Rectangle(minX, minY, maxX - minX, maxY - minY), depth };

      const row = shopRow(b, b.b.maxY, b.b.maxX - b.b.minX);
      if (row || b.id === marquee) {
        const shops = row ?? [-1];
        // Match the street edge, not the width of a wider rear annex.
        const edge = b.id === marquee ? pts : pts.filter(p => p[1] >= maxY - S);
        const start = Math.min(...edge.map(p => p[0]));
        const width = (Math.max(...edge.map(p => p[0])) - start) / shops.length;
        sprite.shops = shops.map((index, i) =>
          classicShop(this.scene, index, start + (i + 0.5) * width, maxY, width).setDepth(depth + 0.1));
      }
      // The roof hides west and north entrances. Project the flag toward the park.
      if (campusName(b)) {
        const [x, y] = px(b.door);
        const west = facesWest(b);
        const door = this.scene.add.graphics().setPosition(x, y).setDepth(west ? depth + 0.1 : y - 3 * S);
        if (west) door.setRotation(-Math.PI / 2);
        const half = west ? 18 : 49;
        const stone = b.id === '248166208' ? 0xa95640 : 0xdac6a5;
        // Show the recess and the glass doors in plan along the footprint edge.
        door.fillStyle(COLORS.outline).fillRect(-half - 6, 0, half * 2 + 12, 27);
        for (let s = -half; s < half; s += 14) {
          door.fillStyle(0x4e6671).fillRect(s, 5, 12, 18);
          door.fillStyle(0x95bbbe).fillRect(s, 5, 12, 4);
        }
        for (const s of [-half - 9, half + 1]) {
          door.fillStyle(stone).fillRect(s, -5, 9, 34);
          door.fillStyle(0xffeace).fillRect(s, -5, 9, 4);
        }
        door.fillStyle(COLORS.outline).fillRect(-half, -6, half * 2, 10);
        door.fillStyle(0x748d95).fillRect(-half + 2, -5, half * 2 - 4, 5);
        door.fillStyle(0xead6af).fillRect(-half, -9, half * 2, 3);
        door.fillStyle(COLORS.outline).fillRect(half, -30, 2, 30);
        door.fillStyle(COLORS.violet).fillRect(half + 2, -28, 15, 19);
        door.fillStyle(0xffffff).fillRect(half + 8, -24, 3, 11).fillRect(half + 5, -21, 9, 3);
        if (!west) g.setDepth(minY);
      }
      if (b.name && b.isNYU && b.h > 6) {
        const c = centroid(pts);
        const label = this.scene.add
          .text(c[0], c[1] - H, shortName(b.name), {
            fontFamily: 'Fredoka Variable, system-ui, sans-serif', fontSize: '20px', color: '#ffffff', fontStyle: '600',
            backgroundColor: '#57068ccc', padding: { x: 8, y: 3 },
          })
          .setOrigin(0.5)
          .setDepth(depth + 0.5);
        sprite.label = label;
      }
      this.buildingSprites.push(sprite);
    }
  }

  private drawWindows(g: Phaser.GameObjects.Graphics, a: Pt, c: Pt, h: number, vh: number, color: number, kind: string) {
    if (h < 5) return;
    const len = Math.hypot(c[0] - a[0], c[1] - a[1]) / S;
    const k = vh / h; // vertical compression
    const floorH = 3.5;
    const bay = kind === 'church' ? 5 : 3.2;
    const bays = Math.floor(len / bay);
    if (bays < 1) return;
    const floors = Math.max(1, Math.floor((h - 2) / floorH));
    const ux = (c[0] - a[0]) / len, uy = (c[1] - a[1]) / len; // px per meter along wall
    const off = (len - bays * bay) / 2;
    g.fillStyle(color, 0.85);
    for (let f = 0; f < floors; f++) {
      const z0 = lift((1.4 + f * floorH) * k), z1 = z0 + lift((kind === 'church' ? 2.6 : 1.7) * k);
      for (let i = 0; i < bays; i++) {
        const t0 = off + i * bay + bay * 0.25, t1 = off + i * bay + bay * 0.75;
        const x0 = a[0] + ux * t0, y0 = a[1] + uy * t0;
        const x1 = a[0] + ux * t1, y1 = a[1] + uy * t1;
        g.fillTriangle(x0, y0 - z0, x1, y1 - z0, x1, y1 - z1);
        g.fillTriangle(x0, y0 - z0, x1, y1 - z1, x0, y0 - z1);
      }
    }
  }

  private roofDetails(g: Phaser.GameObjects.Graphics, b: Building, roof: Phaser.Math.Vector2[], base: number) {
    const r = hash(b.id + 'roof');
    const xs = roof.map((v) => v.x), ys = roof.map((v) => v.y);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    const area = (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys));
    if (area < 4000) return;
    // HVAC box
    g.fillStyle(shade(base, 0.85), 1);
    g.fillRect(cx - 14 + r * 20, cy - 10, 26, 16);
    g.fillStyle(shade(base, 1.2), 1);
    g.fillRect(cx - 14 + r * 20, cy - 14, 26, 6);
    // NYC water tower on non-NYU residential roofs
    if (!b.isNYU && b.kind !== 'church' && r > 0.45) {
      const wx = cx + (r - 0.5) * 40, wy = cy + 8;
      g.fillStyle(0x6b4a33, 1);
      g.fillRect(wx - 7, wy - 4, 2, 8);
      g.fillRect(wx + 5, wy - 4, 2, 8);
      g.fillStyle(0x8b6142, 1);
      g.fillRect(wx - 9, wy - 20, 18, 17);
      g.fillStyle(0x5a3d2a, 1);
      g.fillTriangle(wx - 10, wy - 20, wx + 10, wy - 20, wx, wy - 29);
    }
    // NYU violet flag
    if (b.isNYU && b.h > 10) {
      const fx = cx + 30 * (r - 0.5), fy = cy;
      g.fillStyle(0x444444, 1);
      g.fillRect(fx, fy - 30, 2, 30);
      g.fillStyle(COLORS.violet, 1);
      g.fillRect(fx + 2, fy - 30, 18, 12);
      g.fillStyle(0xffffff, 1);
      g.fillRect(fx + 9, fy - 27, 3, 6);
    }
  }

  // ---------------------------------------------------------------- pixel-art props
  /** The arch sprite comes in two layers: piers (depth-sorted) and the canopy (always over walkers). */
  private placeArch(b: Building) {
    const { minX, maxX, maxY } = b.b;
    const w = (maxX - minX) * S;
    const cx = ((minX + maxX) / 2) * S, front = maxY * S;
    const k = w / this.scene.textures.get('landmark_arch_lower_piers').getSourceImage().width;
    const piers = this.scene.add.image(cx, front, 'landmark_arch_lower_piers').setOrigin(0.5, 1).setScale(k).setDepth(front);
    this.scene.add.image(cx, piers.y - piers.displayHeight + 1, 'landmark_arch_upper_canopy').setOrigin(0.5, 1).setScale(k).setDepth(1e6);
    this.scene.add.ellipse(cx + 20, front - 4, w * 1.05, 26, 0x000000, 0.12).setDepth(-50000);
  }

  private placeTrees() {
    for (const [mx, my] of trees) {
      const r = hash(`${mx},${my}`);
      // WSP is mostly London planes and elms; a few maples for color
      const k = hash(`kind:${my}:${mx}`);
      const key = k < 0.58 ? 'tree_london_plane' : k < 0.88 ? 'tree_oak' : 'tree_autumn_maple';
      const x = mx * S, y = my * S;
      const img = this.scene.add.image(x, y + 4, key).setOrigin(0.5, 1).setScale(1.35 + ((r * 7) % 1) * 0.5).setDepth(y + 2);
      img.setFlipX(r > 0.5);
      this.treeSprites.push({ canopy: img, x, y, r: img.displayWidth / 2 });
    }
  }

  private placeProps() {
    ensureBenchTextures(this.scene);
    for (const [x, y] of lamps) this.scene.add.image(x * S, y * S + 2, 'prop_nyu_lamppost').setOrigin(0.5, 1).setScale(0.95).setDepth(y * S);
    for (const [x, y] of chessTables) this.props.push(this.scene.add.image(x * S, y * S + 6, 'prop_chess_table_set').setOrigin(0.5, 1).setScale(0.62).setDepth(y * S));
    this.placeBenches();
  }

  /** Spawns properly scaled, walkway-oriented, depth-sorted NYC benches that the player can sit on. */
  private placeBenches() {
    const kept: Pt[] = [];
    for (const [x, y] of benches) {
      if (collision.hitsCircle(x, y, 0.6)) continue;
      if (chessTables.some(([tx, ty]) => Math.hypot(tx - x, ty - y) < 2.6)) continue;
      if (kept.some(([kx, ky]) => Math.hypot(kx - x, ky - y) < 4.2)) continue;
      kept.push([x, y]);
    }
    for (const [x, y] of kept) {
      // Infer row orientation from the nearest original bench neighbor
      let bestD = Infinity;
      let ndx = 1;
      let ndy = 0;
      for (const [bx, by] of benches) {
        const d = Math.hypot(bx - x, by - y);
        if (d > 0.3 && d < 8 && d < bestD) { bestD = d; ndx = bx - x; ndy = by - y; }
      }
      const vertical = bestD < 8 && Math.abs(ndy) > Math.abs(ndx) * 1.35;
      const facing: BenchSpot['facing'] = vertical ? (x < fountain[0] ? 'east' : 'west') : 'south';
      const tex = facing === 'south' ? BENCH_TEX_H : facing === 'east' ? BENCH_TEX_E : BENCH_TEX_W;
      this.scene.add.image(x * S, y * S + 4, tex).setOrigin(0.5, 0.85).setDepth(y * S);
      this.benchSpots.push({ x, y, facing });
    }
  }

  private placeFountain() {
    const width = fountainArt.width * S;
    const bottom = fountainArt.bottom * S;
    const img = this.scene.add.image(fountain[0] * S, bottom, 'landmark_fountain').setOrigin(0.5, 1).setDepth(bottom);
    img.setScale(width / img.width);
    const jet = this.scene.add.particles(fountain[0] * S, bottom - img.displayHeight * 0.55, 'drop', {
      speedY: { min: -170, max: -110 }, speedX: { min: -40, max: 40 }, gravityY: 380, lifespan: 700,
      scale: { start: 0.7, end: 0.2 }, alpha: { start: 0.8, end: 0 }, frequency: 40, tint: [0xffffff, 0xd9f1fb],
    });
    jet.setDepth(bottom + 1);
  }
}

export function shortName(name: string): string {
  const map: Record<string, string> = {
    'Paulette Goddard Hall': 'Goddard Hall',
    'Helen and Martin Kimmel Center for University Life': 'Kimmel',
    'Elmer Holmes Bobst Library': 'Bobst',
    'Silver Center for Arts and Science': 'Silver',
    'Henry Kaufman Management Center': 'Stern (KMC)',
    'Global Center for Academic and Spiritual Life': 'GCASL',
    'Hagop Kevorkian Center for Near Eastern Studies': 'Kevorkian',
    'Weinstein Dining facilities and Sidestein Market': 'Weinstein Dining',
    'Frederick Loewe Theatre': 'Loewe Theatre',
    'Academic Resource Center': 'ARC',
    'King Juan Carlos I of Spain Center': 'KJCC',
    'NYU Law Jean Monnet Center': 'Jean Monnet Ctr',
    'Joseph and Violet Pless Building': 'Pless',
    'Jane Eisner and William B. Bram House': 'Bram House',
    'NYU - La Maison Française': 'Maison Française',
    'Washington Square Park House': 'Park House',
  };
  return map[name] ?? name;
}
