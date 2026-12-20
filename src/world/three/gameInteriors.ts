import * as T from 'three';
import type { GameStage } from './GameStage';

const wood=0x9a5538,ink=0x36293b,brass=0xe8a751;
export function musicHall(s:GameStage) {
  const camera=new T.PerspectiveCamera(44,12/s.height,.1,60);
  s.camera=camera;
  camera.position.set(0,5,10);
  camera.lookAt(0,0,0);
  const sunset=s.host.matches('.encore');
  s.scene.background=new T.Color(sunset?0xe78b60:0x442146);
  s.scene.fog=new T.Fog(0x3d2548,9,28);
  s.box(0,-.26,0,34,.45,36,0x201b38);
  for(let i=-14;i<=14;i++){
    s.drum(i*.85,3,-10,.55,9,i%2?0x742948:0x9d3850);
    s.box(i*.85,.16,-7,.82,.34,5,wood);
  }
  for(const side of [-1,1]){
    for(let i=0;i<8;i++){
      const z=4-1.38*i;
      s.box(4.7*side,.15,z,2.3,.38,1.36,0x593149);
      s.box(4.7*side,.62,z+.55,2.3,.8,.25,0x883e55);
      s.drum(side*3.5,.35,z,.065,.7,brass);
      s.ball(side*3.5,.75,z,.12,.12,.12,0xffcf85);
    }
    s.box(side*3.12,.025,0,.07,.12,14,brass);
    s.box(side*5,2.6,-7,.3,5,.35,brass);
  }
  for(let i=-2;i<=2;i++)s.box(i*1.54,.04,0,.025,.04,13,0x755877);
  s.cutout('prop_piano',-.45,.35,-5.9,2.65);
  s.cutout('npc_piano_guy',.94,.35,-5,2.34);
}

export function workbench(s:GameStage) {
  const host=s.host;
  const metal=host.matches('.mvm,.sub-board');
  const extent=s.height/s.sin;
  s.box(0,-.39,0,16,.44,extent+2,metal?0x323847:0x723e35);
  for(let i=-8;i<=8;i++)s.box(0,-.175,i*extent/16,14,.074,extent/16-.015,metal?0x606c7b:i%2?0xb76d45:wood);
  if(metal){
    for(const x of [-5.65,5.65])for(const z of [-1,1])s.drum(x,0,z*(extent*.5-.34),.1,.12,0xd8ddeb);
  }
  const panels=host.querySelectorAll<HTMLElement>('.park-tray button,.park-claim,.booking,.print-pair button,.desk-issue,.keepsake-page,.mvm-btn,.mvm-screen,.park-route,.park-paint,.sub-board-row');
  for(const el of panels){
    const {x,z,w,d}=s.rect(el);
    const selected=el.matches('[aria-pressed=true]');
    const color=el.matches('.park-chess button')?0xf8e5b7:el.matches('.mvm-screen,.park-route,.sub-board-row')?0x223248:0xffeed3;
    if(el.matches('.mvm-btn')){
      s.box(x,.19,z,w,.2,d,el.matches('.alt')?0xc6d9e6:el.matches('.confirm')?0x55d984:0xffd662);
      continue;
    }
    s.box(x,-.05,z,w+.05,.21,d+.05,selected?brass:ink);
    s.box(x,.07,z,w,.09,d,selected?0xffd278:color);
    if(el.matches('.park-claim'))s.drum(x-w*.43,.17,z,.26,.22,0xffffff);
  }
  for(const well of host.querySelectorAll<HTMLElement>('.park-palette button')){
    const {x,z,w}=s.rect(well);
    s.drum(x,.04,z,w*.54,.3,ink,1.09);
    s.drum(x,.205,z,w*.54,.045,0xf3dfb1);
    s.ball(x,.235,z,w*.45,.13,w*.45,new T.Color(well.style.backgroundColor).getHex());
  }
  const board=host.querySelector('.park-chess');
  if(board){
    const {x,w,z,d}=s.rect(board);
    for(let i=0;i<8;i++)for(let j=0;j<4;j++)
      s.box(x-w/2+(i+.5)*w/8,-.1,z-d/2+(j+.5)*d/4,w/8,.06,d/4,(i+j)%2?0xaf7145:0xffca8c);
    for(const cell of host.querySelectorAll('.park-route div')){
      const glyph=cell.querySelector('b')?.textContent;
      if(!glyph||glyph==='·')continue;
      const {x,z}=s.rect(cell);
      s.drum(x,.27,z+.42,.37,.15,brass);
      s.drum(x,.53,z+.42,.29,.48,0xfce1ad,.57);
      if(glyph==='♜')s.drum(x,.89,z+.42,.32,.26,0xfbe4b4);
      else if(glyph==='♞')s.box(x+.06,.9,z+.42,.46,.38,.35,0xfbe4b4).rotation.z=-.43;
      else s.ball(x,.88,z+.42,.25,glyph==='♝'?.35:.25,.25,0xfbe4b4);
    }
  }
  if(host.matches('.old-office')){
    s.box(0,1,-extent*.37,14,4,.34,0xf1b679);
    s.box(1.8,1.5,-extent*.37+.2,5,2.5,.12,0x86c4da);
    for(let i=-1;i<=1;i++)s.box(1.8+i*2.5,1.5,-extent*.37+.29,.14,2.7,.18,wood);
    s.box(2,.58,.9,7.8,1.25,extent*.7,0x96452c);
    s.box(2,1.28,.9,8,.24,extent*.71,0xf1ae6f);
    for(let i=0;i<3;i++)s.box(-4.3,.35+i*.72,-1.9,2,.69,1.5,0xb6784a);
  }
}

export function contestants(s:GameStage){
  const list=Array.from(s.host.querySelectorAll<HTMLElement>('.la-contestant'));
  const depth=s.height/s.sin;
  s.box(0,-.38,0,15,.45,depth+3,0x652f49);
  for(let i=-7;i<=7;i++)s.box(i*.88,-.16,0,.86,.1,depth+1,i%2?0xae6846:0xc88355);
  for(let i=-11;i<=11;i++)s.drum(i*.6,1,-depth*.48,.41,6,i%2?0x852746:0xb54151);
  const frames=list.map(node=>{
    const face=node.querySelector('canvas')!;
    const {x,z,w,d}=s.rect(node);
    const base=s.box(x,.03,z,w,.29,d-.15,ink);
    const rim=s.box(x,.19,z,w-.08,.09,d-.25,brass);
    const portrait=s.rect(face);
    const card=s.cutout(face,x,.29,portrait.z+portrait.d/2+.2,portrait.h);
    card.scale.x=portrait.w;
    return {node,rim,base,card};
  });
  s.update=()=>{
    for(const {node,rim,base,card} of frames){
      const lift=node.matches('.chosen,.real')?.28:0;
      rim.material=s.material(node.matches('.real')?0x43ba95:node.matches('.wrong')?0xde5950:lift?0xffcc44:0xffe8bc);
      rim.position.y=.19+lift;
      base.position.y=.03+lift;
      card.position.y=.29+lift;
    }
  };
}

// The same lobby is seen at the security gate and the elevator bank.
// The climbing avatar follows progress from the existing timed challenge.
export function lobby(s:GameStage) {
  const camera=new T.PerspectiveCamera(35,12/s.height,.1,50);
  s.camera=camera;
  camera.position.set(0,4.6,9);
  camera.lookAt(0,1.8,0);
  s.box(0,2.8,-2.8,26,8,.3,0xf0c289);
  s.box(0,1,-2.59,26,2,.15,0x945944);
  for(let j=-8;j<=8;j++)for(let i=-2;i<6;i++)s.box(j*1.4,0,i*1.4,1.38,.12,1.38,(j+i)%2?0xe5c4a0:0xaf8170);
  for(let i=-4;i<=4;i++)s.box(i*3.3,4.6,-2.53,3.21,.32,.17,0x5e337f);
  const gate=s.host.matches('.gate');
  for(const x of [-3,0,3]){
    s.box(x,1.93,-2.39,2.7,3.84,.3,ink);
    for(const side of [-1,1]){
      s.box(x+side*.58,1.84,-2.2,1.13,3.57,.18,gate?0x638798:0xb8b5bc);
      s.box(x+side*.58,2.25,-2.09,.85,1.56,.07,gate?0xaadee3:0xd6d4d7);
    }
    s.box(x,4,-2.22,.76,.27,.08,ink);
    s.box(x,4,-2.16,.27,.09,.08,brass);
  }
  if(gate){
    s.cutout('npc_reggie',-1.55,.09,.16,2.6);
    for(let i=0;i<3;i++){
      s.box(.2+i*2,.82,.6,.65,1.6,2,0x8897a2);
      s.box(.2+i*2,1.68,.6,.72,.15,2.08,ink);
      s.box(.2+i*2,1.79,1.15,.46,.1,.62,0x6cce99);
      s.box(.93+i*2,.95,1.4,1.37,.11,.11,0xd0dbde);
    }
  }else{
    for(let i=0;i<9;i++)s.box(-4.25+i*.52,.12+i*.14,1.55, .54,.24+i*.28,1.85,0xd3b18b);
    const actor=s.cutout('player_walk_2x',-4.25,.24,1.55,1.95);
    actor.material.map!.repeat.set(1/8,1/4);
    s.update=()=>{
      const progress=parseFloat(s.host.parentElement?.querySelector<HTMLElement>('.qte-fill')?.style.width||'0')/100;
      const step=Math.round(progress*8);
      actor.scale.x=1.95;
      actor.material.map!.offset.set((step%8)/8,.25);
      actor.position.set(-4.25+step*.52,.23+step*.28,1.55);
      actor.visible=!!s.host.parentElement?.querySelector('.qte-fill')&&!!actor.material.map!.image;
    };
  }
}
