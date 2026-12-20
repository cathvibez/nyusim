import { currentDay, save } from '../game/state';
import type { DayTask } from './days';

export type WeekRecord = {
  choices: Record<number, number>;
  prints?: import('./prints').PrintStory;
  tune?: number[];
  call?: 'plan' | 'stay' | 'listen';
};

export const meetings = [
  {day:2, pin:'Fountain · Piano', text:'Meet June at the piano', scene:'First rehearsal',
    line:'My audition is over. Now I want to play something nobody’s grading. Want to put on a concert here?',
    options:['Play with June','Help behind the scenes'], result:['You tap a beat on the piano lid. June joins in on the second bar.','June hands you her notebook. On the first page she’s written “People who said yes.” Yours is the first name.']},
  {day:3, pin:'Arch · Look-alikes', text:'Scout a spot with June', scene:'Listen to the Square',
    line:'Under the Arch, one note comes back twice. By the fountain we’d have a piano, but we’d be playing over the water.',
    options:['Under the Arch','Beside the fountain'], result:['June faces the marble and plays a low C. The echo is almost another cello.','You tuck the bench under a tree. A kid on a scooter stops to listen.']},
  {day:4, pin:'Fountain · Piano', text:'Write the first four notes', scene:'Four notes from home',
    line:'You keep humming that tune. The one from your dream. How does it start?',
    options:['Keep the melody','Start again'], result:['June pencils the notes into the margin of her score.','']},
  {day:5, pin:'Chess corner', text:'Find a rhythm at chess corner', scene:'Between moves',
    line:'Teddy’s chess clock is keeping time. Do we build the beat around his quick games or the slow games at the next table?',
    options:['Quick and bright','Slow and easy'], result:['Teddy clicks the clock twice. “You’re rushing the last one.”','June stretches the last note until someone finally moves a pawn.']},
  {day:6, pin:'Bobst', text:'Make a poster at Bobst', scene:'The last blank page',
    line:'We get one sheet in the library printer. Do we put our names on it or leave space for anyone who brings an instrument?',
    options:['June & friends','Open jam'], result:['You write both names in the same size. June notices.','You tear the bottom edge into tabs. By lunch, every tab is gone.']},
  {day:7, pin:"Sami's cart", text:'Meet the crew at Sami’s', scene:'The extra seat',
    line:'Maya’s eating alone with a pair of drumsticks sticking out of her bag. June’s still working through the last eight bars.',
    options:['Invite Maya to play','Stay and rehearse with June'], result:['Maya drums on two empty cups. “That was my audition. When’s the show?”','You split a plate on the steps and play the quiet part until the notes line up.']},
  {day:8, pin:'Goddard Hall', text:'Send an invitation home', scene:'Twelve hours ahead',
    line:'Mom asks what time the concert starts. You check the clock back home. They’d have to stay up all night.',
    options:['Send a live link','Promise a recording'], result:['妈妈　We’ll put the phone on the kitchen table so Grandma can watch too.','爸爸　Send the whole thing. Even the part where everybody tunes up.']},
  {day:9, pin:'Fountain · Piano', text:'Play the Welcome Week concert', scene:'One last song',
    line:'June lifts her bow. “Ready? Give me the first four notes.”',
    options:['Play the concert','Play again'], result:['The last note fades. For one second nobody moves. Then the whole front row stands up.','']},
] as const;

export function meeting(day=currentDay()) {
  const entry=meetings[day-2];
  if(!entry || !save.flags.story || !save.flags.firstClass) return;
  if(day===9 && save.week?.choices[3]===0) return {...entry,pin:'Arch · Look-alikes' as const};
  return entry;
}

export function weekGoal():DayTask|undefined {
  const event=meeting();
  if(!event || save.week?.choices[event.day]!==undefined)return;
  return {id:'week-'+event.day,day:event.day,text:event.text,pin:event.pin,
    where:event.pin+' · '+event.scene,check:()=>save.week?.choices[event.day]!==undefined};
}

export const callDue=()=>save.flags.story && currentDay()>=10 && !save.week?.call;
export function record(){
  return save.week??={choices:{}};
}
