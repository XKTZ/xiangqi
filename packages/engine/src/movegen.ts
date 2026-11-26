import { colOf, inBounds, inPalace, onOwnHalf, pieceAt, rowOf, squareAt } from './board.ts';
import type { Board, Square } from './types.ts';

const ORTHO: readonly (readonly [number, number])[] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
const DIAG: readonly (readonly [number, number])[] = [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

/**
 * 伪合法着法：只看棋子走法，不管走后己方是否被将。
 * includeOwn = true 时把己方棋子所在的格子也算上（即"保护 / 有根"），用于控制范围。
 */
export function pseudoTargets(board: Board, from: Square, includeOwn = false): Square[] {
  const piece = pieceAt(board, from);
  if (!piece) return [];
  const { side, kind } = piece;
  const r = rowOf(from);
  const c = colOf(from);
  const out: Square[] = [];

  const add = (row: number, col: number): void => {
    if (!inBounds(row, col)) return;
    const target = pieceAt(board, squareAt(row, col));
    if (!target || target.side !== side || includeOwn) out.push(squareAt(row, col));
  };

  const slide = (cannon: boolean): void => {
    for (const [dr, dc] of ORTHO) {
      let row = r + dr;
      let col = c + dc;
      let screened = false;
      while (inBounds(row, col)) {
        const target = pieceAt(board, squareAt(row, col));
        if (!cannon) {
          if (!target) out.push(squareAt(row, col));
          else {
            if (target.side !== side || includeOwn) out.push(squareAt(row, col));
            break;
          }
        } else if (!screened) {
          if (!target) out.push(squareAt(row, col));
          else screened = true;
        } else if (target) {
          if (target.side !== side || includeOwn) out.push(squareAt(row, col));
          break;
        }
        row += dr;
        col += dc;
      }
    }
  };

  switch (kind) {
    case 'K':
      for (const [dr, dc] of ORTHO) if (inPalace(side, r + dr, c + dc)) add(r + dr, c + dc);
      break;
    case 'A':
      for (const [dr, dc] of DIAG) if (inPalace(side, r + dr, c + dc)) add(r + dr, c + dc);
      break;
    case 'B':
      for (const [dr, dc] of DIAG) {
        const row = r + 2 * dr;
        const col = c + 2 * dc;
        // 不过河，且象眼无子
        if (inBounds(row, col) && onOwnHalf(side, row) && !pieceAt(board, squareAt(r + dr, c + dc))) add(row, col);
      }
      break;
    case 'N':
      for (const [dr, dc] of ORTHO) {
        const legRow = r + dr;
        const legCol = c + dc;
        // 蹩马腿
        if (!inBounds(legRow, legCol) || pieceAt(board, squareAt(legRow, legCol))) continue;
        if (dr === 0) {
          add(r + 1, c + 2 * dc);
          add(r - 1, c + 2 * dc);
        } else {
          add(r + 2 * dr, c + 1);
          add(r + 2 * dr, c - 1);
        }
      }
      break;
    case 'R':
      slide(false);
      break;
    case 'C':
      slide(true);
      break;
    case 'P': {
      const forward = side === 'red' ? -1 : 1;
      add(r + forward, c);
      if (!onOwnHalf(side, r)) {
        add(r, c - 1);
        add(r, c + 1);
      }
      break;
    }
  }
  return out;
}
