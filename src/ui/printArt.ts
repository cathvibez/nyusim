import type { PrintStory } from '../content/prints';
import { save } from '../game/state';
import { el } from './dom';

export function printArt(photo:NonNullable<PrintStory['photo']>){
  const image=(name:string)=>el('img',{attrs:{src:'./sprites/'+name+'.png',alt:''}});
  const arch=save.week?.choices[3]===0;
  const wide=photo==='wide';
  return el('span',{className:'print-art print-'+photo},wide?
      [image('tree_oak'),...(arch?[image('landmark_arch_upper_canopy'),image('landmark_arch_lower_piers')]:[image('landmark_fountain')])]:
      [image('npc_june'),el('i')]);
}
