import { currentDay } from '../game/state';

// Load Three only after the first morning. Each activity owns its view and
// keeps its original playfield ready if the GPU is unavailable.
export function gameWorld(root: HTMLElement) {
  const controller=new AbortController();
  const stop=()=>controller.abort();
  if(currentDay()<2)return stop;
  if(root instanceof HTMLDialogElement)root.addEventListener('close',stop,{once:true});
  void import('../world/three/gameWorld').then(({mount})=>{
    if(!controller.signal.aborted && root.isConnected)mount(root,controller.signal);
  }).catch(error=>console.warn('Using illustrated playfield',error));
  return stop;
}
