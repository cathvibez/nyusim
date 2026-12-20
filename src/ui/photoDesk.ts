import { gameWorld } from './gameWorld';
import { angleFor, fee, referrals, type PrintStory } from '../content/prints';
import { addMoney, currentDay, emit, persist, save } from '../game/state';
import { el } from './dom';
import './photoDesk.css';

// Apply the same parallax to the finder, review, newspaper and album.
function frameStrip(strip: HTMLElement, pan: number) {
  strip.style.left = -2 * pan + '%';
  strip.style.setProperty('--pan-offset', (50 - pan) / 50 + '');
}

// One continuous three-frame scene. Store only the crop so it can be reprinted at any size.
export function panorama(pan:number){
  const strip=el('div',{className:'desk-strip'});
  function place(name:string,x:number,y:number,h:number){
    const img=el('img',{attrs:{src:'./sprites/'+name+'.png',alt:'',draggable:'false'}});
    Object.assign(img.style,{bottom:y+'%',height:h+'%'});
    // The fountain is the focus plane. Nearer subjects cross the frame faster.
    const drift = (24 - y) * .16;
    img.style.left = `calc(${x}% + var(--pan-offset) * ${drift}%)`;
    strip.append(img);
  }
  for(const x of [2,11,27,34,65,72,93,99])place(x%2?'tree_oak':'tree_london_plane',x,27,84+x%17);
  place('landmark_fountain',50,24,68);
  place('npc_teddy',11,15,59);place('prop_chess_table_set',17,9,44);
  place('npc_local',23,14,55);
  for(const [x,y] of [[46,8],[51,12],[55,6]])place('critter_pigeon',x,y,15);
  place('critter_squirrel',34,8,24);
  place('vehicle_citibike',67,14,28);
  place('npc_piano_guy',83,10,70);
  frameStrip(strip, pan);
  return el('div',{className:'desk-shot'},[strip]);
}

export function issue(story:PrintStory){
  const pan=story.pan??50,angle=angleFor(pan);
  return el('article',{className:'desk-issue'},[
    el('strong',{text:'The Square Daily'}),el('small',{text:'CAMPUS　 /　 DAY '+(story.submitted!+1)+'　 /　 NEW YORK'}),
    panorama(pan),el('b',{text:angle.title}),el('span',{text:angle.caption}),
  ]);
}

export function photoDesk(story:PrintStory,done:()=>void){
  const scene=el('dialog',{className:'square-show desk',attrs:{'aria-label':'The Square Daily'}});
  const frame=el('div',{className:'square-frame'});
  const stage=el('div',{className:'desk-stage'});
  const line=el('p',{attrs:{'aria-live':'polite'}});
  const buttons=el('div',{className:'square-controls'});
  const finish=()=>{if(scene.open){scene.close();scene.remove();done();}};
  const later=el('button',{className:'square-later',text:'Later',onClick:finish});
  const title=el('b',{text:story.submitted?'In print':'Your first assignment'});
  frame.append(el('header',{},[el('small',{text:'THE SQUARE DAILY'}),title]),stage,line,buttons,later);
  scene.append(frame);document.body.append(scene);
  scene.oncancel=e=>{e.preventDefault();finish();};
  scene.onkeydown=e=>e.stopPropagation();
  function action(text:string,onClick:()=>void){
    const button=el('button',{text,onClick});buttons.append(button);return button;
  }
  let pan=story.photo==='close'?100:50;
  function camera(){
    title.textContent='Morning in the Square';
    const shot=panorama(pan);
    const strip=shot.firstElementChild as HTMLElement;
    const dial=el('input',{attrs:{type:'range',min:'0',max:'100',value:String(pan),'aria-label':'Pan camera'}});
    function aim(value:number){
      pan=Math.max(0,Math.min(100,Math.round(value)));
      frameStrip(strip, pan);dial.value=String(pan);
      dial.setAttribute('aria-valuetext',angleFor(pan).title);
    }
    dial.oninput=()=>aim(dial.valueAsNumber);
    let start=0;
    shot.onpointerdown=e=>{shot.setPointerCapture(e.pointerId);start=e.clientX+pan*shot.clientWidth/50;};
    shot.onpointermove=e=>{if(shot.hasPointerCapture(e.pointerId))aim((start-e.clientX)*50/shot.clientWidth);};
    aim(pan);shot.classList.add('desk-finder');
    stage.replaceChildren(shot,dial);buttons.replaceChildren();
    line.textContent='Drag across the park to frame your shot.';
    action('Take photo',()=>{
      stage.replaceChildren(panorama(pan));title.textContent=angleFor(pan).title;
      line.textContent=angleFor(pan).caption;buttons.replaceChildren();
      action('Retake',camera);
      action('Send to editor',()=>{
        if(story.submitted)return;
        story.submitted=currentDay();story.pan=pan;persist();emit('todo');
        line.textContent='“We’re running it tomorrow. Pick up your copy and $'+fee+' at Bobst.”';
        buttons.replaceChildren();later.remove();action('Back to the Square',finish).focus();
      }).focus();
    });
    dial.focus();
  }
  if(!story.submitted){
    stage.append(panorama(pan));
    line.textContent='“'+referrals[story.route]+' Can you get me one frame of the park waking up? We pay $'+fee+'.”';
    action('Pick up camera',camera);
  }else{
    stage.append(issue(story));
    line.textContent='Your first photo in print. Who gets the first copy?';
    for(const [recipient,label] of [['home','Send home'],['june','Send to June'],['self','Keep it']] as const){
      action(label,()=>{
        if(story.sentTo)return;
        story.sentTo=recipient;story.collected=currentDay();addMoney(fee);emit('todo');
        const reply=recipient==='home'
          ? save.birthdayPhoto?.object==='Camera'?'Mom sends back your first birthday photo. “You picked the camera twice.”':angleFor(story.pan??50).reply
          : recipient==='june'?'June sends a picture of the clipping taped to her cello case.':'You fold it along the margin and slip it behind the birthday photograph.';
        line.textContent=reply+'　+$'+fee+' · Photo fee';
        buttons.replaceChildren();later.remove();action('Back to the Square',finish).focus();
      });
    }
  }
  scene.showModal();
  gameWorld(scene);
}
