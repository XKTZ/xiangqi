import type { GameRecord } from '@xq/engine';
import { useCallback, useEffect, useState } from 'react';

export interface Playback {
  /** 当前显示的是第几手之后的局面。 */
  readonly shown: number;
  readonly head: number;
  readonly replaying: boolean;
  readonly go: (ply: number) => void;
  readonly live: () => void;
}

/** chess.com 式回放：纯本地视图状态，不影响对局。← → 键可用。 */
export function usePlayback(game: GameRecord): Playback {
  const [viewPly, setViewPly] = useState<number | null>(null);
  const head = game.head;
  const shown = viewPly === null ? head : Math.min(viewPly, head);

  const go = useCallback((ply: number) => setViewPly(ply >= head ? null : Math.max(0, ply)), [head]);
  const live = useCallback(() => setViewPly(null), []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target;
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return;
      if (event.key === 'ArrowLeft') go(shown - 1);
      else if (event.key === 'ArrowRight') go(shown + 1);
      else return;
      event.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, shown]);

  return { shown, head, replaying: shown !== head, go, live };
}
