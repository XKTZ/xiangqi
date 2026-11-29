import { type GameRecord, notate, opponent, positionAt, type Side } from '@xq/engine';
import { type Translate, useT } from '../../i18n/index.ts';
import { sideName, useDisplay } from '../game/helpers.ts';
import { GRADE_MARK } from '../game/MoveList.tsx';
import { type MoveReview, type PositionEval, redWinChance, summarize } from './grade.ts';
import type { Analysis } from './useAnalysis.ts';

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

interface AnalysisPanelProps {
  readonly game: GameRecord;
  readonly analysis: Analysis;
  readonly reviews: readonly (MoveReview | undefined)[];
  /** 棋盘当前显示的是第几手之后的局面。 */
  readonly shown: number;
  readonly onGo: (ply: number) => void;
}

/** 复盘页的"分析"一栏：开始 / 进度、双方准确率与各等级手数、当前这一手的评价与局面优劣。 */
export function AnalysisPanel({ game, analysis, reviews, shown, onGo }: AnalysisPanelProps) {
  const t = useT();
  const { notation } = useDisplay();
  const { status, done, total } = analysis;
  const sides = ['red', 'black'] as const;
  const summaries = { red: summarize(reviews, 'red'), black: summarize(reviews, 'black') };
  const anyReview = reviews.some(Boolean);
  const review = shown > 0 ? reviews[shown - 1] : undefined;
  const ev = analysis.evals[shown];
  const turn = positionAt(game, shown).turn;
  const move = game.moves[shown - 1];

  return (
    <section className="analysis">
      <h3>{t('analysis.title')}</h3>
      {status === 'idle' && done === 0 && <p className="hint">{t('analysis.intro')}</p>}
      {(status === 'idle' || status === 'failed') && game.head > 0 && (
        <button type="button" className="btn primary" onClick={analysis.start}>
          {t(done > 0 ? 'analysis.resume' : 'analysis.start')}
        </button>
      )}
      {status === 'running' && (
        <div className="row">
          <span className="hint">{t('analysis.progress', { done, total })}</span>
          <button type="button" className="btn sm push" onClick={analysis.stop}>
            {t('analysis.stop')}
          </button>
        </div>
      )}
      {(status === 'unsupported' || status === 'failed') && <p className="err">{t(`ai.${status}`)}</p>}

      {ev && (
        <div className="verdict">
          <div className="bar" title={evalText(t, ev, turn)}>
            <span style={{ width: `${redWinChance(ev, turn)}%` }} />
          </div>
          <span className="hint">{evalText(t, ev, turn)}</span>
          {review && move && (
            <>
              <span>
                {t('analysis.move', { n: shown, move: notate(positionAt(game, shown - 1), move, notation) })}
                {' · '}
                <strong className={`g-${review.grade}`}>
                  {t(`analysis.grade.${review.grade}`)} {GRADE_MARK[review.grade]}
                </strong>
                {review.loss >= 1 && <span className="hint"> · {t('analysis.loss', { n: Math.round(review.loss) })}</span>}
              </span>
              {review.grade !== 'best' && review.best && (
                <div className="row">
                  <span>{t('analysis.bestWas', { move: notate(positionAt(game, shown - 1), review.best, notation) })}</span>
                  <button type="button" className="btn sm push" onClick={() => onGo(shown - 1)}>
                    {t('analysis.showBest')}
                  </button>
                </div>
              )}
            </>
          )}
          {ev.best && <span className="hint">{t('analysis.arrow')}</span>}
        </div>
      )}

      {anyReview && (
        <table>
          <thead>
            <tr>
              <th />
              {sides.map((side) => (
                <th key={side}>{sideName(t, side)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>{t('analysis.accuracy')}</td>
              {sides.map((side) => {
                const acc = summaries[side].accuracy;
                return <td key={side}>{acc === null ? '—' : `${acc.toFixed(1)}%`}</td>;
              })}
            </tr>
            {(['best', 'inaccuracy', 'mistake', 'blunder'] as const).map((grade) => (
              <tr key={grade}>
                <td className={`g-${grade}`}>
                  {t(`analysis.grade.${grade}`)} {GRADE_MARK[grade]}
                </td>
                {sides.map((side) => (
                  <td key={side}>{summaries[side].counts[grade]}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
