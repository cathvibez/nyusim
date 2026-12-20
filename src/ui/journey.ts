import type { AirportProgress } from './trolley';
import { trolleyRun } from './trolleyRun';
import { textBanner } from './textBanner';
import { el } from './dom';
import { bubble, deliver, openHandset, phoneThread } from './handset';
import { townCar } from '../flight/terminal';
import { luggageArt } from '../flight/luggage';
import { avenue, taxi } from '../flight/avenue';
import './journey.css';

export const livingExpenses=20000;
export type Journey = { reply?:string; dad?:string; step?:'drivers'|'curb'|'ride'|'park' };

export function journey(host:HTMLElement, story:Journey, checkpoint:()=>void, done:()=>void,
  muted:()=>boolean, sound:HTMLElement, isolated:boolean, load:AirportProgress, repack:()=>void, chime:(hz:number)=>void) {
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stage=el('section',{className:'ride'});
  host.replaceChildren(stage);
  const jazz=new Audio('./audio/standard-jazz-bars.mp3');
  jazz.volume=.22;
  const sync=()=>{jazz.muted=muted();};
  sound.addEventListener('click',sync);
  let timer=0;
  const sprite=(name:string)=>el('img',{attrs:{src:'./sprites/'+name+'.png',alt:'',draggable:'false'}});
  const btn=(parent:HTMLElement,text:string,run:()=>void,cls='')=>{
    const b=el('button',{text,className:cls,onClick:run});parent.append(b);return b;
  };
  function caption(name:string,line:string) {
    stage.querySelector('.ride-line')?.remove();
    const box=el('div',{className:'ride-line',attrs:{'aria-live':'polite'}},[el('b',{text:name}),el('span',{text:line})]);
    stage.append(box);return box;
  }
  function set(step:Journey['step']) {
    story.step=step;checkpoint();
    stage.scrollLeft=0;
    stage.className='ride '+(step==='curb'?'pickup-road':step);
    stage.replaceChildren();
  }
  function cases(){
    const pile=el('div',{className:'ride-pile'});
    for(const i of [0,1,2,5]) pile.append(luggageArt(i));
    return pile;
  }
  function doors(){
    stage.innerHTML='<div class="sliders"><b>Passenger pickup　↗</b><i></i><i></i></div>';
    let dragged=false;
    const cart=btn(stage,'',()=>{if(!dragged)move(50,34);dragged=false;},'steer');
    cart.setAttribute('aria-label','Push trolley through the doors');
    cart.append(cases());
    let x=30,y=77,opening=false;
    function move(px:number,py:number){
      if(opening)return;
      x=Math.min(90,Math.max(10,px));y=Math.min(85,Math.max(38,py));
      cart.style.left=x+'%';cart.style.top=y+'%';
      if(Math.abs(x-50)<20 && y<=48){
        opening=true;stage.classList.add('through');
        stage.onclick=null;stage.onkeydown=null;stage.onpointermove=null;
        timer=window.setTimeout(drivers,reduced?0:680);
      }
    }
    stage.onpointermove=e=>{
      if(e.buttons===1 && e.target===cart) {dragged=true;move(e.clientX*100/stage.clientWidth,e.clientY*100/stage.clientHeight);}
    };
    cart.onpointerdown=e=>{dragged=false;cart.setPointerCapture(e.pointerId);};
    stage.onclick=e=>{
      if(cart.contains(e.target as Node))return;
      const r=stage.getBoundingClientRect();
      move((e.clientX-r.left)*100/r.width,(e.clientY-r.top)*100/r.height);
    };
    stage.onkeydown=e=>{
      if(!e.key.startsWith('Arrow'))return;
      e.preventDefault();move(x+Number(e.key==='ArrowRight')*8-Number(e.key==='ArrowLeft')*8,y+Number(e.key==='ArrowDown')*8-Number(e.key==='ArrowUp')*8);
    };
    cart.focus({preventScroll:true});
    caption('Arrivals','Follow the pickup sign. Dad booked a car for Lin.');
  }
  function drivers(){
    set('drivers');
    const crowd=el('div',{className:'drivers-row'});
    stage.append(crowd);
    const people=['TIAN','LIN','PARK'];
    people.forEach((name,i)=>{
      const person=btn(crowd,'',()=>{
        if(i!==1){caption('Driver',i===0?'I’m waiting for the Tian family.':'Park is the name, not the destination!');return;}
        crowd.inert=true;
        stage.classList.add('matched');
        const box=caption('Driver','Welcome to New York! Your father arranged everything. Let me get those for you.');
        for(const reply of ['Thank you so much!','Is it a long drive to NYU?','Can we stop for coffee first?']){
          btn(box,reply,()=>{story.reply=reply;curb();});
        }
      },'driver');
      person.append(sprite(['npc_local','npc_driver','npc_swipe'][i]),el('strong',{text:name}));
      person.setAttribute('aria-label','Driver for '+name);
    });
    const family=el('div',{className:'reunion'},[sprite('npc_tourist_mom'),sprite('npc_tourist_dad')]);
    stage.append(family,cases());
    const air=btn(stage,'AirTrain ↗',()=>caption('Student','Two suitcases, three transfers… how much is a cab?'),'airtrain');
    air.append(sprite('npc_maya'),luggageArt(0),luggageArt(2));
    caption('Pickup · Terminal 4','Dad said to look for LIN.');
  }
  function road(){
    const traffic=el('div',{className:'traffic'},[sprite('vehicle_nyu_shuttle'),taxi(),taxi()]);
    stage.append(traffic);
  }
  function curb(){
    set('curb');road();
    const coffee=story.reply?.includes('coffee');
    const line=coffee?'Of course. Your father said whatever you need.':story.reply?.includes('long')?'About an hour. You’ll see the skyline from Queens.':'You’re very welcome. Watch your step.';
    const car=btn(stage,'',()=>{
      stage.classList.add('seated');car.disabled=true;
      const box=caption('Driver','Washington Square Park?');
      btn(box,'Yes, please.',drive);
    },'sedan');
    car.setAttribute('aria-label','Get in the rear passenger door');
    car.append(townCar(),el('i'),el('span',{text:'Get in →'}));
    stage.append(cases());
    caption('Driver',line);
  }
  function scenery(){
    const city=el('div',{className:'city'});
    for(const far of [true,false]){
      const strip=el('div',{className:far?'far':'near'},[avenue(far),avenue(far)]);
      city.append(strip);
    }
    stage.append(city);
    if(!story.dad) {
      const train=el('div',{className:'elevated'});
      train.append(el('i'));
      stage.append(train);
    } else {
      stage.append(el('div',{className:'approaching'},[sprite('landmark_arch_upper_canopy'),sprite('landmark_arch_lower_piers')]));
    }
    road();
    if(story.reply?.includes('coffee')) stage.append(el('div',{className:'latte'},[sprite('item_iced_coffee')]));
  }
  function drive(){
    set('ride');scenery();sync();void jazz.play().catch(()=>{});
    const sign=el('div',{className:'highway',text:'Manhattan　↗'});
    stage.append(sign,el('div',{className:'window-edge'}));
    const next=btn(stage,'Skip drive',()=>{clearTimeout(timer);next.remove();run();},'skip-drive');
    const run=story.dad?park:notification;
    timer=window.setTimeout(()=>{next.remove();run();},reduced?0:11000);
    if(story.dad){
      stage.classList.add('manhattan');sign.textContent='Washington Square　↗';
      caption('You','I’m really here.');
    }
  }
  function notification(){
    stage.classList.add('waiting');
    const dadText = 'I transferred your living expenses. Let me know if you need more.';
    const phone=textBanner('Dad', dadText, ()=>{
      phone.hidden=true;
      const {screen,close}=openHandset('Dad’s message',()=>{
        if(story.dad) drive();else phone.hidden=false;
      });
      const thread = phoneThread(screen, '一家人 ❤️');
      const choices = el('footer', { className: 'phone-replies' });
      for (const answer of ['Thank you, Dad ❤️','That’s way too much!','I’ll try to spend responsibly.']) {
        btn(choices, answer, () => {
          story.dad = answer;
          checkpoint();
          choices.remove();
          deliver(thread, [
            bubble(answer, { sent: true }),
            bubble('Just enjoy your time there. We’re proud of you.', { sender: '爸爸 · Dad' }),
          ], () => {
            choices.replaceChildren();
            thread.append(choices);
            btn(choices, 'Back to the window', close).focus();
          });
        });
      }
      deliver(thread, [
        bubble(dadText, { sender: '爸爸 · Dad' }),
        bubble('Deposit received · +$20,000.00', { sender: 'Bank' }),
      ], () => {
        thread.append(choices);
        choices.querySelector('button')!.focus({ preventScroll: true });
      });
    });
    stage.append(phone);
    if (matchMedia('(pointer: fine)').matches) phone.focus({preventScroll:true});
  }
  function park(){
    set('park');jazz.pause();
    const arch=el('div',{className:'ride-arch'},[sprite('landmark_arch_upper_canopy'),sprite('landmark_arch_lower_piers')]);
    stage.append(arch,sprite('tree_oak'),sprite('tree_london_plane'),cases());
    stage.append(el('div',{className:'new-student'}));
    stage.append(el('div',{className:'leaving-car'},[townCar()]));
    stage.append(el('h2',{text:'DAY 1　·　A NEW BEGINNING'}));
    const box=caption('Driver　·　“Have a wonderful first day.”','妈妈　到了记得给妈妈打电话。❤️  Call me when you get there.');
    btn(box,isolated?'Preview first night →':'Find the ID desk at Kimmel →',()=>{
      stage.inert=true;sound.removeEventListener('click',sync);done();
    });
  }
  if(story.step==='park')park();
  else if(story.step==='ride')drive();
  else if(story.step==='curb')curb();
  else if(story.step==='drivers')drivers();
  else if(load.stack.length && !load.porter) {
    trolleyRun(stage,load,drivers,()=>{sound.removeEventListener('click',sync);repack();},chime);
  } else doors();
}
