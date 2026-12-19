// Draw the light and cloud banks once. Only the camera offsets change in flight.
export function layer(w:number, h:number, scale=1) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(w*scale);
  canvas.height = Math.ceil(h*scale);
  const c=canvas.getContext('2d')!;
  c.scale(scale,scale);
  c.imageSmoothingQuality='high';
  return c;
}
function random(seed:number) {
  return () => ((seed = Math.imul(seed,1664525)+1013904223 >>> 0)/4294967296);
}
const dawn = ['#384875','#7175ac','#b09ac9','#e2adc1','#f8baa1','#ffd79d'];
export function sky(w:number,h:number,horizon:number, sunX = w*.24, scale=1) {
  const c = layer(w+30,h,scale);
  const rand = random(256);
  const sx=Math.round(sunX), sy=horizon-65;
  const gradient=c.createLinearGradient(0,0,0,horizon);
  dawn.forEach((color,i)=>gradient.addColorStop(i/(dawn.length-1),color));
  c.fillStyle=gradient;
  c.fillRect(0,0,w+30,h);
  for(let i=0;i<52;i++) {
    const x=Math.floor(rand()*w), y=Math.floor((.12+rand()*.86)*horizon);
    c.fillStyle=i%2 ? '#ffdac43a' : '#ffe5c921';
    for(let j=0;j<6;j++) c.fillRect(x+Math.floor(rand()*56),y+Math.floor(rand()*4),Math.floor(rand()*44),1);
  }
  for (const radius of [132,105,84,65,51,39,28,20]) {
    c.fillStyle=radius===20?'#fff9d9':'#ffe59824';
    c.beginPath();
    c.arc(sx,sy,radius,0,Math.PI*2);
    c.fill();
  }
  for(let i=0;i<18;i++) {
    c.fillStyle=i%2?'#fff2c5bb':'#ffcf9955';
    c.fillRect(sx-85+Math.floor(rand()*135),sy+9+Math.floor(rand()*42),Math.floor(rand()*87),1);
  }
  return c.canvas;
}

function cloudBank(w:number,h:number,size:number,seed:number,colors:string[],scale:number,single=false) {
  w=Math.ceil(w);
  const c=layer(w,h,scale);
  const rand=random(seed);
  // Build continuous banks out of overlapping lobes. Shade the whole
  // silhouette so adjacent sunlit caps share a single shadow beneath.
  const rows=single ? 1 : Math.max(1,Math.ceil((h-size*.4)/(size*.9)));
  for(let row=0;row<rows;row++){
    const edge=new Float32Array(w).fill(h);
    const top=size*(1+row*.93);
    function lobe(x:number,y:number,r:number,aspect:number) {
      for(let i=Math.max(0,Math.ceil(x-r));i<Math.min(w,x+r);i++) {
        const q=(i-x)/r;
        edge[i]=Math.min(edge[i],y-aspect*r*Math.sqrt(1-q*q));
      }
    }
    for(let x=single?w*.5:-size;x<w+size;x+=single?w*2:size*(1.25+rand()*1.8)) {
      const radius=size*(single ? .89 : .32+rand()*.83);
      const y=top+size*(single?0:rand()*.29);
      lobe(x,y,radius*1.7,.4);
      for(let k=0;k<25;k++){
        const dx=rand()*3.5-1.75;
        const r=radius*(.09+rand()*.44);
        const cy=y-radius*(.58-.18*dx*dx)+rand()*r*.6;
        lobe(x+dx*radius,cy,r,.78);
        lobe(x+dx*radius-r*.5,cy-r*.44,r*.46,.75);
      }
    }
    // Slope the banks down between the tallest lobes.
    for(let i=1;i<w;i++) edge[i]=Math.min(edge[i],edge[i-1]+.68);
    for(let i=w-2;i>=0;i--) edge[i]=Math.min(edge[i],edge[i+1]+.68);
    if(single) {
      for(let i=0;i<w;i++) {
        const distance=Math.abs(2*i/w-1);
        edge[i]+=Math.pow(distance,4)*78+Math.sin(i*.15)*3;
      }
      for(let j=0;j<27;j++){
        const x=rand()*w;
        const r=12+rand()*27;
        lobe(x,edge[Math.floor(x)]+r*.55,r,.77);
      }
    }
    const sample=(x:number)=>edge[Math.min(w-1,Math.max(0,Math.round(x)))];
    // Paint each contour down to the base so filtered edges never expose seams.
    const contour=edge.slice();
    const depths=[.04,.23,.53,.97];
    for(let i=0;i<colors.length;i++){
      c.beginPath();
      c.moveTo(0,h);
      const end=contour[w-1];
      for(let x=0;x<w;x++){
        c.lineTo(x,contour[x]);
        if(i===colors.length-1) continue;
        const f=depths[i];
        const ripple=Math.sin(x*.18)*.025+Math.sin(x*.056)*.045;
        const shade=sample(x-size*f*.59);
        const depth=size*(f*(.78+.24*Math.sin(x*.022+seed))+ripple);
        contour[x]=Math.max(contour[x],.42*edge[x]+.58*shade+depth);
      }
      c.lineTo(w,end);
      c.lineTo(w,h);
      c.fillStyle=colors[i];
      c.fill();
    }
    for(let i=0;i<w*.12;i++) {
      const x=Math.floor(rand()*w);
      if (edge[x]===h) continue;
      c.fillStyle=rand()<.5?'#ffddb42a':'#fff2c933';
      c.fillRect(x,Math.round(edge[x]+rand()*size*.75),1+Math.floor(rand()*size*.34),1);
    }
  }
  if(single) {
    // Dissolve the thin lower and lateral wisps continuously.
    c.globalCompositeOperation='destination-in';
    const mask=layer(w,h);
    for(let y=0;y<135;y++) {
      for(let x=0;x<w;x++) {
        const depth=1-y/128+.04*Math.sin(x*.11)+.03*Math.sin(x*.035);
        const opacity=Math.min(1,depth*2.35,x/56,(w-1-x)/64);
        if(opacity<=0) continue;
        mask.globalAlpha=opacity;
        mask.fillRect(x,y,1,1);
      }
    }
    c.drawImage(mask.canvas,0,0);
  }
  return c.canvas;
}
export function atmosphere(w:number,h:number, sunX?: number, scale=1) {
  const horizon=Math.round(h*.56);
  const base=sky(w,h,horizon,sunX,scale);
  const sheets=[
    {y:horizon-8,size:13,speed:3,colors:['#fff3cc','#ffd79d','#f8baa1','#e2adc1']},
    {y:horizon+5,size:29,speed:7,colors:['#fff3cc','#ffdda9','#f8baa1','#e2adc1','#c3a0c4']},
    {y:horizon+25,size:51,speed:16,colors:['#fff3cc','#ffd79d','#ffbdab','#dc9fba','#b09ac9']},
    {y:horizon+58,size:84,speed:31,colors:['#ffdda9','#ffb69f','#e2adc1','#b09ac9','#8879ad']},
    {y:horizon+112,size:120,speed:56,colors:['#ffd79d','#e2adc1','#b09ac9','#8879ad','#7175ac']},
  ].map(({y,size,speed,colors},i)=>({
    y,speed,canvas:cloudBank(w+speed*12,h-y,size,i+44,colors,scale),
  }));
  const mist=cloudBank(400,148,114,457,['#fff3cc','#ffd79d','#f8baa1','#e2adc1','#b09ac9'],scale,true);
  return {
    draw(c:CanvasRenderingContext2D,t:number) {
      c.drawImage(base,-1.4*t,0,w+30,h);
      for(const bank of sheets) c.drawImage(bank.canvas,-bank.speed*t,bank.y,bank.canvas.width/scale,h-bank.y);
    },
    pass(c:CanvasRenderingContext2D,t:number) {
      const x=w*.43-200-(t-8.3)*Math.max(133,w*.28);
      c.globalAlpha=.92;
      c.drawImage(mist,x,h*.48-26,400,148);
      c.globalAlpha=1;
    },
  };
}
