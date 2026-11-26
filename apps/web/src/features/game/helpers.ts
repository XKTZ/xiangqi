import { type GameRecord, type NotationStyle, type Outcome, type Piece, positionAt, type Side } from '@xq/engine';
import type { Translate } from '../../i18n/index.ts';
import { usePrefs } from '../../stores/prefs.ts';
import { THEMES, type Theme } from '../../themes/themes.ts';

export function useDisplay(): { theme: Theme; notation: NotationStyle } {
  const prefs = usePrefs();
  const theme = THEMES[prefs.theme];
  return { theme, notation: prefs.notation === 'auto' ? theme.notation : prefs.notation };
}

export const sideName = (t: Translate, side: Side): string => t(side === 'red' ? 'side.red' : 'side.black');

export function outcomeTitle(t: Translate, outcome: Outcome): string {
  return outcome.winner === 'draw' ? t('result.draw') : t('result.win', { side: sideName(t, outcome.winner) });
}

export const outcomeReason = (t: Translate, outcome: Outcome): string => t(`reason.${outcome.reason}`);

export interface Captured {
  readonly piece: Piece;
  /** 第几手被吃，用作列表 key。 */
  readonly ply: number;
}

/** side 方在前 ply 手里吃掉的对方棋子。 */
export function capturedBy(game: GameRecord, ply: number, side: Side): Captured[] {
  const out: Captured[] = [];
  for (let i = 0; i < Math.min(ply, game.moves.length); i++) {
    const move = game.moves[i];
    if (!move) continue;
    const before = positionAt(game, i);
    const victim = before.board[move.to];
    if (victim && before.turn === side) out.push({ piece: victim, ply: i + 1 });
  }
  return out;
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
