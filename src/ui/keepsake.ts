import { gameWorld } from './gameWorld';
import { deskObjects, essayFee, officeMessage, type Keepsake } from '../content/keepsake';
import type { PrintStory } from '../content/prints';
import { birthday, objects } from '../flight/birthday';
import { addMoney, currentDay, emit, persist, save } from '../game/state';
import { el } from './dom';
import { officeArt } from './officeArt';
import { panorama } from './photoDesk';
import './keepsake.css';

type Edition=NonNullable<Keepsake['edition']>;
export function spread(story:PrintStory,edition:Edition){
  const item=deskObjects[story.memory!];
  const old=save.birthdayPhoto;
  const photo=edition==='family'?birthday(old?objects.indexOf(old.object):-1):panorama(story.pan??50);
  return el('article',{className:'keepsake-page '+edition},[
    el('small',{text:edition==='family'?'给爸爸妈妈　 /　 FOR MOM & DAD':'THE SQUARE DAILY · PHOTO ESSAY'}),
    el('b',{text:item.title}),
    el('div',{className:'keepsake-pair'},[el('div',{},[officeArt(story.memory!)]),photo]),
    el('span',{text:item.caption}),
  ]);
}

export function openKeepsake(story:PrintStory,done:()=>void){
  const scene=el('dialog',{className:'square-show keepsake',attrs:{'aria-label':'The old office'}});
  const frame=el('div',{className:'square-frame'});
  const stage=el('div',{className:'keepsake-stage'});
  const line=el('p',{attrs:{'aria-live':'polite'}});
  const controls=el('div',{className:'square-controls'});
  const finish=()=>{if(scene.open){scene.close();scene.remove();done();}};
  const later=el('button',{className:'square-later',text:'Later',onClick:finish});
  const title=el('header',{},[el('small',{text:story.memory?'BOBST　 /　 PHOTO DESK':'爸爸　 /　 ONE PHOTO'}),el('b',{text:story.memory?'Two pictures, one story':'The old office'})]);
  frame.append(title,stage,line,controls,later);scene.append(frame);document.body.append(scene);
  scene.oncancel=e=>{e.preventDefault();finish();};scene.onkeydown=e=>e.stopPropagation();
  function button(text:string,onClick:()=>void){
    const b=el('button',{text,onClick});controls.append(b);return b;
  }
  function saved(){
    later.remove();controls.replaceChildren();button('Back to the Square',finish).focus();
  }
  if(!story.memory){
    const desk=el('div',{className:'old-office'},[el('i',{className:'office-box'})]);
    stage.append(desk);line.textContent=officeMessage(story);
    controls.append(el('small',{text:'Pick something in the photo to ask Dad about.'}));
    for(const key of Object.keys(deskObjects) as (keyof typeof deskObjects)[]){
      const item=deskObjects[key];
      const prop=el('button',{className:'office-'+key,attrs:{'aria-label':item.name,'aria-pressed':'false'},onClick:()=>{
        if(story.memory)return;
        for(const node of desk.querySelectorAll('button'))node.setAttribute('aria-pressed',String(node===prop));
        line.textContent=item.question;controls.replaceChildren();
        button('Ask Dad',()=>{
          if(story.memory)return;
          story.memory=key;story.asked=currentDay();persist();emit('todo');
          desk.querySelectorAll('button').forEach(b=>b.disabled=true);
          line.textContent=item.answer;saved();
        });
      }},[officeArt(key)]);
      desk.append(prop);
    }
  }else{
    const item=deskObjects[story.memory];
    function preview(edition:Edition){
      const paper=edition==='paper';
      stage.replaceChildren(spread(story,edition));controls.replaceChildren();
      line.textContent=paper
        ? 'Dad writes, “You can tell that story. Leave our names and family pictures out.” The paper offers $'+essayFee+'.'
        : 'The birthday picture stays between you and your parents. You can also try a version with your park photo for the paper.';
      button(paper?'Try family copy':'Try newspaper',()=>preview(paper?'family':'paper'));
      button(paper?'Publish · +$'+essayFee:'Send to family',()=>{
        if(story.edition)return;
        story.edition=edition;
        if(paper)addMoney(essayFee);else persist();
        emit('todo');
        line.textContent=paper?'Your essay runs without names. Dad asks for two copies, one for each desk in the new office.　+$'+essayFee:item.reply;
        saved();
      });
    }
    preview('family');
  }
  scene.showModal();
  gameWorld(scene);
}
