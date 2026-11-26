import type { Piece } from '@xq/engine';
import { type IconKind, StauntonPiece } from './StauntonPieces.tsx';
import { GLYPHS, type Theme } from './themes.ts';

interface PieceTokenProps {
  readonly piece: Piece;
  readonly theme: Theme;
  /** 棋子半径（棋盘上是 27）。 */
  readonly r: number;
  /** 兵 / 卒已过河（只影响图标主题的图）。 */
  readonly crossed?: boolean;
  /** 没有圆盘的棋子在交叉点棋盘上要用棋盘色垫一个圆，盖住穿过的格线。 */
  readonly halo?: string | undefined;
  /** 投影滤镜，例如 url(#piece-shadow)。小尺寸时不传。 */
  readonly shadow?: string | undefined;
}

/** 一颗棋子，以 (0,0) 为中心。棋盘、吃子列表、主题预览共用。 */
export function PieceToken({ piece, theme, r, crossed = false, halo, shadow }: PieceTokenProps) {
  const k = r / 27;

  if (theme.pieces.style === 'glyph') {
    const color = piece.side === 'red' ? theme.red : theme.black;
    return (
      <>
        <circle r={r} fill={theme.disc} stroke={theme.rim} strokeWidth={1.5 * k} filter={shadow} />
        <circle r={22.5 * k} fill="none" stroke={color} strokeWidth={1.6 * k} />
        <text
          fill={color}
          fontFamily="var(--f-display)"
          fontWeight={900}
          fontSize={27 * k}
          textAnchor="middle"
          dominantBaseline="central"
          y={k}
        >
          {GLYPHS[piece.side][piece.kind]}
        </text>
      </>
    );
  }

  // staunton：棋盘色圆垫（可选）→ 棋子图
  const kind: IconKind = piece.kind === 'P' && crossed ? 'P+' : piece.kind;
  const s = (58 / 45) * k;
  return (
    <>
      {halo && <circle r={25 * k} fill={halo} />}
      <g filter={shadow} transform={`translate(${-22.5 * s} ${-22.75 * s}) scale(${s})`}>
        <StauntonPiece kind={kind} side={piece.side} />
      </g>
    </>
  );
}
