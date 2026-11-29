import { type GameRecord, notate, positionAt } from '@xq/engine';
import { useT } from '../../i18n/index.ts';
import { useDisplay } from '../game/helpers.ts';
import { Badge } from './Badge.tsx';
import type { MoveReview } from './grade.ts';
import { moveLabel } from './labels.ts';

/** 评价卡片的第一行：等级徽章、第几手、着法、等级名、胜率下降。ply = 0 表示开局局面；review 还没算出来时只显示着法。 */
export function VerdictHead({ game, ply, review }: { game: GameRecord; ply: number; review: MoveReview | undefined }) {
  const t = useT();
  const { notation } = useDisplay();
  const move = game.moves[ply - 1];
  return (
    <div className="v-head">
      {review ? <Badge grade={review.grade} /> : <span className="badge empty" aria-hidden="true" />}
      <span className="v-move">
        {move ? (
          <>
            <span className="mono">{moveLabel(game, ply)}</span> {notate(positionAt(game, ply - 1), move, notation)}
          </>
        ) : (
          t('analysis.startPos')
        )}
      </span>
      {review && <span className={`v-grade g-${review.grade}`}>{t(`analysis.grade.${review.grade}`)}</span>}
      {review && review.loss >= 1 && <span className="v-loss">−{Math.round(review.loss)}%</span>}
    </div>
  );
}
