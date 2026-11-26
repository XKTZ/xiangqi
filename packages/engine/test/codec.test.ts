import { describe, expect, test } from 'bun:test';
import type { GameRecord } from '../src/index.ts';
import { currentPosition, decodeGame, encodeGame, legalMoves, newGame, parseFen, playMove, resign, undoMoves } from '../src/index.ts';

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
