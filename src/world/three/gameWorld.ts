import { GameStage, stageRenderer } from './GameStage';
import { chess, keyboard, kitchen } from './gameTables';
import { plaza } from './gamePark';
import { contestants, lobby, musicHall, workbench } from './gameInteriors';

const views: [string,(s:GameStage)=>void][]=[
  ['.dash-lobby',lobby],['.board',chess],['.lr-steel-counter',kitchen],['.sq-grove',s=>plaza(s,'grove')],
  ['.la-lineup',contestants],['.la-stage',s=>plaza(s,'contest')],
  ['.square-art',s=>plaza(s,'concert')],['.desk-shot',s=>plaza(s,'photo')],
  ['.pol-frame',s=>plaza(s,'arch')],
  ['.jz-stage,.bo-stage',musicHall],['.bo-piano',keyboard],
  ['.park-work:not(:empty),.old-office,.evening-pad,.print-pair,.keepsake-stage,.mvm,.sub-board',workbench],
];

// One context per activity, reused across rounds, ticket changes and retries.
// A new model is only needed when the layout or the physical props change.
export function mount(root:HTMLElement,signal:AbortSignal) {
  let renderer:ReturnType<typeof stageRenderer>;
  let stage:GameStage|undefined;
  let frame=0,stopped=false,rebuild=false;
  const resize=new ResizeObserver(()=>schedule());
  const observe=new MutationObserver(records=>{
    for(const record of records){
      const el=record.target;
      if(!(el instanceof Element))continue;
      if(record.type==='attributes'){
        if(el.matches('.qte-fill,.sq,.bo-key,.la-contestant,.desk-strip,.square-art,.park-palette button,.booking,.print-pair button,.old-office button')){
          if(el.matches('.booking,.print-pair button'))rebuild=true;
          schedule();
        }
      }else if([...record.addedNodes,...record.removedNodes].some(n=>n instanceof Element && !n.matches('.game-world,.chess-fly'))){
        if(el.matches('.park-tray,.park-list,.park-route,.park-work,.la-lineup,.venue,.keepsake-stage'))rebuild=true;
        schedule();
      }
    }
  });
  function clear(){
    if(!stage)return;
    resize.unobserve(stage.host);
    stage.host.classList.remove('modeled');
    renderer?.domElement.remove();
    stage.dispose();
    stage=undefined;
  }
  function stop(){
    if(stopped)return;
    stopped=true;
    cancelAnimationFrame(frame);
    observe.disconnect();
    resize.disconnect();
    clear();
    if(renderer){
      renderer.domElement.removeEventListener('webglcontextlost',stop);
      renderer.dispose();
      if(!renderer.getContext().isContextLost())renderer.forceContextLoss();
    }
  }
  function schedule(){
    if(!frame&&!stopped)frame=requestAnimationFrame(draw);
  }
  function draw(time:number){
    frame=0;
    if(stopped||!root.isConnected){stop();return;}
    try {
      const view=views.find(([selector])=>root.querySelector(selector));
      const host=view&&root.querySelector<HTMLElement>(view[0]);
      if(!host||!view||!host.clientWidth||(!host.clientHeight&&!host.matches('.dash-lobby'))){clear();return;}
      renderer??=stageRenderer();
      if(!renderer){stop();return;}
      const canvas=renderer.domElement;
      if (stage?.host !== host) clear();
      host.classList.add('modeled');
      const width=host.clientWidth,height=host.clientHeight;
      const scale=Math.min(2,Math.max(1.4,devicePixelRatio),Math.sqrt(1800000/(width*height)));
      const w=Math.round(width*scale),h=Math.round(height*scale);
      if(rebuild||stage?.host!==host||canvas.width!==w||canvas.height!==h){
        clear();
        rebuild=false;
        host.classList.add('modeled');
        host.append(canvas);
        canvas.addEventListener('webglcontextlost',stop);
        resize.observe(host);
        renderer.setSize(w,h,false);
        stage=new GameStage(host,schedule);
        view[1](stage);
      }
      stage.update?.(time);
      renderer.shadowMap.needsUpdate=true;
      renderer.render(stage.scene,stage.camera);
      if(stage.animate)schedule();
    }catch(error){stop();console.warn('Using illustrated playfield',error);}
  }
  observe.observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['class','aria-pressed','style']});
  signal.addEventListener('abort',stop,{once:true});
  schedule();
}
