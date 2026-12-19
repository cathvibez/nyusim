import { aircraft } from './aircraft';
import { ink, ivory, pixels } from './pixels';

// The window mullions and tiled floor extend past the central action on wide screens.
export function terminal(canvas: HTMLCanvasElement, curb: boolean, hallWidth?: number) {
  const w = canvas.width = hallWidth ?? Math.max(180, Math.round(360 * canvas.clientWidth / canvas.clientHeight));
  canvas.height = 360;
  const c = canvas.getContext('2d')!;
  const { rect, poly, round } = pixels(c);
  c.imageSmoothingEnabled = false;
  const mid = Math.floor(w / 2);
  const sky = c.createLinearGradient(0, 0, 0, 165);
  sky.addColorStop(0, '#7669ac');
  sky.addColorStop(.56, '#ffaea0');
  sky.addColorStop(1, '#ffeab2');
  c.fillStyle = sky;
  c.fillRect(0, 0, w, 180);
  round('#fff4be', mid - 96, 83, 42, 42, 21);
  for (let x = mid - 120; x < w + 220; x += 220) {
    rect('#ffe1b4', x, 104, 65, 2);
    rect('#ffccac', x + 10, 101, 27, 3);
    rect('#ffd0b4', x + 119, 76, 54, 2);
    rect('#ffdfb4', x + 136, 74, 21, 2);
  }
  for (let x = 0; x < w; x += 10) {
    const h = 5 + (x * 7) % 17;
    rect('#bc8592', x, 150 - h, 10, h);
    rect('#ffd5ab', x + 1, 153 - h, 2, 2);
  }
  rect('#88758b', 0, 149, w, 34);
  rect('#f7b38d', 0, 151, w, 2);
  for (let x = 0; x < w; x += 48) rect(ivory, x, 160, 26, 1);
  const tower = mid + 96;
  rect('#635476', tower - 5, 98, 10, 52);
  rect('#e4a58e', tower - 5, 98, 3, 52);
  rect(ink, tower, 76, 1, 15);
  rect('#ff635b', tower - 1, 75, 3, 2);
  poly(ink, tower-16,91, tower+16,91, tower+10,104, tower-10,104);
  rect('#f6b48b', tower-14,93,28,2);
  for (let j = -2; j <= 2; j++) rect('#938aaa', tower+j*5-2,96,4,4);
  const plane = aircraft();
  c.drawImage(plane, mid - 77, 88, 145, 68);
  for (const dx of [42, 45, 101]) {
    rect(ink, mid-77+dx, 134, 2, 12);
    round(ink, mid-79+dx, 144, 6, 6, 3);
  }
  for (let x = mid % 164 - 82; x < w; x += 164) {
    poly('#fff8df35', x+12,40, x+36,40, x-24,177, x-48,177);
    rect(ink, x, 0, 7, 182);
    rect('#695877', x, 0, 3, 182);
    rect('#f7bc97', x, 0, 1, 182);
  }
  rect(ink,0,0,w,20);
  rect('#53415f',0,4,w,9);
  for (let x = mid%100-100; x<w; x+=100) rect(ivory,x,8,64,3);
  rect(ink,0,172,w,10);
  rect('#9a7180',0,173,w,2);
  rect('#deb39f',0,182,w,178);
  for (let x = -w; x < w*2; x += 70) {
    const dx = x - mid;
    poly('#b18a88', x,182, x+1,182, x+dx,360, x+dx-2,360);
  }
  for (const y of [190,205,231,273,339]) rect('#b18a88',0,y,w,1);
  if (hallWidth) return;
  if (curb) {
    rect('#564e68',0,195,w,74);
    rect('#ffda93',0,262,w,3);
    for (let x=0;x<w;x+=54) rect('#caa3a0',x,216,28,2);
    return;
  }
  rect(ink,0,215,w,67);
  rect('#c6b9c5',0,217,w,4);
  rect('#544f64',0,222,w,34);
  rect('#efe0d2',0,256,w,3);
  rect('#998da0',0,260,w,12);
  rect('#b5a5ae',0,261,w,4);
  for (let x=0;x<w;x+=76) rect('#665b76',x,260,2,12);
  rect('#56374b55',0,282,w,8);
}

export function suitcase(color: string, trim: string, ribbon: boolean) {
  const canvas = document.createElement('canvas');
  canvas.width = 66;
  canvas.height = 80;
  const { rect, round, poly } = pixels(canvas.getContext('2d')!);
  round('#241b3866',5,72,61,6,3);
  for (const x of [13,46]) round(ink,x,68,7,8,2);
  round(ink,22,6,20,15,4);
  rect('#bc9577',25,9,14,9);
  round(ink,6,13,54,59,7);
  round(trim,8,15,50,54,5);
  round(color,8,15,43,51,5);
  rect('#fff5d790',11,16,37,2);
  for (let x=14;x<49;x+=7) {
    rect(trim,x,21,2,40);
    rect('#fff9da80',x-1,21,1,40);
  }
  rect(ink,51,16,1,52);
  for (const y of [22,54]) rect('#f8cc84',50,y,5,5);
  if (ribbon) {
    poly('#8e2347',34,9,48,5,47,15,55,29,48,26,46,31,40,16,33,20,31,12);
    poly('#ff5270',38,10,47,6,45,14,51,26,45,22,41,14,32,17,32,10);
    rect('#ffd1aa',38,10,4,4);
    rect('#613992',16,36,21,11);
    rect('#fff9df',18,38,17,2);
    rect('#fff9df',18,42,9,2);
  }
  return canvas;
}

export function townCar() {
  const canvas = document.createElement('canvas');
  canvas.width = 264;
  canvas.height = 95;
  const { rect, round, poly } = pixels(canvas.getContext('2d')!);
  round('#221b39aa',6,80,254,11,5);
  poly(ink,4,51,13,39,48,33,80,10,95,7,160,7,206,36,245,42,257,52,260,73,4,73);
  poly('#514960',10,51,17,42,52,36,82,12,159,10,204,38,246,45,252,51);
  poly('#f3c594',53,36,82,12,158,10,200,36);
  poly('#403953',60,34,84,14,155,13,192,34);
  poly('#857698',68,32,86,16,135,15,116,32);
  rect(ink,117,12,5,23);
  rect('#d6ac93',9,52,242,2);
  for (const x of [61,119,187]) rect('#19182a',x,37,1,33);
  for (const x of [71,130]) rect('#ffe7bc',x,41,11,2);
  rect('#ec6052',7,46,14,5);
  rect('#fff3bd',235,47,17,5);
  for (const x of [41,215]) {
    round('#201e30',x-17,53,34,34,17);
    round('#bca9ac',x-11,59,22,22,11);
    round('#584e69',x-8,62,16,16,8);
    rect('#ffdcaa',x-3,67,6,6);
  }
  return canvas;
}
