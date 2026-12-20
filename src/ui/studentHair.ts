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
  const curls = sprite === 'portrait_jess' || sprite === 'portrait_ines';
  return { shirt, hair, light, skin, curls, long: curls || sprite === 'portrait_ari' };
}

// Rear silhouettes shared by the seated class and walking study partners.
// The origin is the crown, with the nape 22 pixels below it.
export function studentHair(g: CanvasRenderingContext2D, sprite: string) {
  const ink = '#2e2032';
  function patch(x: number, y: number, w: number, h: number, color: string) {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  }
  function curl(x: number, y: number, size: number, shade: string, light: string) {
    for (let dy = -size; dy <= size; dy++) {
      const w = Math.round(Math.sqrt(size * size - dy * dy)) + (dy % 3 === 0 ? 1 : 0);
      patch(x-w-1,y+dy,2*w+2,1,ink);
      if (Math.abs(dy)<size) patch(x-w,y+dy,2*w,1,shade);
    }
    patch(x-3,y-size+2,4,2,light);
    patch(x-5,y-size+4,2,3,light);
  }
  if (sprite === 'portrait_maya') {
    for (const side of [-1,1]) {
      curl(side*12,7,6,'#452739','#995744');
      curl(side*13,12,5,'#3d2436','#733c40');
      patch(side*10-2,21,4,4,'#a5a1b2');
      patch(side*10-2,21,3,2,'#fff1df');
    }
    patch(-1,1,2,10,ink);
  } else if (sprite === 'portrait_grad') {
    // Noor's scarf folds over the shoulders.
    for (let y=12; y<=30; y++) {
      const w = 11 + Math.floor((y-12)/5) - Math.max(0,y-26)*2;
      patch(-w-1,y,w*2+2,1,ink);
      patch(-w,y,w*2,1,'#384e58');
      if (y<25) patch(-w+2,y,2,1,'#709099');
      patch(9-Math.floor((y-12)*.9),y,3,1,'#243240');
    }
  } else if (sprite === 'portrait_jess' || sprite === 'portrait_ines') {
    const copper = sprite === 'portrait_ines';
    for (const side of [-1,1]) for (let i=0;i<4;i++)
      curl(side*(10+i%2),10+i*6,5,copper?'#803e26':'#372037',copper?'#de763d':'#643652');
    if (!copper) patch(-10,3,20,2,'#ad589b');
  } else if (sprite === 'portrait_june') {
    patch(-11,14,22,10,ink);
    patch(6,9,6,1,'#ffcc73');
    patch(6,12,6,1,'#ffcc73');
  } else if (sprite === 'portrait_skater') {
    patch(-9,-1,18,4,ink);
    patch(-8,0,16,3,'#df9742');
    patch(-11,2,22,10,'#df9742');
    patch(-12,10,24,5,'#f2b84e');
    for (let x=-10;x<12;x+=4) patch(x,10,1,4,'#b87233');
  } else if (sprite === 'portrait_ari') {
    curl(1,4,6,'#4c2933','#96503e');
    patch(-4,9,10,2,'#e6a559');
  } else if (sprite === 'portrait_frosh_customer') {
    for (let i=-2;i<=2;i++) curl(i*5,4+Math.abs(i),4,'#382538','#664155');
    for (const side of [-1,1]) patch(side*10-2,14,4,1,'#ffcd65');
  } else if (sprite === 'portrait_brayden') {
    for (const [x,y] of [[-9,6],[-5,3],[1,2],[7,5],[10,9],[-10,12]]) {
      patch(x-3,y,7,4,'#b95126');
      patch(x-2,y-1,5,3,'#f28b38');
      patch(x-3,y-2,3,2,'#ffc160');
    }
  }
}
