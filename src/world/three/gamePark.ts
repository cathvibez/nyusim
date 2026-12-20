import * as T from 'three';
import type { GameStage } from './GameStage';

const ink=0x413047, stone=0xf0cda1;
export function tree(s:GameStage,x:number,z:number,h:number,autumn=false) {
  s.drum(x,h*.27,z,h*.052,h*.54,0x694333,.7);
  const colors=autumn?[0xb25a2b,0xee9135,0xffc54c]:[0x47764a,0x78a453,0xa5bd58];
  for(let i=0;i<7;i++){
    const a=i*2.4,r=i===6?0:h*.16;
    const m=s.mesh(new T.DodecahedronGeometry(h*(i===6?.29:.24),0),colors[i===6?2:i%2],
      x+Math.sin(a)*r,h*(i===6?.78:.56+.04*(i%3)),z+Math.cos(a)*r);
    m.rotation.y=a;
  }
}

export function arch(s:GameStage,x:number,z:number) {
  const shape=new T.Shape();
  shape.moveTo(-2.9,0);shape.lineTo(-1.65,0);shape.lineTo(-1.65,2.7);
  shape.absarc(0,2.7,1.65,Math.PI,0,true);
  shape.lineTo(1.65,0);shape.lineTo(2.9,0);shape.lineTo(2.9,5.7);
  shape.lineTo(-2.9,5.7);shape.closePath();
  s.mesh(new T.ExtrudeGeometry(shape,{depth:1.35,bevelEnabled:false}),stone,x,0,z);
  for(const side of [-1,1]){
    const cx=x+side*2.26;
    s.box(cx,.28,z+.65,1.54,.56,1.67,0xd1ac8c);
    for(const offset of [-.42,.42]) s.drum(cx+offset,2.39,z+1.36,.13,3.85,0xffedce);
    s.box(cx,4.4,z+.69,1.53,.2,1.7,0xffedce);
  }
  for(const [y,w,h] of [[5.1,6,.14],[5.63,6.38,.24],[5.98,6,.54],[6.3,6.22,.12]])s.box(x,y,z+.65,w,h,1.72,0xffe4bb);
  for(let i=-6;i<=6;i++)s.box(x+i*.44,5.44,z+1.44,.2,.19,.2,0xd2ad87);
}

function fountain(s:GameStage) {
  for(const [r,y,h,c] of [[3.2,.16,.32,0x967a6f],[3.07,.45,.34,stone],[2.84,.64,.06,0x53b4c5],[.8,.82,.4,0xb18770],[.55,1.14,.3,stone]])s.drum(0,y,-2,r,h,c);
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5;
    const curve=new T.QuadraticBezierCurve3(new T.Vector3(0,1.2,-2),new T.Vector3(Math.sin(a),3.8,-2+Math.cos(a)),new T.Vector3(2*Math.sin(a),.65,-2+2*Math.cos(a)));
    s.mesh(new T.TubeGeometry(curve,12,.034,5,false),0xbdf5ff,0,0,0).castShadow=false;
  }
  s.drum(0,2,-2,.09,2.4,0x94edfa,.35);
}

export function plaza(s:GameStage,mode:'concert'|'photo'|'arch'|'grove'|'contest') {
  const photo=mode==='photo',grove=mode==='grove',concert=mode==='concert';
  const aspect=12/s.height;
  const camera=new T.PerspectiveCamera(36,aspect,.1,90);
  s.camera=camera;
  const distance=grove?12:mode==='arch'?15:photo?10:Math.max(11,16/aspect);
  const focus=grove?0:mode==='arch'?3.1:photo?1.55:2.23;
  camera.position.set(0,grove?5.8:focus+3.2,distance);
  camera.lookAt(0,focus,0);
  s.scene.background=new T.Color(concert?0xffc18d:0xb4def3);
  s.scene.fog=new T.Fog(concert?0xffd2aa:0xffedcf,14,39);
  s.box(0,-.18,0,90,.3,80,0x96b561);
  for(let i=-9;i<=9;i++){
    const x=i*3.9,h=4+(i*i*7)%9;
    s.box(x,h/2,-16,3.86,h,4,[0x9b6553,0xb07a5e,0xdba276][Math.abs(i)%3]);
    for(let j=0;j<4;j++)for(let k=0;k<4;k++)s.box(x-1.4+j*.91,h-.85-k*1.32,-13.96,.56,.82,.1,k%3?0x655365:0xffce79).castShadow=false;
  }
  for(let i=-7;i<=7;i++){
    if(i!==0||grove)tree(s,i*4.5,-9+Math.cos(i)*1.7,5.6+Math.sin(i),i%3===0);
    if(!grove || Math.abs(i)>1)s.box(i*4,.025,-3,3.97,.08,3,0xdab995);
  }
  if(grove){
    s.box(0,.01,3.6,26,.1,4,0xe4c295);
    for(let i=-6;i<=6;i++)s.box(i*1.4,.07,3.6,.025,.025,4,0xaf906e);
    for(const side of [-1,1]) {
      tree(s,side*4,-2,6,side<0);
      s.cutout('prop_bench',side*2.6,0,-3,1.45);
      for(let i=0;i<7;i++)s.ball(side*(3+i*.48),.25,-1+Math.cos(i),.64,.53,.57,i%2?0x77a344:0x587e42);
    }
    return;
  }
  for(let i=0;i<12;i++)s.box(0,.015,i*1.1-5,60,.08,1.08,i%2?0xe9c7a0:0xe1bc90);
  if(mode==='arch'||mode==='contest'||s.host.querySelector('.show-arch'))arch(s,0,mode==='arch'?-1:-4.7);
  else fountain(s);
  for(const side of [-1,1]){
    tree(s,side*(photo?6:5.4),-2,6.3,side<0);
    s.cutout('prop_nyu_lamppost',side*4.2,.08,-1.6,3.7);
    s.cutout('prop_bench',side*5,.08,-.5,1.25);
  }
  if(photo){
    for(const [name,x,z,h] of [['npc_teddy',-13,1,2.45],['prop_chess_table_set',-11,2,1.8],['npc_local',-9,1,2.4],['critter_squirrel',-6,2,.78],['critter_pigeon',-1,2,.55],['critter_pigeon',.6,1.55,.48],['critter_pigeon',1.4,2,.53],['vehicle_citibike',6,1,1.6],['prop_piano',10,1,2.4],['npc_piano_guy',12,1.6,2.55]] as const)s.cutout(name,x,.1,z,h);
    s.update=()=>{camera.position.x=-parseFloat(s.host.querySelector<HTMLElement>('.desk-strip')!.style.left)*.12-12;};
  }
  if(concert){
    s.box(0,.18,1,9,.31,3,ink);
    for(let i=0;i<14;i++)s.box(0,.36,-.4+i*.22,9,.08,.211,i%2?0xd08b52:0xbc7047);
    for(let i=-4;i<=4;i++)s.ball(i,.22,2.52,.07,.07,.07,0xffdb76);
  }
}
