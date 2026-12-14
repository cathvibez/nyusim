// Bakes raw OpenStreetMap XML into a compact, game-ready JSON map in real meters.
// Usage: node scripts/bake-map.mjs [data/raw/wsp.osm] [src/data/wsp-map.json]
// Re-download raw data with:
//   curl "https://api.openstreetmap.org/api/0.6/map?bbox=-74.0040,40.7280,-73.9942,40.7327" -o data/raw/wsp.osm
// Map data © OpenStreetMap contributors, ODbL 1.0.
import fs from 'node:fs';

const [inPath = 'data/raw/wsp.osm', outPath = 'src/data/wsp-map.json'] = process.argv.slice(2);
const xml = fs.readFileSync(inPath, 'utf8');
const MARGIN = 58; // meters of city around the park
// extra city to the west so the map reaches 6th Ave and the W 4 St–Washington Sq subway entrances
const WEST_EXTRA = 150;
// and a little to the south: the entrances are at 6th Ave & W 3rd St (extends the bottom only, nothing moves)
const SOUTH_EXTRA = 40;

const parseTags = (body) =>
  Object.fromEntries([...body.matchAll(/<tag k="([^"]+)" v="([^"]*)"\s*\/>/g)].map((m) => [m[1], decode(m[2])]));
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');

// ---- nodes
const nodes = new Map();
const pointFeatures = [];
for (const m of xml.matchAll(/<node id="(\d+)"([^>]*?)(\/>|>([\s\S]*?)<\/node>)/g)) {
  const attrs = m[2];
  const lat = +/lat="([\d.-]+)"/.exec(attrs)[1];
  const lon = +/lon="([\d.-]+)"/.exec(attrs)[1];
  nodes.set(m[1], [lon, lat]);
  if (m[4]) {
    const tags = parseTags(m[4]);
    if (Object.keys(tags).length) pointFeatures.push({ id: m[1], ll: [lon, lat], tags });
  }
}
// ---- ways
const ways = [];
for (const m of xml.matchAll(/<way id="(\d+)"[^>]*>([\s\S]*?)<\/way>/g)) {
  const refs = [...m[2].matchAll(/<nd ref="(\d+)"/g)].map((r) => r[1]);
  const ll = refs.map((r) => nodes.get(r)).filter(Boolean);
  ways.push({ id: m[1], ll, closed: refs.length > 3 && refs[0] === refs[refs.length - 1], tags: parseTags(m[2]) });
}

// ---- projection: local equirectangular around the park, meters, y down
const park = ways.find((w) => w.tags.leisure === 'park' && w.tags.name === 'Washington Square Park');
if (!park) throw new Error('park polygon not found');
const lon0 = park.ll.reduce((s, p) => s + p[0], 0) / park.ll.length;
const lat0 = park.ll.reduce((s, p) => s + p[1], 0) / park.ll.length;
const KX = Math.cos((lat0 * Math.PI) / 180) * 111320;
const KY = 110574;
const proj = ([lon, lat]) => [(lon - lon0) * KX, -(lat - lat0) * KY];

// ---- find the grid rotation so streets align with screen axes
const hist = new Float64Array(90);
for (const w of ways) {
  if (!w.tags.building || !w.closed) continue;
  const pts = w.ll.map(proj);
  for (let i = 0; i < pts.length - 1; i++) {
    const dx = pts[i + 1][0] - pts[i][0], dy = pts[i + 1][1] - pts[i][1];
    const len = Math.hypot(dx, dy);
    let a = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 90;
    hist[Math.floor(a) % 90] += len;
  }
}
// smooth and take the peak
let best = 0, bestV = -1;
for (let a = 0; a < 90; a++) {
  const v = hist[(a + 89) % 90] + hist[a] * 2 + hist[(a + 1) % 90];
  if (v > bestV) { bestV = v; best = a; }
}
let rotDeg = best + 0.5;
if (rotDeg > 45) rotDeg -= 90; // rotate by the smallest angle
rotDeg = 32.5; // pinned: re-baking with a different area must not rotate (and move) everything
const rot = (-rotDeg * Math.PI) / 180;
const cr = Math.cos(rot), sr = Math.sin(rot);
const xf = (ll) => { const [x, y] = proj(ll); return [x * cr - y * sr, x * sr + y * cr]; };

// ---- crop around the park
const parkPts = park.ll.map(xf);
const pminX = Math.min(...parkPts.map((p) => p[0])) - MARGIN - WEST_EXTRA;
const pmaxX = Math.max(...parkPts.map((p) => p[0])) + MARGIN;
const pminY = Math.min(...parkPts.map((p) => p[1])) - MARGIN;
const pmaxY = Math.max(...parkPts.map((p) => p[1])) + MARGIN + SOUTH_EXTRA;
const W = pmaxX - pminX, H = pmaxY - pminY;
const finalize = (p) => [round(p[0] - pminX), round(p[1] - pminY)];
const round = (v) => Math.round(v * 10) / 10;
const inBox = (p, pad = 0) => p[0] >= -pad && p[0] <= W + pad && p[1] >= -pad && p[1] <= H + pad;
const toLocal = (ll) => finalize(xf(ll));
const anyIn = (pts, pad) => pts.some((p) => inBox(p, pad));

const area = (pts) => { let s = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
const openRing = (pts) => (pts.length > 1 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1] ? pts.slice(0, -1) : pts);
const ccw = (pts) => (area(pts) < 0 ? pts.slice().reverse() : pts); // y-down: positive area = clockwise on screen

const out = { meta: {}, buildings: [], roads: [], paths: [], areas: [], trees: [], benches: [], lamps: [], tables: [], pois: [] };

const ROAD_W = { primary: 16, secondary: 14, tertiary: 12, residential: 10, unclassified: 9, living_street: 8, service: 6, pedestrian: 8 };

for (const w of ways) {
  const t = w.tags;
  const pts = w.ll.map(toLocal);
  if (!pts.length) continue;
  if (t.building && w.closed) {
    if (!anyIn(pts, 8)) continue;
    const ring = ccw(openRing(pts));
    let h = parseFloat(t.height) || (parseFloat(t['building:levels']) || 0) * 3.4 || 15;
    if (t.building === 'triumphal_arch') h = 23;
    out.buildings.push({
      id: w.id,
      name: t.name || '',
      kind: t.building === 'triumphal_arch' ? 'arch' : t.amenity === 'toilets' ? 'parkhouse' : t.building,
      h: round(h),
      poly: ring,
    });
    continue;
  }
  if (t.highway && !t.area && t['area:highway'] === undefined) {
    if (!anyIn(pts, 20)) continue;
    if (ROAD_W[t.highway]) out.roads.push({ id: w.id, name: t.name || '', w: ROAD_W[t.highway], kind: t.highway, line: pts });
    else if (t.highway === 'footway' || t.highway === 'path' || t.highway === 'steps' || t.highway === 'cycleway') {
      const sidewalk = t.footway === 'sidewalk' || t.footway === 'crossing';
      out.paths.push({ id: w.id, w: t.highway === 'steps' ? 3 : sidewalk ? 2.5 : 3.2, kind: t.footway || t.highway, line: pts });
    }
    continue;
  }
  if (w.closed) {
    const kind =
      t.leisure === 'park' ? 'park' :
      t.leisure === 'playground' ? 'playground' :
      t.leisure === 'dog_park' ? 'dogrun' :
      t.leisure === 'pitch' ? 'pitch' :
      t.leisure === 'garden' || t.landuse === 'grass' || t.landuse === 'flowerbed' || t.natural === 'shrubbery' ? (t.landuse === 'flowerbed' ? 'flowerbed' : t.natural === 'shrubbery' ? 'shrub' : 'grass') :
      t.natural === 'water' || t.amenity === 'fountain' ? 'water' :
      t.natural === 'sand' ? 'sand' : null;
    if (!kind || !anyIn(pts, 10)) continue;
    out.areas.push({ id: w.id, kind, name: t.name || '', poly: ccw(openRing(pts)) });
  }
}
for (const f of pointFeatures) {
  const p = toLocal(f.ll);
  if (!inBox(p, 2)) continue;
  const t = f.tags;
  if (t.natural === 'tree') out.trees.push(p);
  else if (t.amenity === 'bench') out.benches.push(p);
  else if (t.highway === 'street_lamp') out.lamps.push(p);
  else if (t.leisure === 'picnic_table') out.tables.push(p);
  else if (t.railway === 'subway_entrance') out.pois.push({ name: t.name || 'Subway entrance', kind: 'subway_entrance', p });
  else if (t.name && (t.amenity || t.shop || t.tourism || t.historic)) out.pois.push({ name: t.name, kind: t.amenity || t.shop || t.tourism || t.historic, p });
}
// draw big areas first
const order = { park: 0, grass: 1, pitch: 2, dogrun: 2, playground: 2, sand: 3, shrub: 3, flowerbed: 4, water: 5 };
out.areas.sort((a, b) => order[a.kind] - order[b.kind] || Math.abs(area(b.poly)) - Math.abs(area(a.poly)));
out.meta = {
  name: 'Washington Square Park',
  width: round(W),
  height: round(H),
  rotationDeg: round(rotDeg),
  // v2: WEST_EXTRA added, so every x is +150 m compared with v1 (saves are shifted on load)
  version: 2,
  shiftX: WEST_EXTRA,
  origin: { lat: lat0, lon: lon0 },
  attribution: '© OpenStreetMap contributors (ODbL)',
};
fs.writeFileSync(outPath, JSON.stringify(out));
console.log(`map ${out.meta.width}m x ${out.meta.height}m, rot ${rotDeg}°`);
console.log(`buildings ${out.buildings.length}, roads ${out.roads.length}, paths ${out.paths.length}, areas ${out.areas.length}, trees ${out.trees.length}, benches ${out.benches.length}, lamps ${out.lamps.length}, pois ${out.pois.length}`);
console.log('named buildings:', out.buildings.filter((b) => b.name).map((b) => b.name).join(' | '));
console.log(`size ${(fs.statSync(outPath).size / 1024).toFixed(0)} KB`);
