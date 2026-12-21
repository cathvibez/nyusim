import { arch, archPiers } from './mapData';
import { boundsOf } from './geometry';

// South elevation, in drawing units measured from the center of the cap.
// In both views the jambs land exactly on the walkable gap in the map.
export const half = 114, width = 260, height = 290, spring = 165;
export const unit = (arch.b.maxX - arch.b.minX) / (2 * half);
export const radius = half - (boundsOf(archPiers(arch)[0]).maxX - arch.b.minX) / unit;
export const northTablet = { offset: 196, scale: 0.56 };
const ink = '#2e2a3a', dark = '#796861', clay = '#ad9785', shade = '#cfbeaa';
const marble = '#f3e9d9', light = '#fff9ea';
type Context = CanvasRenderingContext2D;

function box(c: Context, x: number, y: number, w: number, h: number, color: string) {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}

function relief(c: Context, d: string, fill = light, stroke = dark, weight = 0.65) {
  const path = new Path2D(d);
  c.fillStyle = fill;
  c.fill(path);
  c.strokeStyle = stroke;
  c.lineWidth = weight;
  c.stroke(path);
}

function roundel(c: Context, x: number, y: number, r: number, color: string) {
  c.beginPath();
  c.arc(x, y, r, 0, 2 * Math.PI);
  c.fillStyle = color;
  c.fill();
}

function inset(c: Context, x: number, y: number, w: number, h: number) {
  box(c, x - 1, y - 1, w + 2, h + 2, light);
  box(c, x - 1, y - 1, w + 1, h + 1, dark);
  box(c, x, y, w, h, shade);
  box(c, x + 1.2, y + 2, w - 1.2, h - 2, '#e6d8c6');
}

function molding(c: Context, x: number, y: number, w: number, h: number) {
  box(c, x, y, w, h, dark);
  box(c, x + 0.6, y + 0.6, w - 1.2, h - 1.5, shade);
  box(c, x + 0.6, y + 0.6, w - 1.2, h * 0.48, light);
}

// Draped standards, a boss surrounded by beading and crossed blades.
function trophy(c: Context, x: number, west: boolean) {
  c.save();
  c.translate(x, 131);
  inset(c, -17, -29, 34, 56);
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    relief(c, 'M0 -23 Q10 -16 14 -26 L15 -7 L10 6 L9 -7 L4 -9 Z', clay);
    relief(c, 'M0 -24 Q8 -15 14 -25 Q13 -12 3 -16 L11 -12 Q9 -6 0 -13 Z');
    relief(c, 'M14 -24 L13 5 L9 11 L11 -12Z', marble);
    relief(c, 'M-14 7 Q-11 16 12 24 L14 22 Q-7 15 -14 7 Z');
    relief(c, 'M-13 21 Q3 14 13 4 Q8 16 -13 23 Z', marble);
    roundel(c, 13, 23, 1.5, dark);
    roundel(c, 13, 22.5, 1, light);
    c.restore();
  }
  roundel(c, 0, -23, 4, clay);
  roundel(c, -0.5, -24, 3.4, light);
  roundel(c, 0.6, 0.8, 14.6, dark);
  roundel(c, 0, -0.5, 14, light);
  roundel(c, 0, -0.5, 12.6, clay);
  for (let j = 0; j < 24; j++) {
    const t = j * Math.PI / 12;
    roundel(c, 11.6 * Math.cos(t), 11.6 * Math.sin(t) - 0.5, 0.82, light);
  }
  roundel(c, 0, -0.5, 10.3, dark);
  roundel(c, 0, 0, 9.5, marble);
  roundel(c, 0, 0, 8.1, shade);
  relief(c, 'M-5 -5 Q0 -3 5 -5 L4 2 L0 6 L-4 2Z', light);
  if (west) {
    relief(c, 'M-4 2 L3 -4 L4 -2 L-3 4Z', clay);
    for (const y of [-1, 1]) roundel(c, -2 * y, y * 2, 0.9, dark);
  } else {
    for (const dx of [-2, 0, 2]) box(c, dx - 0.5, -1, 1, 4, clay);
    box(c, -4, -3, 8, 1.7, clay);
  }
  c.restore();
}

// A winged Victory fills each triangular space beside the arch.
function victory(c: Context, side: number) {
  c.save();
  c.scale(side, 1);
  relief(c, 'M23 98 H66 V140 Q56 113 23 98Z', clay);
  for (let i = 0; i < 4; i++) {
    c.save();
    c.translate(0, i * 3.2);
    relief(c, 'M41 101 Q55 100 65 102 Q55 109 44 104Z', marble);
    c.restore();
  }
  relief(c, 'M44 105 Q52 108 58 118 Q65 121 64 137 L59 130 Q59 121 54 122 L46 114 L41 109Z');
  relief(c, 'M48 111 Q60 115 63 125 L56 119 L50 118Z', shade);
  relief(c, 'M43 106 L37 102 L25 99 Q30 97 39 99 L46 103 L57 100 L59 102 L48 108Z');
  relief(c, 'M40 106 Q48 100 51 112 L47 114 L44 111Z', marble);
  relief(c, 'M45 111 Q52 111 57 118 Q58 124 63 131 Q57 128 53 120Z', marble);
  relief(c, 'M48 113 Q54 115 56 122 L50 117Z', light, clay);
  relief(c, 'M35 99 Q40 98 43 105 L41 106 L37 102 L33 102Z', light);
  roundel(c, 44, 102, 3.8, dark);
  roundel(c, 43.5, 101.5, 3, marble);
  relief(c, 'M41 102 L40 103 L42 105 L44 104 L44 101Z', light, clay, 0.4);
  relief(c, 'M40 101 Q41 96 46 99 L48 102 L44 100Z', light);
  roundel(c, 41.8, 102, 0.37, dark);
  c.restore();
}

function frieze(c: Context) {
  box(c, -114, 64, 228, 17, shade);
  for (let i = -6; i <= 6; i++) {
    const x = i * 17;
    roundel(c, x, 73, 6.2, clay);
    roundel(c, x, 72.4, 5, marble);
    if (i % 2) {
      for (let j = 0; j < 14; j++) {
        const t = j * Math.PI / 7;
        roundel(c, x + Math.cos(t) * 5.2, 72 + Math.sin(t) * 5.2, 1, light);
      }
      c.save();
      c.translate(x, 72);
      relief(c, 'M0 -4 L1 -1 L4 -1 L2 1 L2 4 L0 2 L-2 4 L-2 1 L-4 -1 L-1 -1Z');
      c.restore();
    } else {
      c.fillStyle = dark;
      c.font = 'bold 8px Georgia, serif';
      c.fillText('W', x, 75);
    }
    for (const dir of [-1, 1]) {
      for (let j = 0; j < 3; j++) box(c, x + dir * (6 + j) - 0.5, 68 + j * 2, 1.3, 3, light);
    }
  }
  // The keystone projects below the eagle, across the first three moldings.
  relief(c, 'M-8 82 H8 L6 107 Q0 111 -6 107Z', shade, dark, 1.1);
  for (const dx of [-4, 0, 4]) {
    box(c, dx - 1, 90, 2, 14, clay);
    box(c, dx - 1.5, 91, 0.9, 12, light);
  }
  molding(c, -8, 84, 16, 3);
  for (const sign of [-1, 1]) {
    c.save();
    c.scale(sign, 1);
    relief(c, 'M0 68 L8 61 L22 58 Q21 68 11 73 L6 79 L1 75Z', clay, dark, 1.2);
    for (let j = 0; j < 5; j++) {
      c.save();
      c.translate(-j * 1.5, j * 2.4);
      relief(c, 'M6 64 Q10 60 22 59 Q21 63 7 66Z', j % 2 ? marble : light);
      c.restore();
    }
    c.restore();
  }
  relief(c, 'M0 73 L5 81 L0 80 L-5 81Z', marble);
  relief(c, 'M-3 63 Q-4 60 1 60 L4 62 L1 63 Q7 70 0 77 Q-7 72 -3 63Z', light, dark, 1);
  relief(c, 'M-2 65 Q-2 71 2 73 L0 75 Q-4 71 -2 65Z', shade, clay, 0.45);
  roundel(c, 0, 62, 0.6, dark);
}

function inscription(c: Context, north: boolean) {
  inset(c, -65, 13, 130, 20);
  c.font = '5.4px Georgia, serif';
  c.fillStyle = '#88766b';
  const lines = north ? [
    'TO COMMEMORATE THE ONE HUNDREDTH',
    'ANNIVERSARY OF THE INAUGURATION OF GEORGE',
    'WASHINGTON AS FIRST PRESIDENT OF THE UNITED STATES',
  ] : [
    'LET US RAISE A STANDARD TO WHICH THE WISE',
    'AND THE HONEST CAN REPAIR     THE EVENT',
    'IS IN THE HAND OF GOD     ★     WASHINGTON',
  ];
  for (const [i, line] of lines.entries()) c.fillText(line, 0, 19 + i * 5.5, 122);
}

function attic(c: Context) {
  box(c, -114, 0, 228, 45, marble);
  molding(c, -119, 0, 238, 5);
  molding(c, -116, 5, 232, 4);
  box(c, -114, 9, 228, 3, clay);
  inscription(c, false);
  for (const side of [-1, 1]) {
    const x = 90 * side;
    inset(c, x - 17, 15, 34, 16);
    c.save();
    c.translate(x, 18);
    relief(c, 'M-14 0 Q0 13 14 0 Q0 22 -14 0Z', clay);
    for (let j = -6; j <= 6; j++) {
      const y = 8 - 0.19 * j * j;
      roundel(c, j * 2.1, y, 2.1, clay);
      roundel(c, j * 2.1 - 0.45, y - 1, 1.5, light);
    }
    c.restore();
  }
  molding(c, -117, 35, 234, 5);
  molding(c, -120, 40, 240, 4);
  molding(c, -126, 44, 252, 6);
  molding(c, -122, 50, 244, 4);
  box(c, -118, 54, 236, 10, dark);
  for (let x = -115; x < 115; x += 5) {
    box(c, x, 56, 3.4, 6, clay);
    box(c, x, 56, 2.7, 5, marble);
  }
  molding(c, -116, 62, 232, 3);
}

function pier(c: Context, x: number, w: number) {
  box(c, x, spring, w, height - spring, marble);
  const courses = ['#efe4d3', '#fbf2e3', '#f3e8d7', '#f6ebdc'];
  for (let i = 0; i < 13; i++) {
    const y = 178 + i * 7.6;
    const cut = w * (i % 2 ? 0.66 : 0.32);
    box(c, x, y, w, 7.6, courses[i % 4]);
    box(c, x, y, cut, 7.6, courses[(i + 1) % 4]);
    box(c, x, y, w, 0.53, '#d1c1b2');
    box(c, x + cut, y, 0.5, 7.6, shade);
  }
  // The projecting cap shades the first course, especially its east end.
  box(c, x, 178, w, 5.3, '#93827236');
  box(c, x, 178, w, 1.7, '#826c5b42');
  box(c, x, 178, 2.5, 97, light);
  box(c, x + w - 5, 178, 5, 97, '#89786425');
  box(c, x + w - 1.8, 178, 1.8, 97, shade);
  molding(c, x - 1, 273, w + 2, 3.5);
  molding(c, x - 2, 276, w + 4, 6);
  molding(c, x - 3, 282, w + 6, 8);
  box(c, x, 168, w, 12, shade);
  molding(c, x - 2, 175.5, w + 4, 3);
  for (let j = 0; j < 10; j++) {
    c.save();
    c.translate(x + j * w / 10, 170);
    relief(c, 'M0 0 H6 V5 H1 V2 H4 V3 H2 V4 H5 V1 H0Z', light, clay, 0.4);
    c.restore();
  }
  molding(c, x - 2, 166, w + 4, 4);
  molding(c, x - 4, 162, w + 8, 5);
}

function ring(c: Context, r: number, color: string, weight: number) {
  c.beginPath();
  c.arc(0, spring, r, Math.PI, 2 * Math.PI);
  c.lineWidth = weight;
  c.strokeStyle = color;
  c.stroke();
}

/** Use the same elevation as a sprite in Classic and a projected marble
 * texture on the modeled cornices, piers and carved panels in Three. */
export function archElevation(classic: boolean) {
  const canvas = document.createElement('canvas');
  const density = classic ? 3 : 4;
  canvas.width = width * density;
  canvas.height = height * density;
  const c = canvas.getContext('2d')!;
  c.scale(density, density);
  c.translate(width / 2, 0);
  c.textAlign = 'center';
  c.lineJoin = 'round';
  if (!classic) box(c, -width / 2, 0, width, height, marble);
  c.beginPath();
  c.moveTo(-half, 44);
  c.lineTo(-half, spring);
  c.lineTo(-radius, spring);
  c.arc(0, spring, radius, Math.PI, Math.PI * 2);
  c.lineTo(half, spring);
  c.lineTo(half, 44);
  c.fillStyle = marble;
  c.fill();
  for (const side of [-1, 1]) {
    const panelX = side * 90;
    box(c, side < 0 ? -half : 67, 94, half - 67, 68, '#f6ede0');
    box(c, side * 67, 94, 1.2, 68, clay);
    victory(c, side);
    trophy(c, panelX, side < 0);
  }
  for (const [r, color] of [dark, light, shade, marble, clay, light, marble, dark, light].entries()) {
    ring(c, radius + 12.75 - r * 1.5, color, 1.6);
  }
  for (let i = 0; i <= 80; i++) {
    const angle = i * Math.PI / 80;
    roundel(c, 60.7 * Math.cos(angle), spring - 60.7 * Math.sin(angle), 0.68, light);
  }
  molding(c, -114, 87, 228, 8);
  molding(c, -116, 81, 232, 6);
  attic(c);
  frieze(c);
  pier(c, -half, half - radius);
  pier(c, radius, half - radius);
  // Fine irregular mineral flecks break up the sunlit planes without noise
  // changing between frames. Clip them to the stone, including in Classic.
  c.globalCompositeOperation = 'source-atop';
  let seed = 1917;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 4300; i++) {
    box(c, random() * 230 - 115, random() * height, 0.6 + random() * 2.3, 0.5,
      random() < 0.5 ? '#fffefa36' : '#8a6b5815');
  }
  if (!classic) {
    // The open passage is unused texture space on the mesh. Pack the other
    // tablet here so both inscriptions share a single texture and draw call.
    c.save();
    c.translate(0, northTablet.offset);
    c.scale(northTablet.scale, 1);
    inscription(c, true);
    c.restore();
  } else {
    // Recess the rear of the tunnel. Curving rows of square coffers follow
    // the opening, with the lower edge just above a passing student's head.
    c.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 3; i++) {
      const r = radius - 2.2 - i * 4.3;
      for (let j = 0; j < 24; j++) {
        c.save();
        c.translate(0, spring);
        c.rotate((j + 0.5) * Math.PI / 24);
        box(c, -r - 1.8, -2.3, 3.4, 4.6, '#bca08b');
        box(c, -r - 1.4, -2.05, 2.8, 4.1, '#483e46');
        c.restore();
      }
    }
    c.globalCompositeOperation = 'destination-over';
    ring(c, radius - 13, ink, 1.5);
    ring(c, radius - 6.5, '#826d61', 14);
    // Let the reveals taper back into the feet of the piers.
    for (const side of [-1, 1]) {
      c.save();
      c.scale(side, 1);
      for (let i = 0; i < 13; i++) {
        const y = 178 + 7.6 * i;
        box(c, 44, y, 9, 0.7, '#67554c66');
      }
      relief(c, 'M39 164 H54 V289 L44 278 V174 L39 169Z', side < 0 ? '#a08d80' : '#cec0af');
      c.restore();
    }
    // Oblique east return and the projecting edges of the roof.
    box(c, 113, 4, 9, 277, '#b7a698');
    relief(c, 'M113 289 L123 281 V271 H113Z', '#b7a698');
    for (const [y, end, h] of [[0, 119, 5], [44, 126, 6], [50, 122, 4], [81, 116, 6],
      [162, 118, 5], [167, 116, 4], [277, 116, 5], [282, 117, 8]]) {
      const dx = Math.min(8, 129 - end);
      c.save();
      c.translate(end, y);
      c.transform(1, -0.68, 0, 1, 0, 0);
      molding(c, -1, 0, dx + 1, h);
      c.restore();
    }
    // Dilate the sprite silhouette by one drawing unit, leaving the
    // passage transparent and the outline continuous around all the ledges.
    c.globalCompositeOperation = 'source-over';
    const outline = document.createElement('canvas');
    outline.width = canvas.width;
    outline.height = canvas.height;
    const g = outline.getContext('2d')!;
    g.drawImage(canvas, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = ink;
    g.fillRect(0, 0, outline.width, outline.height);
    c.globalCompositeOperation = 'destination-over';
    for (const [x, y] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) c.drawImage(outline, x - width / 2, y, width, height);
  }
  return canvas;
}
