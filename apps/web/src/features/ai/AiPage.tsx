import {
  currentPosition,
  encodeGame,
  type GameRecord,
  legalMoves,
  newGame,
  opponent,
  outcomeOf,
  playMove,
  redoMoves,
  resign,
  type Side,
  undoMoves,
} from '@xq/engine';
import { useEffect, useMemo, useState } from 'react';
import { z } from 'zod';
import { useT } from '../../i18n/index.ts';
import { navigate } from '../../lib/router.ts';
import { toast } from '../../stores/toast.ts';
import { reviewMoves } from '../analysis/grade.ts';
import { useLiveAnalysis } from '../analysis/useLiveAnalysis.ts';
import { Fold } from '../game/Fold.tsx';
import { GameArea } from '../game/GameArea.tsx';
import { capturedBy, copyText } from '../game/helpers.ts';
import { MoveList } from '../game/MoveList.tsx';
import { PasteGame } from '../game/PasteGame.tsx';
import { PlayerBar } from '../game/PlayerBar.tsx';
import { ResultOverlay } from '../game/ResultOverlay.tsx';
import { usePlayback } from '../game/usePlayback.ts';
import { useSavedGame } from '../game/useSavedGame.ts';
import { DisplaySettings } from '../settings/DisplaySettings.tsx';
import { CoachPanel } from './CoachPanel.tsx';
import { type Engine, type EngineError, engineSupported, loadEngine } from './engine.ts';
import { DEFAULT_LEVEL, LEVEL_IDS, LEVELS, type LevelId, MIN_THINK_MS } from './levels.ts';
import { useHint } from './useHint.ts';

const SETTINGS_KEY = 'xq.ai.settings';

const Settings = z.object({
  human: z.enum(['red', 'black']).catch('red'),
  level: z.literal([...LEVEL_IDS]).catch(DEFAULT_LEVEL),
  /** 教练模式：边下边分析，每步给评价。 */
  coach: z.boolean().catch(false),
});
type Settings = z.infer<typeof Settings>;

function loadSettings(): Settings {
  try {
    return Settings.parse(JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}'));
  } catch {
    return Settings.parse({});
  }
}

type EngineState =
  | { readonly status: 'loading' }
  | { readonly status: 'ready'; readonly engine: Engine }
  | { readonly status: 'error'; readonly error: EngineError };

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** 人机对弈：引擎在浏览器里跑（WASM），对局只存在本机。 */
export function AiPage() {
  const t = useT();
  const [game, setGame] = useSavedGame('xq.ai', '/ai');
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [flipped, setFlipped] = useState(settings.human === 'black');
  const [engine, setEngine] = useState<EngineState>({ status: 'loading' });
  const playback = usePlayback(game);
  const outcome = outcomeOf(game);
  const turn = currentPosition(game).turn;
  const { human, level, coach } = settings;
  const ai = opponent(human);
  const aiToMove = !outcome && turn === ai;
  const thinking = aiToMove && engine.status === 'ready';
  const hint = useHint(game);

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // 存不了就算了
    }
  }, [settings]);

  useEffect(() => {
    let alive = true;
    loadEngine().then(
      (e) => alive && setEngine({ status: 'ready', engine: e }),
      () => alive && setEngine({ status: 'error', error: engineSupported() ? 'failed' : 'unsupported' }),
    );
    return () => {
      alive = false;
    };
  }, []);

  // 轮到电脑：开始搜索。局面、难度一变（悔棋、新局、换边）就丢弃这次结果并让引擎停下。
  useEffect(() => {
    if (engine.status !== 'ready' || !aiToMove) return;
    let cancelled = false;
    const started = Date.now();
    engine.engine
      .bestMove(game, LEVELS[level], () => cancelled)
      .then(async (move) => {
        await sleep(MIN_THINK_MS - (Date.now() - started));
        if (cancelled) return;
        // 引擎的规则与我们的若有分歧（极少见），退而走第一个合法着法，保证对局能继续
        const fallback = legalMoves(currentPosition(game))[0];
        const next = (move && playMove(game, move)) ?? (fallback ? playMove(game, fallback) : null);
        if (next) setGame(next);
      })
      .catch(() => !cancelled && setEngine({ status: 'error', error: 'failed' }));
    return () => {
      cancelled = true;
      engine.engine.stop('move');
    };
  }, [engine, aiToMove, game, level, setGame]);

  // 教练模式的分析要放在"电脑想棋"之后声明：两个 effect 同时触发时，电脑的搜索先进引擎队列，落子不被分析拖慢
  const live = useLiveAnalysis(game, coach && engine.status === 'ready');
  const reviews = useMemo(() => (coach ? reviewMoves(game, live.evals) : []), [coach, game, live.evals]);

  const update = (next: GameRecord | null) => next && setGame(next);
  // 悔棋：退回到上一次轮到自己的局面（通常是两手）；电脑思考中时只退自己那一手
  const undoPlies = turn === human ? 2 : 1;
  const redoPlies = turn === human ? Math.min(2, game.moves.length - game.head) : 1;
  const levelName = t(`ai.level.${level}`);
  // 教练评价哪一手：回放时是正在看的那一步；平时是玩家最近走的那一步（电脑已应则是倒数第二手）
  const lastMine = turn === human ? game.head - 1 : game.head;
  const focus = Math.max(0, playback.replaying ? playback.shown : lastMine);
  const focusReview = coach && focus > 0 ? reviews[focus - 1] : undefined;
  const slip = focusReview?.grade === 'inaccuracy' || focusReview?.grade === 'mistake' || focusReview?.grade === 'blunder';
  const canRetry =
    !playback.replaying && !outcome && lastMine > 0 && (focusReview?.grade === 'mistake' || focusReview?.grade === 'blunder');
  // 去复盘前把已经算好的分析交给复盘页，打开就有结果
  const toReview = () => {
    const code = encodeGame(game);
    if (coach) live.save(code);
    navigate(`/review#${code}`);
  };

  const bar = (side: Side) => (
    <PlayerBar
      side={side}
      name={side === human ? t('ai.human') : `${t('ai.computer')} · ${levelName}`}
      online={null}
      isMe={side === human}
      toMove={!outcome && turn === side}
      captured={capturedBy(game, playback.shown, side)}
      action={side === ai && thinking ? <span className="chip wait">{t('ai.thinking')}</span> : undefined}
    />
  );

  const playAs = (side: Side) => {
    setSettings({ ...settings, human: side });
    setFlipped(side === 'black');
  };

  return (
    <div className="room">
      <section className="stage">
        {bar(flipped ? 'red' : 'black')}
        <GameArea
          game={game}
          playback={playback}
          flipped={flipped}
          blockReason={(side) => (side === ai ? t('ai.wait') : null)}
          onMove={(move) => update(playMove(game, move))}
          overlay={
            outcome && (
              <ResultOverlay outcome={outcome}>
                <button type="button" className="btn sm" onClick={toReview}>
                  {t('analysis.start')}
                </button>
              </ResultOverlay>
            )
          }
          hint={playback.replaying ? null : hint.move}
          // 只在明显走坏了的时候画"应走"箭头，免得每步都有箭头晃眼
          instead={slip ? (focusReview?.best ?? null) : null}
          hintOnReplay={coach}
        />
        {bar(flipped ? 'black' : 'red')}
      </section>

      <aside className="panel">
        <section>
          <div className="row">
            <h2>{t('ai.title')}</h2>
            <label className="switch push" title={t('coach.tip')}>
              <span className="hint">{t('coach.title')}</span>
              <input type="checkbox" checked={coach} onChange={(e) => setSettings({ ...settings, coach: e.target.checked })} />
            </label>
          </div>
          {engine.status === 'loading' && <p className="hint">{t('ai.loading')}</p>}
          {engine.status === 'error' && <p className="err">{t(`ai.${engine.error}`)}</p>}
          <div className="row">
            <span className="hint">{t('ai.playAs')}</span>
            {(['red', 'black'] as const).map((side) => (
              <button key={side} type="button" className="btn sm" aria-pressed={human === side} onClick={() => playAs(side)}>
                {t(side === 'red' ? 'side.red' : 'side.black')}
              </button>
            ))}
            <label htmlFor="ai-level" className="hint push">
              {t('ai.levelLabel')}
            </label>
            <select
              id="ai-level"
              value={level}
              onChange={(e) => {
                const parsed = Settings.shape.level.safeParse(Number(e.target.value));
                if (parsed.success) setSettings({ ...settings, level: parsed.data });
              }}
            >
              {LEVEL_IDS.map((id: LevelId) => (
                <option key={id} value={id}>
                  {id} · {t(`ai.level.${id}`)}
                </option>
              ))}
            </select>
          </div>
        </section>
        {coach && (
          <CoachPanel
            game={game}
            evals={live.evals}
            reviews={reviews}
            shown={playback.shown}
            focus={focus}
            onGo={playback.go}
            onRetry={canRetry ? () => update(undoMoves(game, undoPlies)) : null}
          />
        )}
        <section>
          <h3>{t('moves.title')}</h3>
          <MoveList game={game} playback={playback} {...(coach ? { grades: reviews.map((r) => r?.grade) } : {})} />
        </section>
        <section>
          <h3>{t('actions.title')}</h3>
          <div className="actions">
            <button
              type="button"
              className="btn"
              disabled={outcome !== null || turn !== human || playback.replaying || hint.thinking}
              onClick={hint.request}
            >
              {t(hint.thinking ? 'hint.thinking' : 'hint.button')}
            </button>
            <button type="button" className="btn" disabled={game.head < undoPlies} onClick={() => update(undoMoves(game, undoPlies))}>
              {t('actions.undo')}
            </button>
            <button type="button" className="btn" disabled={redoPlies < 1} onClick={() => update(redoMoves(game, redoPlies))}>
              {t('actions.redo')}
            </button>
            <button type="button" className="btn" disabled={outcome !== null} onClick={() => setGame(resign(game, human))}>
              {t('actions.resign')}
            </button>
            <button type="button" className="btn" onClick={() => setGame(newGame())}>
              {t('local.new')}
            </button>
          </div>
          <div className="row">
            <button
              type="button"
              className="btn sm"
              onClick={async () => toast((await copyText(encodeGame(game))) ? t('room.gameCopied') : t('toast.copyFailed'))}
            >
              {t('actions.copyGame')}
            </button>
            <button type="button" className="btn sm" onClick={toReview}>
              {t('archive.review')}
            </button>
          </div>
          <PasteGame onLoad={setGame} />
        </section>
        <DisplaySettings flipped={flipped} onFlip={setFlipped} />
        <Fold title={t('ai.about')}>
          <p className="hint">{t('ai.hint')}</p>
          <p className="hint">
            {t('ai.credit')}{' '}
            <a href="https://github.com/fairy-stockfish/Fairy-Stockfish" target="_blank" rel="noreferrer">
              Fairy-Stockfish
            </a>{' '}
            (GPL-3.0)
          </p>
        </Fold>
      </aside>
    </div>
  );
}
