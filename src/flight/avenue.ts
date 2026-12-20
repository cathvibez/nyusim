import { localize } from '../ui/language';
import { ink, pixels } from './pixels';

// Two repeating strips move at different speeds outside the back seat.
export function avenue(far=false) {
  const canvas=document.createElement('canvas');
  canvas.width=960;canvas.height=200;
  const c=canvas.getContext('2d')!;
  const {rect,poly}=pixels(c);
  const label=(s:string,x:number,y:number)=>{
    c.fillStyle='#fff4cb';c.font='bold 9px monospace';c.fillText(localize(s),x,y);
  };
  if(far) {
    for(let i=0;i<48;i++){
      const x=i*20,y=42+(i*71)%78;
      rect('#977994',x,y,22,200-y);rect('#b78da0',x,y,14,200-y);
      for(let j=y+4;j<175;j+=10) rect('#ffcc9d',x+3,j,7,3);
      if(i%6===1) {rect('#775e83',x+5,y-12,10,12);rect('#775e83',x+9,y-33,2,23);}
    }
    return canvas;
  }
  for(let i=0;i<10;i++){
    const x=i*96,y=54+(i*37)%64;
    const stone=['#c8836a','#ac6b61','#f0b177','#8c6978'][i%4];
    rect(ink,x,y,96,199-y);rect(stone,x+2,y+2,92,195-y);
    rect('#703e50',x,y+5,96,4);rect('#ffce91',x,y+2,96,2);
    for(let j=y+12;j<143;j+=31) for(let k=x+8;k<x+84;k+=21) {
      rect(ink,k,j,15,23);rect('#75929b',k+2,j+2,11,18);
      poly('#ffdeb3',k+2,j+2,k+12,j+2,k+2,j+14);
      rect(ink,k+2,j+10,12,2);rect('#ffcb90',k-1,j+21,17,2);
    }
    rect(ink,x+6,159,84,41);rect('#63495d',x+9,162,78,35);
    for(let n=0;n<3;n++) rect('#deb080',x+12+n*25,166,21,21);
    rect(ink,x+1,147,94,17);rect(i%2?'#346866':'#aa4854',x+3,149,90,13);
    label(['LAUNDRY','CORNER DELI','FRESH FLOWERS','BOOKS','PIZZA'][i%5],x+12,159);
    if(i%3===1) {
      rect(ink,x+4,95,3,105);rect('#652891',x+7,98,25,39);label('NYU',x+11,122);
    }
  }
  return canvas;
}

export function taxi(){
  const image=document.createElement('canvas');
  image.width=144;image.height=58;
  const {rect:r,round:q,poly:p}=pixels(image.getContext('2d')!);
  q(ink,52,3,26,10,2);r('#fff0a1',54,5,22,6);
  p(ink,2,44,2,24,19,22,39,8,89,8,112,23,137,26,142,33,142,48,2,48);
  p('#f5a432',4,45,4,26,21,25,40,10,88,10,112,25,136,28,140,34,140,45);
  p(ink,26,24,42,12,87,12,105,24);
  p('#9cabae',33,22,43,14,86,14,98,22);
  r(ink,64,12,4,12);r('#ffe583',6,27,127,2);
  r('#fff2bc',129,32,11,5);r('#a94641',4,31,8,6);
  for(let i=0;i<14;i++)r(ink,44+i*4,32+i%2*3,4,3);
  for(const x of [27,115]){q(ink,x-11,34,22,22,11);q('#ae9c9b',x-6,39,12,12,6);q('#594c60',x-3,42,6,6,3);}
  return image;
}
