export type Side = 'red' | 'black';
export type PieceKind = 'K' | 'A' | 'B' | 'N' | 'R' | 'C' | 'P';

export interface Piece {
  readonly side: Side;
  readonly kind: PieceKind;
}

/** 0..89，row * 9 + col；row 0 是黑方底线，row 9 是红方底线。 */
export type Square = number;
export type Board = readonly (Piece | null)[];

export interface Position {
  readonly board: Board;
  readonly turn: Side;
}

export interface Move {
  readonly from: Square;
  readonly to: Square;
}

/** 由行为产生、无法从局面推出的结束方式。 */
export type Ended = { readonly winner: Side; readonly reason: 'resign' | 'timeout' } | { readonly winner: 'draw'; readonly reason: 'draw' };

export type Outcome =
  | { readonly winner: Side; readonly reason: 'mate' | 'stalemate' | 'resign' | 'timeout' }
  | { readonly winner: 'draw'; readonly reason: 'draw' };

/** 一局棋 = 一条着法序列 + head 游标。moves[0..head) 生效，moves[head..] 是 redo 栈。 */
export interface GameRecord {
  readonly start: Position;
  readonly moves: readonly Move[];
  readonly head: number;
  readonly ended: Ended | null;
}
