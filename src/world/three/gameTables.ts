import * as T from 'three';
import type { GameStage } from './GameStage';

const ink=0x382d44, gold=0xe8a64c, steel=0xbdccda;
export function chess(s:GameStage) {
  const cells=Array.from(s.host.querySelectorAll<HTMLElement>('.sq'));
  const square=1.5, depth=s.height/8/s.sin;
  s.box(0,-.34,0,14,.6,depth*9,0x76442f);
  const pieces=new Map<string,T.Group>();
  const tiles=cells.map((cell,i)=>{
    const x=(i%8-3.5)*square,z=(Math.floor(i/8)-3.5)*depth;
    const tile=s.box(x,-.055,z,square-.014,.11,depth-.014,0xfce4b5);
    const dot=s.drum(x,.025,z,.19,.05,0x8340a0);
    const marker=s.drum(x,.03,z,.55,.06,0xe35d5d);
    return {cell,x,z,tile,dot,marker};
  });
  // Turned wooden bodies with separate collars, crowns and carved knight heads.
  function piece(kind:string,white:boolean) {
    const group=new T.Group();
    const color=white?0xfff0ca:0x44334f,accent=white?0xbf7c3f:0x99779e;
    const pawn=kind==='p';
    const profile=[[0,0],[.43,0],[.47,.075],[.44,.16],[.34,.2],[.37,.27],[.23,.33],[.15,.65],[.32,.69],[.32,.78],[.21,.8],[0,.8]];
    group.add(s.mesh(new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),24),color,0,0,0));
    group.add(s.drum(0,.18,0,.425,.048,accent));
    if(kind==='r'){
      group.add(s.drum(0,.89,0,.32,.29,color,1.12));
      for(let j=0;j<6;j++)group.add(s.box(.28*Math.sin(j*Math.PI/3),1.1,.28*Math.cos(j*Math.PI/3),.16,.16,.16,color));
    } else if(kind==='n'){
      group.add(s.ball(0,1,0,.23,.45,.25,color));
      const face=s.box(.14,1.19,0,.55,.26,.33,color);face.rotation.z=-.4;group.add(face);
      group.add(s.drum(-.12,1.4,0,.12,.32,color,.05),s.ball(.1,1.27,.16,.05,.05,.05,accent));
    } else if(kind==='q'){
      group.add(s.drum(0,.98,0,.18,.42,color,2.1));
      for(let i=0;i<6;i++)group.add(s.ball(.31*Math.cos(i*Math.PI/3),1.25,.31*Math.sin(i*Math.PI/3),.085,.11,.085,gold));
      group.add(s.ball(0,1.32,0,.14,.17,.14,color));
    } else if(kind==='k'){
      group.add(s.drum(0,.98,0,.23,.4,color,1.46),s.box(0,1.42,0,.13,.57,.14,gold),s.box(0,1.48,0,.46,.135,.14,gold));
    } else {
      group.add(s.ball(0,1,0,.3,pawn?.29:.39,.3,color));
      if(!pawn)group.add(s.drum(0,1.36,0,.15,.29,accent,.05));
    }
    group.scale.setScalar(pawn?.79:.91);
    s.scene.add(group);
    return group;
  }
  let flight: { from: typeof tiles[number]; to: string; start: number } | undefined;
  s.host.addEventListener('chess-move',event=>{
    const {from,to}=(event as CustomEvent<{from:string;to:string}>).detail;
    const source=tiles.find(t=>t.cell.getAttribute('aria-label')===from);
    if(source)flight={from:source,to,start:performance.now()};
    s.invalidate();
  },{signal:s.lifetime.signal});
  // Pool by type so a move or promotion never leaves a mesh on the old square.
  s.update=now=>{
    const t=flight?Math.min(1,Math.max(0,(now-flight.start)/170)):1;
    s.animate=t<1;
    if(!s.animate)flight=undefined;
    pieces.forEach(m=>m.visible=false);
    const used=new Map<string,number>();
    for(const {cell,tile,x,z,dot,marker} of tiles){
      const has=(name:string)=>cell.classList.contains(name);
      tile.material=s.material(has('check')?0xe05556:has('sel')?0xffc036:has('last')?0xc08cc3:has('light')?0xffdcaa:0xa35f45);
      dot.visible=has('dot');
      marker.visible=has('cap');
      const kind=cell.dataset.piece;
      if(!kind)continue;
      const id=kind+(has('w')?'w':'b'),n=used.get(id)??0;
      used.set(id,n+1);
      const key=id+n;
      if(!pieces.has(key))pieces.set(key,piece(kind,has('w')));
      const model=pieces.get(key)!;
      model.visible=true;
      model.position.set(x,has('sel')?.14:.01,z+.36);
      if(flight && cell.getAttribute('aria-label')===flight.to){
        model.position.x+=(flight.from.x-x)*(1-t);
        model.position.z+=(flight.from.z-z)*(1-t);
        model.position.y+=.43*Math.sin(t*Math.PI);
      }
    }
  };
}

export function keyboard(s:GameStage) {
  s.box(0,-.32,0,13,.28,s.height/s.sin+2,ink);
  const keys=Array.from(s.host.querySelectorAll<HTMLElement>('.bo-key,button')).map(key=>{
    const {x,w,z,d}=s.rect(key),black=key.classList.contains('black');
    const top=black?.32:0;
    const m=s.box(x,top-.13,z-.09,w-.025,.26,d-.18,black?0x221c2e:0xfff3d6);
    if(black)s.box(x,.115,z+d*.5-.18,w-.04,.15,.025,0x534662);
    return {key,m,top,black};
  });
  s.update=()=>{
    for(const {key,m,top,black} of keys){
      const down=key.matches('.down,.sounding,:active');
      m.position.y=top-.13-(down?.105:0);
      m.material=s.material(key.matches('.bad')?0xd75254:down?0xb48be6:key.matches('.hint')?0xffbf41:black?0x241f31:0xfff5dc);
    }
  };
}

export function kitchen(s:GameStage){
  const rect=(node:Element)=>s.rect(node);
  s.box(0,-.4,0,13,.4,s.height/s.sin+1,0x9bafbf);
  for(let j=-6;j<=6;j++)s.box(j,-.19,0,.986,.04,s.height/s.sin+1,j%2?0xa4b7c7:0xaabecf);
  const pan=(x:number,z:number,w:number,d:number,color:number)=>{
    s.box(x,-.09,z,w,.19,d,0x536379);
    for(const side of [-1,1]){
      s.box(x+side*(w/2-.06),.01,z,.12,.28,d,color);
      s.box(x,.01,z+side*(d/2-.06),w,.28,.12,color);
    }
  };
  const tools:T.Mesh[]=[];
  s.host.querySelectorAll('.lr-well').forEach((node,i)=>{
    const {x,z,w,d}=rect(node);
    const center=z-.12;
    pan(x,center,w-.08,d*.83,node.matches('.on')?gold:steel);
    const shades=[[0xe19042,0xf7b75e,0xad5628],[0x8f4936,0xaa6541,0x603037],[0xa45322,0xc0772c,0x84421d]][i];
    const cols=i===2?4:7,rows=i===2?2:4;
    for(let k=0;k<cols*rows;k++){
      const px=x+((k%cols+.5)/cols-.5)*(w-.38);
      const pz=center+((Math.floor(k/cols)+.5)/rows-.5)*d*.71;
      const r=Math.min((w-.4)/cols,d*.7/rows)*.51;
      const m=i===2?s.ball(px,.11,pz,r,r*.9,r,shades[k%3]):s.box(px,.11+Math.sin(k)*.045,pz,r*1.92,r*1.49,r*1.82,shades[k%3]);
      m.rotation.set(.24*Math.sin(k),k*.47,.16*Math.cos(k));
      if(k%2===1)s.box(px,.13+r*.88,pz,.09,.035,.06,0x719342);
    }
    const handle=s.box(x+w*.25,.5,center,.09,.1,d*.64,steel);
    handle.rotation.set(.35,-.42,0);
    const spoon=s.ball(x+w*.16,.36,center+d*.25,.19,.07,.24,0x879baf);
    if(node.matches('.scoop'))tools.push(handle,spoon);
  });
  const tray=s.host.querySelector<HTMLElement>('.lr-platter-mat')!;
  const {x,z,w,d}=rect(tray);
  // Model the actual ticket, including the two halves of a combo and
  // separate sauce passes. The original SVG stays available for fallback.
  const rx=w*.42,rz=Math.min(d*.31,rx*.71),cz=z-.17;
  s.drum(x,-.035,cz,1,.26,steel,1.09).scale.set(rx,.24,rz);
  s.drum(x,.099,cz,1,.055,0xffd374).scale.set(rx*.97,.055,rz*.94);
  for(let j=0;j<9;j++){
    const a=j*.068-.29;
    s.ball(x+rx*(.59+.08*Math.cos(j)),.2,cz+rz*a*1.85,rx*.14,.11,rz*.15,j%3?0x80ad36:0xe44126);
  }
  const {item,white,hot}=tray.dataset;
  if(item){
    const falafel=item==='falafel',rows=falafel?2:4,cols=falafel?3:6;
    for(let i=0;i<rows*cols;i++){
      const col=i%cols;
      const px=x+rx*((col+.5)/cols*1.06-.72),pz=cz+rz*((Math.floor(i/cols)+.5)/rows-.5)*1.16;
      const lamb=item==='lamb'||(item==='combo'&&col>=cols/2);
      if(falafel)s.ball(px,.25,pz,rx*.17,.18,rz*.27,i%2?0xad5923:0xd18532);
      else {
        const chunk=s.box(px,.22,pz,rx*.17,.19,rz*.28,lamb?(i%3?0x84412b:0xa35933):(i%3?0xe7943b:0xc46926));
        chunk.rotation.y=Math.sin(i)*.5;
      }
    }
  }
  for(const [passes,color,offset] of [[Number(white),0xfff9df,-.22],[Number(hot),0xe53921,.18]]){
    for(let pass=0;pass<passes;pass++){
      const points=Array.from({length:28},(_,i)=>new T.Vector3(x+rx*(i/24-.75),item==='falafel'?.44:item?.34:.16,cz+rz*(Math.sin(i*.68)*.34+offset+pass*.16)));
      s.mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),42,.033,6,false),color,0,0,0);
    }
  }
  const ice=rect(s.host.querySelector('.lr-ice-chest')!);
  pan(ice.x,ice.z,ice.w,ice.d,0x5991b9);
  for(let i=0;i<18;i++){
    const cube=s.box(ice.x+((i%4)-1.5)*ice.w*.21,.01,ice.z+(Math.floor(i/4)-2)*ice.d*.17,.32,.28,.33,i%2?0xc6f2ff:0x8dc5e9);
    cube.rotation.set(i,.3*i,.2);
  }
  const bottles:T.Group[]=[];
  s.host.querySelectorAll('.lr-bottle,.lr-ice-item').forEach((node,i)=>{
    const b=rect(node),r=Math.min(b.w*.39,.39),h=Math.min(2.1,b.d*.86);
    const col=[0xfff2ce,0xd6352c,0x63b5da,0xb8242b][i];
    const group=new T.Group();
    group.position.set(b.x,node.matches('.on')?.24:0,b.z+b.d*.06);
    if(node.matches('.lr-ice-item.on'))s.drum(b.x,.19,b.z,r*1.37,.12,gold);
    group.add(s.drum(0,h*.4,0,r,h*.8,col),s.drum(0,h*.84,0,r,h*.14,col,.58),
      s.drum(0,h*.46,0,r*1.015,h*.23,i===0?0x42689d:0xffe6c0),
      s.drum(0,h*.97,0,r*.59,h*.15,i<2?col:ink));
    if(i<2)group.add(s.drum(0,h*1.15,0,r*.42,h*.26,col,.19));
    if(node.matches('.squirt'))bottles.push(group);
    s.scene.add(group);
  });
  const start=performance.now();
  s.animate=!!(bottles.length||tools.length);
  s.update=now=>{
    const t=Math.min(1,Math.max(0,(now-start)/300)),lift=Math.sin(t*Math.PI);
    bottles.forEach(m=>m.rotation.z=-lift*.94);
    tools.forEach(m=>m.position.y=.43+.46*lift);
    if(t===1)s.animate=false;
  };
}
