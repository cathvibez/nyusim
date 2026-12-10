// Small alpha-beta chess engine running in a Web Worker so the UI never stutters.
// Strength is tuned per hustler via search depth and a "blunder" probability.
import { Chess, Move } from 'chess.js';

const VAL: Record<string, number> = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };

// Piece-square tables from white's perspective (a8..h1 row-major).
const PST: Record<string, number[]> = {
  p: [0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10, 5,5,10,25,25,10,5,5, 0,0,0,20,20,0,0,0, 5,-5,-10,0,0,-10,-5,5, 5,10,10,-20,-20,10,10,5, 0,0,0,0,0,0,0,0],
  n: [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,10,15,15,10,0,-30, -30,5,15,20,20,15,5,-30, -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30, -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50],
  b: [-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,10,10,5,0,-10, -10,5,5,10,10,5,5,-10, -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10, -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20],
  r: [0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 0,0,0,5,5,0,0,0],
  q: [-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10, -5,0,5,5,5,5,0,-5, 0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10, -10,0,5,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20],
  k: [-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10, 20,20,0,0,0,0,20,20, 20,30,10,0,0,10,30,20],
};

function evaluate(game: Chess): number {
  // score from white's perspective
  let s = 0;
  const board = game.board();
  for (let r = 0; r < 8; r++)
    for (let f = 0; f < 8; f++) {
      const sq = board[r][f];
      if (!sq) continue;
      const idx = sq.color === 'w' ? r * 8 + f : (7 - r) * 8 + f;
      const v = VAL[sq.type] + PST[sq.type][idx];
      s += sq.color === 'w' ? v : -v;
    }
  return s;
}

function orderMoves(moves: Move[]): Move[] {
  return moves.sort((a, b) => score(b) - score(a));
  function score(m: Move) {
    let s = 0;
    if (m.captured) s += 10 * VAL[m.captured] - VAL[m.piece];
    if (m.promotion) s += 800;
    if (m.san.includes('+')) s += 50;
    return s;
  }
}

let nodes = 0;
let deadline = 0;

function negamax(game: Chess, depth: number, alpha: number, beta: number, color: 1 | -1): number {
  nodes++;
  if (game.isCheckmate()) return -100000 - depth;
  if (game.isDraw() || game.isStalemate()) return 0;
  if (depth === 0) return quiesce(game, alpha, beta, color, 3);
  if ((nodes & 1023) === 0 && performance.now() > deadline) return color * evaluate(game);
  let best = -Infinity;
  for (const m of orderMoves(game.moves({ verbose: true }))) {
    game.move(m);
    const v = -negamax(game, depth - 1, -beta, -alpha, (-color) as 1 | -1);
    game.undo();
    if (v > best) best = v;
    if (v > alpha) alpha = v;
    if (alpha >= beta) break;
  }
  return best;
}

function quiesce(game: Chess, alpha: number, beta: number, color: 1 | -1, depth: number): number {
  const stand = color * evaluate(game);
  if (depth === 0) return stand;
  if (stand >= beta) return beta;
  if (stand > alpha) alpha = stand;
  const caps = orderMoves(game.moves({ verbose: true }).filter((m) => m.captured));
  for (const m of caps) {
    game.move(m);
    const v = -quiesce(game, -beta, -alpha, (-color) as 1 | -1, depth - 1);
    game.undo();
    if (v >= beta) return beta;
    if (v > alpha) alpha = v;
  }
  return alpha;
}

export interface EngineRequest { fen: string; depth: number; blunder: number; timeMs: number }
export interface EngineReply { from: string; to: string; promotion?: string; eval: number }

self.onmessage = (e: MessageEvent<EngineRequest>) => {
  const { fen, depth, blunder, timeMs } = e.data;
  const game = new Chess(fen);
  const color: 1 | -1 = game.turn() === 'w' ? 1 : -1;
  const moves = orderMoves(game.moves({ verbose: true }));
  if (!moves.length) return;
  nodes = 0;
  deadline = performance.now() + timeMs;

  const scored: { m: Move; v: number }[] = [];
  for (const m of moves) {
    game.move(m);
    const v = -negamax(game, depth - 1, -Infinity, Infinity, (-color) as 1 | -1);
    game.undo();
    scored.push({ m, v });
  }
  scored.sort((a, b) => b.v - a.v);
  let choice = scored[0];
  if (Math.random() < blunder && scored.length > 2) {
    // a "human" mistake: grab a random move from the weaker half
    choice = scored[Math.floor(scored.length / 2 + Math.random() * (scored.length / 2))] ?? choice;
  } else {
    // small variety among near-equal top moves
    const near = scored.filter((s) => s.v >= scored[0].v - 15);
    choice = near[Math.floor(Math.random() * near.length)];
  }
  const reply: EngineReply = { from: choice.m.from, to: choice.m.to, promotion: choice.m.promotion, eval: choice.v * color };
  (self as unknown as Worker).postMessage(reply);
};
