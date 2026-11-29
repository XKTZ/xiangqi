import { type GameRecord, type Move, parseUci, toFen, uciOf } from '@xq/engine';
import type { Score } from '../analysis/grade.ts';
import type { Level } from './levels.ts';

/**
 * 浏览器里的 Fairy-Stockfish（GPL-3.0，npm 包 fairy-stockfish-nnue.wasm）。
 * 文件由 vite.config.ts 的 engineAssets 插件放在 /engine/ 下；它是多线程（pthreads）版本，
 * 需要页面处于跨源隔离状态（COOP + COEP 响应头，见 public/_headers 与 vite.config.ts）。
 * 下面只用到它 UCI 接口里最小的一部分。
 */
interface EngineModule {
  postMessage(command: string): void;
  addMessageListener(listener: (line: string) => void): void;
}

type EngineFactory = (options: { locateFile: (file: string) => string }) => Promise<EngineModule>;

declare global {
  interface Window {
    Stockfish?: EngineFactory;
  }
}

const BASE = '/engine/';

export type EngineError = 'unsupported' | 'failed';

export type SearchKind = 'move' | 'analyze';

export interface SearchResult {
  readonly best: Move | null;
  /** 行棋方视角；引擎没给分数时为 null。 */
  readonly score: Score | null;
}

export const engineSupported = (): boolean => typeof SharedArrayBuffer !== 'undefined' && window.crossOriginIsolated;

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`failed to load ${src}`));
    document.head.append(script);
  });
}

class Engine {
  private readonly listeners = new Set<(line: string) => void>();
  /** 上一次搜索结束（收到 bestmove）时 resolve；新的搜索排在它后面，避免把旧的 bestmove 当成新的。 */
  private idle: Promise<void> = Promise.resolve();
  /** 正在跑的是哪一种搜索：替电脑想棋（move）还是分析局面（analyze）。 */
  private running: SearchKind | null = null;

  constructor(private readonly module: EngineModule) {
    module.addMessageListener((line) => {
      for (const listener of this.listeners) listener(line);
    });
  }

  send(command: string): void {
    this.module.postMessage(command);
  }

  /** 发出命令，等到某一行满足条件为止，返回那一行。 */
  waitFor(match: (line: string) => boolean, command?: string): Promise<string> {
    return new Promise((resolve) => {
      const listener = (line: string) => {
        if (!match(line)) return;
        this.listeners.delete(listener);
        resolve(line);
      };
      this.listeners.add(listener);
      if (command !== undefined) this.send(command);
    });
  }

  async init(): Promise<void> {
    // 线程起不来（比如 worker 被浏览器拦了）时引擎不会回应，别让页面永远停在"加载中"
    const timeout = new Promise<never>((_, reject) => setTimeout(() => reject(new Error('engine did not answer')), 15_000));
    await Promise.race([this.waitFor((l) => l === 'uciok', 'uci'), timeout]);
    this.send('setoption name UCI_Variant value xiangqi');
    this.send(`setoption name Threads value ${Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1))}`);
    this.send('setoption name Hash value 32');
    await this.waitFor((l) => l === 'readyok', 'isready');
  }

  /**
   * 当前局面（game.head 处）的最佳着法；被 stop('move') 打断时也会返回引擎当时的结果。无着法时返回 null。
   * cancelled：轮到它开始时若已返回 true（比如排队期间玩家悔棋了），直接跳过，不占引擎时间。
   */
  async bestMove(game: GameRecord, level: Level, cancelled?: () => boolean): Promise<Move | null> {
    const go = level.depth !== undefined ? `go depth ${level.depth}` : `go movetime ${level.movetime}`;
    return (await this.search(game, game.head, level.skill, go, 'move', cancelled)).best;
  }

  /** 满棋力分析第 ply 手之后的局面：分数（行棋方视角）与最佳着法。 */
  analyze(game: GameRecord, ply: number, go: string, cancelled?: () => boolean): Promise<SearchResult> {
    return this.search(game, ply, 20, go, 'analyze', cancelled);
  }

  private search(
    game: GameRecord,
    ply: number,
    skill: number,
    go: string,
    kind: SearchKind,
    cancelled?: () => boolean,
  ): Promise<SearchResult> {
    const run = this.idle.then(async () => {
      if (cancelled?.()) return { best: null, score: null };
      this.running = kind;
      this.send(`setoption name Skill Level value ${skill}`);
      const moves = game.moves.slice(0, ply).map(uciOf);
      // 带上完整着法历史，引擎才能判断重复局面与长将
      this.send(`position fen ${toFen(game.start)} - - 0 1${moves.length ? ` moves ${moves.join(' ')}` : ''}`);
      // 记下最后一个确切的分数（带 lowerbound / upperbound 的是搜索途中的界，不算）
      let score: Score | null = null;
      const onInfo = (line: string) => {
        const m = /^info .*\bscore (cp|mate) (-?\d+)\b(?! (lower|upper)bound)/.exec(line);
        if (m) score = m[1] === 'cp' ? { cp: Number(m[2]) } : { mate: Number(m[2]) };
      };
      this.listeners.add(onInfo);
      const line = await this.waitFor((l) => l.startsWith('bestmove'), go);
      this.listeners.delete(onInfo);
      this.running = null;
      return { best: parseUci(line.split(/\s+/)[1] ?? ''), score };
    });
    this.idle = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  /**
   * 让正在跑的搜索尽快收尾。只打断指定的那一种：人机对弈里"悔棋时让电脑别想了"不能把教练模式正在做的分析也打断，
   * 否则那次分析只会留下一个很浅的结果。
   */
  stop(kind: SearchKind): void {
    if (this.running === kind) this.send('stop');
  }
}

let loading: Promise<Engine> | null = null;

/** 第一次调用时下载并启动引擎（约 1.7 MB），之后复用同一个实例。 */
export function loadEngine(): Promise<Engine> {
  if (!engineSupported()) return Promise.reject(new Error('unsupported'));
  loading ??= (async () => {
    if (!window.Stockfish) await loadScript(`${BASE}stockfish.js`);
    const factory = window.Stockfish;
    if (!factory) throw new Error('engine script did not register');
    const engine = new Engine(await factory({ locateFile: (file) => BASE + file }));
    await engine.init();
    return engine;
  })().catch((err: unknown) => {
    loading = null; // 允许重试
    throw err;
  });
  return loading;
}

export type { Engine };
