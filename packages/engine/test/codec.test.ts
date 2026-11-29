import { describe, expect, test } from 'bun:test';
import type { GameRecord } from '../src/index.ts';
import {
  currentPosition,
  decodeGame,
  encodeGame,
  isFlagged,
  legalMoves,
  newClock,
  newGame,
  parseFen,
  playMove,
  resign,
  settleClock,
  timeLeft,
  timeout,
  undoMoves,
} from '../src/index.ts';

function randomGame(seed: number, plies: number): GameRecord {
  let s = seed;
  let game = newGame();
  for (let k = 0; k < plies; k++) {
    const moves = legalMoves(currentPosition(game));
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    const move = moves[s % Math.max(1, moves.length)];
    const next = move ? playMove(game, move) : null;
    if (!next) break;
    game = next;
  }
  return game;
}

const roundTrip = (game: GameRecord): GameRecord => {
  const decoded = decodeGame(encodeGame(game));
  if (!decoded.ok) throw new Error(decoded.error);
  return decoded.game;
};

describe('game code', () => {
  test('start position is tiny', () => {
    expect(encodeGame(newGame())).toBe('XQ1-AAAA');
  });

  test('random games, redo tails and results survive a round trip', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const game = randomGame(seed, 150);
      const back = roundTrip(game);
      expect(back.moves).toEqual(game.moves);
      expect(back.head).toBe(game.head);
    }
    const undone = undoMoves(randomGame(42, 30), 3);
    if (!undone) throw new Error('undo failed');
    expect(roundTrip(undone).head).toBe(undone.head);
    expect(roundTrip(resign(randomGame(7, 20), 'black')).ended).toEqual({ winner: 'red', reason: 'resign' });
  });

  test('custom start positions survive a round trip', () => {
    const start = parseFen('3k5/8R/9/9/6n2/R8/2p6/9/9/4K4 w');
    if (!start) throw new Error('bad fen');
    expect(roundTrip(newGame(start)).start).toEqual(start);
  });

  test('broken codes are rejected', () => {
    const good = encodeGame(randomGame(3, 20));
    expect(decodeGame('hello')).toEqual({ ok: false, error: 'FORMAT' });
    expect(decodeGame(good.slice(0, -4)).ok).toBe(false);
    expect(decodeGame(`${good}AAAA`).ok).toBe(false);
    expect(decodeGame('XQ1-AAH_').ok).toBe(false);
  });
});

describe('clock and timeout', () => {
  test('timeout results survive a round trip', () => {
    for (const loser of ['red', 'black'] as const) {
      const game = timeout(randomGame(7, 9), loser);
      const decoded = decodeGame(encodeGame(game));
      if (!decoded.ok) throw new Error(decoded.error);
      expect(decoded.game.ended).toEqual({ winner: loser === 'red' ? 'black' : 'red', reason: 'timeout' });
    }
  });

  test('the side to move loses time, the mover gets the increment', () => {
    let clock = newClock({ baseMs: 60_000, incMs: 2_000 });
    expect(timeLeft(clock, 'red', 'red', 5_000)).toBe(60_000); // 未开始计时
    clock = settleClock(clock, 'red', 1_000, { moved: true, running: true }); // 红走第一步，黑开始想
    expect(clock.remaining.red).toBe(62_000);
    expect(timeLeft(clock, 'black', 'black', 11_000)).toBe(50_000);
    expect(timeLeft(clock, 'red', 'black', 11_000)).toBe(62_000);
    expect(isFlagged(clock, 'black', 61_000)).toBe(true);
    expect(isFlagged(clock, 'black', 60_999)).toBe(false);
    const paused = settleClock(clock, 'black', 21_000, { moved: false, running: false });
    expect(paused.remaining.black).toBe(40_000);
    expect(timeLeft(paused, 'black', 'black', 999_999)).toBe(40_000);
  });
});
