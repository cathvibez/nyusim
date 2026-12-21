import { ink, pixels } from './pixels';

// One unit of travel is the space between two cases. The apron and the
// passengers' bags use the same displacement, even when fast-forwarding.
export function claimBelt(canvas: HTMLCanvasElement, number: string, hall=false) {
  const c=canvas.getContext('2d')!;
  const {rect,round,poly}=pixels(c);
  const light='#fff5da', gold='#ffc457', steel='#a8a8b8', dark='#545268';
  const fixed=document.createElement('canvas');
  const slats=document.createElement('canvas');
  const height=canvas.height=160;
  let width=0, pitch=0, feed=0, span=0;

  function drawNumber(x:number,y:number,unit:number,spacing:number,color:string) {
    const digits:Record<string,string>={
      '0':'111101101101111','3':'111001111001111','4':'101101111001001','5':'111100111001111',
    };
    [...number].forEach((n,i)=>{
      [...digits[n]].forEach((bit,j)=>{
        if(bit==='1')rect(color,x+i*spacing+j%3*unit,y+Math.floor(j/3)*unit,unit,unit);
      });
    });
  }

  function resize(w:number) {
    if(width===w)return;
    width=canvas.width=w;
    pitch=Math.min(w*.304,138,Math.max(120,w/7));
    feed=Math.round(w-pitch*.7);
    span=Math.round(pitch*.49);
    c.imageSmoothingEnabled=false;
    // Brushed steel island, rubber bumper, slanted apron and front skirt.
    const metal=(y:number,h:number)=>{
      const g=c.createLinearGradient(0,y,0,y+h);
      for(const [n,color] of ['#f8e6d7','#b8b6c3','#d5d0ce','#8a879e','#605f76'].entries())
        g.addColorStop(n/4,color);
      c.fillStyle=g;c.fillRect(0,y,w,h);
    };
    rect('#38274555',0,149,w,11);
    rect(ink,0,53,w,102);
    metal(55,24);metal(130,20);
    for(let x=-38;x<w;x+=102) {
      poly('#fff5d948',x,55,x+26,55,x+6,78,x-20,78);
      rect(dark,x,55,1,22);rect(light,x+1,55,1,22);
      rect(dark,x,132,1,18);rect('#ffeedb',x+1,132,1,17);
      for(const dx of [4,97])rect('#645d74',x+dx,137,2,2);
      for(let i=0;i<9;i++)rect('#444158',x+31+i*4,138,2,7);
    }
    rect(light,0,55,w,2);rect(ink,0,73,w,58);
    rect('#615c70',0,75,w,2);rect('#e9b668',0,78,w,1);
    rect('#3a384c',0,80,w,46);
    rect('#e6b04e',0,126,w,2);rect(light,0,131,w,2);
    rect('#807587',0,150,w,1);
    // Recessed emergency stop and amber running lights.
    const stop=Math.round(w*.16);
    round(ink,stop-11,132,22,17,3);rect(gold,stop-9,134,18,13);
    round('#812e45',stop-6,134,12,12,6);round('#f54b4b',stop-5,134,10,9,4);
    rect('#ffd2ac',stop-3,135,4,2);
    for(let x=feed-14;x<=feed+14;x+=14) {
      round(ink,x-5,135,11,10,3);rect(gold,x-3,137,7,5);rect(light,x-2,137,4,2);
    }
    // Suspended belt number, suitcase pictogram and direction chevrons.
    const x=Math.round(Math.min(w*.13,100));
    if(hall) {
      const tone=gold;
      for(const dx of [20,83]) {
        rect(ink,x+dx,29,9,42);rect(steel,x+dx+2,30,3,40);
      }
      round(ink,x,1,112,59,5);rect('#222135',x+3,4,106,51);
      rect(tone,x+4,5,104,4);
      drawNumber(x+26,12,8,36,tone);
    } else {
      for(const dx of [10,69]) {
        rect(ink,x+dx,29,6,40);rect(steel,x+dx+1,31,2,36);
        rect(dark,x+dx-3,67,12,3);
      }
      round(ink,x,3,86,40,3);rect('#625b70',x+2,5,82,36);
      rect('#222135',x+2,5,82,33);rect(gold,x+2,5,37,33);
      drawNumber(x+7,11,4,15,ink);
      round(light,x+50,12,13,9,2);rect(ink,x+52,14,9,6);
      round(light,x+45,17,23,13,2);
      for(const dx of [49,62])rect('#5a566d',x+dx,17,2,13);
      for(const dx of [73,78])poly(gold,x+dx,17,x+dx+3,17,x+dx,22,x+dx+3,27,x+dx,27,x+dx-4,22);
    }
    // The feed conveyor comes up behind the island. Black curtain strips
    // are drawn over the arriving case, so the slot hides the top of it.
    const l=feed-span, r=feed+span;
    round(ink,l-7,9,span*2+14,69,4);
    rect('#bab8c5',l-5,11,span*2+10,64);
    rect(light,l-5,11,span*2+10,2);
    rect(dark,l-5,23,span*2+10,4);
    rect('#19192a',l,25,span*2,48);
    poly(ink,l,61,r,61,r+13,88,l-13,88);
    poly('#888598',l+1,61,r-1,61,r+10,86,l-10,86);
    poly('#3d394e',l+4,61,r-4,61,r+6,86,l-6,86);
    for(let y=64;y<86;y+=5)rect('#6b677a',l+3-(y-64)/5,y,2*span-6+2*(y-64)/5,2);
    rect(ink,l,15,2*span,7);
    for(let a=l+2;a<r-7;a+=10) poly(gold,a,21,a+4,16,a+9,16,a+5,21);
    fixed.width=w;fixed.height=height;fixed.getContext('2d')!.drawImage(canvas,0,0);

    // Rasterize one extra plate so that every frame is a single blit.
    const step=pitch/5;
    slats.width=Math.ceil(width+step);slats.height=46;
    const plate=pixels(slats.getContext('2d')!);
    for(let x=0;x<slats.width+step;x+=step) {
      const u=Math.round(x);
      plate.poly('#201e30',u,0,u+2,0,u-4,46,u-6,46);
      plate.poly('#666178',u+3,0,u+4,0,u-2,46,u-3,46);
    }
  }

  function draw(travel:number) {
    c.clearRect(0,0,width,height);
    c.drawImage(fixed,0,0);
    c.drawImage(slats,-Math.round(((travel*5)%1)*pitch/5),80);
    rect('#16162755',0,80,width,6);
    rect('#f6dcbc18',0,111,width,10);
    rect('#16162755',0,122,width,4);
  }
  function curtain(lift:number) {
    for(let dx=-span;dx<span;dx+=7) {
      const len=38-Math.round(34*lift*Math.min(1,(span-Math.abs(dx+3))/10));
      const n=Math.min(7,span-dx);
      rect('#191829',feed+dx,25,n,len);
      rect('#343243',feed+dx,26,n-1,len-3);
      rect('#524d61',feed+dx,29,1,len-4);
    }
  }
  function place(image:HTMLCanvasElement, d:number, size:number, tilt:number) {
    const slide=Math.min(1,d/.68);
    const u=slide*slide*(3-2*slide);
    const w=pitch*.82*size*(.69+.31*u), h=w*image.height/image.width;
    const x=feed-pitch*(d<.56?d*d/1.12:d-.28);
    const bottom=49+u*74+Math.sin(tilt)*2;
    const bounds={x:x/width,y:(bottom-h*.5)/height,w:w/width,h:h/height};
    if(x < -w*.6)return bounds;
    c.save();
    c.beginPath();c.rect(0,25,width,height);c.clip();
    c.translate(x,bottom-h*.5);
    if(hall && x<w*.48) {
      // Around the far end of the short hall preview.
      const bend=1-Math.max(0,x/(w*.48));
      c.translate(0,-20*bend);
      c.scale(1-bend*.35,1-bend*.22);
    }
    c.rotate((tilt+9*(1-u))*Math.PI/180);
    c.fillStyle='#16132466';
    c.beginPath();c.ellipse(2,h*.36,w*.48,h*.15,0,0,Math.PI*2);c.fill();
    c.drawImage(image,-w*.5,-h*.5,w,h);
    c.restore();
    return bounds;
  }
  // The first case waits on the straight section, even after a resize.
  const centerDistance=()=>(feed-width/2)/pitch+.28;
  return {resize, draw, curtain, place, centerDistance};
}
