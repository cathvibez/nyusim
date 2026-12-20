import { gameWorld } from './gameWorld';
import { meeting, record } from '../content/orientation';
import { birthday, objects } from '../flight/birthday';
import { hasNumber, saveNumber } from '../game/contacts';
import { emit, persist, save } from '../game/state';
import { el } from './dom';
import { bubble, openHandset, phoneThread } from './handset';
import './orientation.css';

const notes=['C','D','E','G','A','C′'];
const pitch=[261.63,293.66,329.63,392,440,523.25];
const original=[2,3,4,1];
const sprite=(name:string,cls='')=>el('img',{className:cls,attrs:{src:'./sprites/'+name+'.png',alt:'',draggable:'false'}});

// Piano, bowed bass and a soft cup beat share one clock so the player's phrase
// keeps its rhythm even when the park renderer is busy.
export function music(){
  let context:AudioContext|undefined;
  function note(index:number,delay=0,bass=false,beat=false){
    if(!save.settings.music || !window.AudioContext)return;
    context??=new AudioContext();
    const ctx=context;
    if(ctx.state==='suspended')void ctx.resume();
    const t=ctx.currentTime+delay;
    const osc=ctx.createOscillator(),gain=ctx.createGain();
    osc.type=bass?'triangle':'sine';
    osc.frequency.value=beat?145:pitch[index]*(bass?.5:1);
    if(beat)osc.frequency.exponentialRampToValueAtTime(46,t+.085);
    gain.gain.setValueAtTime(.0001,t);
    gain.gain.linearRampToValueAtTime(bass?.055:.105,t+(bass?.09:.008));
    gain.gain.exponentialRampToValueAtTime(.0001,t+(beat?.12:bass?1.25:.83));
    osc.connect(gain).connect(ctx.destination);osc.start(t);osc.stop(t+1.3);
  }
  return {note,close:()=>{void context?.close();}};
}

export function openMeeting(done:()=>void){
  const event=meeting();
  if(!event){done();return;}
  const {day,options,result}=event;
  const week=record(),previous=week.choices;
  const sound=music();
  const scene=el('dialog',{className:'square-show',attrs:{'aria-label':event.scene}});
  const frame=el('div',{className:'square-frame'});
  const sceneArt=el('div',{className:'square-art'});
  const line=el('p',{attrs:{'aria-live':'polite'}});
  const controls=el('div',{className:'square-controls'});
  const title=el('header',{},[el('small',{text:'DAY '+day+'　/　WELCOME WEEK'}),el('b',{text:event.scene})]);
  const later=el('button',{className:'square-later',text:'Later',onClick:finish});
  frame.append(title,sceneArt,line,controls,later);scene.append(frame);document.body.append(scene);
  const timers:number[]=[];
  function finish(){
    if(!scene.open)return;
    for(const timer of timers)clearTimeout(timer);
    sound.close();scene.close();scene.remove();done();
  }
  scene.oncancel=e=>{e.preventDefault();finish();};
  scene.onkeydown=e=>e.stopPropagation();
  const arch=el('div',{className:'show-arch'},[sprite('landmark_arch_upper_canopy'),sprite('landmark_arch_lower_piers')]);
  const june=el('div',{className:'cellist'},[sprite('npc_june'),el('i'),el('em')]);
  const group=el('div',{className:'ensemble'},[june]);
  sceneArt.append(sprite('tree_oak','tree-left'),sprite('tree_london_plane','tree-right'));
  const view=el('div',{className:'venue'});
  sceneArt.append(view,group);
  function backdrop(atArch:boolean){
    view.replaceChildren(atArch?arch:sprite('landmark_fountain','show-fountain'));
  }
  backdrop(day===3||previous[3]===0);
  if(day===5)sceneArt.append(sprite('prop_chess_table_set','show-prop'));
  if(day===7)sceneArt.append(sprite('prop_halal_cart','show-prop'));
  if(day===2||day===4||day===9)group.prepend(sprite('prop_piano','show-piano'));
  if(day===7||day===9&&previous[7]===0)group.append(sprite('npc_maya','show-maya'));
  if(day===9&&previous[6]===1)group.append(sprite('npc_vee','show-guest'),sprite('npc_ari','show-guest'));
  if(day===6||day===9){
    const poster=el('span',{className:'gig-poster',text:previous[6]===1?'OPEN JAM':'JUNE & FRIENDS'});
    poster.append(el('small',{text:previous[3]===0?'BY THE ARCH':'AT THE FOUNTAIN'}));sceneArt.append(poster);
  }
  if(day===8)sceneArt.append(sprite('item_smartphone','show-prop'));
  const score=el('div',{className:'show-score'});
  const tune=day===4?[]:[...(week.tune??original)];
  const beats=previous[5]===0?.31:.49;
  function scoreNotes(){
    score.replaceChildren(...Array.from({length:4},(_,i)=>el('b',{text:notes[tune[i]]??'·'})));
  }
  function action(text:string,run:()=>void){
    const b=el('button',{text,onClick:run});controls.append(b);return b;
  }
  function complete(index:number){
    previous[day]=index;
    if(day===4)week.tune=tune.slice();
    if(!hasNumber('june'))saveNumber('june');
    persist();emit('todo');
    later.hidden=true;
    controls.replaceChildren();
    line.textContent=result[index];
    if(day===6)sceneArt.querySelector('.gig-poster')!.firstChild!.textContent=options[index].toUpperCase();
    if(day===9){
      if(previous[8]===0)line.textContent+=' Grandma is waving at the phone with both hands.';
      if(previous[8]===1)line.textContent+=' You save the recording for Dad, tuning and all.';
      action('Encore',play);
    }
    action('Back to the Square',finish).focus();
  }
  function play(){
    controls.replaceChildren();later.textContent='Leave';
    sceneArt.classList.add('performing');
    const echo=previous[3]===0;
    line.textContent=previous[2]===1?'You give June her cue from the edge of the crowd.':'Four notes on the keys. June answers on the cello.';
    const keys=el('div',{className:'show-keys'});
    controls.append(keys);
    notes.forEach((name,i)=>keys.append(el('button',{text:name,attrs:{'aria-label':'Play '+name},onClick:()=>sound.note(i)})));
    line.textContent+=' Play along if you like.';
    const bars=4;
    for(let j=0;j<bars*4;j++){
      const i=j%4,t=j*beats;
      const note=tune[j>=8&&j<12?3-i:i];
      if(j<4||j>=8||previous[6]===1)sound.note(note,t);
      if(j>=4)sound.note(tune[i],t,true);
      if(echo)sound.note(note,t+.17,true);
      if(previous[7]===0)sound.note(0,t,false,true);
      timers.push(window.setTimeout(()=>{
        [...score.children].forEach((x,k)=>x.classList.toggle('current',i===k));
      },t*1000));
    }
    timers.push(window.setTimeout(()=>{
      sceneArt.classList.remove('performing');complete(0);
    },bars*4*beats*1000));
  }
  line.textContent=event.line;
  if(!hasNumber('june'))line.textContent='“I’m June. I saw you at JFK!” '+event.line;
  if(day===5){
    const preview=el('div',{className:'tempo-preview'});
    for(const [label,speed] of [['Hear quick',.31],['Hear slow',.49]] as const){
      preview.append(el('button',{text:label,onClick:()=>tune.forEach((n,k)=>sound.note(n,k*speed))}));
    }
    controls.append(preview);
  }
  if(day===4||day===9){
    frame.insertBefore(score,line);scoreNotes();
  }
  if(day===4){
    const keys=el('div',{className:'show-keys'});
    const keep=action(options[0],()=>complete(0));
    keep.disabled=true;
    action('Listen',()=>tune.forEach((n,k)=>sound.note(n,k*.42)));
    const clear=action(options[1],()=>{tune.length=0;scoreNotes();keep.disabled=true;});
    controls.prepend(keys);
    notes.forEach((name,i)=>{
      keys.append(el('button',{text:name,attrs:{'aria-label':'Play '+name},onClick:()=>{
        if(tune.length===4)tune.shift();
        tune.push(i);sound.note(i);scoreNotes();keep.disabled=tune.length!==4;
      }}));
    });
    clear.title='Clear the four notes';
  } else if(day===9)action(options[0],play);
  else options.forEach((label,i)=>action(label,()=>{
    if(day===3)backdrop(i===0);
    if(day===5)tune.forEach((n,k)=>sound.note(n,k*(i===0?.31:.49)));
    complete(i);
  }));
  scene.showModal();
  gameWorld(scene);
  controls.querySelector('button')?.focus({preventScroll:true});
}

export function familyCall(done:()=>void){
  const week=record();
  const sound=music();
  const {screen,close}=openHandset('Call from home',()=>{sound.close();done();});
  const thread=phoneThread(screen,'一家人 ❤️');
  const footer=el('footer',{className:'phone-replies'});
  thread.append(el('div',{className:'home-ringing'},[el('b',{text:'妈妈'}),el('span',{text:'Mom & Dad　·　Incoming call'})]),footer);
  function reply(text:string,run:()=>void){
    const button=el('button',{text,onClick:run});footer.append(button);return button;
  }
  const scroll=()=>{footer.querySelector('button')?.focus();screen.scrollTop=screen.scrollHeight;};
  reply('Answer',()=>{
    thread.replaceChildren();
    if(save.birthdayPhoto){
      const photo=birthday(objects.indexOf(save.birthdayPhoto.object));
      photo.className='call-photo';
      photo.setAttribute('aria-label','First birthday · '+save.birthdayPhoto.object);
      thread.append(photo);
    }
    (week.tune??original).forEach((n,i)=>sound.note(n,i*.31));
    if(week.choices[9]!==undefined && week.choices[8]!==undefined)
      thread.append(bubble(week.choices[8]===0?'Grandma stayed up for the whole concert.':'Dad keeps playing your song in the kitchen.',{sender:'妈妈 · Mom'}));
    if(save.birthdayPhoto){
      const {place,object}=save.birthdayPhoto;
      thread.append(bubble('I found my birthday photo. I still have it in my '+place+'. Did I really pick the '+object.toLowerCase()+'?',{sent:true}));
    }
    thread.append(bubble('Are you somewhere you can talk? We need to tell you what’s happening at home.',{sender:'爸爸 · Dad'}),footer);
    footer.replaceChildren();
    reply('I’m here. What happened?',()=>{
      thread.replaceChildren(bubble('The family business is in trouble. Our biggest customer hasn’t paid us. We had to borrow money to cover payroll.',{sender:'爸爸 · Dad'}),
        bubble('Keep what we sent. We can’t promise another transfer this semester.',{sender:'妈妈 · Mom'}),footer);
      footer.replaceChildren();
      const options=[
        ['plan','How long does my money need to last?','Let’s look at tuition together tomorrow. Tonight, write down your rent and meals.'],
        ['stay','Should I come home?','Stay in New York. We want you in class on Monday. Call Grandma when you wake up.'],
        ['listen','Can we stay on the phone a little longer?','Of course, 宝贝. I’ll put the kettle on. You can tell us about the park.'],
      ] as const;
      for(const [key,label,response] of options)reply(label,()=>{
        week.call=key;persist();emit('todo');
        thread.replaceChildren(bubble(label,{sent:true}),bubble(response,{sender:'妈妈 · Mom'}),footer);
        footer.replaceChildren();
        reply('End call',close);scroll();
      });
      scroll();
    });
    scroll();
  }).focus();
}
