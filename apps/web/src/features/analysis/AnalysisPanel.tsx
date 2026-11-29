import { type GameRecord, notate, opponent, positionAt, type Side } from '@xq/engine';
import { type Translate, useT } from '../../i18n/index.ts';
import { sideName, useDisplay } from '../game/helpers.ts';
import { Badge } from './Badge.tsx';
import { type MoveReview, type PositionEval, summarize } from './grade.ts';
import { moveLabel } from './labels.ts';
import type { Analysis } from './useAnalysis.ts';
import { WinChart } from './WinChart.tsx';

function evalText(t: Translate, ev: PositionEval, turn: Side): string {
  if ('mate' in ev.score) {
    const n = ev.score.mate;
    if (n === 0) return t('analysis.noMoves', { side: sideName(t, turn) });
    return t('analysis.mate', { side: sideName(t, n > 0 ? turn : opponent(turn)), n: Math.abs(n) });
  }
  const red = turn === 'red' ? ev.score.cp : -ev.score.cp;
  if (Math.abs(red) < 20) return t('analysis.even');
  return t('analysis.adv', { side: sideName(t, red > 0 ? 'red' : 'black'), n: (Math.abs(red) / 100).toFixed(1) });
}

/** 图例：与棋盘上的箭头同色同样式的一小段。 */
const ArrowSwatch = ({ color, dashed }: { color: string; dashed: boolean }) => (
  <svg className="swatch" width="22" height="10" viewBox="4 0 22 10" aria-hidden="true">
    <line x1="1" y1="5" x2="18" y2="5" stroke={color} strokeWidth="3" strokeLinecap="round" strokeDasharray={dashed ? '4 4' : undefined} />
    <path d="M17 1L25 5L17 9z" fill={color} />
  </svg>
);

interface AnalysisPanelProps {
  readonly game: GameRecord;
  readonly analysis: Analysis;
  readonly reviews: readonly (MoveReview | undefined)[];
  /** 棋盘当前显示的是第几手之后的局面。 */
  readonly shown: number;
  readonly onGo: (ply: number) => void;
}

/**
 * 复盘页的分析栏，紧凑排布，和着法列表一起放进一屏：标题行（含当前优劣）、胜率曲线、当前这一手的评价（两行）、双方准确率卡片。
 * 各块高度固定，翻着法时面板不会跳。
 */
export function AnalysisPanel({ game, analysis, reviews, shown, onGo }: AnalysisPanelProps) {
  const t = useT();
  const { notation, theme } = useDisplay();
  const { status, done, total } = analysis;
  const started = done > 0;
  const review = shown > 0 ? reviews[shown - 1] : undefined;
  const ev = analysis.evals[shown];
  const turn = positionAt(game, shown).turn;
  const move = game.moves[shown - 1];
  const notated = (ply: number, m: NonNullable<typeof move>) => notate(positionAt(game, ply - 1), m, notation);

  return (
    <section className="analysis">
      {/* 标题行右侧：分析中显示进度，分析完显示当前局面的优劣 */}
      <div className="row">
        <h2>{t('review.title')}</h2>
        {status === 'running' ? (
          <>
            <span className="hint push">{t('analysis.progress', { done, total })}</span>
            <button type="button" className="btn sm" onClick={analysis.stop}>
              {t('analysis.stop')}
            </button>
          </>
        ) : (
          started && <span className="hint push">{ev ? evalText(t, ev, turn) : t('analysis.pending')}</span>
        )}
      </div>
      {status === 'running' && (
        <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
          <span style={{ width: `${(done / total) * 100}%` }} />
        </div>
      )}

      {!started && status !== 'running' && <p className="hint">{t('analysis.intro')}</p>}
      {(status === 'idle' || status === 'failed') && game.head > 0 && (
        <button type="button" className="btn primary" onClick={analysis.start}>
          {t(started ? 'analysis.resume' : 'analysis.start')}
        </button>
      )}
      {(status === 'unsupported' || status === 'failed') && <p className="err">{t(`ai.${status}`)}</p>}

      {started && (
        <>
          <WinChart game={game} evals={analysis.evals} reviews={reviews} shown={shown} onGo={onGo} />

          <div className="verdict">
            <div className="v-head">
              {review ? <Badge grade={review.grade} /> : <span className="badge empty" aria-hidden="true" />}
              <span className="v-move">
                {move ? (
                  <>
                    <span className="mono">{moveLabel(game, shown)}</span> {notated(shown, move)}
                  </>
                ) : (
                  t('analysis.startPos')
                )}
              </span>
              {review && <span className={`v-grade g-${review.grade}`}>{t(`analysis.grade.${review.grade}`)}</span>}
              {review && review.loss >= 1 && <span className="v-loss">−{Math.round(review.loss)}%</span>}
            </div>
            {/* 两个箭头的说明并排一行；前面的小图例就是棋盘上对应箭头的样子 */}
            <div className="v-arrows">
              <span className="v-line" title={t('analysis.insteadTip')}>
                <ArrowSwatch color={theme.suggest} dashed={false} />
                {!review || !move ? (
                  <span className="hint">—</span>
                ) : review.grade === 'best' || !review.best ? (
                  <span className="hint">{t('analysis.wasBest')}</span>
                ) : (
                  <span>
                    {t('analysis.instead')} <strong>{notated(shown, review.best)}</strong>
                  </span>
                )}
              </span>
              <span className="v-line" title={t('analysis.nextTip')}>
                <ArrowSwatch color={theme.selected} dashed />
                {ev?.best ? (
                  <span>
                    {t('analysis.next')} <strong>{notate(positionAt(game, shown), ev.best, notation)}</strong>
                  </span>
                ) : (
                  <span className="hint">{ev ? t('analysis.over') : '—'}</span>
                )}
              </span>
            </div>
          </div>

          {/* 双方准确率卡片。一屏布局的单列模式下面板放不下，改由玩家栏里的 AccuracyChip 显示（见 styles.css） */}
          <div className="scores">
            {(['red', 'black'] as const).map((side) => {
              const sum = summarize(reviews, side);
              return (
                <div key={side} className="score">
                  <span className="who">
                    <span className={`dot-side ${side}`} />
                    {sideName(t, side)}
                  </span>
                  <span className="acc">{sum.accuracy === null ? '—' : sum.accuracy.toFixed(1)}</span>
                  <span className="hint">{t('analysis.accuracy')}</span>
                  <span className="counts">
                    {(['best', 'inaccuracy', 'mistake', 'blunder'] as const).map((g) => (
                      <span key={g} className="count" title={t(`analysis.grade.${g}`)}>
                        <Badge grade={g} />
                        {sum.counts[g]}
                      </span>
                    ))}
                  </span>
                </div>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
