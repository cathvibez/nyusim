import { courseScore, postWork } from './coursework';
import { promptsFor } from '../content/lectures';
import type { Course } from '../content/courses';
import { advanceMinutes, save, session } from './state';

export type Activity = 'notes' | 'answer' | 'text' | 'sleep';
export interface GradeRecord {
  total: number;
  count: number;
  latest: number;
  notes: string[];
}

export function mark(score: number) {
  const letter = score >= 90 ? 'A' : score >= 80 ? 'B' : score >= 70 ? 'C' : score >= 60 ? 'D' : 'F';
  return letter + ' · ' + score + '%';
}
export function average(course: Course) {
  const record = save.grades?.[course.id];
  return record?.count ? mark(courseScore(course, record.total / record.count)) : undefined;
}

export function lectureSession(course: Course, onTime: boolean) {
  const prompts = promptsFor(course.id);
  const notes: string[] = [];
  const start = Math.max(course.start, session.clock);
  const previous = save.grades?.[course.id];
  let score = onTime ? 75 : 70;
  let round = 0;
  let recorded = false;
  return {
    get score() { return score; },
    get round() { return round; },
    get complete() { return round === prompts.length; },
    get prompt() { return prompts[(round + (previous?.count ?? 0)) % prompts.length]; },
    get notes() { return notes; },
    play(activity: Activity, correct = false) {
      if (recorded || round >= prompts.length) return 0;
      const before = score;
      const delta = activity === 'notes' ? (correct ? 6 : 1) : activity === 'answer' ? (correct ? 9 : -3) : activity === 'text' ? -6 : -12;
      if (activity === 'notes') notes.push(this.prompt[1].replace('___', this.prompt[2]));
      if (activity === 'sleep') session.stamina = Math.min(1, session.stamina + 0.35);
      score = Math.max(0, Math.min(100, score + delta));
      round++;
      advanceMinutes(Math.max(0, start + (course.end - start) * round / prompts.length - session.clock));
      return score - before;
    },
    record() {
      if (recorded || round !== prompts.length) return;
      recorded = true;
      postWork(course);
      const grades = save.grades ??= {};
      grades[course.id] = {
        total: (previous?.total ?? 0) + score, count: (previous?.count ?? 0) + 1, latest: score,
        notes: [...new Set([...(previous?.notes ?? []), ...notes])],
      };
    },
  };
}
