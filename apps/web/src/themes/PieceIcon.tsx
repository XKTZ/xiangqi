import type { PieceKind } from '@xq/engine';

/** 'P+' = 过了河的兵 / 卒：能横走了，换一个更威风的图（持矛 + 军衔）。 */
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
    // 帅：三尖王冠 + 宝石
    case 'K':
      return (
        <>
          <path fill={fill} d="M8 35 L9.5 15.5 L17.5 24 L24 10.5 L30.5 24 L38.5 15.5 L40 35 Z" />
          <rect fill={fill} x={7.5} y={37} width={33} height={5.5} rx={2} />
          <circle fill={fill} cx={9.5} cy={12.5} r={3} />
          <circle fill={fill} cx={24} cy={7.5} r={3.2} />
          <circle fill={fill} cx={38.5} cy={12.5} r={3} />
          <circle fill={cut} cx={24} cy={28.5} r={3} />
        </>
      );
    // 仕：文官半身像（乌纱帽 + 圆脸 + 官袍 + 笏板）
    case 'A':
      return (
        <>
          <path fill={fill} d="M17.5 11 C17.5 4.5 30.5 4.5 30.5 11 Z" />
          <rect fill={fill} x={15.5} y={10} width={17} height={3.6} rx={1.6} />
          <rect fill={fill} x={3.5} y={8.6} width={14} height={3.2} rx={1.6} />
          <rect fill={fill} x={30.5} y={8.6} width={14} height={3.2} rx={1.6} />
          <circle fill={fill} cx={24} cy={20.2} r={5.6} />
          <path fill={fill} d="M10.5 40 C10.5 31 16 27.2 24 27.2 C32 27.2 37.5 31 37.5 40 Z" />
          <path fill="none" stroke={cut} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" d="M19.5 28.4 L24 33 L28.5 28.4" />
          <rect fill={cut} x={22.6} y={32} width={2.8} height={8.5} rx={1.4} />
          <rect fill={fill} x={8.5} y={40.5} width={31} height={4} rx={2} />
        </>
      );
    // 相：侧面全身小象站在底座上（长鼻、耳朵、象牙、两条粗腿）
    case 'B':
      return (
        <>
          <path
            fill={fill}
            d="M20 9 C13 9 8 13 8 20 L8 31 C8 33 6.5 33.8 5.2 33 C3.8 32.2 2.6 33.8 3.6 35.2 C6 38.2 13 37.6 13 31.5 L13 27 C14.5 28.5 16 29 17.5 29 L17.5 38.5 L25.5 38.5 L25.5 31.5 L33 31.5 L33 38.5 L41 38.5 L41 22 C41 13 34 9 27 10.5 C25 9.5 22.5 9 20 9 Z"
          />
          <rect fill={fill} x={9} y={39.5} width={34} height={4.5} rx={2} />
          <path
            fill="none"
            stroke={cut}
            strokeWidth={2.1}
            strokeLinecap="round"
            d="M19.5 12.5 C26 12 28 17.5 26.5 22.5 C25.5 25.5 23 27 20 26"
          />
          <circle fill={cut} cx={13.5} cy={17} r={1.7} />
          <path fill="none" stroke={cut} strokeWidth={2} strokeLinecap="round" d="M14.8 24.5 C13 27 11 27.6 9.4 27" />
        </>
      );
    // 马：国际象棋骑士剪影
    case 'N':
      return (
        <>
          <path
            fill={fill}
            d="M14.5 38 C15 32 18 28 19.5 24.5 C17.5 25.5 15 26.5 12.5 26.5 L9 26.5 C6.8 26.5 5.8 24.6 6.8 22.6 L11 14 C12.2 11.4 14.4 9.4 17 8.4 L18.6 3.5 L21.6 7.4 C30 8.2 36.5 14.5 37.2 23.5 C37.6 28.5 36.8 33.5 36.5 38 Z"
          />
          <rect fill={fill} x={11.5} y={39} width={28} height={4.5} rx={2} />
          <circle fill={cut} cx={18} cy={14.5} r={2} />
          <path fill="none" stroke={cut} strokeWidth={2} strokeLinecap="round" d="M25 11.5 C30.5 14 33 19 33 25" />
        </>
      );
    // 车：城堡塔楼（走法和国际象棋的车一样）
    case 'R':
      return (
        <>
          <path fill={fill} d="M10.5 4.5 h5.5 v4.5 h3.2 v-4.5 h5.6 v4.5 h3.2 v-4.5 h5.5 v11.5 H10.5 Z" />
          <path fill={fill} d="M13.5 16 L34.5 16 L33 36.5 L15 36.5 Z" />
          <rect fill={fill} x={9.5} y={37.5} width={29} height={6} rx={2} />
          <rect fill={cut} x={12} y={13.2} width={24} height={1.8} rx={0.9} />
          <path fill={cut} d="M20.5 36.5 V30.5 a3.5 3.5 0 0 1 7 0 V36.5 Z" />
          <rect fill={cut} x={22.4} y={19.5} width={3.2} height={5.5} rx={1.6} />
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
    // 兵：戴尖盔的小兵
    case 'P':
      return (
        <>
          <path fill={fill} d="M24 2.5 L26.2 7 L21.8 7 Z" />
          <circle fill={fill} cx={24} cy={13} r={6.8} />
          <rect fill={cut} x={17} y={13} width={14} height={2.2} rx={1.1} />
          <rect fill={fill} x={15.5} y={20.8} width={17} height={4} rx={2} />
          <path fill={fill} d="M19.5 25.5 C19.5 31 16.5 34.5 14 38 L34 38 C31.5 34.5 28.5 31 28.5 25.5 Z" />
          <rect fill={fill} x={10.5} y={39} width={27} height={4.5} rx={2} />
        </>
      );
    // 过河兵：盔上加三角旗、手持长矛、胸前两道军衔
    case 'P+':
      return (
        <>
          <path fill={fill} d="M20.5 1.5 L28 4.5 L20.5 7.5 Z" />
          <rect fill={fill} x={19.4} y={1.5} width={2.2} height={6} rx={1} />
          <circle fill={fill} cx={20.5} cy={13} r={6.8} />
          <rect fill={cut} x={13.5} y={13} width={14} height={2.2} rx={1.1} />
          <rect fill={fill} x={12} y={20.8} width={17} height={4} rx={2} />
          <path fill={fill} d="M16 25.5 C16 31 13 34.5 10.5 38 L30.5 38 C28 34.5 25 31 25 25.5 Z" />
          <path
            fill="none"
            stroke={cut}
            strokeWidth={1.9}
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M17.5 30 L20.5 28 L23.5 30 M17.5 34 L20.5 32 L23.5 34"
          />
          <rect fill={fill} x={7} y={39} width={27} height={4.5} rx={2} />
          <rect fill={fill} x={36.6} y={8} width={2.8} height={35.5} rx={1.4} />
          <path fill={fill} d="M38 0.5 L42.2 9.5 L33.8 9.5 Z" />
          <rect fill={fill} x={33.5} y={10} width={9} height={2.4} rx={1.2} />
          <rect fill={fill} x={27} y={21.5} width={11} height={3.6} rx={1.8} />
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
