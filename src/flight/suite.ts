import { layer } from './sky';
import { pixels, gold, ink, ivory } from './pixels';

// The artwork has solid cyan panes. Key at source resolution before scaling so
// thin rims don't pick up a cyan fringe as the camera moves.
export async function loadPlate(name: string, windows = true) {
  const image = new Image();
  image.src = `./sprites/flight-${name}.png`;
  await image.decode();
  const c = layer(image.width,image.height);
  c.drawImage(image,0,0);
  if (windows) {
    const rgba = c.getImageData(0,0,image.width,image.height);
    const d = rgba.data;
    for(let i=0;i<d.length;i+=4) {
      const key = Math.min(d[i+1],d[i+2])-d[i];
      if(key>24) d[i+3]=Math.max(0,255-(key-24)*4);
    }
    c.putImageData(rgba,0,0);
  }
  return c.canvas;
}

export function ease(t:number) {
  const x=Math.min(1,Math.max(0,t));
  return x*x*(3-2*x);
}

// Frame the action in native art coordinates. Preserve the artwork's aspect
// ratio on narrow screens and keep the moving layers in the same camera.
export function camera(c:CanvasRenderingContext2D, x:number,y:number,width:number,height:number) {
  const {width:w,height:h}=c.canvas;
  const s=Math.min(w/width,h/height);
  c.fillStyle='#140f1d';
  c.fillRect(0,0,w,h);
  c.save();
  c.translate(w/2-x*s,h/2-y*s);
  c.scale(s,s);
  c.beginPath();
  c.rect(x-width/2,y-height/2,width,height);
  c.clip();
  c.imageSmoothingEnabled=true;
}

// Keep the iris still under a heavy upper lid as she wakes and blinks.
export function wake(c:CanvasRenderingContext2D,t:number) {
  const {poly,rect}=pixels(c);
  const first=ease((t-23.65)/.9)-ease((t-25.1)/.17);
  const lift=Math.round(7*first+10*ease((t-25.38)/.46));
  if(!lift) return;
  const lid=275-lift;
  rect('#eb895f',320,269,37,11);
  poly('#a64d39',326,276,340,278,353,275,347,279,336,279);
  poly('#ffdbb3',325,276,337,lid+1,350,lid+1,353,275,345,278,335,277);
  poly('#693332',337,lid+1,350,lid+1,350,274,347,277,340,277,337,274);
  rect('#311721',341,lid+1,7,lift);
  if(lift>=6) rect(ivory,346,272,3,2);
  poly('#351722',320,276,332,lid+2,343,lid-1,353,lid,357,lid-2,
    353,lid+3,340,lid+3,330,lid+6,324,277);
}

export function belt(c: CanvasRenderingContext2D, lit:boolean) {
  const {round,rect,poly}=pixels(c);
  const lamp=lit ? '#ffcc64' : '#87676a';
  if(lit) round('#ffba4b55',754,10,164,74,22);
  round(ink,762,15,148,64,14);
  round(lit ? '#6b3b39':'#473042',766,19,140,56,10);
  for(let i=0;i<2;i++) {
    const x=778+64*i;
    rect(lamp,x,42,27,10);
    round(lamp,x+26,32,15,30,3);
  }
  rect(lamp,817,40,20,14);
  rect(ink,842,40,8,14);
  poly(lamp,825,25,830,25,834,35,830,35);
  poly(lamp,830,59,834,59,830,69,825,69);
  if(lit) rect(gold,780,43,20,2);
}

// A passing uniformed attendant wipes the frame before the change of angle.
export function aisle(c:CanvasRenderingContext2D,t:number) {
  const {width:w,height:h}=c.canvas;
  c.save();
  c.translate((.8+(t-28.1)*2.15)*w,0);
  c.scale(w/640,h/360);
  const {poly,rect}=pixels(c);
  poly('#241b34',-540,0,212,0,155,182,241,360,-548,360);
  poly('#30213e',-515,0,-223,0,-310,210,-294,360,-490,360);
  poly('#493350',-475,0,-452,0,-337,190,-321,273);
  poly('#392748',-185,0,-140,0,-177,254,-231,360,-260,360);
  poly('#412945',170,0,211,0,155,182,173,256,135,157);
  poly('#3a2a46',-78,0,51,0,92,243,73,297,8,310,-33,267);
  poly('#59405b',38,0,48,0,87,221,68,242);
  rect('#c89658',-21,256,106,6);
  rect('#c89658',-18,268,101,3);
  poly('#d98a67',-3,285,68,285,76,326,52,360,15,360);
  c.restore();
}
