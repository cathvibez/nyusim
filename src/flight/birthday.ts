import { ink, pixels } from './pixels';

export const objects=['Calligraphy brush','Abacus','Book','Microphone','Stethoscope','Gold ingot','Camera'] as const;
export type Memory={object:typeof objects[number];place:'wallet'|'suitcase'};
function canvas(w:number,h:number){
  const image=document.createElement('canvas');
  image.width=w;image.height=h;return image;
}

export function heirloom(i:number){
  const image=canvas(48,44);
  const {rect:r,round:q,poly:p}=pixels(image.getContext('2d')!);
  const gold='#ffc350',light='#fff0bc',wood='#9f502b',teal='#43838c';
  q('#5c142f70',5,34,39,6,3);
  switch(i){
    case 0:
      p(ink,6,38,11,23,36,2,41,7,19,32);
      p(gold,14,24,36,5,38,7,18,28);
      p(light,8,35,12,25,17,30);
      r(ink,16,22,7,5);break;
    case 1:
      q(ink,2,7,44,31,3);r(wood,4,9,40,27);r(light,6,11,36,23);
      for(let x=9;x<42;x+=7){
        r(ink,x,11,2,23);
        for(const y of [12,21+(x%3),28])q(x%2?teal:'#c54c31',x-2,y,6,4,2);
      }
      r(ink,5,17,38,2);break;
    case 2:
      q(ink,6,3,35,38,4);q(light,8,8,31,31,3);q(teal,8,5,31,29,2);
      r('#275264',12,5,3,29);r(gold,19,10,15,12);r(wood,22,13,9,2);r(wood,22,17,6,2);r('#ed6260',29,31,4,10);break;
    case 3:
      p(ink,4,34,25,12,34,22,10,41);p('#66758d',8,34,24,18,28,23,10,38);
      q(ink,20,2,24,24,12);q('#bdc4cf',22,4,20,19,9);
      for(let x=26;x<40;x+=4)r('#65667b',x,7,2,13);
      r(ink,22,13,20,2);r(gold,15,28,4,4);break;
    case 4:
      for(const [x,y] of [[5,3],[22,3]]){q(ink,x,y,5,17,2);q(light,x,y,5,5,2);}
      q(ink,5,14,22,12,6);r('#c5d5cc',9,14,14,7);q(ink,13,21,5,14,2);
      q(ink,13,31,26,7,3);r(teal,16,33,21,2);q(ink,34,18,5,18,2);
      q(ink,29,8,16,16,8);q('#bcd7ce',31,10,12,12,6);q(teal,34,13,6,6,3);break;
    case 5:
      p(ink,1,12,12,17,36,17,47,12,39,34,9,34);
      p(gold,5,16,12,21,36,21,43,16,37,31,11,31);
      q(ink,11,8,26,20,10);q(gold,13,10,22,16,8);q(light,16,11,13,6,3);r(wood,13,27,23,2);break;
    case 6:
      q(ink,2,11,44,28,4);q(ink,15,6,17,10,3);r('#bcb6ab',4,13,40,9);r('#554761',4,22,40,14);
      q(ink,13,12,23,23,11);q('#bcd0c8',16,15,17,17,8);q('#34475d',18,17,13,13,6);
      r(light,20,18,5,4);r('#e76352',7,15,4,4);
  }
  return image;
}

// Draw the same family into the print and the live memory.
export function birthday(picked=-1,blink=false,firstPerson=false){
  const image=canvas(300,170);
  const c=image.getContext('2d')!;
  const {rect:r,round:q,poly:p}=pixels(c);
  const warm='#ffdda3',red='#b63342';
  r('#ebac78',0,0,300,170);
  for(let x=0;x<300;x+=50){
    r('#a55042',x,0,5,100);r('#773845',x,10,50,5);
    r('#ffdba1',x+8,18,39,53);r('#da885b',x+24,15,4,58);
    r('#da885b',x+5,42,44,4);
  }
  for(const x of [22,278]){
    r(ink,x,0,2,54);q('#853440',x-15,9,32,33,14);q('#eb5540',x-12,10,26,29,13);
    r('#f8bb51',x-8,9,18,4);r('#f8bb51',x-8,37,18,4);
  }
  q('#803c38',127,0,46,45,3);p(red,150,1,171,22,150,43,129,22);
  c.fillStyle=warm;c.font='bold 19px serif';c.fillText('福',140,29);
  function person(x:number,y:number,i:number){
    const hair=['#453345','#867375','#302735','#362234','#afa29a','#503344','#362530'][i];
    const shirt=['#527c7a','#895477','#d45a51','#486480','#5f6371','#bf743d','#dd3945'][i];
    const skin=i%2?'#efaf83':'#ffd09e';
    q(ink,x-27,y+14,54,56,18);q(shirt,x-25,y+16,50,52,17);
    p(warm,x-11,y+18,x+11,y+18,x,y+32);
    q(ink,x-22,y-24,44,46,19);q(hair,x-20,y-22,40,40,16);
    if(i===1||i===2||i===5)q(hair,x-13,y-31,26,15,7);
    q(skin,x-18,y-10,36,29,12);
    p(hair,x-19,y-14,x+8,y-14,x-16,y-3);
    for(const a of [-9,8]){
      r(ink,x+a-2,y,4,blink&&i===1?1:5);
      if(!(blink&&i===1))r('#fff4cb',x+a-1,y,1,2);
      r('#e98f79',x+a-3,y+7,6,2);
      if(i===4){r('#75515a',x+a-6,y-4,13,2);r('#75515a',x+a-6,y+6,13,2);}
    }
    p('#883544',x-5,y+10,x+5,y+10,x+1,y+14,x-2,y+14);
  }
  [0,1,2,3,4,5].forEach(i=>person(25+i*50+(i===3&&blink?4:0),[65,56,49,48,57,66][i],i));
  r('#7f273c',0,109,300,61);r(red,0,112,300,58);
  for(let x=0;x<300;x+=12)p('#e89153',x,155,x+5,151,x+10,155,x+5,159);
  if(firstPerson)return image;
  person(150,91,6);
  for(const x of [123,166])q('#ffce9c',x,125,15,14,7);
  if(picked>=0)c.drawImage(heirloom(picked),132,115,36,33);
  else for(let i=0;i<7;i++)c.drawImage(heirloom(i),10+i*41,139,31,29);
  return image;
}
