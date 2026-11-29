import { opponent } from './board.ts';
import { START_POSITION } from './fen.ts';
import { applyMove, isLegal, statusOf } from './rules.ts';
import type { GameRecord, Move, Outcome, Position, Side } from './types.ts';

// 局面缓存：以 moves 数组为键（undo/redo 不换数组，命中缓存）。
const positionCache = new WeakMap<readonly Move[], readonly Position[]>();

export function newGame(start: Position = START_POSITION): GameRecord {
  return { start, moves: [], head: 0, ended: null };
}

/** 从起点逐手推出的全部局面，长度 = moves.length + 1。 */
export function positionsOf(game: GameRecord): readonly Position[] {
  const cached = positionCache.get(game.moves);
  if (cached && cached[0] === game.start) return cached;
  const list: Position[] = [game.start];
  let cur = game.start;
  for (const move of game.moves) {
    cur = { board: applyMove(cur.board, move), turn: opponent(cur.turn) };
    list.push(cur);
  }
  positionCache.set(game.moves, list);
  return list;
}

export function positionAt(game: GameRecord, ply: number): Position {
  const list = positionsOf(game);
  return list[Math.max(0, Math.min(ply, list.length - 1))] ?? game.start;
}

export const currentPosition = (game: GameRecord): Position => positionAt(game, game.head);

export function outcomeOf(game: GameRecord): Outcome | null {
  return game.ended ?? statusOf(currentPosition(game)).outcome;
}

/** 走一步：截断 redo 栈后追加。不合法或对局已结束返回 null。 */
export function playMove(game: GameRecord, move: Move): GameRecord | null {
  if (outcomeOf(game)) return null;
  if (!isLegal(currentPosition(game), move)) return null;
  return { start: game.start, moves: [...game.moves.slice(0, game.head), move], head: game.head + 1, ended: null };
}

export function undoMoves(game: GameRecord, plies = 1): GameRecord | null {
  if (plies < 1 || game.head < plies) return null;
  return { ...game, head: game.head - plies, ended: null };
}

export function redoMoves(game: GameRecord, plies = 1): GameRecord | null {
  if (plies < 1 || game.head + plies > game.moves.length) return null;
  return { ...game, head: game.head + plies, ended: null };
}

/** 把 head 移到任意位置（"从第 N 手接着下"）。 */
export function withHead(game: GameRecord, head: number): GameRecord {
  return { ...game, head: Math.max(0, Math.min(head, game.moves.length)), ended: null };
}

export function resign(game: GameRecord, loser: Side): GameRecord {
  return { ...game, ended: { winner: opponent(loser), reason: 'resign' } };
}

/** 超时判负：loser 的时间用完。 */
export function timeout(game: GameRecord, loser: Side): GameRecord {
  return { ...game, ended: { winner: opponent(loser), reason: 'timeout' } };
}

export function agreeDraw(game: GameRecord): GameRecord {
  return { ...game, ended: { winner: 'draw', reason: 'draw' } };
}
