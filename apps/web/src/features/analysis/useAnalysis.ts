import { type GameRecord, iccsOf, parseIccs } from '@xq/engine';
import { useEffect, useRef, useState } from 'react';
import { z } from 'zod';
import { type Engine, engineSupported, loadEngine } from '../ai/engine.ts';
import { type PositionEval, terminalEval } from './grade.ts';

/** 每个局面想多深：深度 12，慢的设备最多 1.5 秒。一局 100 手在普通电脑上大约一分钟。 */
export const ANALYSIS_GO = 'go depth 12 movetime 1500';

/** 分析结果按棋局码缓存在本机，最多留最近 30 局。改了 ANALYSIS_GO 或评分方式就换个键，旧缓存自然作废。 */
const CACHE_KEY = 'xq.analysis.v1';
const CACHE_LIMIT = 30;

const StoredEval = z.object({
  s: z.union([z.object({ cp: z.int() }), z.object({ mate: z.int() })]),
  /** 最佳着法（ICCS）。 */
  b: z.string().nullable(),
});
const Cache = z.array(z.object({ code: z.string(), evals: z.array(StoredEval) })).catch([]);

export function readCache(code: string): PositionEval[] | null {
  try {
    const entry = Cache.parse(JSON.parse(localStorage.getItem(CACHE_KEY) ?? '[]')).find((e) => e.code === code);
    return entry ? entry.evals.map((e) => ({ score: e.s, best: e.b ? parseIccs(e.b) : null })) : null;
  } catch {
    return null;
  }
}

export function writeCache(code: string, evals: readonly PositionEval[]): void {
  try {
    const old = Cache.parse(JSON.parse(localStorage.getItem(CACHE_KEY) ?? '[]')).filter((e) => e.code !== code);
    const entry = { code, evals: evals.map((e) => ({ s: e.score, b: e.best ? iccsOf(e.best) : null })) };
    localStorage.setItem(CACHE_KEY, JSON.stringify([entry, ...old].slice(0, CACHE_LIMIT)));
  } catch {
    // 存不了就下次再算
  }
}

export type AnalysisStatus = 'idle' | 'running' | 'done' | 'unsupported' | 'failed';

export interface Analysis {
  readonly status: AnalysisStatus;
  /** evals[i] = 第 i 手之后的局面；还没分析到的为 undefined。 */
  readonly evals: readonly (PositionEval | undefined)[];
  /** 已分析的局面数 / 总数（head + 1）。 */
  readonly done: number;
  readonly total: number;
  readonly start: () => void;
  readonly stop: () => void;
}

/**
 * 逐个局面让引擎满棋力分析，边算边出结果；停下后再开始会接着算没算完的局面。
 * 走完一步后的分数就是下一个局面分数的相反数，所以 N 手只需分析 N+1 个局面。
 * 页面换局时请用 key 重新挂载这个组件。
 */
export function useAnalysis(game: GameRecord, code: string): Analysis {
  const [evals, setEvals] = useState<readonly (PositionEval | undefined)[]>(() => readCache(code) ?? []);
  const [status, setStatus] = useState<AnalysisStatus>(() => (readCache(code) ? 'done' : 'idle'));
  // 每次开始 / 停止都换一个编号，旧的循环看到编号变了就退出
  const run = useRef(0);
  const engineRef = useRef<Engine | null>(null);
  const total = game.head + 1;

  useEffect(
    () => () => {
      run.current++;
      engineRef.current?.stop('analyze');
    },
    [],
  );

  const start = () => {
    const id = ++run.current;
    setStatus('running');
    void (async () => {
      let engine: Engine;
      try {
        engine = await loadEngine();
      } catch {
        if (run.current === id) setStatus(engineSupported() ? 'failed' : 'unsupported');
        return;
      }
      engineRef.current = engine;
      const list = [...evals];
      for (let ply = 0; ply < total; ply++) {
        if (list[ply]) continue;
        let ev = terminalEval(game, ply);
        if (!ev) {
          const result = await engine.analyze(game, ply, ANALYSIS_GO, () => run.current !== id);
          ev = { score: result.score ?? { cp: 0 }, best: result.best };
        }
        if (run.current !== id) return; // 被停止或页面已离开：丢掉这个（可能被打断的）结果
        list[ply] = ev;
        setEvals([...list]);
      }
      writeCache(
        code,
        list.filter((e): e is PositionEval => e !== undefined),
      );
      setStatus('done');
    })();
  };

  const stop = () => {
    run.current++;
    engineRef.current?.stop('analyze');
    setStatus('idle');
  };

  return { status, evals, done: evals.filter(Boolean).length, total, start, stop };
}
