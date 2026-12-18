// Chess corner ratings and badges. Hustlers have fixed ratings. Money games and the
// park final are rated; free practice isn't.
import { save } from './state';

export const HUSTLER_ELO: Record<string, number> = { teddy: 1100, vee: 1400, prof: 1800 };
export const START_ELO = 1000;

export interface Badge { icon: string; name: string }
/** First win over each hustler, and the park final. */
export const BADGES: Record<string, Badge> = {
  teddy: { icon: '🥉', name: 'Beat the clock' },
  vee: { icon: '🥈', name: 'Out-gambited Miss Vee' },
  prof: { icon: '🥇', name: 'Schooled the Professor' },
  final: { icon: '🏆', name: 'Park Champion' },
};

export const myElo = () => save.chess.elo ?? START_ELO;

/** Update your rating after a game: score 1 win, 0.5 draw, 0 loss. Faster moves for the first 10 games. */
export function rateGame(opponent: number, score: 0 | 0.5 | 1) {
  const before = myElo();
  const games = save.chess.rated ?? 0;
  const k = games < 10 ? 40 : 24;
  const expected = 1 / (1 + 10 ** ((opponent - before) / 400));
  const after = Math.max(100, Math.round(before + k * (score - expected)));
  save.chess.elo = after;
  save.chess.rated = games + 1;
  return { before, after, delta: after - before };
}

/** Badges earned so far, in order. */
export function earnedBadges(): Badge[] {
  return [
    ...['teddy', 'vee', 'prof'].filter((id) => save.chess.beaten.includes(id)).map((id) => BADGES[id]),
    ...(save.flags.parkChampion ? [BADGES.final] : []),
  ];
}
