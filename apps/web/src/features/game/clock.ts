import type { Side } from '@xq/engine';
import type { ClockView, TimeControl } from '@xq/protocol';
import { useEffect, useState } from 'react';
import type { Translate } from '../../i18n/index.ts';

const MINUTE = 60_000;

/** 开新局时可选的计时挡位。 */
export const TIME_CONTROLS = [
  { id: 'none', control: null },
  { id: '10', control: { baseMs: 10 * MINUTE, incMs: 0 } },
  { id: '20', control: { baseMs: 20 * MINUTE, incMs: 0 } },
] as const satisfies readonly { readonly id: string; readonly control: TimeControl | null }[];
export type TimeControlId = (typeof TIME_CONTROLS)[number]['id'];

export const timeControlOf = (id: TimeControlId): TimeControl | null => TIME_CONTROLS.find((c) => c.id === id)?.control ?? null;

export function timeControlId(control: TimeControl | null): TimeControlId {
  const match = TIME_CONTROLS.find((c) => c.control?.baseMs === control?.baseMs && c.control?.incMs === control?.incMs);
  return match?.id ?? 'none';
}

export function timeControlLabel(t: Translate, control: TimeControl | null): string {
  if (!control) return t('clock.none');
  const n = Math.round(control.baseMs / MINUTE);
  return control.incMs > 0 ? t('clock.withInc', { n, s: Math.round(control.incMs / 1000) }) : t('clock.minutes', { n });
}

/** 9:58、0:07 这样的显示；不足 10 秒时带一位小数。 */
export function formatClock(ms: number): string {
  if (ms < 10_000) return `0:0${(Math.floor(ms / 100) / 10).toFixed(1)}`;
  const total = Math.ceil(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

/** 服务器发来的时钟 + 收到它的本机时刻（performance.now）。 */
export interface ClockBase {
  readonly clock: ClockView | null;
  readonly at: number;
}

/** 双方此刻的剩余时间：从收到快照起，本机自己倒数行棋方。不限时返回 null。 */
export function useClockTimes(base: ClockBase, turn: Side, over: boolean): Readonly<Record<Side, number>> | null {
  const ticking = base.clock?.running === true && !over;
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    if (!ticking) return;
    const id = setInterval(() => setNow(performance.now()), 100);
    return () => clearInterval(id);
  }, [ticking]);
  const { clock } = base;
  if (!clock) return null;
  const spent = ticking ? Math.max(0, now - base.at) : 0;
  const left = (side: Side) => Math.max(0, clock.remaining[side] - (side === turn ? spent : 0));
  return { red: left('red'), black: left('black') };
}
