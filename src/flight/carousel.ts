import { ink, pixels } from './pixels';

// A rounded conveyor seen from above. Both rails use the same path parameter,
// so the slats fan out at the ends and run straight along the long sides.
function rail(distance:number, radius:number) {
  const d=((distance%320)+320)%320;
  let x=0, y=0;
  if(d<100) {x=38+d;y=-radius;}
  else if(d<160) {
    const a=(d-100)*Math.PI/60;
    x=138+radius*Math.sin(a);y=-radius*Math.cos(a);
  } else if(d<260) {x=138-(d-160);y=radius;}
  else {
    const a=(d-260)*Math.PI/60;
    x=38-radius*Math.sin(a);y=radius*Math.cos(a);
  }
  return [Math.round(x),Math.round(53+y*.55)] as const;
}

export function carousel(number:string, close=false) {
  const canvas=document.createElement('canvas');
  canvas.width=176;canvas.height=88;
  const ctx=canvas.getContext('2d')!;
  const {rect,round,poly}=pixels(ctx);
  const active=number==='04';
  const steel='#a89eab', glint='#fff2d3', dark='#50495f';
  const shell=(color:string,r:number,dy:number)=>{
    const h=Math.round(r*.55);
    for(let y=-h;y<=h;y++) {
      const offset=Math.round(r*Math.sqrt(1-(y/(h+.5))**2));
      rect(color,38-offset,53+dy+y,101+2*offset,1);
    }
  };
  const base=document.createElement('canvas');
  base.width=176;base.height=88;
  shell('#593c5944',37,15);
  for(let i=12;i>=0;i--) shell(ink,36,i);
  for(let i=9;i>=0;i--) shell(steel,34,i);
  shell('#716881',34,5);
  shell('#d8c9c2',34,3);
  for(const x of [26,48,83,120,150]) rect(dark,x,71,1,9);
  for(const x of [32,109]) {
    rect('#74697c',x,73,20,6);
    for(let i=0;i<4;i++) rect(ink,x+2+i*4,74,2,3);
  }
  shell(ink,36,0);shell(glint,34,0);shell(steel,33,0);shell(ink,31,0);
  shell(dark,30,0);
  base.getContext('2d')!.drawImage(canvas,0,0);
  const cases=[
    ['#83baa8','#376364'],['#d78774','#884454'],['#98a0ce','#505479'],
    ['#e7bf87','#945f49'],['#e692ae','#a24c67'],['#d0ced0','#75788d'],
  ];
  function bag(d:number,index:number) {
    const [x,y]=rail(d,22);
    const [color,shade]=cases[index];
    const w=index%2?22:17;
    const l=x-Math.floor(w/2);
    round('#211b3377',l-1,y-3,w+3,6,3);
    round(ink,l,y-12,w,13,3);
    round(shade,l+1,y-11,w-2,10,2);
    round(color,l+1,y-11,w-3,7,2);
    rect(glint,l+3,y-10,w-7,1);
    for(const dx of [4,w-6]) rect(shade,l+dx,y-11,2,10);
    rect(ink,x-3,y-4,6,2);
    rect(glint,x-2,y-4,4,1);
    if(active && index===5) {
      rect('#b02e54',x+4,y-10,3,10);
      rect('#ff6465',x+2,y-12,7,3);
    }
  }
  function draw(t:number) {
    ctx.clearRect(0,0,176,88);ctx.drawImage(base,0,0);
    const offset=t*15+Number(number)*37;
    for(let i=0;i<320;i+=8) {
      const d=i+offset%8;
      poly('#312d40',...rail(d,30),...rail(d+1.6,30),...rail(d+1.6,13),...rail(d,13));
      poly('#81788d',...rail(d+2,30),...rail(d+2,13),...rail(d+2.4,13),...rail(d+2.4,30));
    }
    const items=[0,103,212].map((v,i)=>({d:(v+offset)%320,index:(i+Number(number))%6}));
    for(const b of items) if(b.d<130 || b.d>290) bag(b.d,b.index);
    shell(ink,14,0);shell('#8f859a',13,-1);shell(ink,13,-4);
    shell('#eee1cc',11,-4);shell('#b7aaba',9,-4);
    if(!close) {
      for(const x of [79,94]) {
        rect(ink,x,29,4,21);rect(steel,x+1,30,1,18);
        rect(dark,x-2,49,8,2);
      }
      round(ink,65,7,46,29,3);rect('#615872',67,9,42,25);
      rect('#29273c',67,9,42,23);
      rect(active?'#ffce69':'#948caa',67,9,42,2);
      const digits=['111101101101111','','','111001111001111','101101111001001','111100111001111'];
      [...number].forEach((n,i)=>{
        [...digits[Number(n)]].forEach((bit,j)=>{
          if(bit==='1') rect(active?'#ffda81':glint,77+i*13+j%3*3,14+Math.floor(j/3)*3,3,3);
        });
      });
    }
    if(!close) for(const b of items) if(b.d>=130 && b.d<=290) bag(b.d,b.index);
  }
  draw(0);
  return {canvas,draw};
}

// The checked bags sit broad-side down on the rubber slats.
export function checkedBag(color:string,trim:string,ribbon:boolean,trunk:boolean) {
  const canvas=document.createElement('canvas');
  canvas.width=76;canvas.height=52;
  const {rect,round,poly}=pixels(canvas.getContext('2d')!);
  round('#241b3866',2,40,73,11,5);
  round(ink,5,6,66,41,6);
  round(trim,7,8,62,37,5);
  round(color,7,8,59,24,4);
  rect('#fff5d7bb',11,9,52,2);
  if(!trunk) for(let x=14;x<64;x+=7) {
    rect(trim,x,13,2,16);rect('#fffade77',x-1,13,1,16);
  }
  rect(ink,6,34,64,2);
  for(const x of [15,55]) {
    if(trunk) {rect(trim,x-1,8,7,37);rect('#815044',x+1,8,2,37);}
    rect(ink,x-1,31,8,9);rect('#ffca77',x+1,32,4,6);
  }
  round(ink,28,35,20,8,2);rect('#c49163',31,37,14,3);
  if(ribbon) {
    rect('#b3224d',44,8,5,37);rect('#ff5264',45,8,3,37);
    poly('#942044',36,6,47,10,57,4,58,16,51,15,57,25,52,23,49,26,46,16,37,23,39,16,34,16);
    poly('#ff5164',37,7,47,12,55,6,56,14,49,13,54,22,50,21,46,14,39,19,42,13,36,14);
    rect('#ffb090',45,10,4,4);
    rect('#643e82',18,16,17,10);rect('#fff9df',20,18,12,2);rect('#fff9df',20,22,7,1);
  }
  return canvas;
}
