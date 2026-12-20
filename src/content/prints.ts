import { keepsakeGoal, keepsakeNote, type Keepsake } from './keepsake';
import { eveningGoal, plannerNote, type Evening } from './evening';
import { currentDay, save } from '../game/state';
import type { DayTask } from './days';

export type PrintStory = Evening & Keepsake & {
  route:'prints'|'share'|'digital'; day:number; photo?:'wide'|'close';
  photoDay?:number; pan?:number; submitted?:number; sentTo?:'home'|'june'|'self';
};
export const printCost=48;
export const printDue=()=>save.flags.story && !!save.week?.call && currentDay()>=11 && !save.week.prints;
export const printPlans={
  prints:{pin:'Arch · Look-alikes',text:'Bring the prints to June',line:'June spreads the prints on the steps. “You always take the pictures. I made sure somebody got you in one.”'},
  share:{pin:'Bobst',text:'Make a zine with June',line:'June slides a folded sheet across the desk. “Scrap paper from the printer. We can make one copy and pass it around. Want to do the cover?”'},
  digital:{pin:'Fountain · Piano',text:'Meet June at the piano',line:'June holds her phone over the piano keys. “Everyone’s adding pictures to the album. You get to pick the cover.”'},
} as const;
export function printGoal():DayTask|undefined{
  const story=save.week?.prints;
  if(!save.flags.story||!story||currentDay()<=story.day)return;
  if(story.lastChoice!==undefined)return keepsakeGoal(story,currentDay());
  if(story.sentTo)return eveningGoal(story,currentDay());
  if(story.photo){
    if(currentDay()<=(story.submitted??story.photoDay??story.day+1))return;
    return story.submitted
      ? {id:'after-issue',text:'Pick up the paper',pin:'Bobst',where:'Bobst · Newsstand',check:()=>!!story.sentTo}
      : {id:'after-camera',text:'Meet the photo editor',pin:'Fountain · Piano',where:'Fountain · The Square Daily',check:()=>!!story.submitted};
  }
  const {pin,text}=printPlans[story.route];
  return {id:'after-prints',text,pin,where:pin,check:()=>!!save.week?.prints?.photo};
}

export const fee=65;
export const referrals={
  prints:'June left a print on my desk. I pinned it over the copier.',
  share:'That little zine you made with June has been around the newsroom twice.',
  digital:'June sent me your album. I kept coming back to the cover.',
};
export const angles=[
  {title:'One more game before class',caption:'Teddy keeps a seat open for anyone with five minutes.',reply:'Grandpa wants to know who won.'},
  {title:'Breakfast under the oaks',caption:'A squirrel makes its rounds before the lunch carts open.',reply:'Grandma asks if the squirrels eat chestnuts.'},
  {title:'An audience of three',caption:'At the fountain, the pigeons have the front row.',reply:'Grandma counted the birds twice.'},
  {title:'The last mile to class',caption:'A blue bike waits in the shade by the fountain.',reply:'Dad wants to know if you still remember how to ride.'},
  {title:'The first song of the day',caption:'The piano is already in use when the morning crowd arrives.',reply:'Dad says he can almost hear it.'},
];
export const angleFor=(pan:number)=>angles[Math.round(pan/25)];
export function assignmentNote(story:PrintStory){
  if(story.lastChoice!==undefined)return plannerNote(story)+' · '+keepsakeNote(story);
  if(story.sentTo)return plannerNote(story);
  if(story.submitted)return 'Next morning · Pick up your first issue at Bobst.';
  return 'Next morning · Meet the photo editor by the fountain.';
}
