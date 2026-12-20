import type { DayTask } from './days';
import type { PrintStory } from './prints';

export const bookings = {
  june: { label:'June’s audition', icon:'item_earbuds', pin:'Arch · Look-alikes', pay:0, goal:'Record June’s audition',
    prompt:'“Same take, two mics. The one by the Arch caught the echo. Which should I send?”',
    options:['Arch mic','Close mic'], results:['The last note comes back off the marble. June grins. “That’s the one.”','You hold the mic close. At the end you can hear June finally breathe out.'] },
  photo: { label:'Photo desk', icon:'item_camera', pin:'Bobst', pay:35, goal:'Work the photo desk',
    prompt:'“We need an image for the weekend edition. Which picture makes you want to stay in the Square?”',
    options:['The park','You & June'], results:['The editor gives the photo the full width of the page.','June texts back permission. “Can you save my mom a copy?”'] },
  home: { label:'Call home', icon:'item_smartphone', pin:'Goddard Hall', pay:0, goal:'Call Mom from Goddard',
    prompt:'“We moved out of the big office today. Dad brought home your little red chair. Do you remember sitting beside him?”',
    options:['Ask about Dad','Talk about tuition'], results:['“He’s here.” A chair scrapes. Dad picks up. “Tell me about the picture in the paper.”','“This term is covered. For next term, let’s work it out together.” Mom sends you a photo of her notebook.'] },
  copy: { label:'Copy desk', icon:'item_books', pin:'Bobst', pay:45, goal:'Finish the weekend edition',
    prompt:'“We go to print in five minutes. What should the headline say?”',
    options:['A place to stay','Between classes'], results:['The editor circles your headline in red. “Leave room for this one.”','The page goes to press. You keep a proof with your pencil marks on it.'] },
} as const;

export type Early='photo'|'june';
export type Late='copy'|'home';
export type Booking=Early|Late;
export type Evening={
  collected?:number; planned?:number; early?:Early; late?:Late;
  firstChoice?:0|1; lastChoice?:0|1;
};

export const invitations={
  home:'Mom put your clipping on the fridge. She asks if you can call tomorrow. June needs someone to record her audition, too.',
  june:'June taps the clipping on her cello case. “Can you record my audition tomorrow?” Mom wants to call, too.',
  self:'The clipping is still folded in your pocket. June needs help with her audition tomorrow. Mom wants to talk.',
};

export function nextBooking(story:Evening){
  if(story.firstChoice===undefined)return story.early;
  if(story.lastChoice===undefined)return story.late;
}

export function eveningGoal(story:PrintStory,day:number):DayTask|undefined{
  // Older saves have the issue and recipient but no pickup date.
  if(day<=(story.collected??(story.submitted??13)+1))return;
  if(!story.planned)return {id:'after-plan',text:'Plan tomorrow with June',pin:'Fountain · Piano',where:'Fountain · Piano',check:()=>!!story.planned};
  const next=nextBooking(story);
  if(!next||day<=story.planned)return;
  const {pin,goal}=bookings[next];
  return {id:'after-'+next,text:goal,pin,where:pin,check:()=>nextBooking(story)!==next};
}

export function plannerNote(s:Evening){
  if(!s.early||!s.late)return 'Tomorrow · Meet June by the piano.';
  const a=bookings[s.early],b=bookings[s.late];
  const earned=(s.firstChoice!==undefined?a.pay:0)+(s.lastChoice!==undefined?b.pay:0);
  return [s.firstChoice===undefined?a.label:'✓ '+a.options[s.firstChoice],
    s.lastChoice===undefined?b.label:'✓ '+b.options[s.lastChoice],
    earned?'Earned $'+earned:''].filter(Boolean).join(' · ');
}
