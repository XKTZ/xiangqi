import { type GameRecord, positionAt } from '@xq/engine';
import type { Grade } from './grade.ts';

/** 着法编号，与着法列表一致：红方 "3."，黑方 "3…"。ply 从 1 起。 */
export function moveLabel(game: GameRecord, ply: number): string {
  const offset = game.start.turn === 'black' ? 1 : 0; // 黑方先走的残局：第一行红方那格是空的
  const n = Math.floor((ply - 1 + offset) / 2) + 1;
  return positionAt(game, ply - 1).turn === 'red' ? `${n}.` : `${n}…`;
}

/** 等级徽章里的符号。 */
export const GRADE_BADGE: Readonly<Record<Grade, string>> = { best: '★', good: '✓', inaccuracy: '?!', mistake: '?', blunder: '??' };
