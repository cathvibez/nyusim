import { gameWorld } from './gameWorld';
import { advanceMinutes, currentDay, persist, save } from '../game/state';
import { el } from './dom';
import './parkBoards.css';

export type Board = 'paint'|'desk'|'lost';
const titles = {paint:'Under the oak',desk:'One truck left',lost:'Finders Keepers'};
const colors = ['#352c4b','#e76b50','#f8bc47','#fff6dc','#478859','#38799d','#ab77af'];
const button = (text:string, onClick:()=>void) => el('button',{text,onClick});

export function painting(src?:string) {
  const canvas=el('canvas',{className:'park-paint',attrs:{'aria-label':'Washington Square · painting'}});
  canvas.width=112;
  canvas.height=72;
  const ctx=canvas.getContext('2d')!;
  if(src){
    const img=new Image();
    img.onload=()=>ctx.drawImage(img,0,0);
    img.src=src;
    return canvas;
  }
  function rect(color:string,x:number,y:number,w:number,h:number) {
    ctx.fillStyle=color;
    ctx.fillRect(x,y,w,h);
  }
  rect('#98cbd9',0,0,112,72);
  rect('#ffddaa',0,31,112,26);
  rect('#99ae66',0,52,112,20);
  for(let y=0;y<16;y++) rect('#eab985',39-y*2,56+y,34+y*4,1);
  for(const x of [0,19,74,95]){
    rect('#755149',x+6,30,4,26);
    for(let i=0;i<5;i++) rect(i%2?'#558864':'#78a564',x-6+i*2,28-i*4,28-i*4,15);
  }
  for(const x of [35,63]){
    rect('#bda294',x,18,14,38);
    rect('#ffebc8',x,18,11,36);
    rect('#d6b9a2',x-1,51,15,4);
  }
  for(let i=0;i<6;i++) rect('#ffebc8',46+i,21,20-i*2,13-i);
  rect('#ffebc8',34,12,44,10);
  rect('#bda294',32,19,48,2);
  rect('#ffefcd',32,11,48,3);
  return canvas;
}

export function parkBoard(kind:Board,done:()=>void) {
  const dialog=el('dialog',{className:'square-show park-study',attrs:{'aria-label':titles[kind]}});
  const close=()=>{dialog.close();dialog.remove();done();};
  const later=button('Later',close);
  later.className='square-later';
  const note=el('p',{attrs:{'aria-live':'polite'}});
  const area=el('div',{className:'park-work'});
  const controls=el('div',{className:'square-controls'});
  const frame=el('div',{className:'square-frame'},[
    el('header',{},[el('small',{text:'WASHINGTON SQ  /  15 MIN'}),el('b',{text:titles[kind]})]),
    later,note,area,controls,
  ]);
  dialog.append(frame);
  dialog.oncancel=e=>{e.preventDefault();close();};
  const finish=(line:string)=>{
    advanceMinutes(15);
    persist();
    later.remove();
    area.replaceChildren();
    note.textContent=line;
    controls.replaceChildren(button('Back to the park',close));
  };
  if(kind==='paint'){
    note.textContent='Drag to paint over Hazel’s sketch. What would you add to the Square?';
    const canvas=painting();
    const ctx=canvas.getContext('2d')!;
    const history:ImageData[]=[];
    let ink=colors[0];
    const palette=el('div',{className:'park-palette'});
    colors.forEach((color,i)=>{
      const swatch=button('',()=>{
        ink=color;
        for(const b of palette.children)b.setAttribute('aria-pressed',String(b===swatch));
      });
      swatch.setAttribute('aria-label',['Ink','Poppy','Gold','Cream','Leaf','Lake','Lilac'][i]);
      swatch.setAttribute('aria-pressed',String(i===0));
      swatch.style.background=color;
      palette.append(swatch);
    });
    const undo=button('Undo',()=>{
      ctx.putImageData(history.pop()!,0,0);
      undo.disabled=keep.disabled=!history.length;
    });
    const keep=button('Sign & keep',()=>{
      const s=save.park ??= {};
      s.art=canvas.toDataURL();
      s.painted=currentDay();
      finish('Hazel slips a photo into your Polaroids. “That dad by the Arch kept looking over your shoulder. Show him tomorrow.”');
      area.append(painting(s.art));
    });
    undo.disabled=keep.disabled=true;
    let lastX=0,lastY=0;
    function draw(e:PointerEvent,start:boolean) {
      const r=canvas.getBoundingClientRect();
      const x=Math.floor((e.clientX-r.left)*canvas.width/r.width);
      const y=Math.floor((e.clientY-r.top)*canvas.height/r.height);
      if(start){lastX=x;lastY=y;}
      const steps=Math.max(1,Math.abs(x-lastX),Math.abs(y-lastY));
      ctx.fillStyle=ink;
      for(let i=1;i<=steps;i++)ctx.fillRect(Math.round(lastX+(x-lastX)*i/steps),Math.round(lastY+(y-lastY)*i/steps),2,2);
      lastX=x;lastY=y;
    }
    canvas.onpointerdown=e=>{
      if(!e.isPrimary)return;
      canvas.setPointerCapture(e.pointerId);
      history.push(ctx.getImageData(0,0,112,72));
      if(history.length>40)history.shift();
      undo.disabled=keep.disabled=false;
      draw(e,true);
    };
    canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))draw(e,false);};
    area.append(canvas,palette);
    controls.append(undo,keep);
  } else if(kind==='desk'){
    note.textContent='Start at 9. Deliver flowers by 11 and ice by noon. Pick up a key before unloading the piano. Finish by 2.';
    const jobs=['♜ Piano · 2h','♞ Ice · 1h','♝ Key · 1h','♟ Flowers · 1h'];
    const order:number[]=[];
    const route=el('div',{className:'park-route'});
    const tray=el('div',{className:'park-tray'});
    tray.classList.add('park-chess');
    area.append(route,tray);
    const hint=el('p',{attrs:{'aria-live':'polite'}});
    area.append(hint);
    function render(){
      const sequence=order.concat(jobs.map((_,i)=>i).filter(i=>!order.includes(i)));
      const slots=order.flatMap(i=>i===0?[i,i]:[i]);
      route.replaceChildren(...['9','10','11','12','1'].map((hour,i)=>
        el('div',{},[el('small',{text:hour+(i<3?' AM':' PM')}),el('b',{text:jobs[slots[i]]?.[0] ?? '·'})])));
      tray.replaceChildren(...sequence.map(i=>{
        const slot=order.indexOf(i);
        const piece=button((slot<0?'':(slot+1)+'. ')+jobs[i],()=>{
          if(slot<0)order.push(i);else order.splice(slot,1);
          render();
        });
        piece.setAttribute('aria-pressed',String(slot>=0));
        return piece;
      }));
      const arrival=(i:number)=>order.indexOf(i)+1+Number(order.indexOf(0)>=0 && order.indexOf(0)<order.indexOf(i));
      const issue=order.includes(0) && (order.indexOf(2)<0 || order.indexOf(2)>order.indexOf(0))?'The piano is outside a locked door.':
        arrival(3)>2?'Flowers missed the wedding.':arrival(1)>3?'The ice melted.':'';
      hint.textContent=issue || (order.length===4?'All stops on time.':'Tap pieces in order. Tap again to pull one out.');
      send.disabled=!!issue || order.length!==4;
    }
    const send=button('Dispatch',()=>{
      (save.park ??= {}).pitch=currentDay();
      finish('Vee snaps a photo of the board. “The Professor at the next table used to be my boss. Ask him tomorrow about the summer openings.”');
    });
    controls.append(send);
    render();
  } else {
    note.textContent='Three identical cases. Build a claim form with just two questions. Each owner needs a unique pair of answers.';
    const fields=['Color','Found near','Sticker','Day'];
    const rows=[['White','Arch','Star','Tue'],['White','Oak','Star','Tue'],['White','Arch','Moon','Tue']];
    const selected=new Set<number>();
    const list=el('div',{className:'park-list'});
    const tray=el('div',{className:'park-tray'});
    area.append(tray,list);
    const send=button('Test matches',()=>{
      (save.park ??= {}).trial=currentDay();
      finish('Three matches. Ari writes both questions on a napkin. “Reggie at Silver runs lost and found. Let’s see if he’ll try it tomorrow.”');
    });
    controls.append(send);
    function render(){
      tray.replaceChildren(...fields.map((field,i)=>{
        const pick=button(field,()=>{
          if(selected.has(i))selected.delete(i);else selected.add(i);
          render();
        });
        pick.disabled=!selected.has(i)&&selected.size===2;
        pick.setAttribute('aria-pressed',String(selected.has(i)));
        return pick;
      }));
      const keys=rows.map(row=>Array.from(selected,i=>row[i]).join(' · '));
      list.replaceChildren(...rows.map((row,i)=>{
        const unique=keys.indexOf(keys[i])===keys.lastIndexOf(keys[i]);
        return el('div',{className:'park-claim'},[
          el('b',{text:i===2?'☾':'★'}),
          ...row.map((value,j)=>el(selected.has(j)?'mark':'span',{text:value})),
          el('strong',{text:unique?'✓':'?'}),
        ]);
      }));
      send.disabled=selected.size!==2 || new Set(keys).size!==rows.length;
    }
    render();
  }
  document.body.append(dialog);
  dialog.showModal();
  gameWorld(dialog);
}
