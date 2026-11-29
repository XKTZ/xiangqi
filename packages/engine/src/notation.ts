import { colOf, rowOf, squareAt } from './board.ts';
import type { Move, PieceKind, Position, Side } from './types.ts';

export type NotationStyle = 'cn' | 'wxf' | 'iccs';

const FILES = 'abcdefghi';
const CN_DIGITS = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'] as const;
const CN_NAME: Readonly<Record<Side, Readonly<Record<PieceKind, string>>>> = {
  red: { K: '帅', A: '仕', B: '相', N: '马', R: '车', C: '炮', P: '兵' },
  black: { K: '将', A: '士', B: '象', N: '马', R: '车', C: '炮', P: '卒' },
};
const WXF_LETTER: Readonly<Record<PieceKind, string>> = { K: 'K', A: 'A', B: 'E', N: 'H', R: 'R', C: 'C', P: 'P' };

const squareName = (sq: number): string => `${FILES.charAt(colOf(sq))}${9 - rowOf(sq)}`;

export const iccsOf = (move: Move): string => squareName(move.from) + squareName(move.to);

export function parseIccs(text: string): Move | null {
  const m = /^([a-i])([0-9])([a-i])([0-9])$/.exec(text);
  if (!m) return null;
  const [, fc = '', fr = '', tc = '', tr = ''] = m;
  return { from: squareAt(9 - Number(fr), FILES.indexOf(fc)), to: squareAt(9 - Number(tr), FILES.indexOf(tc)) };
}

/**
 * 引擎（Fairy-Stockfish）用的 UCI 坐标：与 ICCS 相同，只是行号从 1 数到 10（红方底线为 1）。
 * 炮二平五：ICCS h2e2，UCI h3e3；黑方底线的车 a10a9。
 */
const uciSquare = (sq: number): string => `${FILES.charAt(colOf(sq))}${10 - rowOf(sq)}`;

export const uciOf = (move: Move): string => uciSquare(move.from) + uciSquare(move.to);

export function parseUci(text: string): Move | null {
  const m = /^([a-i])(10|[1-9])([a-i])(10|[1-9])$/.exec(text);
  if (!m) return null;
  const [, fc = '', fr = '', tc = '', tr = ''] = m;
  return { from: squareAt(10 - Number(fr), FILES.indexOf(fc)), to: squareAt(10 - Number(tr), FILES.indexOf(tc)) };
}

/** 纵线编号：红方从右往左 1..9，黑方（从黑方看）从右往左 1..9。 */
export const fileNumber = (side: Side, col: number): number => (side === 'red' ? 9 - col : col + 1);

const cnNumber = (side: Side, n: number): string => (side === 'red' ? (CN_DIGITS[n] ?? String(n)) : String(n));

/** 棋盘边上的坐标标签。 */
export function fileLabel(side: Side, col: number, style: NotationStyle): string {
  if (style === 'iccs') return FILES.charAt(col);
  const n = fileNumber(side, col);
  return style === 'cn' ? cnNumber(side, n) : String(n);
}

/** 同一纵线上同兵种（车马炮兵）有多个时的前后序号。 */
function tandem(pos: Position, from: number): { index: number; count: number } | null {
  const piece = pos.board[from];
  if (!piece || !'RNCP'.includes(piece.kind)) return null;
  const col = colOf(from);
  const rows: number[] = [];
  for (let row = 0; row < 10; row++) {
    const q = pos.board[squareAt(row, col)];
    if (q?.side === piece.side && q.kind === piece.kind) rows.push(row);
  }
  if (rows.length < 2) return null;
  rows.sort((a, b) => (piece.side === 'red' ? a - b : b - a));
  return { index: rows.indexOf(rowOf(from)), count: rows.length };
}

export function notate(pos: Position, move: Move, style: NotationStyle): string {
  if (style === 'iccs') return iccsOf(move);
  const piece = pos.board[move.from];
  if (!piece) return iccsOf(move);
  const { side, kind } = piece;
  const forward = side === 'red' ? rowOf(move.from) - rowOf(move.to) : rowOf(move.to) - rowOf(move.from);
  const diagonal = kind === 'N' || kind === 'B' || kind === 'A';
  const target = forward === 0 || diagonal ? fileNumber(side, colOf(move.to)) : Math.abs(forward);
  const t = tandem(pos, move.from);

  if (style === 'cn') {
    const prefix = t
      ? `${(t.count === 2 ? ['前', '后'] : ['前', '中', '后', '四', '五'])[t.index] ?? ''}${CN_NAME[side][kind]}`
      : `${CN_NAME[side][kind]}${cnNumber(side, fileNumber(side, colOf(move.from)))}`;
    const action = forward > 0 ? '进' : forward < 0 ? '退' : '平';
    return prefix + action + cnNumber(side, target);
  }
  const prefix = t
    ? `${(t.count === 2 ? ['+', '-'] : ['1', '2', '3', '4', '5'])[t.index] ?? ''}${WXF_LETTER[kind]}`
    : `${WXF_LETTER[kind]}${fileNumber(side, colOf(move.from))}`;
  return `${prefix}${forward > 0 ? '+' : forward < 0 ? '-' : '.'}${target}`;
}
