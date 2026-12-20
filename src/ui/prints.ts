import { photoDesk } from './photoDesk';
import { printCost, printPlans, type PrintStory } from '../content/prints';
import { addMoney, currentDay, emit, persist, save } from '../game/state';
import { el } from './dom';
import { bubble, openHandset, phoneThread } from './handset';
import './prints.css';

export function printMessage(done:()=>void){
  const week=save.week!;
  const {screen,close}=openHandset('June · Photos',done);
  const thread=phoneThread(screen,'June');
  const controls=el('footer',{className:'phone-replies'});
  const concert=week.choices[9]!==undefined;
  const title=concert?'Concert prints':'Park prints';
  const receipt=el('div',{className:'print-slip'},[
    el('b',{text:title}),el('span',{text:'24 × $2.00'}),el('strong',{text:'$'+printCost+'.00'}),
  ]);
  thread.append(bubble(concert?'The concert photos came in! You said you wanted a set for everyone. Still want me to order them?':'I got the pictures from the Square. Want to print a set for everyone?',{sender:'June'}),receipt,
    bubble({plan:'Dad and I are going over tuition tonight. I still haven’t told June.',stay:'Grandma asked if I’d made any friends. I told her about June.',listen:'Last night I could hear Mom put the kettle on. Neither of us hung up.'}[week.call!],{sender:'You · unsent'}),controls);
  function button(text:string,run:()=>void){
    const b=el('button',{text,onClick:run});controls.append(b);return b;
  }
  function commit(route:PrintStory['route'],message:string,response:string){
    if(week.prints||route==='prints'&&save.money<printCost)return;
    week.prints={route,day:currentDay()};
    if(route==='prints')addMoney(-printCost);else persist();
    emit('todo');
    thread.replaceChildren(bubble(message,{sent:true}),bubble(response,{sender:'June'}),controls);
    controls.replaceChildren();button('Put phone away',close).focus();
  }
  function choices(){
    controls.replaceChildren();
    const order=button('Review print order',()=>{
      controls.replaceChildren();
      controls.append(el('b',{text:'Wallet $'+save.money.toFixed(2)+' → $'+(save.money-printCost).toFixed(2)}));
      button('Pay $48',()=>commit('prints','I’ve got the prints.','I’ll bring the envelopes. Meet me under the Arch tomorrow?')).focus();
      button('Go back',choices);
    });
    if(save.money<printCost){order.disabled=true;order.textContent='Need $48 for prints';}
    button('Tell June about home',()=>commit('share','Things are bad at home. I need to watch what I spend. Can we make something ourselves?','Of course. Bobst tomorrow? I’ll bring scissors. And you can tell me as much or as little as you want.'));
    button('Suggest a shared album',()=>commit('digital','Let’s make a shared album so everyone can add their own.','Yes! Meet me by the piano tomorrow. I have a picture you need to see.'));
    screen.scrollTop=0;
  }
  choices();
}

export function printArt(photo:NonNullable<PrintStory['photo']>){
  const image=(name:string)=>el('img',{attrs:{src:'./sprites/'+name+'.png',alt:''}});
  const arch=save.week?.choices[3]===0;
  const wide=photo==='wide';
  return el('span',{className:'print-art print-'+photo},wide?
      [image('tree_oak'),...(arch?[image('landmark_arch_upper_canopy'),image('landmark_arch_lower_piers')]:[image('landmark_fountain')])]:
      [image('npc_jess'),el('i')]);
}

export function choosePrint(done:()=>void){
  const story=save.week!.prints!;
  if(story.photo)return photoDesk(story,done);
  const plan=printPlans[story.route];
  const scene=el('dialog',{className:'square-show',attrs:{'aria-label':'Our first week'}});
  const shots=el('div',{className:'print-pair'});
  const line=el('p',{text:plan.line,attrs:{'aria-live':'polite'}});
  const controls=el('div',{className:'square-controls'});
  const finish=()=>{scene.close();scene.remove();done();};
  const later=el('button',{className:'square-later',text:'Later',onClick:finish});
  const header=el('header',{},[el('small',{text:plan.pin}),el('b',{text:'Our first week'})]);
  scene.append(el('div',{className:'square-frame'},[header,shots,line,controls,later]));
  scene.oncancel=e=>{e.preventDefault();finish();};
  scene.onkeydown=e=>e.stopPropagation();
  for(const photo of ['wide','close'] as const){
    const wide=photo==='wide';
    const shot=el('button',{onClick:()=>{
      shots.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b===shot)));
      line.textContent=wide?'“Look at that light. I forgot how late we stayed.”':'“When did you take this?” June laughs. “I thought you were fixing the timer.”';
      controls.replaceChildren(el('button',{text:({prints:'Put it on top',share:'Fold the cover',digital:'Set album cover'})[story.route],onClick:()=>{
        story.photo=photo;story.photoDay=currentDay();persist();emit('todo');finish();
      }}));
    }},[printArt(photo),wide?'The Square':'You & June']);
    shots.append(shot);
  }
  document.body.append(scene);scene.showModal();
}
