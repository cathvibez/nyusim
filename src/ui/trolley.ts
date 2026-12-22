import { formatMoney } from '../game/money';
import { luggageArt } from '../flight/luggage';
import { handling, columns, drop, gift, luggage, porterFee, purse, risk, rows, shopping, size, without, type Placement } from '../game/trolley';
import { el } from './dom';
import './trolley.css';

export type AirportProgress = { met:boolean; helped:boolean; porter:boolean; hooked:boolean; strap?:number; stack:Placement[] };
export function loadTrolley(host:HTMLElement, state:AirportProgress, money:number, save:()=>void,
  exit:()=>void, back:()=>void, chime:(hz:number)=>void) {
  const board=el('section',{className:'pack'});
  board.innerHTML=`
    <header><small>JFK　/　04</small><b>One trolley, seven things</b><span></span></header>
    <div class="pack-stage">
      <div class="cart">
        <div class="rack"><button class="hook" aria-label="Hang handbag"></button><div class="cargo"></div></div>
        <div class="wheels"><i></i><i></i></div>
      </div>
      <div class="floor"></div>
    </div>
    <div class="load-meter"><span></span><i></i><b></b></div>
    <div class="tip" role="status"></div>
    <div class="tools"></div><div class="helpers"></div>`;
  host.replaceChildren(board);
  const get=(s:string)=>board.querySelector<HTMLElement>(s)!;
  const cargo=get('.cargo'), floor=get('.floor'), rack=get('.rack'), tip=get('.tip');
  const hook=board.querySelector<HTMLButtonElement>('.hook')!;
  let selected=0, turned=false, busy=false;
  const packed=(id:number)=>state.stack.some(p=>p.id===id) || (id===purse && state.hooked) || (id===shopping && state.helped);
  const remaining=()=>luggage.findIndex((_,id)=>!packed(id));
  function action(parent:HTMLElement,label:string,fn:()=>void) {
    const b=el('button',{text:label,onClick:()=>{ if(!busy) fn(); }});
    parent.append(b); return b;
  }
  function prompt(title:string,line:string,yes:string,accept:()=>void) {
    const dialog=el('dialog',{className:'jfk-choice'},[el('b',{text:title}),el('p',{text:line})]);
    board.append(dialog);
    const close=()=>{dialog.close();dialog.remove();};
    action(dialog,yes,()=>{close();accept();});
    action(dialog,'Keep packing',close);
    dialog.oncancel=close;
    dialog.showModal();
  }
  function select(id:number) {
    selected=id;
    turned=state.stack.find(p=>p.id===id)?.turned??false;
    paint();
  }
  function update(line='') {
    save(); selected=remaining(); turned=false; paint(line);
  }
  function unload(id:number) {
    if(state.strap===id) delete state.strap;
    state.stack=without(state.stack,id);
    if(id===purse) state.hooked=false;
  }
  function place(id:number,col:number) {
    const stack=without(state.stack,id);
    const p=drop(stack,id,col,turned);
    if(!p) {tip.textContent='Too tall here. Try turning the bag or shifting it over.';chime(166);return;}
    if(id===purse) state.hooked=false;
    state.stack=[...stack,p];
    const issue=state.stack.length>1?risk(state.stack,state.hooked):undefined;
    chime(issue?143:386+state.stack.length*38);
    update(issue?.message);
  }
  function hang() {
    if(busy) return;
    if(state.hooked || selected!==purse) {select(purse);return;}
    unload(purse); state.hooked=true;chime(580);update('The handbag hangs from the handle.');
  }
  hook.onclick=hang;
  function position(node:HTMLElement,p:Placement) {
    const {w,h}=size(p.id,p.turned);
    Object.assign(node.style,{left:p.x/columns*100+'%',bottom:p.y/rows*100+'%',width:w/columns*100+'%',height:h/rows*100+'%'});
  }
  function column(e:PointerEvent|MouseEvent,id:number) {
    const bounds=cargo.getBoundingClientRect(), w=size(id,turned).w;
    return Math.min(columns-w,Math.max(0,Math.round((e.clientX-bounds.left)/bounds.width*columns-w/2)));
  }
  function piece(id:number, placed?:Placement) {
    const b=el('button',{className:'piece',attrs:{'aria-label':luggage[id].name,'aria-pressed':String(selected===id)}});
    const rotated=id===selected?turned:placed?.turned??false;
    const art=luggageArt(id,rotated);
    b.append(art);
    if(placed) position(b,placed);
    else {
      const {w,h}=size(id,rotated);
      b.style.setProperty('--w',String(w)); b.style.setProperty('--h',String(h));
    }
    b.onclick=e=>{if(!busy && e.detail===0) select(id);};
    b.onpointerdown=e=>{
      if(busy || e.button!==0 || !e.isPrimary) return;
      b.setPointerCapture(e.pointerId);
      const startX=e.clientX,startY=e.clientY;
      const ghost=el('div',{className:'ghost'});
      const copy=art.cloneNode() as HTMLCanvasElement;
      copy.getContext('2d')!.drawImage(art,0,0);
      ghost.append(copy);
      const original=turned;
      let dragging=false;
      function move(ev:PointerEvent) {
        if(!dragging && Math.hypot(ev.clientX-startX,ev.clientY-startY)<6) return;
        if(!dragging && id===purse) hook.classList.add('ready');
        dragging=true; turned=rotated;
        const overHook=id===purse && document.elementFromPoint(ev.clientX,ev.clientY)?.closest('.hook');
        hook.classList.toggle('target',!!overHook);
        if(overHook) {
          ghost.remove();
          b.style.opacity='.55';
          return;
        }
        const bounds=cargo.getBoundingClientRect();
        const p=drop(without(state.stack,id),id,column(ev,id),turned);
        if(p && ev.clientX>=bounds.left-14 && ev.clientX<=bounds.right+14 && ev.clientY>=bounds.top-20 && ev.clientY<=bounds.bottom+20) {
          ghost.style.top="auto";position(ghost,p);cargo.append(ghost);
        } else {
          const {w,h}=size(id,turned);
          const unit=bounds.width/columns;
          Object.assign(ghost.style,{left:(ev.clientX-w*unit/2)+'px',top:(ev.clientY-h*unit/2)+'px',width:w*unit+'px',height:h*unit+'px',bottom:'auto'});
          board.append(ghost);
        }
        b.style.opacity='.55';
      }
      function clear() {
        hook.classList.remove('target');
        hook.classList.toggle('ready',selected===purse);
        ghost.remove();b.style.opacity='';b.onpointermove=b.onpointerup=b.onpointercancel=null;
      }
      b.onpointermove=move;
      b.onpointercancel=()=>{clear();turned=original;};
      b.onpointerup=ev=>{
        move(ev);
        const valid=ghost.parentNode===cargo;
        const dest=document.elementFromPoint(ev.clientX,ev.clientY);
        clear();
        if(!dragging) {if(selected!==id) select(id);return;}
        selected=id;
        if(id===purse && dest?.closest('.hook')) hang();
        else if(valid) place(id,column(ev,id));
        else if(placed && dest?.closest('.floor')) {unload(id);update();}
        else paint('Drop inside the trolley or tap an open column.');
      };
    };
    return b;
  }
  const rotate=action(get('.tools'),'↻ Rotate',()=>{
    const placed=state.stack.find(p=>p.id===selected);
    if(placed) {
      const rest=without(state.stack,selected);
      const next=drop(rest,selected,Math.min(placed.x,columns-size(selected,!turned).w),!turned);
      if(!next) {tip.textContent='No room to turn here. Take it off first.';return;}
      state.stack=[...rest,next];save();
    }
    turned=!turned; paint(risk(state.stack,state.hooked)?.message);
  });
  const remove=action(get('.tools'),'Take off',()=>{unload(selected);update();});
  const strap=action(get('.tools'),'Strap',()=>{
    if(!state.stack.some(p=>p.id===selected))return;
    if(state.strap===selected)delete state.strap;
    else state.strap=selected;
    save();chime(490);paint(state.strap===undefined?'Strap off.':'Secured for the turns.');
  });
  const push=action(get('.tools'),'Push trolley →',()=>test(false));
  action(get('.helpers'),'‹ Hall',back);
  const student=action(get('.helpers'),'Ask the student',()=>{
    prompt('The student with the cello',state.met?'“My turn to hold something.”':'“I’m June. NYU too? I can take the bag with the bear.”','Hand her the bag',()=>{
      unload(shopping);state.helped=true;state.met=true;update('June has the shopping bag.');});
  });
  const porter=action(get('.helpers'),'Hire a porter',()=>{
    if(money<porterFee) { tip.textContent='Not enough cash. June can help for free.'; return; }
    prompt('A second trolley',`Porter fee $${porterFee.toFixed(2)} · Wallet $${formatMoney(money)} → $${formatMoney(money-porterFee)}`,
      'Pay $'+porterFee.toFixed(2),()=>{state.porter=true;save();test(true);});
  });
  function test(hired:boolean) {
    if(busy) return;
    const issue=risk(state.stack,state.hooked);
    if(!hired && remaining()!==-1){tip.textContent='There’s still luggage on the floor.';return;}
    busy=true;
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    if(hired) {
      const overflow=luggage.flatMap((_,i)=>packed(i)?[]:[i]);
      // The porter also takes any case that would fall at the seam.
      while(risk(state.stack,state.hooked)) {
        const id=risk(state.stack,state.hooked)!.id;
        overflow.push(id);unload(id);
      }
      paint();
      const second=get('.cart').cloneNode(true) as HTMLElement;
      second.classList.add('second');
      second.querySelector('.cargo')!.replaceChildren(...overflow.map(id=>luggageArt(id)));
      second.querySelector('.hook')!.replaceChildren();
      second.inert=true;
      get('.pack-stage').append(second);
    }
    board.classList.add('rolling');
    board.classList.toggle('assisted',state.helped && !hired);
    if(issue && !hired) {
      const loose=cargo.querySelector<HTMLElement>('[data-item="'+issue.id+'"]')!;
      loose.classList.add('slip');
      window.setTimeout(()=>{
        board.classList.remove('rolling');busy=false;chime(100);unload(issue.id);
        update(luggage[issue.id].name+' slipped off. '+issue.message);
      },reduced?0:740);
      return;
    }
    tip.textContent=hired?'The porter follows with the second trolley.':state.helped?'June straightens the bear’s ear. “See you in the Square?”':'Next stop, passenger pickup!';
    chime(720);
    window.setTimeout(exit,reduced?350:1750);
  }
  function instruction() {
    if(selected<0) return state.strap===undefined?'Tap the wobbling bag to strap it down.':'Ready to roll.';
    const bag=luggage[selected];
    const hint=selected===purse?(state.hooked?'Take it off or tap a column.':'Tap the hook or a column.'):
      packed(selected)?'One strap for the whole load.':
      selected===gift?'Keep heavy cases off the gift.':'Drag it or tap a column.';
    return bag.name+' · '+bag.weight+' kg · '+hint;
  }
  function paint(line='') {
    floor.replaceChildren();cargo.replaceChildren();
    const {lean,sway,loose}=handling(state.stack,state.hooked,state.strap);
    const meter=get('.load-meter');
    meter.hidden=state.stack.length===0;
    get('.load-meter i').style.setProperty('--tilt',Math.max(4,Math.min(96,50+lean*41))+'%');
    get('.load-meter span').textContent=Math.abs(lean)<.14?'Balanced':lean<0?'Pulls left':'Pulls right';
    get('.load-meter b').textContent=sway>.72?'Top-heavy':'Low load';
    rack.style.transform='rotate('+Math.max(-3,Math.min(3,lean*1.8))+'deg)';
    get('.wheels').style.setProperty('--dip',Math.min(5,Math.abs(lean)*3)+'px');
    get('.wheels').classList.toggle('left',lean<0);
    hook.replaceChildren(el('i'),luggageArt(purse));
    hook.classList.toggle('hung',state.hooked);
    hook.setAttribute('aria-label',state.hooked?'Handbag on hook':'Hang handbag');
    hook.classList.toggle('ready',selected===purse);
    for(let i=0;i<columns;i++) {
      const slot=el('button',{attrs:{'aria-label':'Column '+(i+1)},className:'slot'});
      slot.onclick=()=>{
        if(busy || selected<0) return;
        place(selected,Math.min(i,columns-size(selected,turned).w));
      };
      cargo.append(slot);
    }
    for (const p of state.stack) {
      const b=piece(p.id,p);b.dataset.item=String(p.id);
      b.classList.toggle('strapped',state.strap===p.id);
      b.classList.toggle('at-risk',p.id===loose && remaining()===-1 && state.strap===undefined);
      cargo.append(b);
    }
    luggage.forEach((_,i)=>{if(!packed(i)) floor.append(piece(i));});
    if(state.helped) {
      const june=el('div',{className:'june',attrs:{'aria-label':'June holding the shopping bag'}},[luggageArt(shopping)]);
      floor.append(june);
    }
    const count=state.stack.length+Number(state.hooked)+Number(state.helped);
    get('header span').textContent=count+' / 7';
    rotate.disabled=selected<0 || state.hooked && selected===purse || luggage[selected].w===luggage[selected].h;
    remove.disabled=selected<0 || !packed(selected);
    strap.disabled=!state.stack.some(p=>p.id===selected);
    strap.textContent=state.strap===selected?'Unstrap':state.strap===undefined?'Strap':'Move strap';
    student.hidden=state.helped;
    porter.hidden=state.porter || (count===7 && !risk(state.stack,state.hooked));
    push.classList.toggle('loaded',count===7);
    tip.textContent=line || instruction();
  }
  update();
  if(state.porter) test(true);
}
