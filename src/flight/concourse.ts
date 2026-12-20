import { localize } from '../ui/language';
import { ink, ivory, gold, pixels, shapes } from './pixels';
import { layer } from './sky';
import { aircraft } from './aircraft';
import { ease } from './suite';
import { terminal, suitcase } from './terminal';

export async function airportArt() {
  const [player, tourist, staff, traveler, attendant] = await Promise.all(
    ['player_walk_2x', 'npc_tourist_dad_walk', 'npc_reggie', 'npc_maya', 'npc_vee'].map(async name => {
      const image = new Image();
      image.src = './sprites/' + name + '.png';
      await image.decode();
      return image;
    }));
  const plane = aircraft(2);
  const bag = suitcase('#57a6a1','#326578',false);
  const hall = layer(900,360);
  terminal(hall.canvas,false,900);
  const { rect, poly, round } = pixels(hall);
  // Rows of bolted seats, brushed metal arms and cast shadows.
  for (const x of [32, 270, 490]) {
    poly('#674d6955',x,200,x+110,200,x+131,213,x+15,213);
    for (let i=0; i<4; i++) {
      const a=x+i*27;
      rect(ink,a+6,187,4,14);
      round(ink,a,158,27,34,4);
      round('#36647a',a+2,160,23,22,3);
      rect('#6599a0',a+3,161,21,2);
      rect('#527d8b',a+2,184,24,5);
      rect('#d5c6b5',a,177,2,12);
    }
  }
  for (const x of [167, 465, 632]) {
    poly(ink,x-14,170,x+14,170,x+10,201,x-10,201);
    poly('#c48060',x-12,172,x+12,172,x+8,199,x-8,199);
    rect('#ffcb90',x-10,173,4,22);
    for (let i=-3;i<=3;i++) {
      const a=x+i*9, b=120+Math.abs(i)*9;
      poly('#25534f',x,172,a-5,b+6,a,b,a+5,b+7);
      poly('#579265',x,170,a,b+2,a+4,b+9);
    }
  }
  rect(ink,191,57,99,73);
  rect('#513f62',193,60,95,14);
  hall.fillStyle=gold;
  hall.font='bold 10px monospace';
  hall.fillText(localize('ARRIVALS'),199,71);
  hall.font='9px monospace';
  ['PVG   07:10  04','LHR   07:18  06','HKG   07:23  05','ICN   07:50  03'].forEach((s,i)=>{
    hall.fillStyle=i===0?gold:ivory;
    hall.fillText(s,199,87+i*12);
  });
  // Down escalator at the right end of the concourse.
  poly(ink,705,185,769,185,891,293,813,293);
  for(let i=0;i<14;i++) {
    rect('#797687',716+i*8,190+i*7,56,7);
    rect('#ffda88',716+i*8,190+i*7,56,1);
  }
  for(const x of [702,767]) {
    poly('#43526c',x,163,x+8,163,x+121,262,x+121,294,x+108,294,x,195);
    poly('#a9c7c7',x+3,172,x+116,270,x+116,289,x+3,192);
    poly(ink,x-1,160,x+6,160,x+123,262,x+119,266,x-1,165);
  }
  rect(ink,681,99,144,27);
  hall.fillStyle=gold;
  hall.font='bold 14px system-ui';
  hall.fillText(localize('↘  Baggage claim'),689,118);

  function person(c:CanvasRenderingContext2D, image:HTMLImageElement,x:number,y:number,h:number,row=0,step=0) {
    const {round}=c.imageSmoothingEnabled ? shapes(c) : pixels(c);
    if(!c.imageSmoothingEnabled) { x=Math.round(x); y=Math.round(y); }
    round('#3a274b50',x-Math.floor(h*.17),y-4,Math.round(h*.48),6,3);
    if(image===player || image===tourist) {
      c.drawImage(image,step*128,row*128,128,128,x-h/2,y-h+2,h,h);
    } else {
      const w=Math.round(h*image.width/image.height);
      c.drawImage(image,x-w/2,y-h,w,h);
    }
  }

  function touchdown(c:CanvasRenderingContext2D,t:number) {
    const h=360, w=h*c.canvas.width/c.canvas.height;
    const {rect,round,poly}=shapes(c);
    const m=Math.floor(w/2);
    if(t<5.5) {
      const windowView=t>=3.3;
      const gradient=c.createLinearGradient(0,0,0,210);
      gradient.addColorStop(0,'#8778bb'); gradient.addColorStop(.65,'#ffb596'); gradient.addColorStop(1,ivory);
      c.fillStyle=gradient; c.fillRect(0,0,w,h);
      round('#fff4b8',m-95,93,56,56,28);
      for(let x=-(t*24)%180;x<w;x+=180) {
        rect('#ae8493',x,159,168,40);
        rect('#755f79',x,165,168,21);
        for(let i=0;i<16;i++) rect('#f8bb90',x+3+i*10,168,8,14);
        rect('#77637d',x+48,126,8,35);
        poly(ink,x+36,114,x+67,114,x+61,129,x+42,129);
        rect('#cd9f9b',x+40,117,23,5);
      }
      rect('#a39880',0,199,w,161);
      rect('#645c71',0,218,w,142);
      for(let x=-(t*185)%140;x<w;x+=140) {
        rect(ivory,x,261,90,6);
        rect('#f8c078',x+15,316,107,4);
      }
      if(windowView) {
        for(let x=-(t*69)%270;x<w;x+=270) {
          c.drawImage(plane,x,146,123,58);
          rect(ink,x+104,192,39,14); rect('#fce8bb',x+106,193,35,9);
          rect('#507485',x+131,194,9,6);
        }
        poly('#bfb8c9',m-28,244,m+110,180,m+129,180,m+55,251);
        poly(ivory,m-28,244,m+110,180,m+119,180,m+46,244);
        c.beginPath(); c.rect(0,0,w,h); c.roundRect(m-89,24,178,308,72);
        c.fillStyle='#46324c'; c.fill('evenodd');
        c.strokeStyle='#deb18e'; c.lineWidth=10; c.stroke();
        return;
      }
      const x=m-127+18*t,y=84+41*ease(t/1.9);
      round('#44364d80',x+7,224,206,8,4);
      for(const dx of [85,165]) {
        rect(ink,x+dx,y+72,3,25);
        round(ink,x+dx-4,y+92,11,11,5);
      }
      c.drawImage(plane,x,y,240,112);
      if(t>1.9) {
        const u=t-1.9;
        c.globalAlpha=Math.max(0,1-u);
        for(let i=0;i<8;i++) round(ivory,x+72-u*(60+i*14),217-u*(i%3)*13,23,13,6);
        c.globalAlpha=1;
      }
      return;
    }
    const bridge=t>=8.2;
    const move=ease((t-5.5)/2.7);
    rect('#eac3a2',0,0,w,h);
    rect('#57415c',0,0,w,44);
    rect('#8e7380',0,202,w,158);
    const offset=bridge?(t-8.2)*60:move*62;
    for(let x=-offset%95;x<w;x+=95) {
      rect('#735675',x,46,4,156);
      round('#503650',x+13,69,67,107,bridge?3:24);
      round('#ffa88f',x+17,73,59,99,bridge?2:20);
      rect('#ffc997',x+18,113,56,40);
      rect('#976f85',x+18,148,56,5);
      rect(ivory,x+16,18,64,5);
      poly('#685068',x,202,x+2,202,x-33,360,x-36,360);
      if(!bridge) {
        round(ink,x+4,146,63,70,8); round('#644478',x+6,148,59,63,7);
        rect('#e3bfa0',x+14,150,42,17);
      }
    }
    if(!bridge) {
      rect(ink,m-73,15,146,27);
      c.fillStyle=t<6.15?gold:'#99dfb4'; c.font='bold 12px monospace';
      c.fillText(localize(t<6.15?'SEAT BELT  •  ON':'SEAT BELT  •  OFF'),m-62,33);
      person(c,attendant,m+62,244,94);
    }
    const px=bridge?m-16:m-90+move*96;
    const size=bridge?100-32*ease((t-8.2)/2.7):100;
    person(c,player,px,263,size,2,Math.floor(t*10)%8);
    round(ink,px-20,264-size*.42,23,15,3);
    round('#b06c49',px-18,265-size*.42,19,12,2);
    if(bridge) {
      c.fillStyle='rgba(255,240,198,'+ease((t-10.3)/.7)+')'; c.fillRect(0,0,w,h);
    }
  }
  function walk(c:CanvasRenderingContext2D,t:number,x:number,y:number,row:number,step:number,scroll:number) {
    c.save(); c.translate(-scroll,0); c.drawImage(hall.canvas,0,0);
    const tx=875-(t*28)%950;
    const people=[
      {y:215,draw:()=>person(c,staff,660,215,68)},
      {y:247,draw:()=>person(c,traveler,335,247,62)},
      {y:303,draw:()=>{
        c.drawImage(bag,tx+9,269,29,35);
        person(c,tourist,tx,303,70,1,Math.floor(t*8)%4);
      }},
      {y,draw:()=>person(c,player,x,y,68,row,step)},
    ];
    people.sort((a,b)=>a.y-b.y).forEach(p=>p.draw());
    c.restore();
  }
  return {touchdown,walk};
}
