import type { Outcome } from '@xq/engine';
import type { ReactNode } from 'react';
import { translate, useT } from '../../i18n/index.ts';
import { usePrefs } from '../../stores/prefs.ts';
import { outcomeReason, outcomeTitle } from './helpers.ts';

/** 对局结果：显示在棋盘下方常驻的状态条里（见 GameArea）；结束原因同时给出中英文，方便外国朋友。 */
export function ResultOverlay({ outcome, children }: { outcome: Outcome; children?: ReactNode }) {
  const t = useT();
  const { lang } = usePrefs();
  const other = translate(lang === 'zh' ? 'en' : 'zh');
  return (
    <>
      <span className="big">{outcomeTitle(t, outcome)}</span>
      <span className="sub">
        {outcomeReason(t, outcome)} · {outcomeReason(other, outcome)}
      </span>
      {children && <span className="st-actions">{children}</span>}
    </>
  );
}
