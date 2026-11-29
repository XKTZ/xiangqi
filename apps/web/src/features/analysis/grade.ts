import { type GameRecord, legalMoves, type Move, positionAt, type Side } from '@xq/engine';

/** 引擎分数，行棋方视角：cp = 百分之一兵；mate = 几步杀（负数表示被杀，0 表示已经被将死 / 困毙）。 */
export type Score = { readonly cp: number } | { readonly mate: number };

/** 一个局面的分析结果。 */
export interface PositionEval {
  readonly score: Score;
  /** 引擎在这个局面的首选着法；终局局面为 null。 */
  readonly best: Move | null;
}

/**
 * 胜率曲线的陡度：胜率 = 100 / (1 + e^(-K·cp))。
 * 国际象棋（lichess）用 0.00368。这里的 0.005 是 2026-11 用 36 局 4–6 挡引擎对局（3000 多个局面，深度 10 打分）
 * 按最大似然拟合的（最优约 0.00495），样本不大，只是粗略校准；见 docs/architecture.md §13。
 */
export const WIN_K = 0.005;

/** 行棋方的胜率，0..100。 */
export function winChance(score: Score): number {
  if ('mate' in score) return score.mate > 0 ? 100 : 0;
  return 100 / (1 + Math.exp(-WIN_K * score.cp));
}

/** 红方胜率（棋盘旁的优劣条用）。 */
export const redWinChance = (ev: PositionEval, turn: Side): number => (turn === 'red' ? winChance(ev.score) : 100 - winChance(ev.score));

export const GRADES = ['best', 'good', 'inaccuracy', 'mistake', 'blunder'] as const;
export type Grade = (typeof GRADES)[number];

/** 胜率下降多少（百分点）算缓着 / 错着 / 败着，与 lichess 相同。 */
const THRESHOLDS: readonly (readonly [number, Grade])[] = [
  [30, 'blunder'],
  [20, 'mistake'],
  [10, 'inaccuracy'],
];

export interface MoveReview {
  /** 第几手（1 起）。 */
  readonly ply: number;
  readonly side: Side;
  readonly grade: Grade;
  /** 这一步让自己的胜率掉了多少个百分点（≥ 0）。 */
  readonly loss: number;
  /** 这一步的准确度 0..100（lichess 的公式）。 */
  readonly accuracy: number;
  /** 走这一步之前，引擎认为最好的着法。 */
  readonly best: Move | null;
}

const sameMove = (a: Move | null, b: Move | undefined): boolean => a !== null && b !== undefined && a.from === b.from && a.to === b.to;

/** 给第 1..head 手逐手评级。evals[i] 是第 i 手之后的局面；缺了前后任一个局面的那手跳过（分析还没做完）。 */
export function reviewMoves(game: GameRecord, evals: readonly (PositionEval | undefined)[]): (MoveReview | undefined)[] {
  const out: (MoveReview | undefined)[] = [];
  for (let i = 0; i < game.head; i++) {
    const before = evals[i];
    const after = evals[i + 1];
    const move = game.moves[i];
    if (!before || !after || !move) {
      out.push(undefined);
      continue;
    }
    // 走之前是走子方视角，走之后轮到对方，所以取反
    const loss = Math.max(0, winChance(before.score) - (100 - winChance(after.score)));
    const grade = sameMove(before.best, move) ? 'best' : (THRESHOLDS.find(([min]) => loss >= min)?.[1] ?? 'good');
    const accuracy = Math.min(100, Math.max(0, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669));
    out.push({ ply: i + 1, side: positionAt(game, i).turn, grade, loss, accuracy, best: before.best });
  }
  return out;
}

export interface SideSummary {
  /** 平均准确度；一手都没评到时为 null。 */
  readonly accuracy: number | null;
  readonly counts: Readonly<Record<Grade, number>>;
}

export function summarize(reviews: readonly (MoveReview | undefined)[], side: Side): SideSummary {
  const mine = reviews.filter((r): r is MoveReview => r?.side === side);
  const counts: Record<Grade, number> = { best: 0, good: 0, inaccuracy: 0, mistake: 0, blunder: 0 };
  for (const r of mine) counts[r.grade]++;
  const accuracy = mine.length ? mine.reduce((sum, r) => sum + r.accuracy, 0) / mine.length : null;
  return { accuracy, counts };
}

/** 轮到的一方无着可走（将死 / 困毙）就是输了，不用问引擎。不是终局返回 null。 */
export function terminalEval(game: GameRecord, ply: number): PositionEval | null {
  return legalMoves(positionAt(game, ply)).length === 0 ? { score: { mate: 0 }, best: null } : null;
}
