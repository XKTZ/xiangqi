import type { Piece } from '@xq/engine';
import { type IconKind, PieceShapes } from './PieceIcon.tsx';
import { GLYPHS, type Theme } from './themes.ts';

interface PieceTokenProps {
  readonly piece: Piece;
  readonly theme: Theme;
  /** 棋子半径（棋盘上是 27）。 */
  readonly r: number;
  /** 兵 / 卒已过河（只影响图标主题的图）。 */
  readonly crossed?: boolean;
  /** 没有圆盘的棋子在交叉点棋盘上要用棋盘色垫一圈，盖住穿过的格线。 */
  readonly halo?: string | undefined;
  /** 投影滤镜，例如 url(#piece-shadow)。小尺寸时不传。 */
  readonly shadow?: string | undefined;
}

/** 一颗棋子，以 (0,0) 为中心。棋盘、吃子列表、主题预览共用。 */
export function PieceToken({ piece, theme, r, crossed = false, halo, shadow }: PieceTokenProps) {
  const look = theme.pieces;
  const k = r / 27;

  if (look.style === 'glyph') {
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

  const ink = look.ink[piece.side];
  const kind: IconKind = piece.kind === 'P' && crossed ? 'P+' : piece.kind;

  if (look.style === 'disc') {
    const s = (34 / 48) * k; // 图标约占棋子直径的 63%
    return (
      <>
        <circle r={r} fill={ink.body} stroke={ink.edge} strokeWidth={1.5 * k} filter={shadow} />
        <circle r={23 * k} fill="none" stroke="#ffffff" strokeWidth={1.2 * k} opacity={0.35} />
        <g transform={`translate(${-24 * s} ${-24 * s}) scale(${s})`}>
          <PieceShapes kind={kind} fill={ink.mark} cut={ink.body} />
        </g>
      </>
    );
  }

  // bare：棋盘色光晕（可选）→ 深色外轮廓 → 填色本体
  const s = (53 / 48) * k;
  return (
    <g filter={shadow} transform={`translate(${-24 * s} ${-24 * s}) scale(${s})`}>
      {halo && (
        <g stroke={halo} strokeWidth={6.5} strokeLinejoin="round">
          <PieceShapes kind={kind} fill={halo} cut={halo} />
        </g>
      )}
      <g stroke={ink.edge} strokeWidth={2.6} strokeLinejoin="round">
        <PieceShapes kind={kind} fill={ink.edge} cut={ink.edge} />
      </g>
      <PieceShapes kind={kind} fill={ink.body} cut={ink.mark} />
    </g>
  );
}
