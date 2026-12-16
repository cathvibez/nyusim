import { advanceMinutes, dailyStats, session } from './state';
import { MIDNIGHT } from '../config';

export const minutes = {
  meal: 15, chess: 20, piano: 30, class: 75, shift: 90,
  registration: 30, judging: 20, squirrels: 15,
};

export function finishActivity(activity: keyof typeof minutes, fraction = 1) {
  if (activity === 'class') dailyStats().classes++;
  advanceMinutes(minutes[activity] * fraction);
}

export const bedtime = () => session.clock >= MIDNIGHT;
