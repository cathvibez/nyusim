import { ink, pixels } from '../flight/pixels';
import type { deskObjects } from '../content/keepsake';

// The three objects share the same drawing in Dad’s photo and the final spread.
export function officeArt(item:keyof typeof deskObjects){
  const canvas=document.createElement('canvas');
  canvas.width=84;canvas.height=88;
  const c=canvas.getContext('2d')!,{rect:r,round:q,poly:p}=pixels(c);
  if(item==='chair'){
    q('#582f3d66',7,72,70,11,5);
    for(const x of [14,52]){
      r(ink,x,5,9,70);r('#af3440',x+2,7,5,66);r('#f77b55',x+2,7,2,44);
      r(ink,x+11,53,9,29);r('#d74241',x+13,54,5,26);
    }
    for(const y of [9,23]){
      q(ink,12,y,51,12,3);q('#ec5840',14,y+2,47,8,2);r('#ff9c60',16,y+2,41,2);
      r('#b33738',16,y+8,43,2);
    }
    p(ink,12,43,60,43,74,55,74,63,25,63,12,51);
    p('#a5333e',14,46,71,56,71,61,26,61,14,50);
    p('#ec533b',15,45,59,45,70,55,27,55);
    r('#ffad6a',27,55,45,2);r('#ffd77f',30,49,4,2);r('#ffda98',51,13,5,1);
  }else if(item==='book'){
    q('#582f3d66',4,25,78,56,5);q(ink,2,17,80,60,4);q('#246164',4,19,76,56,3);
    for(const x of [6,43]){
      r('#d09b6c',x,22,35,50);r('#ffe7ad',x,19,35,50);r('#fff2cb',x+2,20,30,47);
      for(let y=28;y<67;y+=6)r('#d7bc91',x+3,y,28,1);
      r('#c67664',x+23,23,1,41);
    }
    for(let y=31;y<54;y+=6){r('#6c5861',48,y,10+y%5,2);r('#6c5861',69,y,4,2);}
    for(const x of [14,21]){q(ink,x,32,5,13,2);r('#ffc5ac',x+2,34,1,8);}
    q(ink,11,41,18,14,6);q('#fff1c5',13,43,14,10,5);
    r(ink,16,46,2,2);r(ink,23,46,2,2);r('#c66861',19,49,3,2);
    r('#c44b40',42,63,4,14);
  }else{
    c.translate(42,44);c.rotate(.65);c.translate(-42,-44);
    q('#59343e55',27,12,34,36,16);r('#59343e55',38,39,13,43);
    q(ink,24,8,36,36,17);q('#dc8e38',26,10,32,32,15);q('#ffd566',27,10,29,29,14);
    q(ink,33,14,18,15,7);q('#a6654c',35,16,14,11,5);
    r(ink,35,39,14,41);r(ink,47,58,10,9);r(ink,47,70,13,10);
    r('#dfa044',37,38,10,40);r('#ffdb73',38,37,4,39);r('#ffcf5b',46,60,9,5);r('#ffcf5b',46,72,12,6);
    r('#fff4a8',32,11,11,2);
  }
  return canvas;
}
