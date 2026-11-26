import type { PieceKind, Side } from '@xq/engine';
import type { ReactNode } from 'react';

/*
 * 国际象棋棋子图形（王、后、象、马、车、兵）出自 Colin M.L. Burnett（Cburnett）的作品，
 * 来源：https://commons.wikimedia.org/wiki/Category:SVG_chess_pieces
 * （这里用的是 lichess-org/lila 仓库 public/piece/cburnett 里压缩过的同一套图）。
 * 许可：CC BY-SA 3.0（Wikimedia Commons）/ GPLv2+（lila）。
 * 本文件对原图的改动：仕用缩小的后；过河兵把兵左移并加了一杆长矛；炮是按同一画风补画的。
 * 按相同方式共享的要求，本文件里的图形同样以 CC BY-SA 3.0 提供。
 * 坐标系 45×45。
 */

/** 'P+' = 过了河的兵 / 卒：能横走了，换一个更威风的图（手持长矛）。 */
export type IconKind = PieceKind | 'P+';

type ChessKind = 'K' | 'Q' | 'B' | 'N' | 'R' | 'P';

const ART: Readonly<Record<'w' | 'b', Readonly<Record<ChessKind, ReactNode>>>> = {
  w: {
    K: (
      <>
        <g fill="none" fillRule="evenodd" stroke="#000" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5">
          <path strokeLinejoin="miter" d="M22.5 11.63V6M20 8h5" />
          <path
            fill="#fff"
            strokeLinecap="butt"
            strokeLinejoin="miter"
            d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5"
          />
          <path
            fill="#fff"
            d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10z"
          />
          <path d="M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0" />
        </g>
      </>
    ),
    Q: (
      <>
        <g fill="#fff" fillRule="evenodd" stroke="#000" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5">
          <path d="M8 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0m16.5-4.5a2 2 0 1 1-4 0 2 2 0 1 1 4 0M41 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M16 8.5a2 2 0 1 1-4 0 2 2 0 1 1 4 0M33 9a2 2 0 1 1-4 0 2 2 0 1 1 4 0" />
          <path strokeLinecap="butt" d="M9 26c8.5-1.5 21-1.5 27 0l2-12-7 11V11l-5.5 13.5-3-15-3 15-5.5-14V25L7 14z" />
          <path
            strokeLinecap="butt"
            d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z"
          />
          <path fill="none" d="M11.5 30c3.5-1 18.5-1 22 0M12 33.5c6-1 15-1 21 0" />
        </g>
      </>
    ),
    B: (
      <>
        <g fill="none" fillRule="evenodd" stroke="#000" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5">
          <g fill="#fff" strokeLinecap="butt">
            <path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.35.49-2.32.47-3-.5 1.35-1.94 3-2 3-2z" />
            <path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z" />
            <path d="M25 8a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0z" />
          </g>
          <path strokeLinejoin="miter" d="M17.5 26h10M15 30h15m-7.5-14.5v5M20 18h5" />
        </g>
      </>
    ),
    N: (
      <>
        <g fill="none" fillRule="evenodd" stroke="#000" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5">
          <path fill="#fff" d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21" />
          <path
            fill="#fff"
            d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.042-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4.003 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.994-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.992 2.5-3c1 0 1 3 1 3"
          />
          <path fill="#000" d="M9.5 25.5a.5.5 0 1 1-1 0 .5.5 0 1 1 1 0m5.433-9.75a.5 1.5 30 1 1-.866-.5.5 1.5 30 1 1 .866.5" />
        </g>
      </>
    ),
    R: (
      <>
        <g fill="#fff" fillRule="evenodd" stroke="#000" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5">
          <path strokeLinecap="butt" d="M9 39h27v-3H9zm3-3v-4h21v4zm-1-22V9h4v2h5V9h5v2h5V9h4v5" />
          <path d="m34 14-3 3H14l-3-3" />
          <path strokeLinecap="butt" strokeLinejoin="miter" d="M31 17v12.5H14V17" />
          <path d="m31 29.5 1.5 2.5h-20l1.5-2.5" />
          <path fill="none" strokeLinejoin="miter" d="M11 14h23" />
        </g>
      </>
    ),
    P: (
      <>
        <path
          fill="#fff"
          stroke="#000"
          strokeLinecap="round"
          strokeWidth="1.5"
          d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z"
        />
      </>
    ),
  },
  b: {
    K: (
      <>
        <g fill="none" fillRule="evenodd" stroke="#000" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5">
          <path strokeLinejoin="miter" d="M22.5 11.6V6" />
          <path
            fill="#000"
            strokeLinecap="butt"
            strokeLinejoin="miter"
            d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5"
          />
          <path
            fill="#000"
            d="M11.5 37a22.3 22.3 0 0 0 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10z"
          />
          <path strokeLinejoin="miter" d="M20 8h5" />
          <path stroke="#ececec" d="M32 29.5s8.5-4 6-9.7C34.1 14 25 18 22.5 24.6v2.1-2.1C20 18 9.9 14 7 19.9c-2.5 5.6 4.8 9 4.8 9" />
          <path stroke="#ececec" d="M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0" />
        </g>
      </>
    ),
    Q: (
      <>
        <g fillRule="evenodd" stroke="#000" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5">
          <g stroke="none">
            <circle cx="6" cy="12" r="2.75" />
            <circle cx="14" cy="9" r="2.75" />
            <circle cx="22.5" cy="8" r="2.75" />
            <circle cx="31" cy="9" r="2.75" />
            <circle cx="39" cy="12" r="2.75" />
          </g>
          <path
            strokeLinecap="butt"
            d="M9 26c8.5-1.5 21-1.5 27 0l2.5-12.5L31 25l-.3-14.1-5.2 13.6-3-14.5-3 14.5-5.2-13.6L14 25 6.5 13.5z"
          />
          <path
            strokeLinecap="butt"
            d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z"
          />
          <path fill="none" strokeLinecap="butt" d="M11 38.5a35 35 1 0 0 23 0" />
          <path fill="none" stroke="#ececec" d="M11 29a35 35 1 0 1 23 0m-21.5 2.5h20m-21 3a35 35 1 0 0 22 0m-23 3a35 35 1 0 0 24 0" />
        </g>
      </>
    ),
    B: (
      <>
        <g fill="none" fillRule="evenodd" stroke="#000" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5">
          <g fill="#000" strokeLinecap="butt">
            <path d="M9 36c3.4-1 10.1.4 13.5-2 3.4 2.4 10.1 1 13.5 2 0 0 1.6.5 3 2-.7 1-1.6 1-3 .5-3.4-1-10.1.5-13.5-1-3.4 1.5-10.1 0-13.5 1-1.4.5-2.3.5-3-.5 1.4-2 3-2 3-2z" />
            <path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z" />
            <path d="M25 8a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0z" />
          </g>
          <path stroke="#ececec" strokeLinejoin="miter" d="M17.5 26h10M15 30h15m-7.5-14.5v5M20 18h5" />
        </g>
      </>
    ),
    N: (
      <>
        <g fill="none" fillRule="evenodd" stroke="#000" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5">
          <path fill="#000" d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21" />
          <path
            fill="#000"
            d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.04-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-1-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-2 2.5-3c1 0 1 3 1 3"
          />
          <path
            fill="#ececec"
            stroke="#ececec"
            d="M9.5 25.5a.5.5 0 1 1-1 0 .5.5 0 1 1 1 0m5.43-9.75a.5 1.5 30 1 1-.86-.5.5 1.5 30 1 1 .86.5"
          />
          <path
            fill="#ececec"
            stroke="none"
            d="m24.55 10.4-.45 1.45.5.15c3.15 1 5.65 2.49 7.9 6.75S35.75 29.06 35.25 39l-.05.5h2.25l.05-.5c.5-10.06-.88-16.85-3.25-21.34s-5.79-6.64-9.19-7.16z"
          />
        </g>
      </>
    ),
    R: (
      <>
        <g fillRule="evenodd" stroke="#000" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5">
          <path strokeLinecap="butt" d="M9 39h27v-3H9zm3.5-7 1.5-2.5h17l1.5 2.5zm-.5 4v-4h21v4z" />
          <path strokeLinecap="butt" strokeLinejoin="miter" d="M14 29.5v-13h17v13z" />
          <path strokeLinecap="butt" d="M14 16.5 11 14h23l-3 2.5zM11 14V9h4v2h5V9h5v2h5V9h4v5z" />
          <path fill="none" stroke="#ececec" strokeLinejoin="miter" strokeWidth="1" d="M12 35.5h21m-20-4h19m-18-2h17m-17-13h17M11 14h23" />
        </g>
      </>
    ),
    P: (
      <>
        <path
          stroke="#000"
          strokeLinecap="round"
          strokeWidth="1.5"
          d="M22.5 9a4 4 0 0 0-3.22 6.38 6.48 6.48 0 0 0-.87 10.65c-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47a6.46 6.46 0 0 0-.87-10.65A4.01 4.01 0 0 0 22.5 9z"
        />
      </>
    ),
  },
};

/** 炮：按同一画风补画（斜炮管 + 炮口箍 + 炮车轮 + 炮架尾）。 */
function Cannon({ dark }: { dark: boolean }) {
  const fill = dark ? '#000' : '#fff';
  const detail = dark ? '#ececec' : '#000';
  return (
    <g fill={fill} stroke="#000" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M24 30.5 36.5 39H29l-9-5.5z" />
      <g transform="rotate(-25 21 21)">
        <rect x="5.5" y="16" width="28" height="10" rx="4" />
        <rect x="31.5" y="14.5" width="6" height="13" rx="2" />
        <path fill="none" stroke={detail} d="M11.5 17.5v7" />
      </g>
      <circle cx="15.5" cy="30.5" r="8.5" />
      {dark ? (
        <>
          <circle cx="15.5" cy="30.5" r="5.8" fill="none" stroke={detail} />
          <circle cx="15.5" cy="30.5" r="1.4" fill={detail} stroke="none" />
        </>
      ) : (
        <>
          <path fill="none" d="M15.5 22v17M7 30.5h17" />
          <circle cx="15.5" cy="30.5" r="2.5" />
        </>
      )}
    </g>
  );
}

/** 过河兵手里的长矛。 */
function Spear({ dark }: { dark: boolean }) {
  return (
    <g fill={dark ? '#000' : '#fff'} stroke="#000" strokeWidth="1.5" strokeLinejoin="round">
      <rect x="35.4" y="11.5" width="2.2" height="28" rx="0.6" />
      <path d="M36.5 3.5 40 12h-7z" />
    </g>
  );
}

/** 一颗国际象棋画风的棋子，画在 45×45 的格子里。红方 = 白子，黑方 = 黑子。 */
export function StauntonPiece({ kind, side }: { kind: IconKind; side: Side }) {
  const dark = side === 'black';
  const art = ART[dark ? 'b' : 'w'];
  switch (kind) {
    case 'K':
      return art.K;
    // 仕：缩小一号的后（以底边中点为基准缩放）
    case 'A':
      return <g transform="translate(22.5 39.5) scale(0.84) translate(-22.5 -39.5)">{art.Q}</g>;
    case 'B':
      return art.B;
    case 'N':
      return art.N;
    case 'R':
      return art.R;
    case 'C':
      return <Cannon dark={dark} />;
    case 'P':
      return art.P;
    case 'P+':
      return (
        <>
          <g transform="translate(-4.5 0)">{art.P}</g>
          <Spear dark={dark} />
        </>
      );
  }
}
