import { carousel, checkedBag } from '../flight/carousel';
import { loadTrolley, type AirportProgress } from './trolley';
import { luggageArt } from '../flight/luggage';
import { porterFee } from '../game/trolley';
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
  const scene = new URLSearchParams(location.search).get('jfk');
  const wallet=preview?40:(await import('../game/state')).save.money;
  const state:AirportProgress = {met:false,helped:false,porter:false,hooked:false,stack:[]};
  let resumeStage = '';
  const key = 'nyusim.jfk.v1';
  const collected = new Set<number>();
  let replied = false, resumed = false, resumeClaim = false;
  if (!preview) try {
    const progress = JSON.parse(sessionStorage.getItem(key) || 'null');
    resumed = !!progress;
    resumeStage = progress?.phase;
    if (progress?.state) Object.assign(state,progress.state);
    resumeClaim = !!progress?.claim;
    replied = !!progress?.replied;
    for (const i of progress?.bags ?? []) if (bags[i]?.ours) collected.add(i);
  } catch { /* Session storage is optional. */ }
  function checkpoint() {
    if (!preview) try {
      sessionStorage.setItem(key, JSON.stringify({ replied, bags: [...collected], phase, state }));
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

  let phase: 'landing' | 'walk' | 'chat' | 'stairs' | 'belts' | 'claim' | 'packing' | 'car' = 'landing';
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
    if (phase==='claim' || phase==='car' || phase==='belts' || phase==='packing') {
      terminal(canvas, phase==='car', phase!=='car' ? Math.max(180,Math.round(360*root.clientWidth/root.clientHeight)) : undefined);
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
    const k=e.key.toLowerCase();
    if(phase==='belts' && actions.querySelector('.student[inert]')) return;
    if(phase==='belts' && !e.repeat && k==='e') {
      actions.querySelector<HTMLButtonElement>('.student')?.click(); return;
    }
    if(phase==='belts' && ['arrowleft','arrowright','arrowdown','arrowup','w','a','s','d'].includes(k)) {
      e.preventDefault();
      walkHall(hallX+(['a','arrowleft'].includes(k)?-4:['d','arrowright'].includes(k)?4:0),
        hallY+(['w','arrowup'].includes(k)?-4:['s','arrowdown'].includes(k)?4:0));
      return;
    }
    if(phase!=='walk') return;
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

  let hallX=43, hallY=86;
  function walkHall(px:number,py:number) {
    const hero=actions.querySelector<HTMLElement>('.traveler')!;
    hallX=clamp(px,6,94); hallY=clamp(py,48,97);
    hero.style.left=hallX+'%';hero.style.top=hallY+'%';
  }
  function chooseBelt() {
    clearInterval(interval);
    keys.clear();
    canvas.style.imageRendering='pixelated';
    phase='belts';
    resize();
    canvas.setAttribute('aria-label','Baggage hall · three carousels');
    sign.hidden=false;
    sign.querySelector('span')!.textContent='Your flight   ·   Carousel 04';
    checkpoint();
    actions.innerHTML=`
      <div class="concourse">
        <div class="kiosks">
          <button class="coffee">Coffee<img src="./sprites/item_iced_coffee.png" alt=""></button>
          <button class="shop">Duty Free<i></i></button>
          <button class="service">Baggage service<img src="./sprites/npc_reggie.png" alt=""><i></i></button>
        </div>
        <div class="carousels"></div>
        <div class="traveler"></div>
        <button class="student" aria-label="NYU student with coffees">
          <span>NYU · ?</span><img src="./sprites/npc_jess.png" alt="">
          <i></i><i></i>
        </button>
        <div class="responses"></div>
      </div>`;
    const room=actions.querySelector<HTMLElement>('.concourse')!;
    const responses=room.querySelector<HTMLElement>('.responses')!;
    const student=room.querySelector<HTMLButtonElement>('.student')!;
    walkHall(hallX,hallY);
    function dismiss() { responses.replaceChildren();message(); }
    room.onclick=e=>{
      if(e.target!==room) return;
      dismiss();walkHall(e.offsetX/room.clientWidth*100,e.offsetY/room.clientHeight*100);
    };
    function found() {
      room.classList.add('found');
      student.querySelector('span')!.textContent='June';
      student.setAttribute('aria-label','June · NYU');
    }
    if(state.met) found();
    student.onclick=()=>{
      dismiss();walkHall(67,89);
      if(state.met) { message('June','You’re on 04 too? I’ll be right here.');return; }
      message('NYU student','Could you hold one of these? They’re asking for the number on the back.');
      button(responses,'Take a coffee',()=>{
        dismiss();room.classList.add('holding');
        room.querySelectorAll<HTMLElement>('.kiosks,.carousels,.student').forEach(b=>b.inert=true);
        room.onclick=null;
        message('Student','“Seven, four, one…” The clerk points behind the counter. A cello case, lying flat.');
        button(responses,'There it is!',()=>{
          dismiss();found();
          message('Student','Oh, thank God. I’ve got an audition on Thursday.');
          button(responses,'You go to NYU?',()=>{
            dismiss();message('June','Starting today. You too?');
            button(responses,'Exchange numbers',()=>{
              state.met=true;chooseBelt();
              message('You','June · NYU saved. I hand her coffee back.');
            });
          });
        });
      });
      button(responses,'Keep walking',()=>{dismiss();walkHall(45,83);});
    };
    const hints=['The barista slides two iced coffees across the counter.','Mom would have bought another suitcase here.','Oversized luggage? Check behind the counter.'];
    room.querySelectorAll<HTMLButtonElement>('.kiosks button').forEach((b,i)=>{
      b.onclick=()=>{ dismiss();walkHall(18+i*32,51);message(b.textContent!,hints[i]); };
    });
    const tracks:ReturnType<typeof carousel>[]=[];
    const belts=actions.querySelector<HTMLElement>('.carousels')!;
    for(const number of ['03','04','05']) {
      const choice=button(belts,'',()=>{
        dismiss(); walkHall(50+(Number(number)-4)*29,76);
        if(number==='04') claim();
        else message('You','That’s a different flight. I need carousel 04.');
      });
      choice.setAttribute('aria-label','Carousel '+number);
      const track=carousel(number);
      tracks.push(track);
      choice.append(track.canvas);
    }
    const start=performance.now();
    if(!reduced) interval=window.setInterval(()=>{
      if(!document.hidden) for(const track of tracks) track.draw((performance.now()-start)/1000);
    },65);
    message();
  }

  function claim() {
    clearInterval(interval);
    phase='claim'; checkpoint();
    keys.clear();
    resize();
    canvas.setAttribute('aria-label','Baggage hall');
    sign.hidden=false;
    sign.querySelector('span')!.textContent='Baggage claim   ·   04';
    actions.innerHTML='<div class="belt"></div><div class="pickup"></div><div class="trolley" aria-label="Luggage trolley"></div>';
    const track=carousel('04',true);
    actions.querySelector('.belt')!.append(track.canvas);
    button(actions,'‹ Hall',chooseBelt,'to-hall');
    const pickup=actions.querySelector<HTMLElement>('.pickup')!;
    const cart=actions.querySelector<HTMLElement>('.trolley')!;
    let offset=0, steps=0;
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
      const pile=document.createElement('div');
      pile.className='extras';
      for(const id of [3,4,5,6]) pile.append(luggageArt(id));
      cart.after(pile);
      const next=button(actions,'Pack trolley →',packing,'pack-now');
      next.focus({preventScroll:true});
      if(!state.met) message('You','My mom said I should pack light.');
      else {
        message('June','Wait… are you moving here permanently?');
        next.textContent='Reply →';
        next.onclick=()=>{message('You','My mom said I should pack light.');next.textContent='Pack trolley →';next.onclick=packing;};
      }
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
        item.append(checkedBag(b.color,b.trim,b.ours,i===2));
      }
    }
    function advance() {
      if(collected.size===3) return;
      steps++;
      offset=steps%bags.length;
      display();
      if(!reduced) {
        const stride=pickup.clientWidth/3;
        pickup.animate([{transform:'translateX(calc(-50% + '+stride+'px))'},{transform:'translateX(-50%)'}],{duration:500,easing:'ease-out'});
        const start=performance.now();
        function roll(now:number) {
          const progress=clamp((now-start)/500,0,1);
          track.draw((steps-(1-progress)**2)*2.4);
          if(progress<1 && phase==='claim') requestAnimationFrame(roll);
        }
        requestAnimationFrame(roll);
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

  function packing() {
    phase='packing';sign.hidden=true;message();resize();
    canvas.setAttribute('aria-label','Baggage hall · trolley bay');
    loadTrolley(actions,state,wallet,checkpoint,curb,chooseBelt,chime);
  }

  function curb() {
    sign.hidden=false;
    phase='car';
    root.classList.add('curb');
    resize();
    canvas.setAttribute('aria-label','Passenger pickup');
    sign.querySelector('span')!.textContent='Arrivals   ↗   Passenger pickup';
    message('Mom','Dad sent a car. Call us when you get to Washington Square, okay?');
    actions.innerHTML='<div class="pickup"></div>';
    const car=button(actions.querySelector('.pickup')!,'',async ()=>{
      if(scene==='claim' || scene==='trolley') { location.reload();return; }
      car.disabled=true;
      observer.disconnect(); events.abort(); cancelAnimationFrame(frame);
      void audio?.close();
      if(!preview) {
        if(state.porter) {
          const {addMoney,save,persist}=await import('../game/state');
          addMoney(-porterFee);
          if(save.dayStart) save.dayStart.money=save.money;
          persist();
        }
        if(state.met) (await import('../game/contacts')).saveNumber('june');
        try { sessionStorage.removeItem(key); } catch { /* optional */ }
      }
      root.classList.add('depart');
      window.setTimeout(leave,reduced?0:700);
    });
    car.setAttribute('aria-label','Ride to Washington Square');
    const label=document.createElement('span'); label.textContent='Washington Square →';
    car.append(townCar(),label);
    if(scene==='claim' || scene==='trolley') {
      label.textContent='Replay playtest ↻';
      car.setAttribute('aria-label',label.textContent);
    }
    car.focus({preventScroll:true});
  }
  if(scene==='trolley' || resumeStage==='packing') {
    bags.forEach((bag,i)=>{if(bag.ours) collected.add(i);});
    packing();
  }
  else if(scene==='claim' || resumeStage==='belts') chooseBelt();
  else if(resumeClaim || resumeStage==='claim') claim();
  else {
    if(reduced || resumed) hall();
    frame=requestAnimationFrame(tick);
  }
}
