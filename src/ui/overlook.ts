import { localize } from './language';
import { SPEAKERS } from '../content/speakers';
import { speechCard } from './speech';
import { brooklynThoughts } from '../content/transitions';
import { save, persist } from '../game/state';
import { el } from './dom';

export async function walkToBridge(card: HTMLElement, camera: (photo?: string) => void, back: () => void) {
  const still = save.settings.reduceFlashing || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canvas = el('canvas', { className:'river-walk', attrs:{'aria-label':'DUMBO waterfront · drag to look around'} });
  const skip = el('button', {text:'Skip'});
  const exit = el('button', {text:'Return to W 4 St'});
  const caption = el('span', {text:'Brooklyn · DUMBO'});
  const action = el('button', {className:'bk-action', text:'Walk to the river'});
  const thought = el('span', { attrs: { 'aria-live': 'polite' } });
  const reflection = speechCard(SPEAKERS.you, thought);
  reflection.classList.add('bk-thought');
  const controls = el('div', {className:'bk-controls'}, [reflection, action]);
  const shell = card.parentElement!;
  shell.classList.add('bk-arrival');
  card.replaceChildren(canvas, el('div',{className:'bk-info'},[caption,skip,exit]),controls);
  const controller = new AbortController();
  const signal = controller.signal;
  let world: ReturnType<typeof import('../world/three/overlook').overlook> | undefined;
  let frame=0;
  const leave = (next: () => void) => {
    if (signal.aborted) return;
    controller.abort();
    cancelAnimationFrame(frame);
    world?.dispose();
    shell.classList.remove('bk-arrival');
    next();
  };
  exit.onclick = () => leave(back);
  const firstVisit = !save.flags.arrivedBrooklyn;
  const first = firstVisit && !still;
  let z = first ? 18 : -1, x = 0, yaw = 0, tilt = 0, walking = false;
  let waiting = first;
  if (first) {
    thought.textContent = brooklynThoughts.stairs;
    canvas.classList.add('at-stairs');
    action.focus({ preventScroll: true });
  }
  const startWalk = () => {
    if (waiting) {
      waiting = false;
      canvas.classList.replace('at-stairs', 'emerge');
    }
    thought.textContent = '';
    walking = true;
  };
  const pauseWalk = () => {
    walking = false;
    controls.hidden = false;
  };
  const atRiver = () => {
    if (!save.flags.arrivedBrooklyn) {
      save.flags.arrivedBrooklyn = true;
      persist();
    }
    waiting = false;
    canvas.classList.remove('at-stairs', 'emerge');
    if (firstVisit) thought.textContent = brooklynThoughts.river;
    skip.hidden = true;
    action.textContent = 'Raise camera';
    caption.textContent = 'DUMBO · Drag to look';
  };
  const land = () => { canvas.classList.remove('emerge'); z=-1; walking=false; controls.hidden=false; atRiver(); };
  skip.onclick = land;
  action.onclick = () => {
    if (z > 0) return startWalk();
    let photo: string | undefined;
    try {
      // Skip and a final drag can both arrive before the next animation frame.
      photo = world?.photograph(z, x, yaw, tilt);
    } catch {
      // The viewfinder also works with the bundled render of this overlook.
    }
    leave(() => camera(photo));
  };
  canvas.addEventListener('webglcontextlost', () => { atRiver(); leave(camera); }, {signal});
  const keys = new Set<string>();
  window.addEventListener('keydown', e => {
    const key=e.key.toLowerCase();
    if (key==='escape') { e.stopImmediatePropagation(); land(); return; }
    if (!['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(key)) return;
    e.preventDefault();
    if (waiting) startWalk();
    keys.add(key);
    pauseWalk();
  },{signal,capture:true});
  window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()),{signal});
  window.addEventListener('blur',()=>keys.clear(),{signal});
  const clamp=(v:number,limit:number)=>Math.max(-limit,Math.min(limit,v));
  canvas.onpointerdown = e => {
    canvas.setPointerCapture(e.pointerId);
    let sx=e.clientX, sy=e.clientY, distance=0;
    canvas.onpointerup = () => {
      if (distance < 6 && z > 0) {
        if (walking) pauseWalk();
        else startWalk();
      }
    };
    canvas.onpointermove = p => {
      if (!canvas.hasPointerCapture(p.pointerId)) return;
      distance += Math.hypot(p.clientX - sx, p.clientY - sy);
      yaw=clamp(yaw+(p.clientX-sx)*.004,1.1);
      tilt=clamp(tilt+(p.clientY-sy)*.003,.45);
      sx=p.clientX; sy=p.clientY;
    };
  };
  try {
    const {overlook}=await import('../world/three/overlook');
    if(signal.aborted) return;
    world=overlook(canvas);
    let last=performance.now();
    let lastPose = '';
    const held = (a:string,b:string) => Number(keys.has(a) || keys.has(b));
    const draw=(now:number)=>{
      if(signal.aborted || !world) return;
      const dt=Math.min(.1,(now-last)/1000);
      last=now;
      const forward=held('w','arrowup')-held('s','arrowdown');
      const across=held('d','arrowright')-held('a','arrowleft');
      z=Math.max(-1.75,Math.min(18,z-dt*(walking?1.65:forward*3)));
      x=clamp(x+dt*across*3,z>8?1.38:2.95);
      if(z<=0) {
        if(walking && z<=-1) walking=false;
        if(!skip.hidden) atRiver();
      } else {
        if (skip.hidden) {
          caption.textContent = 'Brooklyn · DUMBO';
          thought.textContent = '';
        }
        skip.hidden=false;
        if(action.textContent!==localize('Walk to the river')) action.textContent='Walk to the river';
      }
      const hide = walking && z > 0;
      if (controls.hidden !== hide) controls.hidden = hide;
      const pose = [z, x, yaw, tilt, canvas.clientWidth, canvas.clientHeight].join(',');
      if (pose !== lastPose) {
        world.draw(z,x,yaw,tilt);
        lastPose = pose;
      }
      frame=requestAnimationFrame(draw);
    };
    draw(last);
  } catch {
    atRiver();
    leave(camera);
  }
}
