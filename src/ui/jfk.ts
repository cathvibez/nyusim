import { bags, thoughts } from '../content/jfk';
import { airportArt } from '../flight/concourse';
import { suitcase, terminal, townCar } from '../flight/terminal';
import './jfk.css';
import { openFamilyChat } from './familyChat';

export async function arrive(root: HTMLElement, leave: () => void) {
  const art = await airportArt();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const events = new AbortController();
  const options = { signal: events.signal };
  const keys = new Set<string>();
  const preview = new URLSearchParams(location.search).has('jfk');
  const key = 'nyusim.jfk.v1';
  const collected = new Set<number>();
  let replied = false, resumed = false, resumeClaim = false;
  if (!preview) try {
    const progress = JSON.parse(sessionStorage.getItem(key) || 'null');
    resumed = !!progress;
    resumeClaim = !!progress?.claim;
    replied = !!progress?.replied;
    for (const i of progress?.bags ?? []) if (bags[i]?.ours) collected.add(i);
  } catch { /* Session storage is optional. */ }
  function checkpoint() {
    if (!preview) try {
      sessionStorage.setItem(key, JSON.stringify({ replied, bags: [...collected], claim: phase === 'claim' }));
    } catch { /* Continue without checkpoints. */ }
  }
  root.className = 'jfk';
  root.innerHTML = `
    <canvas class="terminal" aria-label="Landing at JFK"></canvas>
    <div class="airport-sign"><strong>JFK</strong><span>International arrivals</span></div>
    <div class="actions"></div>
    <div class="arrival-note" role="status"><strong></strong><div></div></div>`;
  const canvas = root.querySelector('canvas')!;
  const ctx = canvas.getContext('2d')!;
  const sign = root.querySelector<HTMLElement>('.airport-sign')!;
  const actions = root.querySelector<HTMLElement>('.actions')!;
  const note = root.querySelector<HTMLElement>('.arrival-note')!;
  function message(name = '', text = '') {
    note.hidden = !text;
    note.querySelector('strong')!.textContent = name;
    note.querySelector('div')!.textContent = text;
  }
  function button(host: HTMLElement, text: string, click: () => void, style = '') {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    b.className = style;
    b.onclick = click;
    host.append(b);
    return b;
  }
  let audio: AudioContext | undefined;
  function chime(hz: number) {
    if (muted || !audio || audio.state !== 'running') return;
    const tone = audio.createOscillator(), gain = audio.createGain();
    tone.type = 'sine'; tone.frequency.value = hz;
    tone.connect(gain).connect(audio.destination);
    gain.gain.setValueAtTime(.09, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(.001, audio.currentTime + .5);
    tone.start(); tone.stop(audio.currentTime + .52);
  }
  function enableSound() {
    if (!audio && window.AudioContext) {
      audio = new AudioContext();
      void audio.resume();
    }
  }

  let phase: 'landing' | 'walk' | 'chat' | 'stairs' | 'belts' | 'claim' | 'car' = 'landing';
  let x=108, y=254, row=0, scroll=0, t=0, last=0, frame=0;
  let target: [number,number] | undefined;
  let interact = '';
  let caption = '';
  const sound = button(root,'Sound off',()=>{
    enableSound();
    if (!audio) return;
    if (muted) { muted=false; chime(660); }
    else muted=true;
    sound.textContent=muted?'Sound off':'Sound on';
    sound.setAttribute('aria-pressed',String(!muted));
  },'airport-sound');
  let muted=true;
  sound.setAttribute('aria-pressed','false');
  let interval = 0;
  const clamp = (v:number,min:number,max:number) => Math.max(min,Math.min(max,v));
  function resize() {
    if (phase==='claim' || phase==='car' || phase==='belts') {
      terminal(canvas, phase==='car', phase==='belts' ? Math.max(180,Math.round(360*root.clientWidth/root.clientHeight)) : undefined);
      return;
    }
    const scale=phase==='landing'?2:1;
    canvas.width = clamp(Math.round(360*root.clientWidth/root.clientHeight),180,900)*scale;
    canvas.height = 360*scale;
    ctx.scale(scale,scale);
    if (phase==='landing') ctx.imageSmoothingQuality='high';
    // Smooth cinematic scaling only. The interactive park sprites stay crisp.
    ctx.imageSmoothingEnabled=phase==='landing';
    canvas.style.imageRendering=phase==='landing'?'auto':'pixelated';
  }
  const observer = new ResizeObserver(resize);
  observer.observe(root);
  resize();
  sign.hidden=true;
  message();
  button(actions,'Continue to arrivals',hall,'advance');

  function hall() {
    phase='walk'; sound.hidden=false;
    if (canvas.height!==360) {
      resize();
      art.walk(ctx,reduced?0:t,x,y,row,0,scroll);
    }
    keys.clear();
    actions.replaceChildren();
    sign.hidden=false;
    sign.querySelector('span')!.textContent='International arrivals';
    canvas.setAttribute('aria-label','International arrivals · tap the floor to walk');
    message();
    if (!replied) {
      chime(790);
      button(actions,'一家人 ❤️   ·   Mom  “Have you landed?”',chat,'notification').focus({preventScroll:true});
    } else {
      button(actions,'Baggage claim  ↘',toStairs,'direction');
    }
    checkpoint();
  }
  function chat() {
    phase='chat'; sound.hidden=true; keys.clear(); target=undefined;
    message();
    actions.replaceChildren();
    openFamilyChat(answered => {
      replied = answered;
      hall();
    }, () => chime(622));
  }
  function toStairs() {
    if (!replied) return chat();
    interact='stairs'; target=[700,219];
    message();
  }
  function talk(id:string) {
    interact='';
    if (id==='stairs') {
      if (!replied) return chat();
      phase='stairs'; t=0; actions.replaceChildren(); sign.hidden=true; message();
      return;
    }
    if (id==='staff') message('Airport staff','Down the escalator, then look for carousel 04.');
    else message('Traveler','My first time in New York, too. I’ve already taken fifty pictures.');
  }
  canvas.addEventListener('click',e=>{
    if(phase!=='walk') return;
    const px=e.offsetX*canvas.width/canvas.clientWidth+scroll;
    const py=e.offsetY*360/canvas.clientHeight;
    message();
    if(px>693 && py>92 && py<308) return toStairs();
    interact='';
    if(Math.abs(px-335)<24 && Math.abs(py-218)<39) { interact='traveler'; target=[306,249]; }
    else if(Math.abs(px-660)<24 && Math.abs(py-183)<40) { interact='staff'; target=[633,225]; }
    else target=[clamp(px,35,700),clamp(py,218,322)];
  },options);
  window.addEventListener('keydown',e=>{
    if(phase!=='walk') return;
    const k=e.key.toLowerCase();
    if(['arrowleft','arrowright','arrowdown','arrowup','w','a','s','d'].includes(k)) {
      e.preventDefault(); keys.add(k); target=undefined; interact=''; message();
    } else if (k==='e' && !e.repeat) {
      if(Math.abs(x-335)<48) talk('traveler');
      else if(Math.abs(x-660)<36 && x<680) talk('staff');
      else toStairs();
    }
  },options);
  window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()),options);
  window.addEventListener('blur',()=>keys.clear(),options);
  function tick(now:number) {
    const dt=last ? Math.min(.1,(now-last)/1000) : 0;
    last=now;
    if(phase==='landing' && t<1.9 && t+dt>=1.9) chime(65);
    if(phase!=='chat') t+=dt;
    if(phase==='landing') {
      art.touchdown(ctx,t);
      const next=t<3.3?'Welcome to New York.':t<5.5?'':t<6.8?'Seat belt sign off':t<8.2?'Enjoy New York, miss!':t<9.5?'Thank you!':'';
      if(next!==caption) {
        caption=next;
        if(next==='Seat belt sign off') chime(880);
        message(t<3.3?'Captain':t<6.8?'':t<8.2?'Flight attendant':'You',next);
      }
      if(t>=11) hall();
    } else if(phase==='walk' || phase==='stairs' || phase==='chat') {
      const down=(a:string,b:string)=>Number(keys.has(a)||keys.has(b));
      let dx=down('d','arrowright')-down('a','arrowleft');
      let dy=down('s','arrowdown')-down('w','arrowup');
      if(target) { dx=target[0]-x; dy=target[1]-y; }
      const dist=Math.hypot(dx,dy);
      if(phase==='stairs') {
        const u=Math.min(1,t/1.65);
        x=700+148*u; y=219+74*u; row=2;
        if(u===1 || reduced) return chooseBelt();
      } else if(phase==='walk' && dist) {
        const speed=dt*136;
        const factor=(target?Math.min(speed,dist):speed)/dist;
        x=clamp(x+dx*factor,35,700); y=clamp(y+dy*factor,218,322);
        row=Math.abs(dx)>Math.abs(dy)?dx<0?1:2:dy<0?3:0;
        if(target && dist<=speed) { target=undefined; if(interact) talk(interact); }
        else if(!target && x===700 && dx>0) talk('stairs');
      }
      scroll=Math.round(clamp(x-canvas.width*.42,0,900-canvas.width));
      art.walk(ctx,reduced?0:t,x,y,row,dist?Math.floor(t*10)%8:0,scroll);
      if(phase==='stairs') {
        ctx.fillStyle='rgba(34,25,49,'+Math.max(0,(t-1.2)/.45)+')';
        ctx.fillRect(0,0,canvas.width,360);
      }
    }
    frame=requestAnimationFrame(tick);
  }

  function chooseBelt() {
    phase='belts';
    resize();
    canvas.setAttribute('aria-label','Baggage hall · three carousels');
    sign.hidden=false;
    sign.querySelector('span')!.textContent='Your flight   ·   Carousel 04';
    actions.innerHTML='<div class="carousels"></div>';
    const belts=actions.querySelector<HTMLElement>('.carousels')!;
    for(const number of ['03','04','05']) {
      const choice=button(belts,number,()=>{
        if(number==='04') claim();
        else message('You','That’s a different flight. I need carousel 04.');
      });
      choice.setAttribute('aria-label','Carousel '+number);
      choice.append(suitcase(number==='04'?'#dbb689':'#748ba9','#514662',false));
    }
    message('You','Which one is mine?');
  }

  function claim() {
    phase='claim'; checkpoint();
    keys.clear();
    resize();
    canvas.setAttribute('aria-label','Baggage hall');
    sign.hidden=false;
    sign.querySelector('span')!.textContent='Baggage claim   ·   04';
    actions.innerHTML='<div class="belt"></div><div class="pickup"></div><div class="trolley" aria-label="Luggage trolley"></div>';
    const pickup=actions.querySelector<HTMLElement>('.pickup')!;
    const cart=actions.querySelector<HTMLElement>('.trolley')!;
    let offset=0;
    function pack(i:number) {
      const b=bags[i];
      cart.append(suitcase(b.color,b.trim,true));
      cart.setAttribute('aria-label', 'Luggage trolley · '+cart.children.length+' of 3');
    }
    for(const i of collected) pack(i);
    function finish() {
      clearInterval(interval);
      pickup.replaceChildren();
      actions.querySelector('.more')?.remove();
      const photo=button(actions,'Pick up the photograph',curb,'snapshot');
      photo.focus({preventScroll:true});
      message('You','Okay. I think that’s everything. Wait… what fell out?');
    }
    function display() {
      pickup.replaceChildren();
      for(let j=0;j<3;j++) {
        const i=(offset+j)%bags.length, b=bags[i];
        if(collected.has(i)) { pickup.append(document.createElement('i')); continue; }
        const item=button(pickup,'',()=>{
          if(!b.ours) { message('You','Oops. Definitely not mine.'); chime(180); return; }
          if(collected.has(i)) return;
          collected.add(i); checkpoint();
          pack(i); chime(480+collected.size*110);
          item.replaceWith(document.createElement('i'));
          message('You',thoughts[collected.size-1]);
          if(collected.size===3) finish();
        });
        item.setAttribute('aria-label',b.name+(b.ours?' with red ribbon':''));
        item.style.setProperty('--size',String(b.size));
        item.append(suitcase(b.color,b.trim,b.ours));
      }
    }
    function advance() {
      if(collected.size===3) return;
      offset=(offset+1)%bags.length;
      display();
      if(!reduced) {
        const stride=pickup.clientWidth/3;
        pickup.animate([{transform:'translateX(calc(-50% + '+stride+'px))'},{transform:'translateX(-50%)'}],{duration:500,easing:'ease-out'});
        actions.querySelector('.belt')!.animate([{backgroundPosition:stride+'px 0'},{backgroundPosition:'0 0'}],{duration:500,easing:'ease-out'});
      }
    }
    if(collected.size===3) return finish();
    message('You','Three red ribbons. Carousel 04.');
    display();
    button(actions,'Next bags →',advance,'more');
    if(!reduced) interval=window.setInterval(()=>{
      if(!document.hidden && !pickup.matches(':has(:focus-visible), :active')) advance();
    },3600);
  }

  function curb() {
    phase='car';
    root.classList.add('curb');
    resize();
    canvas.setAttribute('aria-label','Passenger pickup');
    sign.querySelector('span')!.textContent='Arrivals   ↗   Passenger pickup';
    message('Mom','Dad sent a car. Call us when you get to Washington Square, okay?');
    actions.innerHTML='<div class="pickup"></div>';
    const car=button(actions.querySelector('.pickup')!,'',()=>{
      car.disabled=true;
      observer.disconnect(); events.abort(); cancelAnimationFrame(frame);
      void audio?.close();
      if(!preview) try { sessionStorage.removeItem(key); } catch { /* optional */ }
      root.classList.add('depart');
      window.setTimeout(leave,reduced?0:700);
    });
    car.setAttribute('aria-label','Ride to Washington Square');
    const label=document.createElement('span'); label.textContent='Washington Square →';
    car.append(townCar(),label);
    car.focus({preventScroll:true});
  }
  if(resumeClaim) claim();
  else {
    if(reduced || resumed) hall();
    frame=requestAnimationFrame(tick);
  }
}
