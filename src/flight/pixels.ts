export const ink = '#2e2a3a', ivory = '#fff3cc', gold = '#ffd79d';

// Scanline fills keep diagonal edges on the same grid as the sprite art.
export function pixels(c: CanvasRenderingContext2D) {
  function rect(color: string, x: number, y: number, w: number, h: number) {
    c.fillStyle = color;
    c.fillRect(x,y,w,h);
  }
  function round(color: string, x: number, y: number, w: number, h: number, radius: number) {
    const r = Math.min(radius, Math.floor(w/2), Math.floor(h/2));
    rect(color,x,y+r,w,h-2*r);
    for (let i=0; i<r; i++) {
      const inset = r-Math.round(Math.sqrt(r*r-(r-i-.5)**2));
      rect(color,x+inset,y+i,w-2*inset,1);
      rect(color,x+inset,y+h-i-1,w-2*inset,1);
    }
  }
  function poly(color: string, ...p: number[]) {
    c.fillStyle = color;
    const ys = p.filter((_,i) => i%2);
    const bottom = Math.max(...ys);
    for (let y=Math.min(...ys); y<bottom; y++) {
      const cuts: number[] = [];
      for (let i=0; i<p.length; i+=2) {
        const j = (i+2)%p.length;
        if ((p[i+1]>y) === (p[j+1]>y)) continue;
        cuts.push(Math.round(p[i]+(p[j]-p[i])*(y-p[i+1])/(p[j+1]-p[i+1])));
      }
      cuts.sort((a,b)=>a-b);
      for(let k=0;k<cuts.length;k+=2) c.fillRect(cuts[k],y,cuts[k+1]-cuts[k]+1,1);
    }
  }
  return { rect, round, poly };
}

// Cinematics use native paths so curves and diagonals retain partial coverage.
export function shapes(c: CanvasRenderingContext2D) {
  const { rect } = pixels(c);
  function round(color: string, x: number, y: number, w: number, h: number, radius: number) {
    c.beginPath();
    c.roundRect(x,y,w,h,radius);
    c.fillStyle = color;
    c.fill();
  }
  function poly(color: string, ...points: number[]) {
    c.beginPath();
    c.moveTo(points[0], points[1]);
    for (let i=2; i<points.length; i+=2) c.lineTo(points[i], points[i+1]);
    c.fillStyle = color;
    c.fill();
  }
  return { rect, round, poly };
}
