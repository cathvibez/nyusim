import * as T from 'three';
import { GameStage, stageRenderer } from './GameStage';
import { tree } from './gamePark';
import type { Ob, SpriteKey } from '../../minigames/dash/classDash';

// The runner stays at Z=0. Everything, including crossing bikes, uses the
// simulation's lane and distance coordinates, never a second collision model.
export function dashStreet(host:HTMLElement,images:Record<SpriteKey,HTMLImageElement>,course:Ob[],length:number,destination:string) {
  const renderer=stageRenderer();
  if(!renderer)return;
  const canvas=renderer.domElement;
  const s=new GameStage(host,()=>{});
  const camera=new T.PerspectiveCamera(56,1,.1,66);
  s.camera=camera;
  camera.position.set(0,8,8.4);
  camera.lookAt(0,0,-7.9);
  s.scene.background=new T.Color(0xffdfaa);
  s.scene.fog=new T.Fog(0xffdfaa,14,45);
  const units=.19,lane=(n:number)=>(n-1)*2.1;
  const floor=(x:number,z:number,w:number,d:number,c:number,y=0)=>s.box(x,y-.045,z,w,.09,d,c);
  floor(0,-15,80,60,0x96b459,-.15);
  floor(0,-15,6.65,60,0xd4b795);
  for(const x of [-3.26,-1.05,1.05,3.26])floor(x,-15,.055,60,0xb09479,.008);
  const seams=Array.from({length:25},(_,i)=>floor(0,-i*1.9,6.65,.03,0xab8f77,.012));
  const blocks=Array.from({length:3},(_,i)=>{
    const group=new T.Group();
    const part=(m:T.Object3D)=>group.add(m);
    part(floor(0,0,38,4,0x605b68,.025));
    for(let j=-3;j<=3;j++)part(floor(0,j*.56,6.4,.28,0xffefcc,.039));
    for(const side of [-1,1]){
      const x=side*8.6;
      for(let j=0;j<3;j++){
        const z=-5-j*8.2;
        part(s.box(x,3.9,z,5,8,8,[0xad6249,0xca9668,0x985e52][(i+j)%3]));
        for(let row=0;row<3;row++)for(let col=0;col<3;col++){
          part(s.box(x-side*2.54,1.35+row*2.23,z+col*2.5-2.5,.11,1.53,1.5,0x4a4351));
          part(s.box(x-side*2.62,1.49+row*2.23,z+col*2.5-2.5,.07,1.1,1.18,row===0?0xffcb75:0x84b6c3));
        }
        const count=s.scene.children.length;
        tree(s,side*4.95,z,4.5+(i+j)%2,(i+j)%3===0);
        group.add(...s.scene.children.slice(count));
      }
      part(s.drum(side*3.55,1.36,-2.45,.065,2.85,0x32403e));
      part(s.box(side*3.55,2.5,-2.45,1.21,.42,.14,0x286451));
      part(s.ball(side*3.55,2.98,-2.45,.2,.24,.2,0xffe9aa));
    }
    s.scene.add(group);
    return group;
  });
  const end=new T.Group();
  end.add(s.box(0,5,-2,16,10,4,0xb67356),s.box(0,1.62,.09,4.2,3.24,.22,0x3b3145));
  for(const side of [-1,1])end.add(s.box(side*.99,1.42,.23,1.78,2.76,.08,0x74a5af));
  const sign=document.createElement('canvas');
  sign.width=768;sign.height=96;
  const ctx=sign.getContext('2d')!;
  ctx.fillStyle='#57068c';ctx.fillRect(0,0,768,96);
  ctx.fillStyle='white';ctx.font='bold 56px system-ui';ctx.textAlign='center';ctx.fillText(destination,384,68,728);
  const label=s.cutout(sign,0,3.25,.34,1);
  label.rotation.set(0,0,0);end.add(label);s.scene.add(end);
  const student=s.cutout(images.player,0,0,0,2.12);
  student.scale.x=2.12;student.material.map!.repeat.set(1/8,1/4);
  const shadow=(r:number)=>s.ball(0,.058,0,r,.02,r*.49,0x987764);
  const feet=shadow(.46);
  const puff=s.cutout(images.puff,0,.15,.55,.69);
  const objects=course.map(o=>{
    const group=new T.Group();
    group.add(shadow(.47));
    if(o.kind==='steam'){
      for(let i=0;i<5;i++)group.add(s.drum(0,.18+i*.27,0,.33,.28,i%2?0xfff9e3:0xef641b));
      for(let i=0;i<3;i++)group.add(s.ball(i*.1,1.59+i*.22,0,.29,.24,.25,0xffecd6));
    }else if(o.kind==='pigeons'){
      for(let i=-1;i<=1;i++)group.add(s.cutout(images.pigeon,i*.45,.08,Math.abs(i)*.22,.61));
    }else{
      const name=o.kind==='tourist'?o.tourist??'dad':o.kind==='tiktok'?'brayden':o.kind;
      const pickup=name==='coffee'||name==='halal';
      const sprite=s.cutout(images[name],0,pickup?.43:.06,0,pickup?1.05:name==='bike'?1.23:1.95);
      if((o.vx??0)<0)sprite.scale.x*=-1;
      group.add(sprite);
      if(pickup)group.add(s.drum(0,.09,0,.55,.1,0xffc942));
    }
    s.scene.add(group);
    return {group,o};
  });
  function resize(){
    const w=host.clientWidth,h=host.clientHeight;
    if(!w||!h)return;
    const ratio=Math.min(devicePixelRatio,1.7);
    renderer!.setSize(Math.round(w*ratio),Math.round(h*ratio),false);
    camera.aspect=w/h;
    camera.fov=T.MathUtils.radToDeg(2*Math.atan(Math.max(.46,.377/camera.aspect)));
    camera.rotation.x=-(Math.atan2(8,8.4)-Math.atan(.55*Math.tan(T.MathUtils.degToRad(camera.fov/2))));
    camera.updateProjectionMatrix();
  }
  const observer=new ResizeObserver(resize);
  observer.observe(host);resize();
  let live=true;
  function dispose(){
    if(!live)return;
    live=false;
    observer.disconnect();
    canvas.removeEventListener('webglcontextlost',dispose);
    canvas.remove();
    host.classList.remove('modeled');
    s.dispose();
    renderer!.dispose();
    if(!renderer!.getContext().isContextLost())renderer!.forceContextLoss();
  }
  canvas.addEventListener('webglcontextlost',dispose);
  host.append(canvas);
  host.classList.add('modeled');
  return {dispose,draw(dist:number,playerLane:number,col:number,boost:boolean,now:number){
    if(!live)return false;
    const travel=dist*units;
    seams.forEach((m,i)=>m.position.z=6-i*1.9+travel%1.9);
    blocks.forEach((block,i)=>block.position.z=24-((24+(54+i*150)*units-travel)%(450*units)+450*units)%(450*units));
    end.position.z=travel-length*units;
    student.position.x=feet.position.x=puff.position.x=lane(playerLane);
    student.material.map!.offset.x=col/8;
    puff.visible=boost;
    for(const {group,o} of objects){
      const z=(dist-o.d)*units;
      group.visible=z<5&&z>-38&&!o.hit;
      if(!group.visible)continue;
      const bob=o.kind==='coffee'||o.kind==='halal'?.09*Math.sin(now/180+o.d):0;
      group.position.set(lane(o.x??o.lane),bob,z);
    }
    renderer!.shadowMap.needsUpdate=true;
    renderer!.render(s.scene,camera);
    return true;
  }};
}
