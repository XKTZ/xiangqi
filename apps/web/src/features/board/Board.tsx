import {
  colOf,
  fileLabel,
  type Move,
  type NotationStyle,
  onOwnHalf,
  opponent,
  type Position,
  rowOf,
  type Side,
  type Square,
  squareAt,
} from '@xq/engine';
import { type MouseEvent, type PointerEvent, useRef } from 'react';
import { PieceToken } from '../../themes/PieceToken.tsx';
import type { CellColors, Theme } from '../../themes/themes.ts';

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
  /** 引擎给出的提示着法。 */
  readonly hint: Move | null;
  /** 复盘分析：刚走的这一步，引擎原本会怎么走（实线、suggest 色）。 */
  readonly instead: Move | null;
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

const PALACE_DIAGONALS = `M${X(3)} ${Y(0)}L${X(5)} ${Y(2)}M${X(5)} ${Y(0)}L${X(3)} ${Y(2)}M${X(3)} ${Y(7)}L${X(5)} ${Y(9)}M${X(5)} ${Y(7)}L${X(3)} ${Y(9)}`;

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

  /** 箭头：自己画的是实线；引擎提示（下一步）是虚线；复盘里「这一步本该怎么走」是 suggest 色实线。 */
  const arrow = (m: Move, kind: 'user' | 'hint' | 'instead') => {
    const dashed = kind === 'hint';
    const color = kind === 'instead' ? t.suggest : arrowColor;
    const x1 = sx(m.from);
    const y1 = sy(m.from);
    const dx = sx(m.to) - x1;
    const dy = sy(m.to) - y1;
    const len = Math.hypot(dx, dy) || 1;
    const shorten = 22; // 箭头停在目标棋子边缘
    return (
      <line
        key={`${kind}${m.from}-${m.to}`}
        x1={x1}
        y1={y1}
        x2={x1 + dx * (1 - shorten / len)}
        y2={y1 + dy * (1 - shorten / len)}
        stroke={color}
        strokeWidth={9}
        strokeLinecap="round"
        strokeDasharray={dashed ? '12 14' : undefined}
        opacity={kind === 'user' ? 0.7 : 0.85}
        markerEnd={`url(#arrow-${kind === 'instead' ? 'suggest-' : ''}${t.id})`}
        pointerEvents="none"
      />
    );
  };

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
          <marker
            id={`arrow-suggest-${t.id}`}
            viewBox="0 0 10 10"
            refX="5"
            refY="5"
            markerWidth="3"
            markerHeight="3"
            orient="auto-start-reverse"
          >
            <path d="M0 0L10 5L0 10z" fill={t.suggest} />
          </marker>
          <filter id="piece-shadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="2" stdDeviation="1.6" floodOpacity=".35" />
          </filter>
        </defs>
        <rect width={W} height={H} fill={`url(#wood-${t.id})`} />

        {t.cells ? <CellsBackground cells={t.cells} river={t.river} /> : <PointsBackground theme={t} flipped={flipped} />}

        <g fill={t.line} fontSize={t.cells ? 10 : 12} textAnchor="middle" dominantBaseline="central" opacity={0.8}>
          {COL_IDS.map((x) => {
            const col = flipped ? 8 - x : x;
            // 格子棋盘没有边距：坐标写在边上格子的角里（像 chess.com）
            const bottom = t.cells ? { x: X(x) + 22, y: 600 } : { x: X(x), y: 608 };
            const top = t.cells ? { x: X(x) + 22, y: 20 } : { x: X(x), y: 13 };
            return (
              <g key={`f${x}`}>
                <text x={bottom.x} y={bottom.y}>
                  {fileLabel(bottomSide, col, notation)}
                </text>
                {notation !== 'iccs' && (
                  <text x={top.x} y={top.y}>
                    {fileLabel(topSide, col, notation)}
                  </text>
                )}
              </g>
            );
          })}
        </g>

        {marks.lastMove &&
          [marks.lastMove.from, marks.lastMove.to].map((sq) =>
            t.cells ? (
              <rect key={`lm${sq}`} x={sx(sq) - 30} y={sy(sq) - 30} width={60} height={60} fill={t.lastMove} />
            ) : (
              <rect key={`lm${sq}`} x={sx(sq) - 29} y={sy(sq) - 29} width={58} height={58} rx={8} fill={t.lastMove} />
            ),
          )}

        {position.board.map((piece, sq) => {
          if (!piece) return null;
          return (
            // biome-ignore lint/suspicious/noArrayIndexKey: 下标就是格子编号；key 含棋子身份，换子时重新挂载以播放动画
            <g key={`${sq}-${piece.side}${piece.kind}`} transform={`translate(${sx(sq)} ${sy(sq)})`}>
              <g className={landed === sq ? 'landed' : undefined}>
                {marks.check === sq && <circle r={31} fill="none" stroke={t.check} strokeWidth={4} opacity={0.9} />}
                <PieceToken
                  piece={piece}
                  theme={t}
                  r={27}
                  crossed={!onOwnHalf(piece.side, rowOf(sq))}
                  halo={t.cells ? undefined : t.board}
                  shadow="url(#piece-shadow)"
                />
                {marks.selected === sq && <circle r={27} fill="none" stroke={t.selected} strokeWidth={3.5} />}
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

        {marks.arrows.map((m) => arrow(m, 'user'))}
        {marks.instead && arrow(marks.instead, 'instead')}
        {marks.hint && arrow(marks.hint, 'hint')}
      </svg>
    </button>
  );
}

/** 传统棋盘：棋子在交叉点上。 */
function PointsBackground({ theme: t, flipped }: { theme: Theme; flipped: boolean }) {
  return (
    <>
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
        <path d={PALACE_DIAGONALS} />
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
    </>
  );
}

/**
 * 格子棋盘：每个交叉点画成一个 60×60 的格子，中心不变，所以选中 / 落点 / 箭头等标记全部通用。
 * 九宫用暖色格子 + 虚线斜线标出；河是第 5、6 行之间的一条带。上下对称，翻转棋盘不用改。
 */
function CellsBackground({ cells, river }: { cells: CellColors; river: string }) {
  return (
    <>
      {ROW_IDS.flatMap((r) =>
        COL_IDS.map((c) => {
          const palace = c >= 3 && c <= 5 && (r <= 2 || r >= 7);
          const light = (r + c) % 2 === 0;
          const fill = palace ? (light ? cells.palaceLight : cells.palaceDark) : light ? cells.light : cells.dark;
          return <rect key={`s${r}-${c}`} x={X(c) - 30} y={Y(r) - 30} width={60} height={60} fill={fill} />;
        }),
      )}
      <path d={PALACE_DIAGONALS} stroke={cells.palaceLine} strokeWidth={2} strokeDasharray="4 5" opacity={0.8} fill="none" />
      <rect x={X(0) - 30} y={Y(5) - 34} width={540} height={8} fill={river} />
    </>
  );
}
