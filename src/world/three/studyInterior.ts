import { session } from '../../game/state';
import * as T from 'three';
import type { Layout } from '../../game/studyRoom';
import { GameStage } from './GameStage';

const ink = 0x392d40, oak = 0xb57446, honey = 0xe5ab68;
const books = [0x456f78,0xa24b39,0xe7b561,0x6b527e,0x458872,0xd97453];

export function buildInterior(s: GameStage, layout: Layout) {
  const box = s.box.bind(s), round = s.ball.bind(s), drum = s.drum.bind(s);
  const lib = layout.library;
  const evening = !lib && session.clock >= 18*60;
  if (evening) {
    for (const lamp of s.scene.children) {
      if (lamp instanceof T.DirectionalLight) lamp.intensity = .55;
      if (lamp instanceof T.HemisphereLight) lamp.color.setHex(0xbcb2da);
    }
    const glow = new T.PointLight(0xffba70, 17, 8);
    glow.position.set(-.7, 2.75, 2.4);
    s.scene.add(glow);
  }
  const wall = lib ? 0xc39875 : 0xf4d7ac;
  const height = lib ? 3.85 : 3.35;
  s.scene.background = new T.Color(0x493445);
  box(0,-.14,4.7,10.32,.25,9.55,ink);
  box(0,-.04,4.7,10,.075,9.4,lib ? 0xb7a894 : 0x626882);
  box(0,height/2,-.09,10.3,height,.18,wall);
  box(0,.12,.02,10,.24,.12,oak);
  for (const sign of [-1,1]) {
    box(sign*5.06,height/2,4.7,.13,height,9.4,wall).castShadow=false;
    box(sign*4.97,.13,4.7,.08,.26,9.4,oak);
    box(sign*5.07,height,4.7,.2,.1,9.4,oak);
  }
  box(0,height,-.02,10.36,.1,.24,oak);
  function rug(x:number,z:number,w:number,d:number,color:number,trim:number) {
    box(x,.009,z,w,.015,d,trim);
    box(x,.02,z,w-.1,.015,d-.1,color);
    box(x,.029,z,w-.26,.01,d-.26,trim);
    box(x,.036,z,w-.31,.01,d-.31,color);
  }
  function plant(x:number,z:number,y=0) {
    drum(x,y+.18,z,.23,.36,0xbc6449,.8);
    drum(x,y+.34,z,.255,.07,0xe18c55);
    for (let i=-2;i<=2;i++) round(x+i*.095,y+.54,z+(i%2)*.095,.104,.33,.11,i%2?0x41835c:0x76a754).rotation.z=-i*.38;
  }
  function shelf(x:number,z:number,w:number,rows:number) {
    box(x,rows*.54/2,z,w,rows*.54,.42,0x633d36);
    for (let r=0;r<rows;r++) {
      box(x,r*.54+.05,z+.07,w,.09,.59,oak);
      const count=Math.floor(w/.145);
      for(let j=0;j<count-1;j++){
        const h=.27+((j*13+r*7)%5)*.039;
        const cx=x-w/2+.14+j*.145;
        box(cx,r*.54+.1+h/2,z+.17,.132,h,.28,books[(j*7+r*5)%6]).castShadow=false;
        if (j%3===0) box(cx,r*.54+.18,z+.316,.117,.027,.014,0xffdaa1).castShadow=false;
      }
    }
    box(x,rows*.54,z+.055,w+.08,.09,.6,honey);
  }
  // Painted city beyond the mullions. Only the scenery uses this generated texture.
  const sky = document.createElement('canvas');
  sky.width=360; sky.height=140;
  const g=sky.getContext('2d')!;
  const light=g.createLinearGradient(0,0,0,140);
  light.addColorStop(0,evening?'#292744':'#83c8ea'); light.addColorStop(1,evening?'#b06680':'#fff1c4');
  g.fillStyle=light; g.fillRect(0,0,360,140);
  for(let i=0;i<14;i++){
    const x=i*27, y=34+(i*19)%45;
    g.fillStyle=evening?'#433858':['#cc886a','#b56754','#c29a86','#a5746a'][i%4];g.fillRect(x,y,27,140);
    g.fillStyle='#754858';g.fillRect(x-1,y,29,3);
    for(let j=0;j<3;j++)for(let k=y+8;k<131;k+=12){
      g.fillStyle=(j+k)%(evening?2:5)?'#5d6279':'#ffdfa5';g.fillRect(x+3+j*8,k,4,7);
    }
  }
  for(let i=0;i<70;i++){
    g.fillStyle=evening?'#28384a':['#478065','#649556','#94ae59'][i%3];
    g.beginPath();g.arc((i*43)%360,130-(i*11)%32,12+i%8,0,7);g.fill();
  }
  const glass=new T.CanvasTexture(sky);
  glass.colorSpace=T.SRGBColorSpace;glass.magFilter=T.NearestFilter;
  const pane=new T.MeshBasicMaterial({map:glass});
  function windows(x:number,y:number,z:number,w:number,h:number,n:number,side=false) {
    const group=new T.Group();
    const view=new T.Mesh(new T.PlaneGeometry(w,h),pane);
    group.add(view);
    function bar(a:number,b:number,c:number,width:number,ht:number,depth:number,color=ink) {
      const mesh=box(0,0,0,width,ht,depth,color);
      group.add(mesh);mesh.position.set(a,b,c);
    }
    for(let i=0;i<=n;i++) bar(-w/2+i*w/n,0,.05,.1,h+.1,.12);
    for(const level of [-.5,.13,.5])bar(0,h*level,.045,w,.075,.1);
    bar(0,-h/2,.08,w+.18,.1,.24,lib?ink:oak);
    group.position.set(x,y,z);
    if(side)group.rotation.y=-Math.PI/2;
    s.scene.add(group);
  }
  if (lib) {
    windows(2.43,2,.03,4.75,3.35,4);
    windows(4.96,2,4.72,9.23,3.35,7,true);
    shelf(-3.7,.26,2.34,6); shelf(-1.29,.26,2.34,6);
    for(let i=0;i<7;i++)box(-4.83,1.68,1.05+i*1.25,.23,3.36,.09,0x70473b);
    for(const z of [2.9,6.65])rug(2.34,z-.1,4.54,3.62,0x828990,0xafa997);
    rug(-2.39,2.9,4.51,3.62,0x828990,0xafa997);
    rug(-3.04,6.2,3.25,3.13,0x975348,0xf2b27b);
    for(const x of [-3.82,-2.33]) {
      box(x,.29,5.68,1.22,.55,1.12,0x48716d);
      box(x,.72,5.14,1.24,1.04,.26,0x375659);
      for(const side of [-1,1])box(x+side*.55,.52,5.68,.19,.72,1.05,0x416763);
      box(x,.6,5.72,.91,.19,.86,0x66968b);
    }
    drum(-3.06,.44,6.98,.7,.12,honey);
    drum(-3.06,.21,6.98,.13,.46,ink);
    box(-3,.54,7,.53,.06,.36,0x793954).rotation.y=.25;
    plant(-4.28,7.3);
  } else {
    windows(0,2.04,.04,2.98,2.04,2);
    for(let i=0;i<7;i++)box(0,2.99-i*.065,.16,2.98,.032,.1,0xe7cfab);
    box(0,.44,.21,2.7,.78,.36,0xf7e7c6);
    for(let i=0;i<21;i++)box(-1.16+i*.116,.72,.405,.057,.1,.02,0x816c62);
    for(const side of [-1,1]) {
      const x=side*3.52, quilt=side<0?0x8c76ab:0x478d96;
      box(x,.37,2.05,1.82,.2,3.45,oak);
      for (const dx of [-.83,.83])for(const z of [.4,3.7]) box(x+dx,.42,z,.13,.84,.14,oak);
      box(x,.64,.43,1.76,1.22,.15,oak);
      box(x,.65,2.07,1.67,.38,3.12,0xffefd4);
      box(x,.82,2.49,1.69,.24,2.36,quilt);
      for(let j=0;j<5;j++)box(x,.948,1.58+j*.44,1.69,.025,.055,side<0?0xd3aed9:0x8dc7c3);
      round(x,.93,.99,.71,.19,.35,0xfff0cc);
      box(x,.99,1.48,1.72,.14,.33,side<0?0xd2a7d6:0x90c7c6);
      box(side*4.59,1.11,5.9,.74,2.22,2.24,oak);
      for(const z of [5.36,6.44]){
        box(side*4.19,1.15,z,.055,2.04,1.03,honey);
        box(side*4.135,1.1,z+(z<6?.35:-.35),.08,.23,.08,ink);
      }
      box(side*3.51,2.29,.025,2.26,1.11,.08,0x844d42);
      box(side*3.51,2.29,.074,2.13,1,.04,0xd5975f);
      for(let j=0;j<5;j++){
        const px=side*3.51-.8+j*.39, y=2.18+.23*(j%2);
        box(px,y,.116,.35,.46,.03,0xffedce).rotation.z=(j-2)*.055;
        box(px,y+.04,.14,.27,.28,.02,books[j]);
        round(px,y+.22,.16,.034,.034,.028,0xbf4749);
      }
    }
    rug(0,4.53,3.71,1.76,0xbf7468,0xffcf92);
    for(let j=-3;j<=3;j++)box(j*.45,.05,4.53,.25,.018,.25,0xffd89a).rotation.y=Math.PI/4;
    for(let i=-11;i<=11;i++){
      const x=i*.42,y=3.23-.28*Math.abs(Math.sin(i*.29));
      box(x,y,.25,.43,.024,.026,ink).rotation.z=-.08*Math.sign(i)*Math.cos(i*.29)*2;
      const bulb=round(x,y-.085,.25,.052,.078,.052,0xffe28a);
      bulb.material.emissive.setHex(0xffdc74);
    }
  }
  for (const [i,spot] of layout.spots.entries()) {
    const {x,z}=spot;
    box(x,.79,z,3.46,.15,.98,oak);
    box(x,.88,z,3.49,.07,1.02,honey);
    for(const sign of [-1,1])for(const dz of [-.37,.37])box(x+sign*1.58,.4,z+dz,.105,.8,.105,lib?ink:oak);
    for(const offset of [-1.05,0,1.05]){
      const a=x+offset;
      box(a,.51,z-.72,.73,.12,.68,lib?0x43424b:0x73485a);
      box(a,.89,z-1,.74,.76,.11,lib?0x494651:oak);
      for(const dx of [-.28,.28])box(a+dx,.26,z-.65,.062,.52,.32,ink);
      box(a,.94,z,.53,.034,.38,0xfff8d8).rotation.y=offset*.13;
      box(a,.96,z,.02,.02,.35,0xbc9886);
      box(a+.27,.96,z,.034,.035,.33,0x6d5084).rotation.y=-.2;
    }
    if (i===0) {
      box(x+1.05,.975,z,.65,.04,.42,0x545269);
      box(x+1.05,1.18,z+.2,.65,.43,.035,0x444055).rotation.x=.13;
      box(x+1.05,1.18,z+.23,.08,.08,.025,0xcdc5cc);
    }
    if(i===1) {
      // Keep the left notebook and its owner's forearms clear.
      const corner=x-1.53;
      drum(corner,1.03,z+.27,.128,.22,0xbc6449,.8);
      for (let j=-1;j<=1;j++) round(corner+j*.065,1.22,z+.27,.056,.148,.066,j?0x41835c:0x76a754).rotation.z=-j*.48;
    }
    else {
      drum(x+1.52,.95,z,.14,.06,ink);drum(x+1.52,1.19,z,.025,.51,ink);
      drum(x+1.52,1.5,z,.23,.24,lib?0x357263:0xf4af54,.58);
    }
  }
  box(0,.022,8.69,1.98,.04,.94,lib?0x4a3947:0x856347);
  for(let j=-3;j<=3;j++)box(j*.22,.048,8.69,.035,.015,.76,0xd2aa81);
}
