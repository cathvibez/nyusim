import type { DayTask } from './days';
import type { PrintStory } from './prints';

export const deskObjects={
  chair:{
    name:'Red chair',title:'A seat at the table',
    question:'“Did you really keep my chair all these years?”',
    answer:'“You’d drag it right up to my desk. When a client came in, you’d ask them if they’d done their homework.”',
    caption:'My first desk was the corner of my father’s. I did my homework while he checked the orders.',
    reply:'Dad sends a picture of the chair at the kitchen table. “Still your seat.”',
  },
  book:{
    name:'Order book',title:'In the margins',
    question:'“Why is there a rabbit on the first page?”',
    answer:'“You drew it the day we got our first order. For years I let you draw a rabbit every time we got a new customer.”',
    caption:'Before I knew what a customer was, I counted the rabbits in my father’s order book.',
    reply:'Dad turns to the last page. There’s a blank space beside a new order. “I need one more rabbit.”',
  },
  key:{
    name:'Brass key',title:'The last to leave',
    question:'“Who locked up on the last night?”',
    answer:'“Your mom. I took the long way to the elevator so she could have a minute. We gave the key back this morning.”',
    caption:'My mother was the last one out. My father waited by the elevator with two paper cups of tea.',
    reply:'Mom writes back first. “I didn’t know he told you about the elevator.”',
  },
} as const;
export type Keepsake = {
  finishedEvening?:number; memory?:keyof typeof deskObjects; asked?:number;
  edition?:'family'|'paper';
};
export const essayFee=90;
export function officeMessage(s:PrintStory){
  if(s.late==='copy')return 'Dad replied to your voice note with a photo. “One last look before we handed back the office keys. What do you remember?”';
  if(s.lastChoice===1)return 'Between two pictures of Mom’s tuition notes, Dad sends a photo. “This is where we started. Remember?”';
  return 'Dad promised you a picture in return. “Here’s the office just before we packed up. What do you remember?”';
}
export function keepsakeGoal(s:PrintStory,day:number):DayTask|undefined{
  if(s.lastChoice===undefined||s.edition||day<=(s.finishedEvening??(s.planned??15)+1))return;
  if(!s.memory)return {id:'after-office',pin:'Fountain · Piano',text:'Open Dad’s photo',where:'Fountain · A message from home',check:()=>!!s.memory};
  if(day<=(s.asked??17))return;
  return {id:'after-essay',pin:'Bobst',text:'Lay out your photo essay',where:'Bobst · The Square Daily',check:()=>!!s.edition};
}
export function keepsakeNote(s:PrintStory){
  if(!s.memory)return 'Tomorrow · Open Dad’s photo at the fountain.';
  if(!s.edition)return 'Next morning · Bring the story of the '+deskObjects[s.memory].name.toLowerCase()+' to Bobst.';
  return deskObjects[s.memory].title+' · '+(s.edition==='paper'?'Published · +$'+essayFee:'Family copy')+' · Polaroids';
}
