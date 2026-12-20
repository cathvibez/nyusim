import { gameWorld } from './gameWorld';
import { bookings, invitations, nextBooking, type Booking, type Early, type Late } from '../content/evening';
import type { PrintStory } from '../content/prints';
import { birthday, objects } from '../flight/birthday';
import { addMoney, currentDay, emit, persist, save } from '../game/state';
import { el } from './dom';
import { music } from './orientation';
import { printArt } from './printArt';
import './evening.css';

const sprite=(name:string,cls='')=>el('img',{className:cls,attrs:{src:'./sprites/'+name+'.png',alt:'',draggable:'false'}});

export function weekendProof(story:PrintStory){
  const photo=story.early==='photo' && story.firstChoice!==undefined
    ? (story.firstChoice===0?'wide':'close') : story.photo!;
  const headline=story.late==='copy' && story.lastChoice!==undefined
    ? bookings.copy.options[story.lastChoice]:'Our first week';
  return el('article',{className:'weekend-proof'},[
    el('strong',{text:'The Square Daily'}),el('small',{text:'WEEKEND EDITION'}),
    printArt(photo),el('b',{text:headline}),
  ]);
}

export function openEvening(story:PrintStory,done:()=>void){
  const scene=el('dialog',{className:'square-show evening',attrs:{'aria-label':'After class'}});
  const frame=el('div',{className:'square-frame'});
  const title=el('b'),kicker=el('small');
  const stage=el('div',{className:'evening-stage'});
  const line=el('p',{attrs:{'aria-live':'polite'}});
  const controls=el('div',{className:'square-controls'});
  let sound=music();
  let stopBow:number|undefined;
  function close(){
    if(!scene.open)return;
    clearTimeout(stopBow);sound.close();scene.close();scene.remove();done();
  }
  function action(text:string,onClick:()=>void){
    const b=el('button',{text,onClick});controls.append(b);return b;
  }
  const later=el('button',{className:'square-later',text:'Later',onClick:close});
  frame.append(el('header',{},[kicker,title]),stage,line,controls,later);
  scene.append(frame);document.body.append(scene);
  scene.oncancel=e=>{e.preventDefault();close();};
  scene.onkeydown=e=>e.stopPropagation();

  function plan(){
    let early:Early|undefined,late:Late|undefined;
    kicker.textContent='FOUNTAIN　 /　 TOMORROW';
    title.textContent='Two open slots';
    line.textContent=invitations[story.sentTo!];
    const pad=el('div',{className:'evening-pad'});
    const total=el('output',{text:'Choose one in each row'});
    stage.append(pad,total);
    const lock=action('Confirm plans',()=>{
      if(!early||!late||story.planned)return;
      story.early=early;story.late=late;story.planned=currentDay();
      persist();emit('todo');close();
    });
    lock.disabled=true;
    const cards=new Map<Booking,HTMLButtonElement>();
    function row(label:string,items:Booking[]){
      const group=el('section',{attrs:{'aria-label':label}},[el('b',{text:label})]);
      for(const key of items){
        const entry=bookings[key];
        const card=el('button',{className:'booking '+key,attrs:{'aria-pressed':'false'},onClick:()=>{
          if(key==='june'||key==='photo')early=key;else late=key;
          for(const [id,node] of cards)node.setAttribute('aria-pressed',String(id===early||id===late));
          const pay=(early?bookings[early].pay:0)+(late?bookings[late].pay:0);
          total.textContent='Shift pay　$'+pay;
          lock.disabled=!early||!late;
          line.textContent=early&&late
            ? (early==='june'?'June will bring her cello. ':'June will record alone. ')+(late==='home'?'Mom will wait up for your call.':'You’ll send Mom a voice note instead.')
            : early?'And later? Mom is free when the copy desk opens.':'One more decision. June needs you when the photo shift starts.';
        }},[sprite(entry.icon),el('b',{text:entry.label}),el('small',{text:entry.pay?'Bobst · +$'+entry.pay:key==='june'?'The Arch':'Goddard'})]);
        cards.set(key,card);group.append(card);
      }
      pad.append(group);
    }
    row('After class',['june','photo']);row('Later',['home','copy']);
  }

  function visit(key:Booking){
    const job=bookings[key];
    kicker.textContent=job.pin.toUpperCase();
    title.textContent=job.label;
    line.textContent=job.prompt;
    if(key==='june'){
      stage.append(el('div',{className:'square-art'},[
        sprite('tree_oak','tree-left'),sprite('tree_london_plane','tree-right'),
        el('div',{className:'venue'},[el('div',{className:'show-arch'},[sprite('landmark_arch_upper_canopy'),sprite('landmark_arch_lower_piers')])]),
        el('div',{className:'ensemble'},[el('div',{className:'cellist'},[sprite('npc_jess'),el('i'),el('em')])]),
      ]));
    }else if(key==='home'){
      const old=save.birthdayPhoto;
      const photo=birthday(old?objects.indexOf(old.object):-1);
      stage.append(el('div',{className:'evening-home'},[photo,el('b',{text:'妈妈　·　Connected'})]));
    }else if(key==='copy'){
      stage.append(weekendProof(story));
    }else{
      const pair=el('div',{className:'print-pair'});
      for(const i of [0,1] as const)pair.append(el('button',{onClick:()=>complete(i)},[printArt(i===0?'wide':'close'),job.options[i]]));
      stage.append(pair);
    }
    function complete(i:0|1){
      if(nextBooking(story)!==key)return;
      if(story.firstChoice===undefined)story.firstChoice=i;else {story.lastChoice=i;story.finishedEvening=currentDay();}
      if(job.pay)addMoney(job.pay);else persist();
      emit('todo');
      if(job.pay)stage.replaceChildren(weekendProof(story));
      line.textContent=job.results[i]+(job.pay?'　+$'+job.pay:'');
      later.remove();controls.replaceChildren();
      const next=nextBooking(story);
      if(next)controls.append(el('small',{text:'Next · '+bookings[next].pin}));
      action('Back to the Square',close).focus();
    }
    if(key==='june'){
      let selected:0|1|undefined;
      const listen=(i:0|1)=>{
        selected=i;
        sound.close();sound=music();
        const beat=save.week?.choices[5]===0?.31:.49;
        const tune=save.week?.tune??[2,3,4,2];
        tune.forEach((n,j)=>{
          sound.note(n,j*beat,true);
          if(i===0)sound.note(n,j*beat+.19,true);
        });
        const art=stage.querySelector('.square-art')!;
        if(!save.settings.reduceFlashing){
          art.classList.add('performing');
          clearTimeout(stopBow);
          stopBow=window.setTimeout(()=>art.classList.remove('performing'),1000*(beat*tune.length+.4));
        }
        mics.forEach((mic,index)=>mic.setAttribute('aria-pressed',String(index===i)));
        send.disabled=false;
      };
      const mics=([0,1] as const).map(i=>action(job.options[i],()=>listen(i)));
      const send=action('Send take',()=>{if(selected!==undefined)complete(selected);});
      send.disabled=true;
    }else if(key!=='photo'){
      for(const i of [0,1] as const)action(job.options[i],()=>complete(i));
    }
  }
  const next=nextBooking(story);
  if(!story.planned)plan();else if(next)visit(next);else{scene.remove();done();return;}
  scene.showModal();
  gameWorld(scene);
}
