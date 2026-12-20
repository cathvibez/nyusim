import { passages } from '../content/jfk';
import { columns, dislodged, handling, luggage, purse, rollCart, rows, size, without } from '../game/trolley';
import { luggageArt } from '../flight/luggage';
import { el } from './dom';
import type { AirportProgress } from './trolley';
import './trolleyRun.css';

export function trolleyRun(stage:HTMLElement,state:AirportProgress,done:()=>void,repack:()=>void,chime:(hz:number)=>void) {
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const load=handling(state.stack,state.hooked,state.strap);
  const wheels={x:50,velocity:0,tilt:0};
  const events=new AbortController(), options={signal:events.signal};
  const hall=el('div',{className:'push-hall'});
  const floor=el('div',{className:'push-floor'});
  const sign=el('strong',{className:'push-sign'});
  const progressBar=el('progress',{attrs:{max:'1','aria-label':'Passenger pickup'}});
  const gap=el('div',{className:'passage'},[el('i'),el('span',{text:'↑'}),el('i')]);
  const cart=el('button',{className:'loaded-cart',attrs:{'aria-label':'Push trolley through the doors'}});
  const rack=el('div',{className:'push-rack'});
  const tip=el('div',{className:'push-tip',attrs:{role:'status'}});
  const controls=el('div',{className:'push-controls'});
  const control=(label:string,text:string)=>{
    const b=el('button',{text,attrs:{'aria-label':label}});controls.append(b);return b;
  };
  const left=control('Steer left','◀'),brake=control('Brake','Brake'),right=control('Steer right','▶');
  const redo=control('Repack','Repack');
  cart.append(rack);
  const sides=el('div',{className:'push-sides'});
  floor.append(sides,gap,cart);
  hall.append(floor,sign,tip,controls);stage.append(hall);
  for(const p of state.stack) {
    const item=el('div',{className:p.id===state.strap?'strapped':''},[luggageArt(p.id,p.turned)]);
    const {w,h}=size(p.id,p.turned);
    Object.assign(item.style,{left:p.x/columns*100+'%',bottom:p.y/rows*100+'%',width:w/columns*100+'%',height:h/rows*100+'%'});
    item.dataset.bag=String(p.id);rack.append(item);
  }
  if(state.hooked)rack.append(el('div',{className:'hanging'},[luggageArt(purse)]));
  let leg=0,progress=0,last=0,frame=0,aim=50,running=false,braking=false,elapsed=0;
  const stop=()=>{cancelAnimationFrame(frame);events.abort();};
  redo.onclick=()=>{stop();repack();};
  const current=()=>passages[leg];
  const center=()=>current().center+(leg===1&&!reduced?Math.sin(elapsed*1.7)*7:0);
  function draw() {
    progressBar.value=progress;
    cart.style.left=wheels.x+'%';
    rack.style.transform='rotate('+(reduced?0:wheels.tilt)+'deg)';
    gap.style.left=center()+'%';
    gap.style.width=(current().room*2+18)+'%';
    gap.style.top=(reduced?25:12+progress*67)+'%';
    sides.style.transform='translateY('+(reduced?0:progress*50)+'%)';
    floor.style.backgroundPositionY=(reduced?0:progress*240)+'px';
    floor.style.setProperty('--aim',aim+'%');
    gap.classList.toggle('aligned',Math.abs(wheels.x-center())<=current().room);

  }
  function showLeg() {
    sign.replaceChildren(el('span',{text:(leg+1)+' / '+passages.length}),el('b',{text:current().label}),progressBar);
    gap.dataset.leg=String(leg);
    gap.querySelector('img')?.remove();
    sides.replaceChildren();
    for(const name of ['npc_local','prop_trash_can','npc_tourist_mom','npc_driver']) {
      sides.append(el('img',{attrs:{src:'./sprites/'+name+'.png',alt:''}}));
    }
    if(leg===1)gap.append(el('img',{attrs:{src:'./sprites/npc_tourist_dad.png',alt:''}}));
    progress=0;draw();
  }
  function stopAtGate(seam:boolean,loose:number|undefined) {
    running=false;wheels.velocity=0;progress=0;aim=wheels.x;
    chime(170);
    if(loose!==undefined) {
      const item=rack.querySelector<HTMLElement>('[data-bag="'+loose+'"]')!;
      item.classList.add('fallen');
      cart.disabled=true;controls.inert=true;
      tip.textContent=luggage[loose].name+(seam?' slipped at the seam. Brake next time!':' slipped off!');
      state.stack=without(state.stack,loose);
      stop();window.setTimeout(repack,reduced?500:950);
      return;
    }
    tip.textContent='Bumped the barrier. Tap the gap to try again.';
    progress=.15;draw();
  }
  function tick(now:number) {
    if(!running)return;
    const dt=Math.min(.05,(now-last)/1000);last=now;
    elapsed+=dt;
    const steer=Math.max(-1,Math.min(1,(aim-wheels.x)/(braking?9:18)));
    rollCart(wheels,load,steer,braking,dt);
    progress+=dt*(braking ? .47 : 1)/(3.2+leg*.12);
    draw();
    if(progress>=1) {
      const blocked=Math.abs(wheels.x-center())>current().room;
      const seam=leg===2&&!blocked;
      const loose=dislodged(load,wheels.tilt,seam,braking);
      if(blocked || (seam && loose!==undefined)){stopAtGate(seam,loose);return;}
      chime(530+leg*90);
      if(++leg===passages.length){stop();done();return;}
      showLeg();
      tip.textContent=leg===2?'Brake for the seam.':'Follow the opening.';
    }
    frame=requestAnimationFrame(tick);
  }
  function start() {
    if(cart.disabled||running)return;
    tip.textContent='Steer through the gap.';
    running=true;last=performance.now();frame=requestAnimationFrame(tick);
  }
  function point(x:number) {
    aim=Math.max(10,Math.min(90,x));start();
  }
  function target(e:PointerEvent) {
    const r=floor.getBoundingClientRect();point(100*(e.clientX-r.left)/r.width);
  }
  floor.onpointerdown=e=>{
    if(!e.isPrimary || e.button!==0)return;
    floor.setPointerCapture(e.pointerId);target(e);
  };
  floor.onpointermove=e=>{if(floor.hasPointerCapture(e.pointerId))target(e);};
  cart.onclick=start;
  left.onclick=()=>point(aim-13);right.onclick=()=>point(aim+13);
  brake.setAttribute('aria-pressed','false');
  brake.onclick=()=>{
    braking=!braking;
    brake.textContent=braking?'Release':'Brake';
    brake.setAttribute('aria-pressed',String(braking));
  };
  window.addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight','ArrowDown','ArrowUp'].includes(e.key))return;
    e.preventDefault();
    if(e.repeat)return;
    if(e.key==='ArrowLeft')left.click();
    if(e.key==='ArrowRight')right.click();
    if(e.key==='ArrowDown')brake.click();
    if(e.key==='ArrowUp')start();
  },options);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&running){running=false;cancelAnimationFrame(frame);tip.textContent='Tap the floor to continue.';}
  },options);
  showLeg();
  tip.textContent='Tap the gap or drag the trolley.';
  cart.focus({preventScroll:true});
}
