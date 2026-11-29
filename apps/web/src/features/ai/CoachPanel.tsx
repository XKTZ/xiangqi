import { type GameRecord, notate, positionAt } from '@xq/engine';
import { useT } from '../../i18n/index.ts';
import type { MoveReview, PositionEval } from '../analysis/grade.ts';
import { VerdictHead } from '../analysis/VerdictHead.tsx';
import { WinChart } from '../analysis/WinChart.tsx';
import { useDisplay } from '../game/helpers.ts';

interface CoachPanelProps {
  readonly game: GameRecord;
  readonly evals: readonly (PositionEval | undefined)[];
  readonly reviews: readonly (MoveReview | undefined)[];
  /** 棋盘当前显示的是第几手之后的局面（给曲线上的竖线用）。 */
  readonly shown: number;
  /** 评价哪一手：平时是玩家最近走的那一步，回放时是正在看的那一步。0 = 还没有可评的着法。 */
  readonly focus: number;
  readonly onGo: (ply: number) => void;
  /** 给了就显示"悔棋重走"（只在最近这一步是错着 / 败着时给）。 */
  readonly onRetry: (() => void) | null;
}

/**
 * 教练模式的一栏：整局胜率曲线 + 对一步棋的评价。
 * 只说已经走过的棋，从不提示下一步怎么走（那是"提示"按钮的事）；高度固定，对局中面板不跳。
 */
export function CoachPanel({ game, evals, reviews, shown, focus, onGo, onRetry }: CoachPanelProps) {
  const t = useT();
  const { notation, theme } = useDisplay();
  const review = focus > 0 ? reviews[focus - 1] : undefined;
  return (
    <section className="analysis coach">
      <WinChart game={game} evals={evals} reviews={reviews} shown={shown} onGo={onGo} />
      <div className="verdict">
        {focus === 0 ? (
          <div className="v-head">
            <span className="hint">{t('coach.empty')}</span>
          </div>
        ) : (
          <VerdictHead game={game} ply={focus} review={review} />
        )}
        <div className="v-line">
          <svg className="swatch" width="22" height="10" viewBox="4 0 22 10" aria-hidden="true">
            <line x1="1" y1="5" x2="18" y2="5" stroke={theme.suggest} strokeWidth="3" strokeLinecap="round" />
            <path d="M17 1L25 5L17 9z" fill={theme.suggest} />
          </svg>
          {focus === 0 ? (
            <span className="hint">—</span>
          ) : !review ? (
            <span className="hint">{t('coach.pending')}</span>
          ) : review.grade === 'best' || !review.best ? (
            <span className="hint">{t('analysis.wasBest')}</span>
          ) : (
            <span>
              {t('analysis.instead')} <strong>{notate(positionAt(game, focus - 1), review.best, notation)}</strong>
            </span>
          )}
          {onRetry && (
            <button type="button" className="btn sm push" onClick={onRetry}>
              {t('coach.retry')}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
