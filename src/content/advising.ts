import { fmtTime, type Course } from './courses';

export const advisorRoom = 'Bobst Library · Study Room 2';
export const advisorInvite = 'How’s the semester looking? Bring your schedule to Bobst and we can go through it together.';
export const workloadAdvice = (course?: Course) => course
  ? `Try blocking out half an hour after ${course.title} for notes. Keep one evening free and see how the first week feels.`
  : 'Start with one course you’re excited about. Then build in a lunch break and a quiet hour to study.';

export function advisorEmail({ credits, duplicate }: { credits: number; duplicate?: Course }) {
  const concerns = [];
  if (duplicate) concerns.push('I see two sections of ' + duplicate.title + '. Which time works better for you? You only need one.');
  if (credits < 12) concerns.push('Albert shows ' + credits + ' credits. Were you aiming for a lighter semester, or did a class fill up?');
  if (credits > 18) concerns.push('You’ve signed up for ' + credits + ' credits. Let’s leave some room for studying and getting across campus.');
  return concerns.join(' ');
}

export function advisorPlan({ suggestion, duplicate }: { suggestion?: Course; duplicate?: Course }) {
  if (suggestion) return `${suggestion.title} meets ${suggestion.days} at ${fmtTime(suggestion.start)}. It fits your schedule and adds ${suggestion.credits} credits. Check Albert for seats.`;
  if (duplicate) return `Keep one section of ${duplicate.title} and use the other time for a different subject.`;
  return 'I’d keep the classes you need most and aim for 12–18 credits. We can save an elective for next semester.';
}

export const registrationNote = 'Include every class you want to keep. A successful registration replaces your schedule.';
