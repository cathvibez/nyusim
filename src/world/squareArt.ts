// Drawn elevations for Washington Square. Reference photographs and addresses
// are in docs/concepts/README.md. The top 128 px of the Three atlas are used
// by the original sash windows, brick, shops and cinema.
export const sheetWidth = 1920, sheetHeight = 1152;
export const panels = {
  silver: [6, 136, 600, 490],
  bobst: [616, 136, 550, 430],
  kimmel: [1176, 136, 350, 450],
  goddard: [1536, 136, 112, 324],
  pless: [1658, 136, 254, 274],
  lipton: [6, 640, 336, 494],
  west: [352, 640, 242, 438],
  judson: [604, 640, 288, 310],
  global: [902, 640, 232, 266],
  row: [1144, 640, 122, 225],
  mews: [1276, 640, 122, 225],
  stern: [1408, 640, 334, 430],
  tower: [1752, 640, 156, 460],
  wing: [1536, 470, 360, 154],
  base: [604, 960, 532, 178],
  terrace: [1144, 876, 254, 258],
} as const;
export type Panel = keyof typeof panels;

const fronts: Record<string, Panel> = {
  '248166208': 'bobst', '248166211': 'silver', '248166266': 'goddard', '155075464': 'kimmel',
  '248166289': 'pless', '248166212': 'stern', '690622135': 'global', '248166298': 'judson',
  '248163467': 'west', '248163465': 'west', '248163469': 'west', '248163468': 'lipton',
  '248163466': 'lipton', '248163431': 'mews', '248166271': 'west',
  '248166283': 'mews', '248166254': 'row', '248166255': 'mews', '248166256': 'row', '248166257': 'tower',
};
export const elevation = (id: string): Panel | undefined => fronts[id];

type Context = CanvasRenderingContext2D;
const ink = '#2e2a3a', dark = '#584449', stone = '#e6d7bf', edge = '#fff0d4', shade = '#a18a79';
const panes = ['#3c4d5c', '#516778', '#384153', '#617884', '#30374a', '#4d5665'];
const glow = ['#ffdb96', '#000', '#dc9247', '#000', '#000', '#f7b969'];

/** Paint the color and night masks with identical window coordinates. */
class Painter {
  constructor(readonly c: Context, readonly night: boolean, readonly w: number, readonly h: number) {}

  rect = (x: number, y: number, w: number, h: number, color: string, glass = false) => {
    this.c.fillStyle = this.night && !glass ? '#000' : color;
    this.c.fillRect(x, y, w, h);
  };

  line = (x: number, y: number, u: number, v: number, size: number, color: string) => {
    const c = this.c;
    c.strokeStyle = this.night ? '#000' : color;
    c.lineWidth = size;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(u, v);
    c.stroke();
  };

  disc = (x: number, y: number, r: number, color: string) => {
    const c = this.c;
    c.fillStyle = this.night ? '#000' : color;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  };

  course = (y: number, h: number, color = stone, x = 0, w = this.w) => {
    this.rect(x, y, w, h + 3, '#57404588');
    this.rect(x, y, w, h, color);
    this.rect(x, y, w, Math.max(1, h / 4), '#fff9e19c');
    this.rect(x, y + h - 1, w, 1, '#654f564a');
  };

  masonry(color: string, block: number, row: number, grain = 0.08) {
    const { rect, w, h, c } = this;
    rect(0, 0, w, h, color);
    if (this.night) return;
    let seed = 79;
    for (let y = 0; y < h; y += row) {
      for (let x = y / row % 2 ? -block / 2 : 0; x < w; x += block) {
        seed = seed * 16807 % 2147483647;
        c.globalAlpha = grain * (0.25 + seed % 89 / 89);
        rect(x, y, block - 0.65, row - 0.6, seed % 3 ? '#fff3da' : '#391f2c');
      }
      c.globalAlpha = grain * 0.84;
      rect(0, y, w, 0.8, '#3d2332');
    }
    c.globalAlpha = 1;
  }

  // Inset glazing with a recessed head, reflected sky, mullions and a
  // different blind height per opening. The same seed controls dusk light.
  window = (x: number, y: number, w: number, h: number, cols = 1, rows = 2, frame = ink) => {
    const { rect, night } = this;
    const seed = Math.round(x * 7.1 + y * 3.33 + x * y * 0.07);
    const i = seed % panes.length;
    rect(x - 1, y - 1, w + 2, h + 3, '#593f476e');
    rect(x, y, w, h, ink);
    rect(x + 1.5, y + 2, w - 3, h - 3.5, (night ? glow : panes)[i], true);
    if (!night) {
      rect(x + 2, y + 2, w - 4, h * 0.39, '#c4e5eb33');
      rect(x + 2, y + 2, w - 4, h * 0.11, '#1f1f3866');
      if (seed % 7 < 2) rect(x + 2, y + 2, w - 4, h * (seed % 4 + 1) / 12, '#e4d7bb9c');
      rect(x + 1.5, y + 2, 1.1, h - 4, '#dfebea80');
    }
    for (let j = 1; j < cols; j++) rect(x + j * w / cols - 0.8, y + 1, 1.6, h - 2, frame);
    for (let j = 1; j < rows; j++) rect(x, y + j * h / rows - 0.8, w, 1.6, frame);
  };

  arch = (x: number, y: number, r: number, trim: string) => {
    const { c, night } = this;
    c.beginPath();
    c.arc(x, y, r, Math.PI, 2 * Math.PI);
    c.fillStyle = night ? '#20120a' : '#384453';
    c.fill();
    for (const [size, color] of [[6, shade], [4, trim], [1.5, ink]] as const) {
      c.strokeStyle = night ? '#000' : color;
      c.lineWidth = size;
      c.stroke();
    }
    for (let j = -1; j <= 1; j++) {
      this.line(x + r * j * 0.34, y, x + r * j * 0.34, y - r * 0.89, 2, dark);
    }
    this.rect(x - 2.8, y - r - 4, 5.6, 6, trim);
  };

  dentils(y: number, step: number, color = edge) {
    for (let x = 2; x < this.w; x += step) {
      this.rect(x, y, step * 0.6, 6, '#54404b88');
      this.rect(x, y, step * 0.48, 4, color);
    }
  }
}

// Bobst's red sandstone reads as tall folded planes. The
// center slots face the park, with uninterrupted masonry at both ends.
function library(p: Painter) {
  const { rect, window, w, course, night } = p;
  p.masonry('#a85042', 18, 43, 0.135);
  const bay = w / 10;
  for (let j = 0; j < 10; j++) {
    const x = j * bay;
    rect(x, 0, 3, 430, '#7f4038');
    rect(x + 3, 0, 2, 430, '#dd8263');
    rect(x + bay - 9, 0, 8, 430, '#51283543');
    window(x + 9, 19, bay - 18, 15, 2, 1);
    rect(x + 6, 15, bay - 12, 5, '#532f34');
    if (j >= 2 && j < 8) {
      rect(x + 8, 46, bay - 16, 313, '#5f3334');
      for (let floor = 0; floor < 10; floor++) {
        const y = 48 + floor * 31;
        window(x + 12, y, bay - 26, 28.5, 2, 1, '#342d33');
        rect(x + 9, y + 28, bay - 18, 3, '#733b36');
      }
      rect(x + 9, 44, 3, 315, '#d8765f');
      window(x + 7, 371, bay - 14, 59, 3, 2, '#332933');
      rect(x + 6, 369, bay - 12, 8, '#392935');
      if (!night) rect(x + 14, 372, bay - 28, 1.5, '#ffda90');
    } else {
      rect(x + 16, 46, 2, 313, '#dc8b727a');
      rect(x + 37, 46, 1.8, 313, '#54243a61');
      rect(x + 8, 369, bay - 16, 3, '#693635');
    }
  }
  course(0, 5, '#b76750');
  course(358, 9, '#a45042');
  for (let x = 2; x < w; x += bay) rect(x, 358, 2, 10, '#783633');
}

function silver(p: Painter) {
  const { w, rect, window, course } = p;
  p.masonry('#d2c5b2', 37, 15);
  // Paired punched windows, two-story loggia and copper cornice.
  for (let col = 0; col < 9; col++) {
    const mid = (col + 0.5) * w / 9;
    const end = col === 0 || col === 8;
    for (let floor = 0; floor < 6; floor++) {
      const y = 148 + floor * 39;
      for (const dx of [-20, 2]) {
        window(mid + dx, y, 18, 29);
        course(y + 29, 2.4, '#ede0c9', mid + dx - 1, 20);
      }
    }
    window(mid - 22, 20, 44, 28, end ? 2 : 3, 2);
    rect(mid - 27, 62, 54, 65, end ? '#b8a68f' : '#766455');
    for (const y of [64, 99]) window(mid - 22, y, 44, 27, 3, 2);
    for (const s of [-32, 25]) {
      rect(mid + s, 59, 8, 72, shade);
      rect(mid + s, 59, 6, 72, edge);
      course(60, 5, stone, mid + s - 2, 12);
      course(125, 5, stone, mid + s - 2, 12);
    }
  }
  rect(0, 386, w, 104, '#ede2ce');
  for (let i = 0; i < 7; i++) {
    const x = (i + 0.5) * w / 7;
    window(x - 33, 395, 66, 30, 4, 1, stone);
    window(x - 33, 437, 66, 53, 4, 2);
    for (let j = -1; j <= 1; j++) course(391, 35, stone, x + j * 16 - 2, 4);
  }
  for (const y of [50, 131, 381, 426]) course(y, 7);
  course(1, 10, '#487f70');
  p.dentils(10, 8, '#88a591');
  p.dentils(138, 7, stone);
  rect(0, 487, w, 3, shade);
}

function goddard(p: Painter) {
  const { rect, window, course, arch, disc } = p;
  p.masonry('#c9b8a2', 13, 6, 0.12);
  for (const x of [23, 56, 89]) {
    arch(x, 31, 10.5, stone);
    window(x - 10.5, 31, 21, 17, 2, 1);
  }
  course(0, 8);
  p.dentils(8, 9);
  course(48, 5);
  arch(56, 104, 43, edge);
  for (const x of [5, 107]) {
    disc(x, 65, 6.5, shade);
    disc(x, 64, 4.8, edge);
    disc(x, 64, 2.6, '#b08669');
  }
  for (let floor = 0; floor < 3; floor++) {
    const y = 104 + floor * 40;
    for (const x of [13, 43, 73]) window(x, y, 26, 32, 1, 2);
    course(y + 32, 4, stone, 12, 88);
  }
  for (const x of [6, 100]) {
    rect(x, 102, 6, 121, stone);
    course(103, 5, edge, x - 3, 12);
  }
  course(222, 7);
  for (let i = 0; i < 11; i++) rect(0, 232 + i * 8, 112, 1.4, '#78645b80');
  window(16, 234, 80, 33, 3, 2);
  window(16, 280, 80, 44, 3, 2);
  course(268, 10, '#b29b86', 12, 88);
  for (let j = 0; j < 7; j++) disc(23 + 11 * j, 273, 2.6, j % 2 ? '#91483e' : '#f4ddc1');
}

function kimmel(p: Painter) {
  const { w, rect, window, course, line } = p;
  p.masonry('#c6a780', 36, 16, 0.12);
  for (const x of [0, w - 27]) {
    for (let i = 0; i < 9; i++) window(x, i * 50, 27, 50, 1, 2, '#8a948e');
    rect(x + 2, 0, 3, 450, '#d0e6de66');
  }
  for (let col = 0; col < 5; col++) {
    const x = 39 + col * 58;
    for (let floor = 0; floor < 7; floor++) {
      const y = 22 + floor * 57;
      window(x, y, 41, 45, 2, 1, '#a8967a');
      rect(x + 3, y + 34, 35, 1.6, '#908276');
      course(y + 44, 3, '#d9be9e', x - 1, 43);
    }
  }
  course(0, 11, '#817064');
  // Two glazed, bowed overlooks interrupt the middle three bays.
  for (const [y, h, span] of [[17, 105, 72], [357, 72, 164]]) {
    const x = (w - span) / 2;
    rect(x - 6, y - 4, span + 12, h + 10, '#4a3d38');
    window(x, y, span, h, Math.round(span / 17), h > 80 ? 4 : 2, '#889599');
    course(y + h, 7, '#938271', x - 3, span + 6);
    line(x + 2, y + h * 0.7, x + span * 0.62, y, 3, '#d6faff50');
  }
}

function stairHall(p: Painter) {
  const { w, rect, window, course, line } = p;
  p.masonry('#cba77f', 42, 18, 0.12);
  for (const x of [17, w - 59]) window(x, 72, 42, 106, 2, 2);
  window(95, 13, w - 190, 165, 14, 5, '#7b9393');
  for (let i = 0; i < 12; i++) {
    const y = 57 + i * 7;
    rect(126 + i * 6, y, 280 - i * 12, 4, '#adc4b760');
    rect(126 + i * 6, y + 4, 280 - i * 12, 2, '#27394777');
  }
  for (const x of [95, w - 95]) line(x, 13, 266, 118, 4, '#b4cfd2a3');
  course(4, 7, '#d9c4a3');
  course(130, 10, '#514b49', 149, 234);
  window(182, 142, 168, 36, 6, 1, '#b2aa96');
}

function church(p: Painter) {
  const { rect, window, course, arch, w, line } = p;
  p.masonry('#bc8965', 16, 6, 0.12);
  rect(0, 216, w, 94, '#917968');
  for (let y = 222; y < 310; y += 9) {
    rect(0, y, w, 2, '#5e5049');
    rect(0, y + 2, w, 1, '#dac2a6');
  }
  for (let j = 0; j < 5; j++) {
    const x = (j + 0.5) * w / 5;
    arch(x, 64, 22, '#e1b585');
    arch(x, 64, 16, '#bd916a');
    window(x - 16, 64, 32, 115, 2, 5, '#75584a');
    if (j === 0 || j === 4) rect(x - 16, 63, 32, 116, '#b78964e8');
    for (const s of [-23, 19]) {
      rect(x + s, 63, 4, 137, '#e7c096');
      rect(x + s + 3, 64, 2, 136, '#89634e');
      course(63, 5, '#f3d9a9', x + s - 3, 10);
    }
    course(178, 5, stone, x - 19, 38);
    rect(x - 18, 187, 36, 13, '#e0cfb1');
    window(x - 13, 242, 26, 58, 2, 2);
  }
  for (const y of [0, 14, 206, 215, 300]) course(y, 5, '#e3bf91');
  for (let x = 4; x < w; x += 10) {
    line(x, 5, x + 4, 10, 2, edge);
    line(x + 4, 10, x + 8, 5, 2, shade);
  }
}

function campanile(p: Painter) {
  p.masonry('#c39368', 14, 6, 0.11);
  for (const y of [0, 84, 172, 261, 353, 447]) {
    p.course(y, 8, '#ebc595');
    p.dentils(y + 8, 10, '#dab37e');
  }
  for (let row = 0; row < 5; row++) {
    const n = row ? 2 : 3;
    for (let j = 0; j < n; j++) {
      const x = 18 + (j + 0.5) * 120 / n, y = 42 + 88 * row;
      p.arch(x, y, 12, stone);
      p.window(x - 12, y, 24, 32);
    }
  }
  for (const x of [5, 140]) p.rect(x, 12, 11, 435, '#edd0a467');
}

function town(p: Painter, red: boolean) {
  const { rect, window, course, line, disc, w } = p;
  if (!red) { p.c.translate(w, 0); p.c.scale(-1, 1); }
  p.masonry(red ? '#9d4336' : '#803d32', 9, 4);
  rect(0, 0, w, 24, red ? '#e9dbc3' : '#79625a');
  course(0, 5);
  course(23, 4, stone);
  p.dentils(5, 7, stone);
  rect(0, 194, w, 31, '#b49d89');
  for (let y = 197; y < 225; y += 7) rect(0, y, w, 1, '#89746a');
  for (const x of [21, 61, 101]) {
    window(x - 9, 10, 18, 10, 3, 1, stone);
    for (let j = 0; j < 3; j++) {
      const y = 39 + j * 51;
      if (j === 2 && x === 21) continue;
      const h = 35 + j * 4;
      rect(x - 12, y - 1, 24, h + 4, stone);
      window(x - 10, y, 20, h, 2, 3, '#e6d5ba');
      course(y - 4, 3, red ? stone : '#a77561', x - 14, 28);
      course(y + h, 3, stone, x - 13, 26);
    }
    if (x > 21) window(x - 10, 206, 20, 16, 2, 1, stone);
  }
  rect(3, 137, 36, 64, shade);
  rect(9, 145, 24, 53, ink);
  rect(12, 158, 18, 38, red ? '#24453e' : '#52272c');
  for (const x of [13, 22]) for (const y of [161, 179]) rect(x, y, 7, 13, '#1a2633');
  disc(26, 176, 1.6, '#ffc680');
  window(10, 145, 22, 10, 3, 1, edge);
  for (const x of [3, 33]) {
    rect(x, 145, 6, 52, edge);
    course(144, 3, stone, x - 2, 10);
  }
  course(134, 9, edge, 0, 43);
  for (let i = 0; i < 6; i++) course(198 + i * 4.5, 3, stone, 5 - i, 32 + i * 2);
  for (const x of [3, 39]) line(x, 181, x + (x < 20 ? -3 : 3), 218, 2, ink);
  for (const y of [174, 209]) {
    rect(42, y, 80, 2, ink);
    rect(42, y + 13, 80, 2, ink);
    for (let x = 43; x < w; x += 5) rect(x, y - 2, 1.7, 17, ink);
  }
  rect(0, 0, 2, 224, '#442e39');
}

function apartments(p: Painter, dorm: boolean) {
  const { w, h, rect, window, course, disc } = p;
  p.masonry(dorm ? '#a45744' : '#87483a', 8, 3, 0.105);
  const bays = dorm ? 10 : 7, floors = dorm ? 15 : 13, step = w / bays;
  const story = (h - 65) / floors;
  for (let i = 0; i < bays; i++) {
    const x = (i + 0.5) * step;
    const paired = i % 3 === 1;
    for (let floor = 0; floor < floors; floor++) {
      const y = 17 + floor * story;
      const span = paired ? 23 : 15;
      window(x - span / 2, y, span, story * 0.68, paired ? 3 : 2, 3, '#282d3c');
      rect(x - span / 2 - 1, y + story * 0.68, span + 2, 1.8, '#ad8b74');
      if (floor < 3 && i % 3 !== 1) rect(x - 13, y, 3, story, '#d1a275');
    }
    if (i % 3 === 0) {
      rect(x - 16, 0, 5, story * 3.9, '#6e3733');
      rect(x - 14, 0, 2, story * 4, '#e7cb9d');
      disc(x - 13, 7, 3.4, stone);
    }
    window(x - 10, h - 34, 20, 29, 3, 3);
  }
  course(3, 5, '#a97864');
  course(h - 46, 5, stone);
  for (const x of [0, w - 7]) for (let y = 0; y < h; y += 7) rect(x, y, 7, 5, '#c9866c');
  rect(w / 2 - 27, h - 40, 54, 40, shade);
  window(w / 2 - 20, h - 38, 40, 38, 3, 2);
  course(h - 41, 4, edge, w / 2 - 28, 56);
}

function academic(p: Painter, key: 'global' | 'pless' | 'stern' | 'wing' | 'terrace') {
  const { w, h, rect, window, course, line } = p;
  const screen = key === 'global', modern = key === 'stern', wing = key === 'wing', pless = key === 'pless';
  const floors = screen ? 5 : pless ? 6 : modern ? 11 : wing ? 4 : 7;
  const bays = screen ? 4 : pless ? 5 : modern ? 7 : wing ? 14 : 6;
  p.masonry(wing ? '#984c3e' : screen ? '#c99a75' : modern ? '#b58b71' : '#d1c8b8', wing ? 11 : 28, wing ? 4 : 10);
  const bay = w / bays, story = (h - 16) / floors;
  for (let i = 0; i < bays; i++) {
    const x = bay * i;
    for (let j = 0; j < floors; j++) {
      const y = 13 + j * story, full = j === floors - 1;
      const left = x + bay * 0.16, top = y + story * 0.1;
      window(left, top, bay * 0.68, story * (full ? 0.88 : 0.7), screen || pless ? 3 : 2, modern ? 1 : 2);
      if (screen) {
        for (let t = 0; t < 3; t++) {
          const a = top + 10 * t;
          line(left + 1, a, left + 12, a + 11, 1.7, '#dfbc8e');
          line(left + 12, a, left + 1, a + 11, 1.7, '#dfbc8e');
        }
      } else if (!modern) course(top - 3, 2, stone, left - 1, bay * 0.68 + 2);
    }
    if (pless) {
      rect(x, 15, 5, h - 15, '#ebdfc7');
      if (i === 0 || i === bays - 1) {
        rect(x + 17, h - 99, 20, 54, '#582480');
        rect(x + 25, h - 80, 4, 14, edge);
        rect(x + 22, h - 80, 10, 3, edge);
      }
    }
  }
  course(0, 7, stone);
  if (!modern && !screen) course(h - story - 2, 4, stone);
  if (key === 'terrace') {
    for (const x of [0, w - bay]) for (let j = 1; j <= floors; j++) {
      const y = j * story + 8;
      rect(x, y - 8, bay, 8, '#726765');
      for (let i = 2; i < bay; i += 4) rect(x + i, y - 8, 1, 8, edge);
      course(y, 4, edge, x, bay);
    }
  }
  if (pless || screen) p.dentils(7, 7);
}

/** Set the canvas size before calling. Both renderers use these exact crops. */
export function paintSquare(c: Context, night = false) {
  for (const name of Object.keys(panels) as Panel[]) {
    const [x, y, w, h] = panels[name];
    c.save();
    c.translate(x, y);
    c.beginPath();
    c.rect(0, 0, w, h);
    c.clip();
    const p = new Painter(c, night, w, h);
    switch (name) {
      case 'bobst': library(p); break;
      case 'silver': silver(p); break;
      case 'goddard': goddard(p); break;
      case 'kimmel': kimmel(p); break;
      case 'base': stairHall(p); break;
      case 'judson': church(p); break;
      case 'tower': campanile(p); break;
      case 'row': case 'mews': town(p, name === 'row'); break;
      case 'west': case 'lipton': apartments(p, name === 'lipton'); break;
      default: academic(p, name);
    }
    c.restore();
  }
}
