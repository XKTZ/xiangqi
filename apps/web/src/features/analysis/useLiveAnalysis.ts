import type { GameRecord } from '@xq/engine';
import { useEffect, useMemo, useReducer, useRef } from 'react';
import { loadEngine } from '../ai/engine.ts';
import { type PositionEval, terminalEval } from './grade.ts';
import { nextToAnalyze, positionKeys } from './liveKeys.ts';
import { ANALYSIS_GO, writeCache } from './useAnalysis.ts';

export interface LiveAnalysis {
  /** evals[i] = 第 i 手之后的局面；还没算到的为 undefined。长度 head + 1。 */
  readonly evals: readonly (PositionEval | undefined)[];
  /** 当前这局已经全部算完时，把结果存进复盘页的缓存（code = 棋局码），复盘页打开就不用再算。 */
  readonly save: (code: string) => void;
}

/**
 * 边下边分析（人机对弈的教练模式）：对局每走一步，就在后台把新出现的局面满棋力分析一遍。
 * - 结果按"局面身份"存（见 liveKeys.ts），所以这里不需要任何取消逻辑：算出来的结果永远对得上它的局面。
 * - 同一时间只往引擎队列里放一个分析请求。电脑想棋的请求一来就排在它后面，最多等这一个，不会被一串分析堵住。
 * - 用和复盘页相同的分析参数，结果可以直接交给复盘页的缓存。
 */
export function useLiveAnalysis(game: GameRecord, enabled: boolean): LiveAnalysis {
  const store = useRef(new Map<string, PositionEval>());
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  const keys = useMemo(() => positionKeys(game), [game]);
  // 后台循环每一轮都读最新的对局，而不是它启动时的那一局
  const latest = useRef({ game, keys, enabled });
  latest.current = { game, keys, enabled };
  const pumping = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: keys 变了（走子、悔棋、新局）就要再检查一遍有没有新局面要算
  useEffect(() => {
    if (!enabled || pumping.current) return;
    pumping.current = true;
    void (async () => {
      try {
        const engine = await loadEngine();
        while (mounted.current && latest.current.enabled) {
          const { game: g, keys: ks } = latest.current;
          const ply = nextToAnalyze(ks.length, (i) => store.current.has(ks[i] ?? ''));
          const key = ply === null ? undefined : ks[ply];
          if (ply === null || key === undefined) break;
          let ev = terminalEval(g, ply);
          if (!ev) {
            const result = await engine.analyze(g, ply, ANALYSIS_GO, () => !mounted.current);
            if (!mounted.current) break;
            ev = { score: result.score ?? { cp: 0 }, best: result.best };
          }
          store.current.set(key, ev);
          refresh();
        }
      } catch {
        // 引擎起不来：人机页自己会显示原因，这里安静地不分析
      } finally {
        pumping.current = false;
      }
    })();
  }, [enabled, keys]);

  const evals = keys.map((key) => store.current.get(key));
  const save = (code: string) => {
    if (evals.every((e): e is PositionEval => e !== undefined)) writeCache(code, evals);
  };
  return { evals, save };
}
