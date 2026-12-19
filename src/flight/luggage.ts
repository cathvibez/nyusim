import { ink, pixels } from './pixels';
import { size, purse, shopping, gift } from '../game/trolley';

export function luggageArt(id:number,turned=false) {
  const canvas=document.createElement('canvas');
  const {w,h}=size(id,turned);
  const W=canvas.width=w*32, H=canvas.height=h*32;
  const c=canvas.getContext('2d')!;
  const {rect,round,poly}=pixels(c);
  const gold='#ffcb72', white='#fff4ce';
  const [light,base,shade]=[
    ['#fffbec','#c4c6cf','#797c92'],['#fff4c8','#f2cf9d','#99654b'],
    ['#ffced6','#f58ca7','#a64267'],['#83d7c1','#44968c','#27525f'],
    ['#df9965','#9d533e','#572f39'],['#e6ceff','#9263be','#502e76'],
    ['#ffd797','#ed775e','#ad4552'],
  ][id];
  const box=(x:number,y:number,a:number,b:number)=>{
    round(ink,x,y,a,b,5); round(shade,x+2,y+2,a-4,b-4,4);
    round(base,x+2,y+2,a-8,b-7,3); rect(light,x+5,y+3,a-14,2);
  };
  if(id===shopping) {
    for(const x of [17,39]) {
      round(ink,x,5,12,12,6); round('#d28a55',x+2,7,8,8,4);
    }
    round(ink,16,7,36,27,12); round('#d59259',18,9,32,24,11);
    round('#ffe0aa',26,19,16,10,5); rect(ink,31,19,6,3);
    for(const x of [24,41]) rect(ink,x,15,3,4);
    box(3,28,58,35);
    for(const x of [12,43]) round('#eda967',x,25,10,8,4);
    c.fillStyle=white;c.font='bold 12px Georgia';c.fillText('NYC',17,51);
  } else if(id===gift) {
    box(1,2,W-2,H-3);
    rect(gold,W/2-4,4,7,H-7); rect(gold,3,H/2,W-6,4);
    poly(white,W/2,H/2,W/2-9,H/2-7,W/2-10,H/2,W/2+9,H/2-7,W/2+10,H/2);
    rect(ink,6,H-12,6,8); rect(white,8,H-11,2,4);rect(white,8,H-6,2,1);
  } else if(id===purse) {
    round(ink,W/2-11,1,22,17,6);round('#d19261',W/2-8,4,16,13,4);
    c.clearRect(W/2-6,6,12,8);box(1,9,W-2,H-10);
    rect(shade,4,18,W-9,2);rect(gold,W/2-3,16,6,6);
  } else {
    round(ink,W/2-10,0,20,10,3);rect(shade,W/2-7,2,14,4);
    for(const x of [7,W-13]) round(ink,x,H-8,6,8,2);
    box(1,5,W-2,H-8);
    if(id===1) {
      for(const x of [13,W-24]) {
        rect(shade,x,7,8,H-12);rect('#b37950',x+1,8,4,H-14);
        rect(ink,x-1,H/2,10,9);rect(gold,x,H/2+1,8,6);
      }
      rect(shade,3,H/2-2,W-6,2);rect(gold,W/2-5,H/2-4,10,8);
    } else {
      for(let x=9;x<W-9;x+=7) {rect(shade,x,13,2,H-26);rect(light,x-1,13,1,H-26);}
      if(id===3) box(6,26,W-16,29);
      rect('#603c8b',9,H-26,18,10);rect(white,12,H-24,12,2);rect(white,12,H-20,7,1);
    }
    if(id<3) {
      const x=W/2+6;
      poly('#992c44',x-7,2,x+5,4,x+11,1,x+10,10,x+4,9,x+10,22,x+3,19,x,9,x-7,11);
      poly('#ff4955',x-6,3,x+4,5,x+10,2,x+9,8,x+2,8,x+7,19,x+3,16,x,7,x-6,9);
      rect('#ff9c7d',x,4,3,3);
    }
  }
  return canvas;
}
