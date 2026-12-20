import { currentDay, save } from '../game/state';
import type { DayTask } from './days';

export type PrintStory = { route:'prints'|'share'|'digital'; day:number; photo?:'wide'|'close' };
export const printCost=48;
export const printDue=()=>save.flags.story && !!save.week?.call && currentDay()>=11 && !save.week.prints;
export const printPlans={
  prints:{pin:'Arch · Look-alikes',text:'Bring the prints to June',line:'June spreads the prints on the steps. “You always take the pictures. I made sure somebody got you in one.”'},
  share:{pin:'Bobst',text:'Make a zine with June',line:'June slides a folded sheet across the desk. “Scrap paper from the printer. We can make one copy and pass it around. Want to do the cover?”'},
  digital:{pin:'Fountain · Piano',text:'Meet June at the piano',line:'June holds her phone over the piano keys. “Everyone’s adding pictures to the album. You get to pick the cover.”'},
} as const;
export function printGoal():DayTask|undefined{
  const story=save.week?.prints;
  if(!save.flags.story||!story||story.photo||currentDay()<=story.day)return;
  const {pin,text}=printPlans[story.route];
  return {id:'after-prints',text,pin,where:pin,check:()=>!!save.week?.prints?.photo};
}
