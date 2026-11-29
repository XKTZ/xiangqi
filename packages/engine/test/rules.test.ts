import { describe, expect, test } from 'bun:test';
import type { GameRecord, Position } from '../src/index.ts';
import {
  applyMove,
  controlCounts,
  legalMoves,
  newGame,
  notate,
  opponent,
  outcomeOf,
  parseFen,
  parseIccs,
  parseUci,
  playMove,
  START_POSITION,
  squareAt,
  uciOf,
} from '../src/index.ts';

function perft(pos: Position, depth: number): number {
  if (depth === 0) return 1;
  let n = 0;
  for (const m of legalMoves(pos)) n += perft({ board: applyMove(pos.board, m), turn: opponent(pos.turn) }, depth - 1);
  return n;
}

function play(start: Position, moves: string[]): GameRecord {
  let game = newGame(start);
  for (const text of moves) {
    const move = parseIccs(text);
    const next = move ? playMove(game, move) : null;
    if (!next) throw new Error(`illegal move ${text}`);
    game = next;
  }
  return game;
}

const fen = (text: string): Position => {
  const pos = parseFen(text);
  if (!pos) throw new Error(`bad fen ${text}`);
  return pos;
};

describe('rules', () => {
  test('perft from the start position matches known counts', () => {
    expect([1, 2, 3].map((d) => perft(START_POSITION, d))).toEqual([44, 1920, 79666]);
  });

  test('checkmate is detected', () => {
    const game = play(fen('3k5/8R/9/9/6n2/R8/2p6/9/9/4K4 w'), ['a4a9']);
    expect(outcomeOf(game)).toEqual({ winner: 'red', reason: 'mate' });
  });

  test('stalemate loses (困毙)', () => {
    expect(outcomeOf(newGame(fen('3k5/8R/9/9/9/9/9/9/9/4K4 b')))).toEqual({ winner: 'red', reason: 'stalemate' });
  });

  test('moves that expose the general are rejected', () => {
    // 黑将 e10 与红帅 e1 之间只隔一个红炮：炮不能离开这条线
    const pos = fen('4k4/9/9/9/9/9/9/9/4C4/4K4 w');
    expect(playMove(newGame(pos), { from: 76, to: 75 })).toBeNull();
  });

  test('control counts include defended own pieces', () => {
    const counts = controlCounts(START_POSITION.board);
    expect(counts.red[squareAt(6, 0)]).toBe(1); // 红一路兵只被车保护
    expect(counts.black[squareAt(6, 0)]).toBe(0);
  });

  test('chinese and WXF notation', () => {
    const game = play(START_POSITION, ['h2e2', 'h9g7']);
    const [first, second] = game.moves;
    if (!first || !second) throw new Error('missing moves');
    expect(notate(START_POSITION, first, 'cn')).toBe('炮二平五');
    expect(notate(START_POSITION, first, 'wxf')).toBe('C2.5');
    const afterFirst = { board: applyMove(START_POSITION.board, first), turn: 'black' as const };
    expect(notate(afterFirst, second, 'cn')).toBe('马8进7');
  });

  test('engine UCI coordinates use ranks 1..10', () => {
    const cannon = parseIccs('h2e2');
    if (!cannon) throw new Error('bad iccs');
    expect(uciOf(cannon)).toBe('h3e3');
    expect(parseUci('h3e3')).toEqual(cannon);
    expect(parseUci('a10a9')).toEqual(parseIccs('a9a8'));
    expect(parseUci('a0a1')).toBeNull();
    for (const move of legalMoves(START_POSITION)) expect(parseUci(uciOf(move))).toEqual(move);
  });
});
