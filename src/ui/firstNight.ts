import { pixels } from '../flight/pixels';
import '../styles.css';
import { birthday, heirloom, objects, type Memory } from '../flight/birthday';
import { luggageArt } from '../flight/luggage';
import { el } from './dom';
import './firstNight.css';

export function firstNight(music=true,quiet=false):Promise<Memory>{
  return new Promise(resolve=>{
    const room=el('section',{className:'first-night',attrs:{role:'dialog','aria-label':'First night at Goddard Hall','aria-modal':'true'}});
    document.body.append(room);
    const reduced=quiet||matchMedia('(prefers-reduced-motion:reduce)').matches;
    if(reduced) room.classList.add('quiet');
    const layer=el('div',{className:'memory-stage'});
    const note=el('div',{className:'memory-line',attrs:{'aria-live':'polite'}});
    const actions=el('div',{className:'memory-actions'});
    room.append(layer,note,actions);
    const stop=new AbortController();
    let audio:AudioContext|undefined;
    function melody(notes:number[]){
      if(!music||!window.AudioContext)return;
      audio??=new AudioContext();
      void audio.resume();
      for(const [i,freq] of notes.entries()){
        const osc=audio.createOscillator(),gain=audio.createGain(),at=audio.currentTime+i*.33;
        osc.frequency.value=freq;osc.connect(gain).connect(audio.destination);
        gain.gain.setValueAtTime(0,at);gain.gain.linearRampToValueAtTime(.08,at+.015);
        gain.gain.exponentialRampToValueAtTime(.0001,at+1.5);
        osc.start(at);osc.stop(at+1.6);
      }
    }
    function button(host:HTMLElement,name:string,run:()=>void,cls=''){
      const b=el('button',{className:cls,attrs:{'aria-label':name},text:cls?'':name,onClick:run});
      host.append(b);return b;
    }
    function say(who:string,line:string){
      note.replaceChildren(el('b',{text:who}),el('span',{text:line}));
      actions.replaceChildren();
    }
    function next(label:string,run:()=>void){
      const b=button(actions,label,run);
      if(actions.childElementCount===1)b.focus({preventScroll:true});
    }
    layer.innerHTML='<div class="shade-window"><i></i></div><div class="schedule">NYU<br>MON　TUE　WED</div><div class="violet-id">NYU</div><div class="dorm-bed"><i></i></div><div class="desk-light"></div>';
    const trunk=button(layer,'Open cream trunk',unpack,'memory-trunk');
    trunk.append(luggageArt(1));
    say('Goddard Hall　·　11:47 PM','One last suitcase. The ribbon’s caught in the zipper.');
    next('Untie the red ribbon',unpack);

    function unpack(){
      trunk.disabled=true;trunk.replaceChildren(openCase());
      room.classList.add('unpacked');
      const bear=el('canvas',{className:'bed-bear'});bear.width=64;bear.height=64;
      const c=bear.getContext('2d')!,{round}=pixels(c);
      round('#382538',14,24,38,36,15);round('#c78451',16,26,34,32,14);
      round('#ffe0aa',23,32,20,22,10);
      for(const x of [6,43]){round('#382538',x,42,17,20,8);round('#da9b65',x+2,44,13,16,6);}
      c.drawImage(luggageArt(5),0,0,64,28,0,0,64,28);layer.append(bear);
      say('You','There. You get the window side.');
      next('Turn off the lamp',dream);
      const lamp=layer.querySelector<HTMLElement>('.desk-light')!;
      lamp.onclick=dream;lamp.style.cursor='pointer';
    }
    function openCase(){
      const box=el('canvas');box.width=132;box.height=96;
      const c=box.getContext('2d')!;
      const {round:q,rect:r}=pixels(c);
      q('#382538',1,1,130,66,6);q('#f0c495',4,4,124,60,4);
      q('#8b4b49',9,8,114,49,4);r('#b96c61',12,11,108,38);
      for(let x=15;x<119;x+=9)r('#f4a279',x,23,5,2);
      q('#382538',0,46,132,48,5);q('#ffe2a9',3,49,126,42,4);
      r('#8f504e',6,51,120,15);q('#e4c2e2',9,53,57,12,4);q('#80ada4',58,52,63,13,4);
      for(const x of [19,103]){r('#a46045',x,67,10,24);r('#523745',x-1,70,12,9);r('#ffd065',x+1,71,8,6);}
      r('#b93048',39,54,5,39);r('#ed5157',40,54,2,39);
      return box;
    }
    function dream(){
      melody([330,392,494,587,494]);
      room.classList.add('dream');layer.replaceChildren();
      const pocket=el('div',{className:'pocket'},[openCase()]);
      const print=button(layer,'Faded print',pick,'old-print');layer.prepend(pocket);
      print.textContent='一 周 岁';
      say('Somewhere in the dark','Something slips out of the front pocket.');
      next('Pick up the photograph',pick);
    }
    function pick(){
      layer.replaceChildren(el('div',{className:'inscription',text:'我们的小宝贝，一周岁快乐。\nHappy first birthday, our little treasure.'}));
      say('You','Mom really packed this?');
      next('Turn it over',family);
    }
    function family(){
      const print=el('div',{className:'family-print'},[birthday()]);
      layer.replaceChildren(print);
      say('妈妈　·　宝宝，长大了想做什么呀？','What do you want to be when you grow up, sweetheart?');
      if(!reduced){
        window.setTimeout(()=>{if(print.isConnected)print.replaceChildren(birthday(-1,true));},650);
        window.setTimeout(()=>{if(print.isConnected)print.replaceChildren(birthday());},920);
      }
      next('Look around',crawl);
    }
    let selected=-1;
    function crawl(){
      room.classList.add('crawling');
      const family=el('div',{className:'family-print'},[birthday(-1,false,true)]);
      const cloth=el('div',{className:'red-cloth'});
      const hand=el('i',{className:'little-hand'});
      layer.replaceChildren(family,cloth);cloth.append(hand);
      say('Grandpa','Let her pick. You’re all pointing!');
      objects.forEach((name,i)=>{
        const b=button(cloth,name,()=>approach(i),'birthday-object');
        b.append(heirloom(i));
      });
      cloth.querySelector('button')!.focus({preventScroll:true});
    }
    function approach(i:number,resize=false){
      selected=i;
      if(!resize) melody([294+i*32]);
      const items=layer.querySelectorAll<HTMLButtonElement>('.birthday-object');
      items.forEach((b,k)=>b.setAttribute('aria-pressed',String(i===k)));
      const item=items[i];
      const hand=layer.querySelector<HTMLElement>('.little-hand')!;
      hand.style.left=item.offsetLeft+item.offsetWidth/2+'px';
      hand.style.top=item.offsetTop+item.offsetHeight*.78+'px';
      if(resize)return;
      say('抓周　·　Zhuā zhōu',objects[i]);
      next('Reach for it',choose);
    }
    window.addEventListener('keydown',e=>{
      if(!room.isConnected)return;
      e.stopImmediatePropagation();
      if(e.key==='Tab'){
        const bs=[...room.querySelectorAll<HTMLButtonElement>('button:enabled')];
        e.preventDefault();bs[(bs.indexOf(document.activeElement as HTMLButtonElement)+(e.shiftKey?-1:1)+bs.length)%bs.length].focus();
      }
      if(room.classList.contains('crawling') && e.key.startsWith('Arrow')){
        e.preventDefault();
        const step=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:e.key==='ArrowUp'?-4:4;
        approach(selected<0?0:(selected+step+7)%7);
      }
    },{capture:true,signal:stop.signal});
    window.addEventListener('resize',()=>{if(selected>=0&&room.classList.contains('crawling'))approach(selected,true);},{signal:stop.signal});
    function choose(){
      room.classList.remove('crawling');room.classList.add('picked');
      if(!reduced) {
        const flash=el('div',{className:'memory-flash'});
        room.append(flash);
        flash.onanimationend=()=>flash.remove();
      }
      melody([392,494,587,784]);
      layer.replaceChildren(el('div',{className:'family-print'},[birthday(selected)]));
      say('Dad','Look what she picked! Quick, everyone in the picture!');
      next('Wake up',morning);
    }
    function morning(){
      room.classList.remove('dream','picked');room.classList.add('daylight');
      layer.innerHTML='<div class="shade-window"></div><div class="dorm-bed"></div>';
      layer.append(el('div',{className:'pocket'},[openCase()]),el('div',{className:'family-print'},[birthday(selected)]));
      say('Goddard Hall　·　8:00 AM','There it is in my hand. Where should I keep the photograph?');
      function finish(place:Memory['place']){
        stop.abort();void audio?.close();room.remove();
        resolve({object:objects[selected],place});
      }
      next('In my wallet',()=>finish('wallet'));
      next('In my suitcase',()=>finish('suitcase'));
    }
  });
}
