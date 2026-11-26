import { COLS, emptyBoard, ROWS, squareAt } from './board.ts';
import type { PieceKind, Position } from './types.ts';

export const START_FEN = 'rnbakabnr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RNBAKABNR w';

const KIND_OF_LETTER: Readonly<Record<string, PieceKind>> = {
  k: 'K',
  a: 'A',
  b: 'B',
  e: 'B',
  n: 'N',
  h: 'N',
  r: 'R',
  c: 'C',
  p: 'P',
};

/** 解析象棋 FEN。只检查格式；局面是否合法见 rules.validatePosition。 */
export function parseFen(fen: string): Position | null {
  const [rows, turn = 'w'] = fen.trim().split(/\s+/);
  if (rows === undefined) return null;
  const lines = rows.split('/');
  if (lines.length !== ROWS) return null;
  const board = emptyBoard();
  for (const [row, line] of lines.entries()) {
    let col = 0;
    for (const ch of line) {
      if (/[1-9]/.test(ch)) {
        col += Number(ch);
        continue;
      }
      const kind = KIND_OF_LETTER[ch.toLowerCase()];
      if (kind === undefined || col >= COLS) return null;
      board[squareAt(row, col)] = { side: ch === ch.toLowerCase() ? 'black' : 'red', kind };
      col++;
    }
    if (col !== COLS) return null;
  }
  if (turn !== 'w' && turn !== 'r' && turn !== 'b') return null;
  return { board, turn: turn === 'b' ? 'black' : 'red' };
}

export function toFen(pos: Position): string {
  const rows: string[] = [];
  for (let row = 0; row < ROWS; row++) {
    let line = '';
    let empty = 0;
    for (let col = 0; col < COLS; col++) {
      const p = pos.board[squareAt(row, col)];
      if (!p) {
        empty++;
        continue;
      }
      if (empty) line += String(empty);
      empty = 0;
      line += p.side === 'red' ? p.kind : p.kind.toLowerCase();
    }
    if (empty) line += String(empty);
    rows.push(line);
  }
  return `${rows.join('/')} ${pos.turn === 'red' ? 'w' : 'b'}`;
}

const parsedStart = parseFen(START_FEN);
if (!parsedStart) throw new Error('START_FEN is invalid');
export const START_POSITION: Position = parsedStart;
