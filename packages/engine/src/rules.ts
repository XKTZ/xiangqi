import { colOf, inPalace, opponent, rowOf, SQUARES } from './board.ts';
import { parseFen } from './fen.ts';
import { pseudoTargets } from './movegen.ts';
import type { Board, Move, Outcome, Position, Side, Square } from './types.ts';

export function findKing(board: Board, side: Side): Square | null {
  const sq = board.findIndex((p) => p?.side === side && p.kind === 'K');
  return sq < 0 ? null : sq;
}

/** 将帅照面：同一路且中间无子。 */
export function generalsFacing(board: Board): boolean {
  const red = findKing(board, 'red');
  const black = findKing(board, 'black');
  if (red === null || black === null || colOf(red) !== colOf(black)) return false;
  const [top, bottom] = black < red ? [black, red] : [red, black];
  for (let sq = top + 9; sq < bottom; sq += 9) if (board[sq]) return false;
  return true;
}

export function inCheck(board: Board, side: Side): boolean {
  const king = findKing(board, side);
  if (king === null) return true;
  for (let sq = 0; sq < SQUARES; sq++) {
    const p = board[sq];
    if (p && p.side !== side && pseudoTargets(board, sq).includes(king)) return true;
  }
  return generalsFacing(board);
}

export function applyMove(board: Board, move: Move): Board {
  const next = board.slice();
  next[move.to] = board[move.from] ?? null;
  next[move.from] = null;
  return next;
}

/** 合法落点：过滤掉走后己方被将、将帅照面的着法（禁止必输移动）。 */
export function legalTargets(board: Board, from: Square): Square[] {
  const piece = board[from];
  if (!piece) return [];
  return pseudoTargets(board, from).filter((to) => !inCheck(applyMove(board, { from, to }), piece.side));
}

/** 行棋方全部合法着法，按 (from, to) 升序 —— 棋局码依赖这个顺序。 */
export function legalMoves(pos: Position): Move[] {
  const out: Move[] = [];
  for (let from = 0; from < SQUARES; from++) {
    if (pos.board[from]?.side !== pos.turn) continue;
    for (const to of legalTargets(pos.board, from).sort((a, b) => a - b)) out.push({ from, to });
  }
  return out;
}

export function isLegal(pos: Position, move: Move): boolean {
  if (pos.board[move.from]?.side !== pos.turn) return false;
  return legalTargets(pos.board, move.from).includes(move.to);
}

function hasLegalMove(pos: Position): boolean {
  for (let from = 0; from < SQUARES; from++) {
    if (pos.board[from]?.side === pos.turn && legalTargets(pos.board, from).length > 0) return true;
  }
  return false;
}

export interface PositionStatus {
  readonly check: boolean;
  readonly outcome: Outcome | null;
}

/** 轮到的一方无合法着法即负：被将为将死，未被将为困毙。 */
export function statusOf(pos: Position): PositionStatus {
  const check = inCheck(pos.board, pos.turn);
  if (hasLegalMove(pos)) return { check, outcome: null };
  return { check, outcome: { winner: opponent(pos.turn), reason: check ? 'mate' : 'stalemate' } };
}

/** 局面是否可以作为对局起点：双方各一个将且在九宫内，且不轮走的一方没有被将。 */
export function validatePosition(pos: Position): boolean {
  let kings = 0;
  for (let sq = 0; sq < SQUARES; sq++) {
    const p = pos.board[sq];
    if (p?.kind !== 'K') continue;
    kings++;
    if (!inPalace(p.side, rowOf(sq), colOf(sq))) return false;
  }
  if (kings !== 2 || findKing(pos.board, 'red') === null || findKing(pos.board, 'black') === null) return false;
  return !inCheck(pos.board, opponent(pos.turn));
}

export function isValidFen(fen: string): boolean {
  const pos = parseFen(fen);
  return pos !== null && validatePosition(pos);
}

/** 每个格子被红、黑双方各多少个子控制（能走到或保护）。辅助功能用，不影响规则。 */
export function controlCounts(board: Board): Readonly<Record<Side, readonly number[]>> {
  const counts: Record<Side, number[]> = { red: Array<number>(SQUARES).fill(0), black: Array<number>(SQUARES).fill(0) };
  for (let sq = 0; sq < SQUARES; sq++) {
    const piece = board[sq];
    if (!piece) continue;
    const side = counts[piece.side];
    for (const to of pseudoTargets(board, sq, true)) side[to] = (side[to] ?? 0) + 1;
  }
  return counts;
}
