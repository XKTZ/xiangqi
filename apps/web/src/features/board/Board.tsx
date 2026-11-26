import {
  colOf,
  fileLabel,
  type Move,
  type NotationStyle,
  opponent,
  type Position,
  rowOf,
  type Side,
  type Square,
  squareAt,
} from '@xq/engine';
import { type MouseEvent, type PointerEvent, useRef } from 'react';
import { PieceIconPaths } from '../../themes/PieceIcon.tsx';
import { GLYPHS, type Theme } from '../../themes/themes.ts';

const W = 560;
const H = 620;
const X = (col: number) => 40 + col * 60;
const Y = (row: number) => 40 + row * 60;

/** 棋盘上的标记层：走子用的选中 / 落点，以及辅助功能（查看走法、箭头、控制范围）。 */
export interface BoardMarks {
  readonly selected: Square | null;
  readonly targets: readonly Square[];
  readonly lastMove: Move | null;
  readonly check: Square | null;
  /** 右键查看：任意棋子在当前局面下能走的位置（虚线显示）。 */
  readonly peek: { readonly sq: Square; readonly targets: readonly Square[] } | null;
  readonly arrows: readonly Move[];
  /** 双方控制范围：每个格子被红 / 黑各几个子控制。null = 不显示。 */
  readonly control: Readonly<Record<Side, readonly number[]>> | null;
}

interface BoardProps {
  readonly position: Position;
  readonly theme: Theme;
  readonly notation: NotationStyle;
  /** true = 黑方在下。 */
  readonly flipped: boolean;
  readonly marks: BoardMarks;
  /** 刚走到的格子，用来播放落子动画。 */
  readonly landed: Square | null;
  readonly label: string;
  readonly onSquare: (sq: Square) => void;
  /** 右键：from === to 为点击（查看走法），否则为拖动（画箭头）。 */
  readonly onRightSquare: (from: Square, to: Square) => void;
}

const ROW_IDS: readonly number[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
const COL_IDS: readonly number[] = [0, 1, 2, 3, 4, 5, 6, 7, 8];

const POINT_MARKS: readonly (readonly [number, number])[] = [
  [2, 1],
  [2, 7],
  [7, 1],
  [7, 7],
  ...[3, 6].flatMap((r) => [0, 2, 4, 6, 8].map((c) => [r, c] as const)),
];

export function Board({ position, theme: t, notation, flipped, marks, landed, label, onSquare, onRightSquare }: BoardProps) {
  const rightStart = useRef<Square | null>(null);
  const lastRightUp = useRef(0);
  const dc = (col: number) => (flipped ? 8 - col : col);
  const dr = (row: number) => (flipped ? 9 - row : row);
  const sx = (sq: Square) => X(dc(colOf(sq)));
  const sy = (sq: Square) => Y(dr(rowOf(sq)));

  const squareAtPoint = (event: MouseEvent<HTMLButtonElement>): Square | null => {
    const rect = event.currentTarget.getBoundingClientRect();
    const col = Math.round((((event.clientX - rect.left) / rect.width) * W - 40) / 60);
    const row = Math.round((((event.clientY - rect.top) / rect.height) * H - 40) / 60);
    if (col < 0 || col > 8 || row < 0 || row > 9) return null;
    return squareAt(flipped ? 9 - row : row, flipped ? 8 - col : col);
  };

  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    if (event.detail === 0) return; // 键盘触发的点击没有坐标
    const sq = squareAtPoint(event);
    if (sq !== null) onSquare(sq);
  };
  const handlePointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.button === 2) rightStart.current = squareAtPoint(event);
  };
  const handlePointerUp = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 2) return;
    const from = rightStart.current;
    const to = squareAtPoint(event);
    rightStart.current = null;
    lastRightUp.current = Date.now();
    if (from !== null && to !== null) onRightSquare(from, to);
  };
  // 手机长按只触发 contextmenu，没有右键的 pointer 事件：当作右键点击
  const handleContextMenu = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    if (rightStart.current !== null || Date.now() - lastRightUp.current < 400) return;
    const sq = squareAtPoint(event);
    if (sq !== null) onRightSquare(sq, sq);
  };

  const arrowColor = t.selected;

  const bottomSide = flipped ? 'black' : 'red';
  const topSide = opponent(bottomSide);

  return (
    <button
      type="button"
      className="board"
      onClick={handleClick}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onContextMenu={handleContextMenu}
      aria-label={label}
    >
      <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
        <defs>
          <linearGradient id={`wood-${t.id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={t.board} />
            <stop offset="1" stopColor={t.board2} />
          </linearGradient>
          <marker id={`arrow-${t.id}`} viewBox="0 0 10 10" refX="5" refY="5" markerWidth="3" markerHeight="3" orient="auto-start-reverse">
            <path d="M0 0L10 5L0 10z" fill={arrowColor} />
          </marker>
          <filter id="piece-shadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="2" stdDeviation="1.6" floodOpacity=".35" />
          </filter>
        </defs>
        <rect width={W} height={H} fill={`url(#wood-${t.id})`} />

        <g stroke={t.line} strokeWidth={1.4} fill="none">
          <rect x={34} y={34} width={492} height={552} strokeWidth={2.6} />
          {ROW_IDS.map((r) => (
            <line key={`h${r}`} x1={X(0)} y1={Y(r)} x2={X(8)} y2={Y(r)} />
          ))}
          {COL_IDS.map((c) =>
            c === 0 || c === 8 ? (
              <line key={`v${c}`} x1={X(c)} y1={Y(0)} x2={X(c)} y2={Y(9)} />
            ) : (
              <g key={`v${c}`}>
                <line x1={X(c)} y1={Y(0)} x2={X(c)} y2={Y(4)} />
                <line x1={X(c)} y1={Y(5)} x2={X(c)} y2={Y(9)} />
              </g>
            ),
          )}
          <path
            d={`M${X(3)} ${Y(0)}L${X(5)} ${Y(2)}M${X(5)} ${Y(0)}L${X(3)} ${Y(2)}M${X(3)} ${Y(7)}L${X(5)} ${Y(9)}M${X(5)} ${Y(7)}L${X(3)} ${Y(9)}`}
          />
          {POINT_MARKS.map(([r, c]) =>
            [-1, 1].flatMap((sxSign) =>
              (c === 0 && sxSign < 0) || (c === 8 && sxSign > 0)
                ? []
                : [-1, 1].map((sySign) => (
                    <path
                      key={`m${r}-${c}-${sxSign}-${sySign}`}
                      d={`M${X(c) + sxSign * 5} ${Y(r) + sySign * 14}V${Y(r) + sySign * 5}H${X(c) + sxSign * 14}`}
                      strokeWidth={1.2}
                    />
                  )),
            ),
          )}
        </g>

        {t.riverText ? (
          <g
            fill={t.river}
            fontFamily="var(--f-display)"
            fontWeight={700}
            fontSize={30}
            textAnchor="middle"
            dominantBaseline="central"
            opacity={0.85}
          >
            <text x={X(2)} y={310}>
              {flipped ? t.riverText[1] : t.riverText[0]}
            </text>
            <text x={X(6)} y={310} transform={`rotate(180 ${X(6)} 310)`}>
              {flipped ? t.riverText[0] : t.riverText[1]}
            </text>
          </g>
        ) : (
          <text
            x={280}
            y={310}
            fill={t.river}
            fontFamily="var(--f-mono)"
            fontSize={15}
            letterSpacing={10}
            textAnchor="middle"
            dominantBaseline="central"
            opacity={0.7}
          >
            RIVER
          </text>
        )}

        <g fill={t.line} fontSize={12} textAnchor="middle" dominantBaseline="central" opacity={0.8}>
          {COL_IDS.map((x) => {
            const col = flipped ? 8 - x : x;
            return (
              <g key={`f${x}`}>
                <text x={X(x)} y={608}>
                  {fileLabel(bottomSide, col, notation)}
                </text>
                {notation !== 'iccs' && (
                  <text x={X(x)} y={13}>
                    {fileLabel(topSide, col, notation)}
                  </text>
                )}
              </g>
            );
          })}
        </g>

        {marks.lastMove &&
          [marks.lastMove.from, marks.lastMove.to].map((sq) => (
            <rect key={`lm${sq}`} x={sx(sq) - 29} y={sy(sq) - 29} width={58} height={58} rx={8} fill={t.lastMove} />
          ))}

        {position.board.map((piece, sq) => {
          if (!piece) return null;
          const color = piece.side === 'red' ? t.red : t.black;
          return (
            // biome-ignore lint/suspicious/noArrayIndexKey: 下标就是格子编号；key 含棋子身份，换子时重新挂载以播放动画
            <g key={`${sq}-${piece.side}${piece.kind}`} transform={`translate(${sx(sq)} ${sy(sq)})`}>
              <g className={landed === sq ? 'landed' : undefined}>
                {marks.check === sq && <circle r={31} fill="none" stroke={t.check} strokeWidth={4} opacity={0.9} />}
                <circle r={27} fill={t.disc} stroke={t.rim} strokeWidth={1.5} filter="url(#piece-shadow)" />
                <circle r={22.5} fill="none" stroke={color} strokeWidth={1.6} />
                {marks.selected === sq && <circle r={27} fill="none" stroke={t.selected} strokeWidth={3.5} />}
                {t.renderer === 'glyph' ? (
                  <text
                    fill={color}
                    fontFamily="var(--f-display)"
                    fontWeight={900}
                    fontSize={27}
                    textAnchor="middle"
                    dominantBaseline="central"
                    y={1}
                  >
                    {GLYPHS[piece.side][piece.kind]}
                  </text>
                ) : (
                  <g
                    transform="translate(-14 -14) scale(1.1667)"
                    fill="none"
                    stroke={color}
                    color={color}
                    strokeWidth={1.9}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <PieceIconPaths kind={piece.kind} />
                  </g>
                )}
              </g>
            </g>
          );
        })}

        {marks.targets.map((sq) =>
          position.board[sq] ? (
            <circle key={`t${sq}`} cx={sx(sq)} cy={sy(sq)} r={27} fill="none" stroke={t.target} strokeWidth={4} />
          ) : (
            <circle key={`t${sq}`} cx={sx(sq)} cy={sy(sq)} r={8} fill={t.target} />
          ),
        )}

        {marks.peek && (
          <g fill="none" stroke={t.selected} strokeWidth={3} strokeDasharray="5 4">
            <circle cx={sx(marks.peek.sq)} cy={sy(marks.peek.sq)} r={28} />
            {marks.peek.targets.map((sq) => (
              <circle key={`p${sq}`} cx={sx(sq)} cy={sy(sq)} r={position.board[sq] ? 27 : 9} />
            ))}
          </g>
        )}

        {marks.control && (
          <g fontSize={10} fontWeight={700} textAnchor="middle" dominantBaseline="central" pointerEvents="none">
            {marks.control.red.map((redCount, sq) => {
              const blackCount = marks.control?.black[sq] ?? 0;
              if (!redCount && !blackCount) return null;
              return (
                // biome-ignore lint/suspicious/noArrayIndexKey: 下标就是格子编号
                <g key={`c${sq}`} transform={`translate(${sx(sq)} ${sy(sq)})`}>
                  {redCount > 0 && (
                    <g transform="translate(-17 17)">
                      <circle r={8} fill={t.controlRed} stroke={t.disc} strokeWidth={1.5} />
                      <text fill={t.controlText}>{redCount}</text>
                    </g>
                  )}
                  {blackCount > 0 && (
                    <g transform="translate(17 17)">
                      <circle r={8} fill={t.controlBlack} stroke={t.disc} strokeWidth={1.5} />
                      <text fill={t.controlText}>{blackCount}</text>
                    </g>
                  )}
                </g>
              );
            })}
          </g>
        )}

        {marks.arrows.map((m) => {
          const x1 = sx(m.from);
          const y1 = sy(m.from);
          const dx = sx(m.to) - x1;
          const dy = sy(m.to) - y1;
          const len = Math.hypot(dx, dy) || 1;
          const shorten = 22; // 箭头停在目标棋子边缘
          return (
            <line
              key={`a${m.from}-${m.to}`}
              x1={x1}
              y1={y1}
              x2={x1 + dx * (1 - shorten / len)}
              y2={y1 + dy * (1 - shorten / len)}
              stroke={arrowColor}
              strokeWidth={9}
              strokeLinecap="round"
              opacity={0.7}
              markerEnd={`url(#arrow-${t.id})`}
              pointerEvents="none"
            />
          );
        })}
      </svg>
    </button>
  );
}
