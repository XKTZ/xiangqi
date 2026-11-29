import { describe, expect, test } from 'bun:test';
import { newGame, parseIccs, playMove } from '@xq/engine';
import { type PositionEval, reviewMoves, summarize, terminalEval, winChance } from '../src/features/analysis/grade.ts';

const mv = (iccs: string) => {
  const m = parseIccs(iccs);
  if (!m) throw new Error(iccs);
  return m;
};

function played(...moves: string[]) {
  let g = newGame();
  for (const m of moves) g = playMove(g, mv(m)) ?? g;
  return g;
}

const ev = (cp: number, best: string | null = null): PositionEval => ({ score: { cp }, best: best ? mv(best) : null });

describe('move grading', () => {
  test('win chance is symmetric and saturates on mates', () => {
    expect(winChance({ cp: 0 })).toBe(50);
    expect(winChance({ cp: 300 }) + winChance({ cp: -300 })).toBeCloseTo(100);
    expect(winChance({ mate: 3 })).toBe(100);
    expect(winChance({ mate: -2 })).toBe(0);
    expect(winChance({ mate: 0 })).toBe(0);
  });

  test('playing the engine move is best; a big drop is a blunder', () => {
    const game = played('h2e2', 'h9g7');
    // 红走了引擎首选；黑这一步让黑方从 50% 掉到大约 10%
    const reviews = reviewMoves(game, [ev(0, 'h2e2'), ev(0, 'b9c7'), ev(600)]);
    expect(reviews[0]?.grade).toBe('best');
    expect(reviews[1]?.grade).toBe('blunder');
    expect(reviews[1]?.side).toBe('black');
    expect(reviews[1]?.best).toEqual(mv('b9c7'));
  });

  test('small losses stay good; moves without both evaluations are skipped', () => {
    const game = played('h2e2', 'h9g7');
    const reviews = reviewMoves(game, [ev(0, 'b2e2'), ev(20), undefined]);
    expect(reviews[0]?.grade).toBe('good');
    expect(reviews[1]).toBeUndefined();
    const red = summarize(reviews, 'red');
    expect(red.counts.good).toBe(1);
    expect(red.accuracy).toBeGreaterThan(85); // 20 分的小失误：胜率约 −2.5%，准确度约 89%
    expect(summarize(reviews, 'black').accuracy).toBeNull();
  });

  test('positions with no legal move are terminal', () => {
    expect(terminalEval(newGame(), 0)).toBeNull();
  });
});
