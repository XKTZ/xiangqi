import type { Board, Piece, Side, Square } from './types.ts';

export const ROWS = 10;
export const COLS = 9;
export const SQUARES = ROWS * COLS;

export const rowOf = (sq: Square): number => Math.floor(sq / COLS);
export const colOf = (sq: Square): number => sq % COLS;
export const squareAt = (row: number, col: number): Square => row * COLS + col;
export const inBounds = (row: number, col: number): boolean => row >= 0 && row < ROWS && col >= 0 && col < COLS;
export const isSquare = (n: number): boolean => Number.isInteger(n) && n >= 0 && n < SQUARES;

export const opponent = (side: Side): Side => (side === 'red' ? 'black' : 'red');

export const inPalace = (side: Side, row: number, col: number): boolean =>
  col >= 3 && col <= 5 && (side === 'red' ? row >= 7 && row <= 9 : row >= 0 && row <= 2);

export const onOwnHalf = (side: Side, row: number): boolean => (side === 'red' ? row >= 5 : row <= 4);

export const pieceAt = (board: Board, sq: Square): Piece | null => board[sq] ?? null;

export const emptyBoard = (): (Piece | null)[] => Array.from({ length: SQUARES }, () => null);
