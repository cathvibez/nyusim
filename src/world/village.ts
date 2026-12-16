import type { Building } from './mapData';

// Indexed by the baked footprints. Shop names are fictional scenery.
export const marquee = '619920833';
export const shops = [
  ['BOOKS', '#365c55', '#e0aa60'], ['PIZZA', '#ae4436', '#f3ca86'],
  ['CAFE', '#376782', '#ffdb9d'], ['RECORDS', '#563b5b', '#e79463'],
  ['BAKERY', '#9a573a', '#f4c889'], ['DELI', '#477450', '#eace97'],
];
const fronts: Record<string, number[]> = {
  '248163397': [0], '248163393': [1], '248163390': [2], '248163380': [3, 4, 5],
  '248163378': [0], '248163375': [2], '248163484': [4, 2], '248163416': [3],
  '248163413': [5], '248163408': [0], '248163405': [1], '248163403': [2],
  '248163420': [5], '248163414': [4],
};

export function shopRow(b: Building, z: number, width: number) {
  if (width < 4.8 || z < b.b.maxY - 1) return;
  return fronts[b.id];
}

/** One illustrated shop bay, shared by the Classic strip and the 3D facade atlas. */
export function shopArt(g: CanvasRenderingContext2D, i: number, emission = false) {
  const [name, paint, light] = shops[i];
  const ink = '#2e2a3a';
  const rect = (c: string, x: number, y: number, w: number, h: number) => {
    g.fillStyle = c; g.fillRect(x, y, w, h);
  };
  rect(emission ? '#000' : ink, 0, 0, 128, 128);
  rect(emission ? '#000' : paint, 5, 3, 118, 123);
  rect(emission ? '#000' : ink, 10, 41, 108, 75);
  rect(emission ? '#693623' : '#614345', 13, 46, 70, 62);
  rect(emission ? '#3c2922' : '#4c5661', 90, 46, 24, 76);
  for (const x of [26, 66, 101]) {
    rect(ink, x, 45, 1, 10);
    rect(light, x - 4, 54, 9, 3);
    rect('#ffe8af', x - 2, 57, 5, 3);
  }
  for (const y of [81, 102]) {
    for (let x = 14; x < 80; x += 6) {
      const n = (x * 23 + i + y) % 5;
      const h = 6 + n * 2;
      const c = [light, '#9db6a1', '#ca6a4d', '#948090', '#e5b65e'][n];
      if (i === 3) {
        if (x % 12 === 2) {
          rect(c, x, y - 12, 11, 12);
          g.fillStyle = ink; g.beginPath(); g.arc(x + 5, y - 6, 4, 0, Math.PI * 2); g.fill();
        }
      } else if (i === 4 || i === 1) {
        rect('#a85332', x, y - 5, 6, 5);
        rect(light, x + 1, y - 7, 5, 4);
      } else rect(c, x, y - h, 4, h);
    }
    rect(ink, 12, y, 72, 4);
  }
  for (const x of [34, 59, 86]) rect(ink, x, 43, 3, 66);
  rect(ink, 89, 95, 26, 5);
  rect(light, 92, 84, 2, 12);
  rect('#b3d7e533', 13, 46, 70, 19);
  rect('#ffe5b7', 9, 6, 110, 2);
  g.fillStyle = '#fff1d0'; g.textAlign = 'center';
  g.font = 'bold 21px Georgia, serif'; g.fillText(name, 64, 31, 100);
  if (emission) rect('#0007', 0, 0, 128, 128);
}

export function cinemaArt(g: CanvasRenderingContext2D) {
  g.fillStyle = '#302635'; g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#f27a35'; g.fillRect(0, 10, 128, 51);
  g.textAlign = 'center'; g.fillStyle = '#fff1c9';
  g.font = '900 34px Helvetica, sans-serif'; g.fillText('IFC CENTER', 64, 48, 116);
  g.fillRect(2, 67, 124, 46);
  g.fillStyle = '#342b39'; g.font = 'bold 20px monospace';
  g.fillText('VILLAGE', 64, 86); g.fillText('FILM FEST', 64, 106);
  g.fillStyle = '#ffdc82';
  for (let x = 2; x < 128; x += 8) for (const y of [2, 119]) g.fillRect(x, y, 4, 5);
}

// Local coordinates in metres, following the long baseline of the mapped Cage.
export const cage = { x: 95.5, z: 255.75, angle: -0.078 };
export function paintCourt(g: CanvasRenderingContext2D) {
  g.save();
  g.fillStyle = '#46847c'; g.fillRect(-6.5, -10.8, 13, 21.6);
  g.fillStyle = '#527592'; g.fillRect(-6, -10.2, 12, 20.4);
  g.strokeStyle = '#fff2d3'; g.lineWidth = 0.18;
  g.strokeRect(-6, -10.2, 12, 20.4);
  g.beginPath(); g.moveTo(-6, 0); g.lineTo(6, 0); g.stroke();
  g.beginPath(); g.arc(0, 0, 1.6, 0, Math.PI * 2); g.stroke();
  for (let i = 0; i < 2; i++) {
    g.rotate(Math.PI);
    g.fillStyle = '#bc6345'; g.fillRect(-1.95, -10.2, 3.9, 5.2);
    g.strokeRect(-1.95, -10.2, 3.9, 5.2);
    g.beginPath(); g.arc(0, -5, 1.6, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(0, -9.1, 5.65, 0, Math.PI); g.stroke();
  }
  g.restore();
}

/** Street blades share the same lettering at the two renderer scales. */
export function cornerSign(g: CanvasRenderingContext2D) {
  for (const [i, name] of ['W 3 St', '6 Av'].entries()) {
    const x = i ? 26 : 0, y = 8 + i * 59;
    g.fillStyle = '#263535'; g.fillRect(x, y, 166, 55);
    g.fillStyle = '#f6f0d7'; g.fillRect(x + 3, y + 3, 160, 47);
    g.fillStyle = '#186046'; g.fillRect(x + 6, y + 6, 154, 41);
    g.font = 'bold 38px Helvetica, Arial, sans-serif';
    g.textAlign = 'center'; g.fillStyle = '#fffcee';
    g.fillText(name, x + 83, y + 40);
  }
}
