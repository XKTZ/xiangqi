import { useT } from '../../i18n/index.ts';
import type { Grade, SideSummary } from './grade.ts';
import { GRADE_BADGE } from './labels.ts';

/** 着法等级的小圆徽章。 */
export const Badge = ({ grade }: { grade: Grade }) => (
  <span className={`badge g-${grade}`} aria-hidden="true">
    {GRADE_BADGE[grade]}
  </span>
);

/** 玩家栏右侧的整局小结：准确率 + 各等级手数。还没有评级时不显示。 */
export function AccuracyChip({ summary }: { summary: SideSummary }) {
  const t = useT();
  if (summary.accuracy === null) return null;
  return (
    <span className="acc-chip">
      <span className="acc" title={t('analysis.accuracy')}>
        {summary.accuracy.toFixed(1)}%
      </span>
      <span className="counts">
        {(['best', 'inaccuracy', 'mistake', 'blunder'] as const).map((g) => (
          <span key={g} className="count" title={t(`analysis.grade.${g}`)}>
            <Badge grade={g} />
            {summary.counts[g]}
          </span>
        ))}
      </span>
    </span>
  );
}
