import type { GameRecord, Move } from '@xq/engine';
import { useState } from 'react';
import { useT } from '../../i18n/index.ts';
import { toast } from '../../stores/toast.ts';
import { engineSupported, loadEngine } from './engine.ts';
import { HINT_LEVEL } from './levels.ts';

export interface Hint {
  /** 当前局面的提示着法；局面一变（走子、悔棋、新局）自动消失。 */
  readonly move: Move | null;
  readonly thinking: boolean;
  readonly request: () => void;
}

/** "提示"：让引擎用满棋力想一下当前局面。引擎第一次用到时才下载。 */
export function useHint(game: GameRecord): Hint {
  const t = useT();
  // 结果绑定在这一局的这个对象上：GameRecord 不可变，任何变化都会换一个新对象
  const [state, setState] = useState<{ readonly game: GameRecord; readonly done: boolean; readonly move: Move | null } | null>(null);
  const live = state?.game === game ? state : null;

  const request = () => {
    if (live) return;
    setState({ game, done: false, move: null });
    loadEngine()
      .then((engine) => engine.bestMove(game, HINT_LEVEL))
      .then(
        (move) => setState((s) => (s?.game === game ? { game, done: true, move } : s)),
        () => {
          setState(null);
          toast(t(engineSupported() ? 'ai.failed' : 'ai.unsupported'));
        },
      );
  };

  return { move: live?.move ?? null, thinking: live !== null && !live.done, request };
}
