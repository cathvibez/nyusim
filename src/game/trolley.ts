// Coordinates start at the lower left of the trolley. A turn swaps the footprint.
export const luggage = [
  { name:'Silver suitcase', w:2,h:3, weight:9 },
  { name:'Cream trunk', w:4,h:2, weight:7 },
  { name:'Pink suitcase', w:2,h:2, weight:4 },
  { name:'Carry-on', w:2,h:2, weight:3 },
  { name:'Handbag', w:2,h:1, weight:1 },
  { name:'Shopping bag', w:2,h:2, weight:1 },
  { name:'Fragile gift', w:2,h:1, weight:1 },
];
export const columns=6, rows=5, purse=4, shopping=5, gift=6, porterFee=10;
export type Placement = { id:number; x:number; y:number; turned:boolean };
export function size(id:number, turned:boolean) {
  const {w,h}=luggage[id];
  return turned ? {w:h,h:w} : {w,h};
}
function overlaps(a:Placement,b:Placement) {
  return a.x < b.x+size(b.id,b.turned).w && b.x < a.x+size(a.id,a.turned).w;
}
export function drop(stack:Placement[], id:number, x:number, turned:boolean) {
  const p={id,x,y:0,turned};
  for(const b of stack) if(overlaps(p,b)) p.y=Math.max(p.y,b.y+size(b.id,b.turned).h);
  const {w,h}=size(id,turned);
  return x>=0 && x+w<=columns && p.y+h<=rows ? p : undefined;
}
// Removing a bottom case lets the pieces above settle, preserving their columns.
export function without(stack:Placement[],id:number) {
  const result:Placement[]=[];
  for(const p of stack) if(p.id!==id) result.push(drop(result,p.id,p.x,p.turned)!);
  return result;
}
export function balance(stack:Placement[],hooked=false) {
  return handling(stack,hooked).lean;
}
export function risk(stack:Placement[],hooked=false) {
  for(const p of stack) {
    if(!p.y) continue;
    const supports=stack.filter(b=>b.y+size(b.id,b.turned).h===p.y && overlaps(p,b));
    if(supports.some(b=>b.id===gift) && luggage[p.id].weight>=3)
      return {id:p.id, message:'The gift is creaking! Put it above the heavy cases.'};
    const center=p.x+size(p.id,p.turned).w/2;
    if(center<=Math.min(...supports.map(b=>b.x)) || center>=Math.max(...supports.map(b=>b.x+size(b.id,b.turned).w)))
      return {id:p.id,message:'That edge needs more support.'};
  }
  const lean=balance(stack,hooked);
  if(stack.length && Math.abs(lean)>.85) {
    const load=stack.filter(p=>(p.x+size(p.id,p.turned).w/2-columns/2)*lean>0)
      .sort((a,b)=>luggage[b.id].weight-luggage[a.id].weight)[0];
    if(load)return {id:load.id,message:'The trolley tips. Move some weight toward the other wheel.'};
  }
}

// The hanging purse is outside the left wheel. A strap steadies the selected
// case but cannot move its weight or fix an unsupported packing arrangement.
export function handling(stack:Placement[],hooked:boolean,strap?:number) {
  let moment=hooked?-3.5:0, mass=hooked?1:0, high=0, exposure=0;
  let loose:number|undefined;
  for(const p of stack) {
    const {w,h}=size(p.id,p.turned), weight=luggage[p.id].weight;
    const height=p.y+h/2, side=p.x+w/2-columns/2;
    mass+=weight;
    moment+=weight*side;
    high+=weight*Math.max(0,height-1.5)*(strap===p.id ? .45 : 1);
    const vulnerability=p.y*(1+Math.abs(side)*.18)/Math.sqrt(weight);
    if(p.id!==strap && vulnerability>exposure) {exposure=vulnerability;loose=p.id;}
  }
  const lean=moment/Math.max(1,mass);
  const sway=high/Math.max(1,mass);
  return {lean,sway,mass,loose,exposure,drift:lean*6,response:1.9+mass*.048+sway*.85};
}

// Corridor coordinates are percentages of the floor width. The load pulls
// an idle cart sideways, but a full turn has equal authority either way.
export type Wheels = {x:number;velocity:number;tilt:number};
export function rollCart(w:Wheels,load:ReturnType<typeof handling>,steer:number,brake:boolean,dt:number) {
  const target=(steer*52+load.drift*(1-Math.abs(steer)))*(brake ? .55 : 1);
  const rate=brake || target*w.velocity<0 ? 30 : 60/load.response;
  // Integrate the easing curve over the frame, including the initial push.
  const change=(target-w.velocity)*(1-Math.exp(-dt*rate));
  w.x=Math.max(10,Math.min(90,w.x+target*dt-change/rate));
  w.velocity+=change;
  if(w.x===10 || w.x===90) w.velocity=0;
  const tilt=load.lean*5-(target-w.velocity)*(.055+load.sway*.12);
  w.tilt+=(tilt-w.tilt)*(1-Math.exp(-dt*6));
}

export function dislodged(load:ReturnType<typeof handling>,tilt:number,seam:boolean,braking:boolean) {
  if(braking)return;
  const shock=load.exposure+Math.abs(tilt)*.2+Math.max(0,load.sway-.65);
  if(shock>(seam?4.8:3.7))return load.loose;
}
