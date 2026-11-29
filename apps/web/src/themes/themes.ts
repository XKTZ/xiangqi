import type { NotationStyle, PieceKind, Side } from '@xq/engine';

export const THEME_IDS = ['classic', 'ink', 'pictogram', 'squares'] as const;
export type ThemeId = (typeof THEME_IDS)[number];

/**
 * 棋子画法：
 * - glyph：浅色圆棋子 + 汉字
 * - staunton：开源的国际象棋棋子图（见 StauntonPieces.tsx），红方白子、黑方黑子
 */
export interface PieceLook {
  readonly style: 'glyph' | 'staunton';
}

/** 格子棋盘的配色；null = 传统交叉点棋盘。 */
export interface CellColors {
  readonly light: string;
  readonly dark: string;
  readonly palaceLight: string;
  readonly palaceDark: string;
  readonly palaceLine: string;
}

/** 一个主题 = 棋盘配色 + 棋子画法 + 默认记谱。纯客户端，后端不知道。 */
export interface Theme {
  readonly id: ThemeId;
  readonly pieces: PieceLook;
  readonly cells: CellColors | null;
  readonly notation: NotationStyle;
  readonly riverText: readonly [string, string] | null;
  readonly board: string;
  readonly board2: string;
  readonly line: string;
  readonly river: string;
  readonly disc: string;
  readonly rim: string;
  readonly red: string;
  readonly black: string;
  readonly selected: string;
  /** 复盘分析里"这一步引擎会怎么走"的箭头颜色，必须和 selected（自己画的箭头、提示）分得开。 */
  readonly suggest: string;
  readonly target: string;
  readonly lastMove: string;
  readonly check: string;
  /** 辅助：控制范围角标颜色。 */
  readonly controlRed: string;
  readonly controlBlack: string;
  readonly controlText: string;
}

export const THEMES: Readonly<Record<ThemeId, Theme>> = {
  classic: {
    id: 'classic',
    pieces: { style: 'glyph' },
    cells: null,
    notation: 'cn',
    riverText: ['楚　河', '漢　界'],
    board: '#e6c189',
    board2: '#d9ad6c',
    line: '#6b4421',
    river: '#7a4f27',
    disc: '#f5e4c3',
    rim: '#8c5a2b',
    red: '#b3261e',
    black: '#1f1f1f',
    selected: '#1d6b52',
    suggest: '#2563eb',
    target: 'rgba(29,107,82,.75)',
    lastMove: 'rgba(29,107,82,.28)',
    check: '#d0261c',
    controlRed: '#c0392b',
    controlBlack: '#2b2b2b',
    controlText: '#ffffff',
  },
  ink: {
    id: 'ink',
    pieces: { style: 'glyph' },
    cells: null,
    notation: 'cn',
    riverText: ['楚　河', '漢　界'],
    board: '#23292a',
    board2: '#1b2021',
    line: '#8c9b97',
    river: '#9fb0ab',
    disc: '#efe9dc',
    rim: '#cfc6b3',
    red: '#b8322a',
    black: '#151515',
    selected: '#e8c36a',
    suggest: '#4cc38a',
    target: 'rgba(232,195,106,.85)',
    lastMove: 'rgba(232,195,106,.25)',
    check: '#ff5a4a',
    controlRed: '#d9534a',
    controlBlack: '#cfc6b3',
    controlText: '#151515',
  },
  pictogram: {
    id: 'pictogram',
    pieces: { style: 'staunton' },
    cells: null,
    notation: 'wxf',
    riverText: null,
    board: '#dfe7ea',
    board2: '#cfdbe0',
    line: '#4f6370',
    river: '#6b7f8b',
    disc: '#fbfcfd',
    rim: '#9fb2bd',
    red: '#c0362c',
    black: '#22313a',
    selected: '#2563eb',
    suggest: '#16a34a',
    target: 'rgba(37,99,235,.7)',
    lastMove: 'rgba(37,99,235,.22)',
    check: '#e11d48',
    controlRed: '#c0362c',
    controlBlack: '#22313a',
    controlText: '#ffffff',
  },
  squares: {
    id: 'squares',
    pieces: { style: 'staunton' },
    cells: { light: '#eef3f5', dark: '#d6e1e6', palaceLight: '#f3ead9', palaceDark: '#e4d6bd', palaceLine: '#b39a73' },
    notation: 'wxf',
    riverText: null,
    board: '#c9d7de',
    board2: '#c9d7de',
    line: '#4f6370',
    river: '#9fbccb',
    disc: '#fbfcfd',
    rim: '#9fb2bd',
    red: '#d2412f',
    black: '#2b3a43',
    selected: '#2563eb',
    suggest: '#16a34a',
    target: 'rgba(37,99,235,.7)',
    lastMove: 'rgba(250,204,21,.38)',
    check: '#e11d48',
    controlRed: '#c0362c',
    controlBlack: '#22313a',
    controlText: '#ffffff',
  },
};

export const GLYPHS: Readonly<Record<Side, Readonly<Record<PieceKind, string>>>> = {
  red: { K: '帥', A: '仕', B: '相', N: '傌', R: '俥', C: '炮', P: '兵' },
  black: { K: '將', A: '士', B: '象', N: '馬', R: '車', C: '砲', P: '卒' },
};

export const PIECE_KINDS: readonly PieceKind[] = ['K', 'A', 'B', 'N', 'R', 'C', 'P'];
