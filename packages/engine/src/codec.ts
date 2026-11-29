import { emptyBoard, isSquare } from './board.ts';
import { START_FEN, toFen } from './fen.ts';
import { currentPosition, newGame, playMove } from './game.ts';
import { legalMoves, validatePosition } from './rules.ts';
import type { Ended, GameRecord, PieceKind, Position } from './types.ts';

/**
 * 棋局码：XQ1- + base64url(bytes)
 *   flags(1B)     bit0 自定义起始局面  bit1 存在 redo 尾巴
 *   result(1B)    0 无 / 1 红胜(认输) / 2 黑胜(认输) / 3 和棋 / 4 红胜(超时) / 5 黑胜(超时)
 *   [自定义局面]   行棋方(1B) 子数(1B) 每子 2B: (side<<3 | kind, square)
 *   varint        着法总数
 *   [varint]      head（仅当有 redo 尾巴）
 *   每手 1B        该手在 legalMoves(当前局面) 中的下标
 */
export const GAME_CODE_PREFIX = 'XQ1-';

export type DecodeError = 'FORMAT' | 'CORRUPT' | 'TRUNCATED' | 'BAD_POSITION' | 'ILLEGAL_MOVE' | 'TRAILING';
export type DecodeResult = { readonly ok: true; readonly game: GameRecord } | { readonly ok: false; readonly error: DecodeError };

const KINDS: readonly PieceKind[] = ['K', 'A', 'B', 'N', 'R', 'C', 'P'];
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function base64urlEncode(bytes: readonly number[]): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i] ?? 0;
    const b = bytes[i + 1] ?? 0;
    const c = bytes[i + 2] ?? 0;
    const n = (a << 16) | (b << 8) | c;
    const chars = [(n >> 18) & 63, (n >> 12) & 63, (n >> 6) & 63, n & 63].map((k) => B64.charAt(k));
    out += chars.slice(0, Math.min(4, bytes.length - i + 1)).join('');
  }
  return out;
}

function base64urlDecode(text: string): number[] | null {
  if (text.length % 4 === 1) return null;
  const bytes: number[] = [];
  for (let i = 0; i < text.length; i += 4) {
    const chunk = text.slice(i, i + 4);
    let n = 0;
    for (let k = 0; k < 4; k++) {
      const ch = chunk.charAt(k);
      const v = ch === '' ? 0 : B64.indexOf(ch);
      if (v < 0) return null;
      n = (n << 6) | v;
    }
    const count = chunk.length - 1;
    const all = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    bytes.push(...all.slice(0, count));
  }
  return bytes;
}

function sameAsStart(pos: Position): boolean {
  return toFen(pos) === START_FEN;
}

/** 结束方式字节：新增取值只往后加，旧码永远可解。 */
function resultByte(ended: Ended | null): number {
  if (ended === null) return 0;
  if (ended.winner === 'draw') return 3;
  const red = ended.winner === 'red';
  return ended.reason === 'resign' ? (red ? 1 : 2) : red ? 4 : 5;
}

export function encodeGame(game: GameRecord): string {
  const out: number[] = [];
  const varint = (value: number): void => {
    let n = value;
    while (n >= 128) {
      out.push((n & 127) | 128);
      n = Math.floor(n / 128);
    }
    out.push(n);
  };
  const custom = !sameAsStart(game.start);
  const tail = game.head < game.moves.length;
  out.push((custom ? 1 : 0) | (tail ? 2 : 0));
  out.push(resultByte(game.ended));
  if (custom) {
    const pieces: number[] = [];
    game.start.board.forEach((p, sq) => {
      if (p) pieces.push((p.side === 'black' ? 8 : 0) | KINDS.indexOf(p.kind), sq);
    });
    out.push(game.start.turn === 'red' ? 0 : 1, pieces.length / 2, ...pieces);
  }
  varint(game.moves.length);
  if (tail) varint(game.head);
  let replay: GameRecord = newGame(game.start);
  for (const move of game.moves) {
    const index = legalMoves(currentPosition(replay)).findIndex((m) => m.from === move.from && m.to === move.to);
    const next = playMove(replay, move);
    if (index < 0 || !next) throw new Error('encodeGame: game contains an illegal move');
    out.push(index);
    replay = next;
  }
  return GAME_CODE_PREFIX + base64urlEncode(out);
}

export function decodeGame(code: string): DecodeResult {
  const fail = (error: DecodeError): DecodeResult => ({ ok: false, error });
  const trimmed = code.trim();
  if (!trimmed.startsWith(GAME_CODE_PREFIX)) return fail('FORMAT');
  const body = trimmed.slice(GAME_CODE_PREFIX.length);
  if (!/^[A-Za-z0-9_-]+$/.test(body)) return fail('FORMAT');
  const bytes = base64urlDecode(body);
  if (!bytes) return fail('CORRUPT');

  let i = 0;
  const read = (): number | null => {
    const b = bytes[i];
    if (b === undefined) return null;
    i++;
    return b;
  };
  const readVarint = (): number | null => {
    let n = 0;
    let mul = 1;
    for (let guard = 0; guard < 5; guard++) {
      const b = read();
      if (b === null) return null;
      n += (b & 127) * mul;
      if (!(b & 128)) return n;
      mul *= 128;
    }
    return null;
  };

  const flags = read();
  const result = read();
  if (flags === null || result === null) return fail('TRUNCATED');
  if (flags > 3 || result > 5) return fail('CORRUPT');

  let game = newGame();
  if (flags & 1) {
    const turn = read();
    const count = read();
    if (turn === null || count === null) return fail('TRUNCATED');
    const board = emptyBoard();
    for (let k = 0; k < count; k++) {
      const code = read();
      const sq = read();
      if (code === null || sq === null) return fail('TRUNCATED');
      const kind = KINDS[code & 7];
      if (kind === undefined || code > 15 || !isSquare(sq) || board[sq]) return fail('BAD_POSITION');
      board[sq] = { side: code & 8 ? 'black' : 'red', kind };
    }
    const start: Position = { board, turn: turn ? 'black' : 'red' };
    if (!validatePosition(start)) return fail('BAD_POSITION');
    game = newGame(start);
  }

  const total = readVarint();
  if (total === null) return fail('TRUNCATED');
  const head = flags & 2 ? readVarint() : total;
  if (head === null) return fail('TRUNCATED');
  if (head > total) return fail('CORRUPT');

  for (let k = 0; k < total; k++) {
    const index = read();
    if (index === null) return fail('TRUNCATED');
    const move = legalMoves(currentPosition(game))[index];
    const next = move ? playMove(game, move) : null;
    if (!next) return fail('ILLEGAL_MOVE');
    game = next;
  }
  if (i !== bytes.length) return fail('TRAILING');

  game = { ...game, head };
  if (result === 3) game = { ...game, ended: { winner: 'draw', reason: 'draw' } };
  else if (result !== 0)
    game = { ...game, ended: { winner: result === 1 || result === 4 ? 'red' : 'black', reason: result <= 2 ? 'resign' : 'timeout' } };
  return { ok: true, game };
}
