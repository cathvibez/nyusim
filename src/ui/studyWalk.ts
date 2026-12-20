import { homeSpots, type HomeSpot } from '../game/dorm';
import { outfits, roommate } from '../content/dorm';
import { save } from '../game/state';
import { dressed } from '../world/outfit';
import { enrolledCourses } from '../game/schedule';
import { studentHair, studentLook } from './studentHair';
import { approach, chair, distance, entrance, studyLayout, type Point, type Spot } from '../game/studyRoom';
import { el } from './dom';

interface Student extends Point {
  shirt: string;
  skin: string;
  frame: HTMLCanvasElement;
  sprite: string;
  path: Point[];
  direction: number;
  step: number;
  seated: boolean;
  bed?: 'sleep' | 'sit';
  delay: number;
  destination?: Point;
}

function student(sprite:string, delay=0):Student {
  const frame=document.createElement('canvas');
  frame.width=frame.height=128;
  const {shirt,skin} = sprite==='player_walk_2x' ? { shirt:outfits[save.outfit].top, skin:'#edac81' } : studentLook(sprite);
  return { ...entrance, shirt, skin, frame, sprite, delay, path:[], direction:3, step:0, seated:false };
}

function drawStudent(person:Student, images:Map<string,HTMLImageElement | HTMLCanvasElement>) {
  const g=person.frame.getContext('2d')!;
  g.clearRect(0,0,128,128);
  g.imageSmoothingEnabled=false;
  const img=images.get(person.sprite);
  const moving=person.path.length>0 || (person.sprite==='player_walk_2x' && person.step>0 && !person.seated);
  const phase=moving?Math.floor(person.step*5)%8:0;
  if (person.sprite==='player_walk_2x' && img) {
    if (person.bed === 'sleep') {
      g.drawImage(img,0,0,128,61,0,65,128,61);
      return;
    }
    if (person.seated) {
      // Only the upper body belongs on the sprite. The chair supports the
      // hips and the forearms reach forward in the room.
      g.drawImage(img,0,0,128,72,0,56,128,72);
      return;
    }
    g.drawImage(img,phase*128,person.direction*128,128,128,0,0,128,128);
    return;
  }
  // The classroom portraits supply the face and shirt. Articulate the
  // trousers and shoes below them, and show hair from behind on the way in.
  const ink='#302537';
  const { hair, shirt, light, long } = studentLook(person.sprite);
  function rect(x:number,y:number,w:number,h:number,c:string){g.fillStyle=c;g.fillRect(x,y,w,h);}
  const sitting = person.seated || person.bed==='sit';
  const stride=Math.round(Math.sin(phase*Math.PI/4)*8);
  const side=person.direction===1||person.direction===2;
  const rear=person.direction===3 && !person.seated;
  const rise=Math.floor(Math.abs(stride)/3);
  if(!sitting) for(const sign of [-1,1]) {
    const dx=side?sign*stride:0, lift=Math.max(0,sign*stride);
    rect(57+sign*9+dx,76,14,42-lift,ink);
    rect(59+sign*9+dx,78,10,37-lift,'#434867');
    rect(55+sign*9+dx,114-lift,18,9,ink);
    rect(57+sign*9+dx,116-lift,14,5,'#f8e1c2');
  }
  g.save();g.translate(0,sitting?48:-rise);
  rect(47,42,34,38,ink);rect(49,44,30,34,shirt);
  rect(49,69,30,7,'#2e2a3a40');
  rect(50,49,3,17,'#fff5ce45');
  if(rear || !img) {
    for(let y=0;y<44;y++){
      const r=Math.round(25*Math.sqrt(1-((y-22)/23)**2));
      rect(64-r,9+y,r*2,1,ink);
      rect(66-r,11+y,r*2-4,1,hair);
    }
    rect(44,25,40,long?44:23,hair);
    for(let j=-2;j<=2;j++)rect(62+8*j,37+Math.abs(j)*2,5,long?27:12,hair);
    rect(49,19,24,4,light);
    g.save();
    g.translate(64,9);
    g.scale(1.72,1.72);
    studentHair(g,person.sprite);
    g.restore();
    for(const sign of [-1,1])rect(60+sign*23,54+sign*stride,9,24,shirt);
  } else {
    // Portraits include props and shoulders. Fit the face to the same
    // head height as the walk sheet and keep the scarf around Noor's neck.
    const scarf=person.sprite==='portrait_grad';
    const curls=person.sprite==='portrait_maya';
    const h=scarf?49:curls?46:43, w=curls?52:scarf?44:43;
    if(person.direction===1){g.translate(128,0);g.scale(-1,1);}
    if(!sitting) for(const side of [-1,1]) {
      rect(59+side*19,49+side*stride,11,25,ink);
      rect(61+side*19,50+side*stride,7,21,shirt);
      rect(61+side*19,71+side*stride,7,6,person.skin);
    }
    const left=scarf?.13:0;
    g.drawImage(img,img.width*left,0,img.width*(1-left),img.height*(scarf || curls ? .805 : .75),64-w/2,8,w,h);
  }
  g.restore();
}

// Low graphics mode shares the floor plan, routes and seat positions.
function flatRoom(host:HTMLElement, layout:ReturnType<typeof studyLayout>) {
  const canvas=el('canvas',{className:'study-canvas'});
  canvas.width=720;canvas.height=600;host.prepend(canvas);
  const g=canvas.getContext('2d')!;
  const project=(p:Point)=>[.5+p.x/11,.13+p.z/11.4];
  return { project, ground:(x:number,y:number)=>({x:(x-.5)*11,z:(y-.13)*11.4}),
    draw(people:Student[]) {
      g.fillStyle='#653f43';g.fillRect(0,0,720,600);
      g.fillStyle=layout.library?'#b7a894':'#686e8f';g.fillRect(30,65,660,505);
      g.fillStyle='#a1d6de';g.fillRect(210,6,300,58);
      for(const b of layout.fixtures){
        const [x,y]=project(b);
        g.fillStyle=layout.library?'#74523f':'#b998b2';
        g.fillRect(720*x-32*b.w,600*y-26*b.d,b.w*64,b.d*52);
      }
      for(const desk of layout.spots) for(const side of [-1,0,1]){
        const [x,y]=project(chair(desk,side));
        g.fillStyle='#473448';g.fillRect(x*720-25,y*600-43,50,50);
        g.fillStyle=layout.library?'#456476':'#996047';
        g.fillRect(x*720-22,y*600-40,44,40);
      }
      for(const p of people){
        const [x,y]=project(p);
        if (p.bed==='sit') {
          for(const dx of [-12,12]) {
            g.fillStyle='#40394f';g.fillRect(x*720+dx-8,y*600-34,16,43);
            g.fillStyle='#fff1de';g.fillRect(x*720+dx-8,y*600+7,16,9);
          }
        }
        g.drawImage(p.frame,x*720-61,y*600-(p.bed?156:p.seated?113:119),122,122);
      }
      for(const s of layout.spots){
        const [x,y]=project(s);
        g.fillStyle='#613f37';g.fillRect(x*720-113,y*600-46,226,74);
        g.fillStyle='#edb775';g.fillRect(x*720-110,y*600-43,220,59);
        for(const offset of [-68,0,68]){g.fillStyle='#fff2dc';g.fillRect(x*720+offset-17,y*600-29,34,24);}
      }
      // Forearms cross the near edge of the writing surface.
      for (const p of people) {
        if (!p.seated && p.bed!=='sit') continue;
        const [x,y]=project(p);
        const lap=p.bed==='sit';
        for (const side of [-1,1]) {
          const elbow=x*720+side*17, top=y*600-(lap?53:23);
          g.fillStyle=p.shirt;
          g.fillRect(elbow-5,top,10,lap?20:32);
          g.fillStyle=p.skin;
          g.fillRect(elbow-5,top+(lap?18:30),10,8);
        }
      }
    },dispose:()=>canvas.remove() };
}

export function studyWalk(host:HTMLElement, library:boolean, seated:(spot:Spot)=>void, interact:(spot:HomeSpot)=>void) {
  const layout=studyLayout(library);
  const player=student('player_walk_2x');
  const people=[player];
  const desks = () => library || enrolledCourses().length ? layout.spots : [];
  let inBed = false;
  const home = library ? [] : homeSpots;
  const noor = student(roommate.sprite);
  Object.assign(noor, { x:3.48, z:3.35, direction:0, bed:'sit' });
  const art = new Map<string,HTMLImageElement | HTMLCanvasElement>();
  const images=new Map<string,HTMLImageElement>();
  const markers=el('div',{className:'study-markers'});
  host.append(markers);
  let view:ReturnType<typeof flatRoom>|ReturnType<typeof import('../world/three/ThreeStudy').threeStudy>|undefined;
  let active: Spot|HomeSpot|undefined;
  let next: (()=>void)|undefined;
  let raf=0, last=0, disposed=false;
  const keys=new Set<string>();
  const abort=new AbortController();
  host.setAttribute('role','group');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  function load(sprite:string) {
    if(images.has(sprite))return;
    const img=new Image();
    img.src='sprites/'+sprite+'.png';
    return img.decode().then(()=>{if(!disposed){images.set(sprite,img);art.set(sprite,sprite===player.sprite?dressed(img):img);paint();}}).catch(()=>{});
  }
  function paint(){
    const visible=people.filter(p=>p.delay<=0);
    if (!library && !people.some(p=>p.sprite===roommate.sprite)) visible.push(noor);
    host.setAttribute('aria-label', visible.filter(p=>p.seated).length + ' seated · ' + visible.length + ' in the room');
    visible.forEach(p=>drawStudent(p,art));
    view?.draw(visible);
  }
  function move(p:Student,target:Point,amount:number) {
    const d=distance(p,target);
    if(d<.0001)return true;
    const x=target.x-p.x,z=target.z-p.z;
    p.direction=Math.abs(x)>Math.abs(z)?x>0?2:1:z>0?0:3;
    const travel=Math.min(amount,d);
    p.step+=travel;p.x+=x*travel/d;p.z+=z*travel/d;
    return travel>=d;
  }
  function tick(now:number) {
    const dt=Math.max(.001,Math.min(.12,(now-last)/1000));
    last=now;raf=0;
    let moving=false;
    for(const p of people){
      if(p.delay>0){p.delay-=dt; moving=true;continue;}
      if(p===player && keys.size && !active) {
        const held=(a:string,b:string)=>Number(keys.has(a)||keys.has(b));
        const x=held('d','arrowright')-held('a','arrowleft'),z=held('s','arrowdown')-held('w','arrowup');
        const target={x:p.x+x*dt*3.5,z:p.z+z*dt*3.5};
        if(!layout.free(target)){
          if(layout.free({x:target.x,z:p.z}))target.z=p.z;
          else target.x=p.x;
        }
        if(layout.free(target)) move(p,target,dt*3.5);

        moving=true;
      }
      if(p.path.length && move(p,p.path[0],reduced?100:dt*(p===player?4:4.45)))p.path.shift();
      if(!p.path.length && !keys.size)p.step=0;
      if(p.path.length)moving=true;
      else if(p.destination){
        Object.assign(p,p.destination);p.seated=true;p.direction=0;p.destination=undefined;
      }
    }
    paint();
    if(moving) raf=requestAnimationFrame(tick);
    else if(next){ const fn=next;next=undefined;fn(); }
  }
  function schedule(){if(!raf&&!disposed){last=performance.now();raf=requestAnimationFrame(tick);}}
  function settle(p:Student,spot:Spot,side:number){
    p.path=layout.route(p,approach(spot,side));
    p.destination=chair(spot,side);
    p.path.push(p.destination);
  }
  function locationOf(spot:Spot|HomeSpot) {
    if (spot===homeSpots[2]) return people.find(p=>p.sprite===noor.sprite && p.seated) ?? spot;
    return spot;
  }
  function walkTo(spot:Spot|HomeSpot) {
    if (!('target' in spot)) return spot;
    const at = locationOf(spot);
    return at === spot ? spot.target : {x:at.x, z:at.z-.63};
  }
  function choose(spot:Spot|HomeSpot) {
    if(active || !view)return;
    keys.clear();active=spot;markers.replaceChildren();
    if ('target' in spot) {
      if (spot!==homeSpots[2]) people.splice(1);
      player.path=layout.route(player,walkTo(spot));
      next=()=>{
        player.direction=spot===homeSpots[1]?1:locationOf(spot)===spot?3:0;
        paint();
        interact(spot);
      };
      schedule();
      return;
    }
    settle(player,spot,0);
    next=()=>seated(spot);schedule();
  }
  function showSpots(){
    markers.replaceChildren();
    if(!view||active||inBed)return;
    for(const spot of [...desks(),...home]){
      const [x,y]=view.project(locationOf(spot));
      const b=el('button',{text:spot.name,className:'study-spot',onClick:()=>choose(spot)});
      if ('icon' in spot) {
        b.className='home-spot';
        b.ariaLabel=spot.name;
        b.title=spot.name;
        b.textContent=spot.icon;
      }
      b.style.left=x*100+'%';b.style.top=y*100+'%';
      markers.append(b);
    }
  }
  function fallback(){
    if(disposed)return;
    view?.dispose();view=flatRoom(host,layout);
    paint();showSpots();
  }
  void Promise.all([import('../world/three/ThreeStudy'),load(player.sprite),library?undefined:load(noor.sprite)]).then(([module])=>{
    if(disposed)return;
    view=module.threeStudy(host,layout,fallback);
    paint();showSpots();
  }).catch(fallback);
  host.addEventListener('pointerdown',e=>{
    if(inBed || active || !view || (e.target as HTMLElement).closest('button'))return;
    const r=host.getBoundingClientRect();
    const point=view.ground((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height);
    if(!point)return;
    const table=[...home,...desks()].find(s=>{
      const [x,y]=view!.project(locationOf(s));
      return Math.abs(x-(e.clientX-r.left)/r.width)<.13 && Math.abs(y-(e.clientY-r.top)/r.height)<.043;
    });
    if(table)choose(table);
    else{player.path=layout.route(player,point);schedule();}
  },{signal:abort.signal});
  window.addEventListener('keydown',e=>{
    if(inBed||active||disposed||!view||host.closest('[inert]'))return;
    const key=e.key.toLowerCase();
    if(key==='e'){
      const reach=(s:Spot|HomeSpot)=>distance(player,walkTo(s));
      choose([...desks(),...home].sort((a,b)=>reach(a)-reach(b))[0]);
    }else if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(key)){
      player.path=[];keys.add(key);schedule();
    }else return;
    e.preventDefault();e.stopImmediatePropagation();
  },{capture:true,signal:abort.signal});
  window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()),{signal:abort.signal});
  window.addEventListener('blur',()=>keys.clear(),{signal:abort.signal});
  return {
    showOutfit(style:number, preview?:HTMLCanvasElement) {
      const original=images.get(player.sprite);
      if(!original)return;
      const sheet=dressed(original,style);
      if(preview) {
        const g=preview.getContext('2d')!;
        g.drawImage(sheet,0,0,128,128,0,0,128,128);
      } else {
        player.shirt=outfits[style].top;
        art.set(player.sprite,sheet);
        player.direction=0;
        paint();
      }
    },
    pause() {
      keys.clear();
      cancelAnimationFrame(raf);
      raf=0;
    },
    resume() {
      showSpots();
      schedule();
    },
    getUp(walk = false){
      inBed=false;
      const rug = {x:0,z:5.64};
      Object.assign(player,walk ? homeSpots[0].target : rug,{bed:undefined,direction:0});
      if (walk) {
        player.path=layout.route(player,rug);
        schedule();
      }
      paint();
      showSpots();
    },
    sleep(){
      inBed=true;
      markers.replaceChildren();
      Object.assign(player,{x:-3.52,z:1.25,bed:'sleep',direction:0});
      paint();
    },
    cancelGather(){next=undefined;},
    alone(){people.splice(1);paint();},
    gather(sprites:string[],ready:()=>void){
      if(!active || 'target' in active)return;
      const desk=active;
      const waiting=people.splice(1);
      sprites.forEach((sprite,i)=>{
        void load(sprite);
        const p=waiting.find(old=>old.sprite===sprite) ?? student(sprite,reduced?0:.55*i);
        if (!library && sprite===noor.sprite && !waiting.includes(p)) Object.assign(p,{x:3.48,z:4.22,delay:0});
        const side=i?1:-1;
        if (!p.seated || distance(p,chair(desk,side))>.01) {
          if (p.seated) p.z-=.63;
          p.seated=false;
          settle(p,desk,side);
        }
        people.push(p);
      });
      next=ready;schedule();
    },
    reset(){
      next=undefined;
      if(active && !('target' in active))Object.assign(player,approach(active));
      active=undefined;player.seated=false;player.path=[];player.destination=undefined;
      showSpots();paint();
    },
    dispose(){
      disposed=true;abort.abort();cancelAnimationFrame(raf);view?.dispose();
    },
  };
}
