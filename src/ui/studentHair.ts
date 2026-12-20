// Shared colors for seated and walking classmates, keyed by portrait so
// moving a student to a different desk doesn't change their appearance.
const palettes: Record<string, [string, string, string, string]> = {
  // Shirt, hair or head covering, highlight, skin
  portrait_maya: ['#c96d43','#452739','#8f4534','#a85939'],
  portrait_grad: ['#c79771','#384e58','#74909a','#b46c48'],
  portrait_skater: ['#365345','#c18b48','#ffe097','#f3bc90'],
  portrait_ari: ['#efd3aa','#4c2933','#995243','#e6a878'],
  portrait_frosh_customer: ['#72489b','#201e31','#473d57','#a65938'],
  portrait_brayden: ['#ae4240','#b95126','#ffb14a','#eab48b'],
  portrait_sam: ['#315744','#251e30','#574054','#d68e63'],
  portrait_jess: ['#653666','#432637','#743746','#945338'],
  portrait_ines: ['#fff0ce','#803e26','#edab63','#d18a62'],
  portrait_june: ['#b787b8','#302436','#60424b','#ebb483'],
};

export function studentLook(sprite: string) {
  const [shirt, hair, light, skin] = palettes[sprite] ?? ['#526285','#302436','#60424b','#ebb483'];
  return { shirt, hair, light, skin };
}

// Both rooms draw on the same pixel grid. The neck meets the collar at y=22.
export function studentHair(g: CanvasRenderingContext2D, sprite: string) {
  const { hair, light, skin } = studentLook(sprite);
  const ink = '#2e2a3a';
  const shade = '#1c152b80';
  const glow = light + '88';
  const scarf = sprite === 'portrait_grad';
  const hat = sprite === 'portrait_skater';
  const puffs = sprite === 'portrait_maya';
  const waves = sprite === 'portrait_jess' || sprite === 'portrait_ines';
  const bun = sprite === 'portrait_ari';
  const short = sprite === 'portrait_frosh_customer';
  const ginger = sprite === 'portrait_brayden';
  function patch(x:number, y:number, w:number, h:number, color:string) {
    g.fillStyle = color;
    g.fillRect(x,y,w,h);
  }
  // Nested, offset bands keep the light on the upper left of each lock.
  function oval(x:number, y:number, rx:number, ry:number, color:string) {
    for (let i=-ry; i<ry; i++) {
      const w = Math.round(rx*Math.sqrt(1-((i+.5)/ry)**2));
      patch(x-w,y+i,2*w,1,color);
    }
  }
  function lock(x:number,y:number,r:number) {
    oval(x,y,r,r,ink);
    oval(x,y,r-1,r-1,hair);
    oval(x-1,y-1,r-2,r-2,glow);
    patch(x-1,y-1,r-1,r-1,hair);
  }
  patch(-3,16,6,7,skin);
  patch(-3,16,6,5,shade);
  if (waves || bun || sprite === 'portrait_june') {
    oval(0,18,10,10,ink);
    oval(0,18,9,9,hair);
    for (const x of [-7,-3,1,5]) {
      for (let i=0;i<11;i++) {
        const bend = Math.round(1.3*Math.sin(i*.65+x));
        patch(x+bend,16+i,2,1,shade);
        if (i<7) patch(x+bend+2,16+i,1,1,glow);
      }
    }
    if (waves) for (const side of [-1,1]) {
      for (const [x,y] of [[9,24],[8,19],[9,14]]) lock(side*x,y,4);
    }
  } else if (!scarf) {
    for (const side of [-1,1]) {
      oval(side*9,14,2,3,ink);
      patch(side*9-1,12,2,4,skin);
    }
  }
  if (puffs) for (const side of [-1,1]) {
    for (const [x,y] of [[9,5],[10,8],[10,12]]) lock(side*x,y,4);
    patch(side*10-1,16,2,3,'#ffd286');
  }
  const radius = puffs || short ? 9 : 10;
  oval(0,10,radius,10,ink);
  oval(0,10,radius-1,9,hair);
  oval(0,10,radius-1,9,shade);
  oval(-1,9,radius-2,8,hair);
  oval(-2,7,radius-4,5,glow);
  oval(-1,9,radius-5,5,hair);
  if (scarf) {
    // Drape the fabric into the collar with a folded edge across the back.
    for (let i=0;i<14;i++) {
      const w = 9 + Math.floor(i/4) - Math.max(0,i-9)*2;
      patch(-w,13+i,w*2,1,ink);
      patch(1-w,13+i,w*2-2,1,hair);
      patch(2-w,13+i,2,1,glow);
      const fold = 6-i;
      patch(fold,13+i,Math.min(4,w-fold-1),1,shade);
      patch(fold-2,13+i,2,1,glow);
    }
    patch(-6,5,4,1,light);
  } else if (hat) {
    oval(0,7,10,8,ink);
    oval(0,7,9,7,'#dc8737');
    oval(-2,6,6,5,'#efab43');
    for(let x=-6;x<=6;x+=3) patch(x,3,1,6,'#88412655');
    oval(0,11,11,4,ink);
    oval(0,11,10,3,'#f6b74d');
    for(let x=-8;x<=8;x+=2) patch(x,10,1,3,'#b76a37');
    patch(-7,9,8,1,light);
  } else if (short) {
    for (const [x,y] of [[-7,8],[-5,5],[-2,4],[2,3],[5,5],[7,7]]) lock(x,y,4);
    for (const x of [-9,8]) patch(x,15,2,1,'#ffcd65');
  } else if (ginger) {
    // The cowlick sweeps to the left, with a darker layer under each tip.
    for (const [x,y] of [[-10,11],[-9,7],[-6,4],[-1,2],[4,5],[5,10]]) {
      patch(x-1,y,6,3,shade);
      patch(x,y-1,6,3,hair);
      patch(x+2,y-2,3,2,glow);
      patch(x,y,2,1,light);
    }
    patch(-5,11,8,2,hair);
    patch(-4,13,6,1,glow);
  } else {
    // Tapered sections follow the skull down to the nape.
    for (const x of [-7,-4,0,4,7]) {
      const sign = x<0?-1:1;
      patch(x,9,1,5,shade);
      patch(x-sign,14,1,2,shade);
      patch(x-2*sign,16,1,2,shade);
      patch(x-1,7,1,3,glow);
    }
    patch(-6,5,4,1,light);
    patch(-7,6,2,2,glow);
    if (puffs) patch(-1,1,1,15,shade);
    if (sprite === 'portrait_jess') {
      patch(-7,4,14,2,'#ab5495');
      patch(-5,4,5,1,'#e28db3');
    }
    if (sprite === 'portrait_june') {
      patch(5,10,5,1,'#ffcc73');
      patch(5,12,5,1,'#ffcc73');
    }
    if (bun) {
      lock(1,3,5);
      patch(-2,7,6,1,'#e6a559');
    }
  }
}
