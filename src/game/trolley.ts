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
export function balance(stack:Placement[]) {
  let torque=0, weight=0;
  for(const p of stack) {
    torque+=(p.x+size(p.id,p.turned).w/2-columns/2)*luggage[p.id].weight;
    weight+=luggage[p.id].weight;
  }
  return torque/Math.max(1,weight);
}
export function risk(stack:Placement[]) {
  for(const p of stack) {
    if(!p.y) continue;
    const supports=stack.filter(b=>b.y+size(b.id,b.turned).h===p.y && overlaps(p,b));
    if(supports.some(b=>b.id===gift) && luggage[p.id].weight>=3)
      return {id:p.id, message:'The gift is creaking! Put it above the heavy cases.'};
    const center=p.x+size(p.id,p.turned).w/2;
    if(center<=Math.min(...supports.map(b=>b.x)) || center>=Math.max(...supports.map(b=>b.x+size(b.id,b.turned).w)))
      return {id:p.id,message:'That edge needs more support.'};
  }
  const lean=balance(stack);
  if(Math.abs(lean)>.85) {
    const load=stack.filter(p=>(p.x+size(p.id,p.turned).w/2-3)*lean>0)
      .sort((a,b)=>luggage[b.id].weight-luggage[a.id].weight)[0];
    return {id:load.id,message:'The trolley tips. Move some weight toward the other wheel.'};
  }
}
