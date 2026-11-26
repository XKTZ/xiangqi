import type { PieceKind } from '@xq/engine';

/** 'P+' = 过了河的兵 / 卒：能横走了，换一个更威风的图（手持长矛）。 */
export type IconKind = PieceKind | 'P+';

interface ShapeProps {
  readonly kind: IconKind;
  /** 图标本体颜色。 */
  readonly fill: string;
  /** 镂空细节（眼睛、宝石、纹路）的颜色，一般是棋子底色。 */
  readonly cut: string;
}

/**
 * 图标主题的棋子图形：48×48 坐标，实心剪影。
 * 外层可以把同一组图形再画一遍加描边（stroke 继承自外层 <g>），得到统一的外轮廓。
 */
export function PieceShapes({ kind, fill, cut }: ShapeProps) {
  switch (kind) {
    // 帅：国际象棋的王（十字 + 冠 + 领圈 + 底座）
    case 'K':
      return (
        <>
          <rect fill={fill} x={22.3} y={1.5} width={3.4} height={9.5} rx={1.2} />
          <rect fill={fill} x={18.8} y={3.9} width={10.4} height={3.4} rx={1.2} />
          <path fill={fill} d="M17 22.5 C13 19.5 12.2 14.5 15 11.8 C19 9.6 29 9.6 33 11.8 C35.8 14.5 35 19.5 31 22.5 Z" />
          <rect fill={fill} x={14} y={23.3} width={20} height={3.6} rx={1.8} />
          <path fill={fill} d="M17.8 27.6 C17.8 32 15.5 35 13 37.8 L35 37.8 C32.5 35 30.2 32 30.2 27.6 Z" />
          <rect fill={fill} x={9} y={38.5} width={30} height={5.5} rx={2.2} />
        </>
      );
    // 仕：弱一点的后（只有三个尖的小冠，比王矮一号）
    case 'A':
      return (
        <>
          <circle fill={fill} cx={12.6} cy={10.6} r={2.4} />
          <circle fill={fill} cx={24} cy={6.4} r={2.4} />
          <circle fill={fill} cx={35.4} cy={10.6} r={2.4} />
          <path fill={fill} d="M15 23 L12.4 12.6 L19.2 17.6 L24 8.6 L28.8 17.6 L35.6 12.6 L33 23 Z" />
          <rect fill={fill} x={14.5} y={23.8} width={19} height={3.4} rx={1.7} />
          <path fill={fill} d="M18.2 27.9 C18.2 32 16 35.2 13.8 37.8 L34.2 37.8 C32 35.2 29.8 32 29.8 27.9 Z" />
          <rect fill={fill} x={10} y={38.5} width={28} height={5.5} rx={2.2} />
        </>
      );
    // 相：国际象棋主教（圆珠 + 尖顶法冠带斜切口 + 领圈 + 底座）
    case 'B':
      return (
        <>
          <circle fill={fill} cx={24} cy={4.8} r={2.6} />
          <path
            fill={fill}
            d="M24 7.2 C29.8 11 32.5 15 32.5 18.8 C32.5 23 29 25.6 24 25.6 C19 25.6 15.5 23 15.5 18.8 C15.5 15 18.2 11 24 7.2 Z"
          />
          <path fill="none" stroke={cut} strokeWidth={2.2} strokeLinecap="round" d="M26.8 12 L22.4 19" />
          <rect fill={fill} x={15} y={26.3} width={18} height={3.5} rx={1.75} />
          <path fill={fill} d="M19.3 30.5 C19.3 34 16.8 36 14 37.8 L34 37.8 C31.2 36 28.7 34 28.7 30.5 Z" />
          <rect fill={fill} x={9.5} y={38.5} width={29} height={5.5} rx={2.2} />
        </>
      );
    // 马：国际象棋骑士剪影
    case 'N':
      return (
        <>
          <path
            fill={fill}
            d="M14.5 37.8 C15 32 18 28 19.5 24.5 C17.5 25.5 15 26.5 12.5 26.5 L9 26.5 C6.8 26.5 5.8 24.6 6.8 22.6 L11 14 C12.2 11.4 14.4 9.4 17 8.4 L18.6 3.5 L21.6 7.4 C30 8.2 36.5 14.5 37.2 23.5 C37.6 28.5 36.8 33.5 36.5 37.8 Z"
          />
          <rect fill={fill} x={10.5} y={38.5} width={30} height={5.5} rx={2.2} />
          <circle fill={cut} cx={18} cy={14.5} r={2} />
          <path fill="none" stroke={cut} strokeWidth={2} strokeLinecap="round" d="M25 11.5 C30.5 14 33 19 33 25" />
        </>
      );
    // 车：国际象棋的车（垛口 + 塔身 + 底座，左右对称）
    case 'R':
      return (
        <>
          <path fill={fill} d="M11 5 h6 v3.6 h4 v-3.6 h6 v3.6 h4 v-3.6 h6 v9 a1.6 1.6 0 0 1 -1.6 1.6 H12.6 a1.6 1.6 0 0 1 -1.6 -1.6 Z" />
          <path fill={fill} d="M15.2 16.4 H32.8 L34.3 33 H13.7 Z" />
          <rect fill={fill} x={11.5} y={33.7} width={25} height={4.1} rx={1.6} />
          <rect fill={fill} x={9} y={38.5} width={30} height={5.5} rx={2.2} />
        </>
      );
    // 炮：炮管 + 炮车轮
    case 'C':
      return (
        <>
          <g transform="rotate(-24 24 24)">
            <rect fill={fill} x={5} y={17.5} width={34} height={10} rx={4} />
            <rect fill={fill} x={36} y={15.5} width={7} height={14} rx={2.5} />
            <rect fill={cut} x={11} y={21.2} width={20} height={2.6} rx={1.3} />
          </g>
          <path fill={fill} fillRule="evenodd" d="M17 24.5 a9.5 9.5 0 1 0 0.01 0 Z M17 28.5 a5.5 5.5 0 1 1 -0.01 0 Z" />
          <circle fill={fill} cx={17} cy={34} r={2.4} />
          <rect fill={fill} x={27} y={40} width={15} height={3.5} rx={1.75} />
        </>
      );
    // 兵：国际象棋的兵（圆头 + 领圈 + 底座）
    case 'P':
      return (
        <>
          <circle fill={fill} cx={24} cy={14.5} r={7.6} />
          <rect fill={fill} x={15.5} y={22.7} width={17} height={3.5} rx={1.75} />
          <path fill={fill} d="M19.6 26.9 C19.6 31.5 17 35 14 37.8 L34 37.8 C31 35 28.4 31.5 28.4 26.9 Z" />
          <rect fill={fill} x={10} y={38.5} width={28} height={5.5} rx={2.2} />
        </>
      );
    // 过河兵：同一个兵，伸手握着一杆长矛
    case 'P+':
      return (
        <>
          <circle fill={fill} cx={20} cy={14.5} r={7.6} />
          <rect fill={fill} x={11.5} y={22.7} width={28} height={3.5} rx={1.75} />
          <path fill={fill} d="M15.6 26.9 C15.6 31.5 13 35 10 37.8 L30 37.8 C27 35 24.4 31.5 24.4 26.9 Z" />
          <rect fill={fill} x={6} y={38.5} width={28} height={5.5} rx={2.2} />
          <rect fill={fill} x={36.7} y={8.5} width={2.8} height={35.5} rx={1.4} />
          <path fill={fill} d="M38.1 1.5 L42.4 9.8 L33.8 9.8 Z" />
          <rect fill={fill} x={33.6} y={10.3} width={9} height={2.3} rx={1.15} />
        </>
      );
  }
}

/** 页面里的小图例（不在棋盘上）：图标用文字颜色。 */
export function PieceIcon({ kind, size = 20 }: { kind: IconKind; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <PieceShapes kind={kind} fill="currentColor" cut="var(--raise)" />
    </svg>
  );
}
