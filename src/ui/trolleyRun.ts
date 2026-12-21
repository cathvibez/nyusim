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
  let leg=0,progress=0,last=0,frame=0,aim=50,running=false,elapsed=0;
  let brakeHeld=false, brakeLatched=false;
  const braking=()=>brakeHeld || brakeLatched;
  const held=new Map<string|number,number>();
  let direction=0;
  let drag:number|undefined;
  const lane=(x:number)=>Math.max(10,Math.min(90,x));
  function showBrake() {
    brake.textContent=braking()?'Release':'Brake';
    brake.setAttribute('aria-pressed',String(braking()));
  }
  function clearSteering() {
    held.clear();
    direction=0;
    left.classList.remove('active');
    right.classList.remove('active');
  }
  function pause() {
    running=false;
    cancelAnimationFrame(frame);
    clearSteering();
    brakeHeld=brakeLatched=false;
    showBrake();
    drag=undefined;
    wheels.velocity=0;
    aim=wheels.x;
  }
  function stop() {
    pause();
    events.abort();
  }
  redo.addEventListener('click',()=>{stop();repack();},options);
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
    floor.style.setProperty('--aim',(direction ? lane(wheels.x+direction*7) : aim)+'%');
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
    pause();
    chime(170);
    if(loose!==undefined) {
      const item=rack.querySelector<HTMLElement>('[data-bag="'+loose+'"]')!;
      item.classList.add('fallen');
      cart.disabled=true;controls.inert=true;
      tip.textContent=luggage[loose].name+(seam?' slipped at the seam. Brake next time!':' slipped off!');
      state.stack=without(state.stack,loose);
      events.abort();window.setTimeout(repack,reduced?500:950);
      return;
    }
    tip.textContent='Bumped the barrier. Tap the gap to try again.';
    progress=.15;draw();
  }
  function tick(now:number) {
    if(!running)return;
    const dt=Math.max(0,Math.min(.05,(now-last)/1000));last=now;
    elapsed+=dt;
    const steer=direction || Math.max(-1,Math.min(1,(aim-wheels.x)/8));
    rollCart(wheels,load,steer,braking(),dt);
    // A tap nudges the trolley. Beyond that distance, release holds the lane
    // reached by the wheels instead of continuing toward a distant target.
    if(direction*(wheels.x-aim)>0) aim=wheels.x;
    progress+=dt*(braking() ? .47 : 1)/(3.2+leg*.12);
    draw();
    if(progress>=1) {
      const blocked=Math.abs(wheels.x-center())>current().room;
      const seam=leg===2&&!blocked;
      const loose=dislodged(load,wheels.tilt,seam,braking());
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
    tip.textContent=leg===2?'Brake for the seam.':'Steer through the gap.';
    running=true;last=performance.now();frame=requestAnimationFrame(tick);
  }
  function steer(source:string|number, value:number) {
    if(value) held.set(source,value);
    else if(!held.delete(source)) return;
    // The newest press wins, even when the opposite key has yet to lift.
    const next=Array.from(held.values()).at(-1) ?? 0;
    if(next===direction) return;
    direction=next;
    left.classList.toggle('active',direction<0);
    right.classList.toggle('active',direction>0);
    if(direction) {
      drag=undefined;
      aim=lane(wheels.x+value*7);
      start();
    }
  }
  function holdButton(button:HTMLButtonElement, value:number) {
    button.addEventListener('pointerdown',e=>{
      if(e.button!==0) return;
      button.setPointerCapture(e.pointerId);
      steer(e.pointerId,value);
    },options);
    const release=(e:PointerEvent)=>steer(e.pointerId,0);
    button.addEventListener('pointerup',release,options);
    button.addEventListener('pointercancel',release,options);
    button.addEventListener('lostpointercapture',release,options);
    button.addEventListener('click',e=>{
      // Keyboard and assistive activation have no matching pointer events.
      if(e.detail!==0) return;
      steer('tap',value);
      steer('tap',0);
    },options);
  }
  function target(e:PointerEvent) {
    const r=floor.getBoundingClientRect();
    aim=lane(100*(e.clientX-r.left)/r.width);
    start();
  }
  floor.addEventListener('pointerdown',e=>{
    if(!e.isPrimary || e.button!==0)return;
    clearSteering();
    drag=e.pointerId;
    floor.setPointerCapture(e.pointerId);
    target(e);
  },options);
  floor.addEventListener('pointermove',e=>{
    if(e.pointerId===drag && floor.hasPointerCapture(e.pointerId)) target(e);
  },options);
  cart.addEventListener('click',start,options);
  holdButton(left,-1);
  holdButton(right,1);
  showBrake();
  brake.addEventListener('click',()=>{
    brakeLatched=!brakeLatched;
    showBrake();
  },options);
  window.addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight','ArrowDown','ArrowUp'].includes(e.key) || e.altKey || e.metaKey || e.ctrlKey)return;
    e.preventDefault();
    if(e.repeat)return;
    if(e.key==='ArrowLeft')steer(e.key,-1);
    if(e.key==='ArrowRight')steer(e.key,1);
    if(e.key==='ArrowDown'){brakeHeld=true;showBrake();}
    if(e.key==='ArrowUp')start();
  },options);
  window.addEventListener('keyup',e=>{
    if(e.key==='ArrowDown'){brakeHeld=false;showBrake();}
    else steer(e.key,0);
  },options);
  function suspend() {
    if(running) tip.textContent='Tap the floor to continue.';
    pause();
    draw();
  }
  window.addEventListener('blur',suspend,options);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden) suspend();
  },options);
  showLeg();
  tip.textContent='Tap the gap or drag the trolley.';
  cart.focus({preventScroll:true});
}
