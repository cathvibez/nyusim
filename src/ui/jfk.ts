import { baggageBoard } from '../game/arrivals';
import { mountFlightBoard } from './boardingPass';
import { baggageHall } from './baggageHall';
import { languageButton } from './language';
import { journey, livingExpenses, type Journey } from './journey';
import { claimBelt } from '../flight/claimBelt';
import { carousel, checkedBag } from '../flight/carousel';
import { loadTrolley, type AirportProgress } from './trolley';
import { luggageArt } from '../flight/luggage';
import { porterFee } from '../game/trolley';
import { bags, thoughts, claimTags, claimOrder, carousels } from '../content/jfk';
import { airportArt } from '../flight/concourse';
import { suitcase, terminal } from '../flight/terminal';
import './jfk.css';
import { textBanner } from './textBanner';
import { openFamilyChat } from './familyChat';

export async function arrive(root: HTMLElement, leave: () => void) {
  const art = await airportArt();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const events = new AbortController();
  const options = { signal: events.signal };
  const keys = new Set<string>();
  const walkKeys = ['arrowleft', 'arrowright', 'arrowdown', 'arrowup', 'w', 'a', 's', 'd'];
  const held = (a: string, b: string) => Number(keys.has(a) || keys.has(b));
  const direction = () => [held('d', 'arrowright') - held('a', 'arrowleft'), held('s', 'arrowdown') - held('w', 'arrowup')] as const;
  let hallMotion: ReturnType<typeof baggageHall> | undefined;
  const preview = new URLSearchParams(location.search).has('jfk');
  const scene = new URLSearchParams(location.search).get('jfk');
  const wallet=preview?40:(await import('../game/state')).save.money;
  const state:AirportProgress = {met:false,helped:false,porter:false,hooked:false,stack:[]};
  const trip:Journey={};
  let resumeStage = '';
  const key = 'nyusim.jfk.v1';
  const collected = new Set<number>();
  let savedBoard:unknown, passRead=false;
  let replied = false, resumed = false, resumeClaim = false;
  if (!preview) try {
    const progress = JSON.parse(sessionStorage.getItem(key) || 'null');
    resumed = !!progress;
    resumeStage = progress?.phase;
    savedBoard=progress?.board;
    passRead=progress?.passRead===true;
    Object.assign(trip,progress?.trip);
    if (progress?.state) Object.assign(state,progress.state);
    resumeClaim = !!progress?.claim;
    replied = !!progress?.replied;
    for (const i of progress?.bags ?? []) if (bags[i]?.ours) collected.add(i);
  } catch { /* Session storage is optional. */ }
  const alreadyClaiming=resumeClaim || resumeStage==='claim' || collected.size>0;
  const board=baggageBoard(savedBoard,alreadyClaiming);
  const assigned=board.find(row=>row.ours)!.belt;
  if(alreadyClaiming)passRead=true;
  function checkpoint() {
    if (!preview) try {
      sessionStorage.setItem(key, JSON.stringify({ replied, bags: [...collected], phase, state, trip, board:board.map(row=>row.code), passRead }));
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
  root.append(languageButton());
  let interval = 0;
  const clamp = (v:number,min:number,max:number) => Math.max(min,Math.min(max,v));
  function resize() {
    if (phase==='claim' || phase==='car' || phase==='belts' || phase==='packing') {
      terminal(canvas,false,Math.max(180,Math.round(360*root.clientWidth/root.clientHeight)));
      hallMotion?.resize();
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
      const banner = textBanner('Mom', 'Have you landed?', chat);
      actions.append(banner);
      if (matchMedia('(pointer: fine)').matches) banner.focus({preventScroll:true});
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
    if (id==='staff') message('Airport staff','Down the escalator. Match your flight number to the baggage claim board.');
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
    if(root.inert || (phase==='belts' && actions.querySelector('.student[inert]'))) return;
    if(phase==='belts' && !e.repeat && k==='p') {
      actions.querySelector<HTMLButtonElement>('.pass-shortcut')?.click();return;
    }
    if(phase==='belts' && !e.repeat && k==='e') {
      (hallMotion?.nearby() ?? actions.querySelector<HTMLButtonElement>('.student'))?.click();
      return;
    }
    if(phase==='belts' && walkKeys.includes(k)) {
      e.preventDefault();
      if (e.repeat || keys.has(k)) return;
      keys.add(k);
      actions.querySelector('.responses')?.replaceChildren();
      message();
      hallMotion?.steer();
      return;
    }
    if(phase!=='walk') return;
    if(walkKeys.includes(k)) {
      e.preventDefault(); keys.add(k); target=undefined; interact=''; message();
    } else if (k==='e' && !e.repeat) {
      if(Math.abs(x-335)<48) talk('traveler');
      else if(Math.abs(x-660)<36 && x<680) talk('staff');
      else toStairs();
    }
  },options);
  window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()),options);
  function stopHall() {
    keys.clear();
    hallMotion?.stop();
  }
  window.addEventListener('blur',stopHall,options);
  document.addEventListener('visibilitychange',()=>{ if(document.hidden) stopHall(); },options);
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
      let [dx,dy]=direction();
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
    clearInterval(interval);
    cancelAnimationFrame(frame);
    stopHall();
    hallMotion = undefined;
    const returning = phase === 'claim';
    canvas.style.imageRendering='pixelated';
    phase='belts';
    resize();
    canvas.setAttribute('aria-label','Baggage hall · three carousels');
    sign.hidden=true;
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
          <span>NYU · ?</span><img src="./sprites/npc_june.png" alt="">
          <i></i><i></i>
        </button>
        <div class="responses"></div>
      </div>`;
    const room=actions.querySelector<HTMLElement>('.concourse')!;
    const showPass=mountFlightBoard(room,board,()=>{
      passRead=true;checkpoint();
    },stopHall);
    const responses=room.querySelector<HTMLElement>('.responses')!;
    const student=room.querySelector<HTMLButtonElement>('.student')!;
    function walkHall(x: number, y: number) {
      keys.clear();
      motion.walkTo(x, y);
    }
    function dismiss() { responses.replaceChildren();message(); }
    room.onclick=e=>{
      if(e.target!==room || student.inert) return;
      const floor=room.getBoundingClientRect();
      dismiss();
      walkHall((e.clientX - floor.left) / floor.width, (e.clientY - floor.top) / floor.height);
    };
    function found() {
      room.classList.add('found');
      student.querySelector('span')!.textContent='June';
      student.setAttribute('aria-label','June · NYU');
    }
    if(state.met) found();
    student.onclick=()=>{
      dismiss();walkHall(.65, .89);
      if(state.met) { message('June','I’ll wait here while you find your bags.');return; }
      message('NYU student','Could you hold one of these? They’re asking for the number on the back.');
      button(responses,'Take a coffee',()=>{
        dismiss();room.classList.add('holding');
        const locked = room.querySelectorAll<HTMLElement>('.kiosks,.carousels,.student');
        locked.forEach(b=>b.inert=true);
        message('Student','“Seven, four, one…” The clerk points behind the counter. A cello case, lying flat.');
        button(responses,'There it is!',()=>{
          dismiss();found();
          message('Student','Oh, thank God. I’ve got an audition on Thursday.');
          button(responses,'You go to NYU?',()=>{
            dismiss();message('June','Starting today. You too?');
            button(responses,'Exchange numbers',()=>{
              state.met=true;
              checkpoint();
              locked.forEach(b=>b.inert=false);
              room.classList.remove('holding');
              responses.replaceChildren();
              student.focus({ preventScroll: true });
              message('You','June · NYU saved. I hand her coffee back.');
            });
          });
        });
      });
      button(responses,'Keep walking',()=>{dismiss();walkHall(.45, .83);});
    };
    const hints=['The barista slides two iced coffees across the counter.','Mom would have bought another suitcase here.','Oversized luggage? Check behind the counter.'];
    room.querySelectorAll<HTMLButtonElement>('.kiosks button').forEach((b,i)=>{
      b.onclick=()=>{ dismiss();walkHall(.18+i*.32, .5);message(b.textContent!,hints[i]); };
    });
    const tracks:ReturnType<typeof carousel>[]=[];
    const belts=actions.querySelector<HTMLElement>('.carousels')!;
    const choices = carousels.map(number => {
      const choice=button(belts,'',()=>{
        dismiss();
        keys.clear();
        if(number===assigned) claim();
        else {
          motion.approach(choice);
          message('You','That’s a different flight. Let me check the number again.');
        }
      });
      choice.setAttribute('aria-label','Carousel '+number);
      const track=carousel(number);
      tracks.push(track);
      choice.append(track.canvas);
      return choice;
    });
    const motion = baggageHall(room, direction, reduced);
    hallMotion = motion;
    if (returning) {
      const previous = choices[carousels.indexOf(assigned)];
      motion.approach(previous, true);
      previous.focus({ preventScroll: true });
    }
    const start=performance.now();
    if(!reduced) interval=window.setInterval(()=>{
      if(!document.hidden) for(const track of tracks) track.draw((performance.now()-start)/1000);
    },65);
    message();
    if(!passRead)showPass();
  }

  function claim() {
    clearInterval(interval);
    phase='claim'; checkpoint();
    stopHall();
    hallMotion = undefined;
    resize();
    canvas.setAttribute('aria-label','Baggage hall');
    sign.hidden=false;
    sign.querySelector('span')!.textContent='Baggage claim   ·   '+assigned;
    actions.innerHTML='<div class="belt"><canvas></canvas><div class="pickup"></div></div><div class="trolley" aria-label="Luggage trolley"></div>';
    const belt=actions.querySelector<HTMLElement>('.belt')!;
    const track=claimBelt(belt.querySelector('canvas')!,assigned);
    button(actions,'‹ Hall',()=>{beltSize.disconnect();chooseBelt();},'to-hall');
    const pickup=actions.querySelector<HTMLElement>('.pickup')!;
    const cart=actions.querySelector<HTMLElement>('.trolley')!;
    let travel=0, boost=0, misses=0;
    const offset=Math.floor(Math.random()*claimOrder.length);
    const stubs=button(actions,'',()=>inspect(), 'claim-stubs');
    stubs.setAttribute('aria-label','Mom’s luggage photo');
    const checked=[0,2,4];
    function refreshStubs() {
      stubs.innerHTML='<strong>Mom’s photo</strong>';
      for(const i of checked) {
        const stub=document.createElement('span');
        stub.classList.toggle('found',collected.has(i));
        stub.append(luggageArt(i/2),collected.has(i)?'✓':claimTags[i]);
        stubs.append(stub);
      }
    }
    refreshStubs();
    function inspect(i?:number) {
      if(actions.querySelector('dialog'))return;
      const sheet=document.createElement('dialog');
      sheet.className='claim-check';
      const title=document.createElement('b');
      title.textContent=i===undefined?'Mom’s luggage photo':'Match the last three digits';
      sheet.append(title);
      let liftFrame=0;
      const close=()=>{cancelAnimationFrame(liftFrame);sheet.close();sheet.remove();};
      sheet.oncancel=close;
      if(i!==undefined) {
        const bag=bags[i],view=document.createElement('div');
        view.className='claim-closeup';
        const tag=document.createElement('strong');
        tag.textContent='JFK · '+assigned+'   '+claimTags[i];
        view.append(checkedBag(bag.color,bag.trim,true,i===2||i===7),tag);
        sheet.append(view);
      }
      const slips=document.createElement('div');
      sheet.append(slips);slips.className='claim-tickets';
      for(const k of checked) {
        const ticket=button(slips,'',()=>{
          if(i===undefined)return;
          if(k!==i) {
            close();
            message('You',bags[i].ours?'Wrong stub. Catch it on the next lap.':'Same ribbon, different owner!');
            chime(180); advance(3);return;
          }
          const collect=()=>{
            close();collected.add(i);checkpoint();pack(i);refreshStubs();misses=0;
            chime(480+collected.size*110);
            message('You',thoughts[collected.size-1]);
            if(collected.size===3)finish();
            else {display();advance(1);}
          };
          if(reduced || !collected.size){collect();return;}
          title.textContent='Lift when the handle hits green.';
          slips.replaceChildren();slips.className='claim-lift';
          const gauge=document.createElement('div'),handle=document.createElement('i');
          const margin=Math.min(.41,.26-collected.size*.045+misses*.07);
          gauge.style.setProperty('--span',margin*100+'%');
          gauge.append(handle);slips.append(gauge);
          const start=performance.now();
          let pos=0;
          function move(now:number) {
            pos=1-Math.abs(1-((now-start)/(1200-collected.size*140))%2);
            handle.style.left=pos*100+'%';
            gauge.classList.toggle('ready',Math.abs(pos-.5)<=margin);
            liftFrame=requestAnimationFrame(move);
          }
          liftFrame=requestAnimationFrame(move);
          const lift=button(slips,'Lift bag',()=>{
            if(Math.abs(pos-.5)<=margin){collect();return;}
            misses++;close();chime(155);advance(3);message('You','Missed the handle. It’ll come back around.');
          });
          lift.focus({preventScroll:true});
        });
        ticket.disabled=i===undefined||collected.has(k);
        ticket.append(luggageArt(k/2),collected.has(k)?'✓':claimTags[k]);
      }
      button(sheet,i===undefined?'Back to belt':'Let it pass',()=>{close();if(i!==undefined)advance(1);},'release');
      actions.append(sheet);sheet.showModal();
    }
    function pack(i:number) {
      const b=bags[i];
      cart.append(suitcase(b.color,b.trim,true));
      cart.setAttribute('aria-label', 'Luggage trolley · '+cart.children.length+' of 3');
    }
    for(const i of collected) pack(i);
    function finish() {
      cancelAnimationFrame(frame);
      beltSize.disconnect();
      pickup.replaceChildren();
      track.draw(travel);track.curtain(0);
      stubs.remove();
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
    // Each case keeps its own control and its own place in the queue.
    // Taking one leaves a gap on the moving belt.
    const queue=claimOrder.map((_,j)=>{
      const i=claimOrder[(offset+j)%claimOrder.length], b=bags[i];
      const image=checkedBag(b.color,b.trim,!!claimTags[i],i===2||i===7);
      const item=button(pickup,'',()=>{
        if(!claimTags[i]) {message('You','Oops. Definitely not mine.');chime(180);advance(2);return;}
        inspect(i);
      });
      item.setAttribute('aria-label',b.name+(claimTags[i]?' with red ribbon':''));
      return {i,item,image,size:b.size,tilt:[-5,4,1,-2,6,-4,3,-6,2][i]};
    });
    function display() {
      track.draw(travel);
      let lift=0;
      for(const [j,bag] of queue.entries()) {
        const {i,item,image,size,tilt}=bag;
        const d=(travel+2.71-j+tilt*.012+queue.length)%queue.length;
        if(collected.has(i)) {if(!item.hidden)item.hidden=true;continue;}
        if(d<.7)lift=Math.sin(d/.7*Math.PI);
        const {x,y,w,h}=track.place(image,d,size,tilt);
        const hidden=d<.54 || x<.04;
        if(item.hidden!==hidden)item.hidden=hidden;
        if(hidden)continue;
        item.style.left=x*100+'%';item.style.top=y*100+'%';
        item.style.width=w*100+'%';item.style.height=h*100+'%';
      }
      track.curtain(lift);
    }
    const beltSize=new ResizeObserver(layout);
    function layout() {
      track.resize(clamp(Math.round(360*root.clientWidth/root.clientHeight),220,960));
      display();
    }
    layout();
    if(collected.size===3)return finish();
    beltSize.observe(root);
    function advance(count=1) {
      if(reduced) {travel=(travel+count)%queue.length;display();}
      else boost=Math.max(boost,count);
    }
    let previous=performance.now();
    function run(now:number) {
      const dt=clamp((now-previous)/1000,0,.08);
      previous=now;
      if(!document.hidden && !actions.querySelector('dialog') && !pickup.matches(':has(:focus-visible), :active')) {
        const extra=Math.min(boost,dt*2.5);
        boost-=extra;
        travel=(travel+dt/2.75+extra)%queue.length;
        display();
      }
      frame=requestAnimationFrame(run);
    }
    message('Mom','Three red bows. Check the tag numbers!');
    button(actions,'Next bags →',()=>advance(),'more');
    if(!reduced)frame=requestAnimationFrame(run);
  }

  function packing() {
    phase='packing';sign.hidden=true;message();resize();
    canvas.setAttribute('aria-label','Baggage hall · trolley bay');
    loadTrolley(actions,state,wallet,checkpoint,curb,chooseBelt,chime);
  }

  function curb() {
    sign.hidden=true;message();phase='car';resize();checkpoint();
    canvas.setAttribute('aria-label','Passenger pickup');
    const isolated=!!scene;
    journey(actions,trip,checkpoint,async ()=>{
      observer.disconnect();events.abort();cancelAnimationFrame(frame);
      void audio?.close();
      if(isolated) {location.search='?night';return;}
      if(!preview) {
        const {save, snapshotDayStart, persist}=await import('../game/state');
        if(!save.flags.jfkTransfer) {
          save.money+=livingExpenses-(state.porter?porterFee:0);
          save.flags.jfkTransfer=true;
          save.flags.jfkCoffee=!!trip.reply?.includes('coffee');
          if(state.met) (await import('../game/contacts')).saveNumber('june');
          snapshotDayStart();persist();
        }
        try {sessionStorage.removeItem(key);} catch { /* optional */ }
      }
      leave();
    },()=>muted,sound,isolated,state,packing,chime);
  }
  if(scene==='driver' || resumeStage==='car') curb();
  else if(scene==='trolley' || resumeStage==='packing') {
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
