import type { Side } from '@xq/engine';
import type { ReactNode } from 'react';
import { useT } from '../../i18n/index.ts';
import { CapturedPieces } from './CapturedPieces.tsx';
import { formatClock } from './clock.ts';
import { type Captured, sideName } from './helpers.ts';

interface PlayerBarProps {
  readonly side: Side;
  readonly name: string | null;
  readonly online: boolean | null;
  readonly isMe: boolean;
  readonly toMove: boolean;
  readonly captured: readonly Captured[];
  readonly action?: ReactNode;
  /** 剩余毫秒；undefined = 不限时，不显示。 */
  readonly clock?: number | undefined;
}

export function PlayerBar({ side, name, online, isMe, toMove, captured, action, clock }: PlayerBarProps) {
  const t = useT();
  return (
    <div className={`pbar${toMove ? ' turn' : ''}`}>
      <div className={`side ${side}`}>{side === 'red' ? '帥' : '將'}</div>
      <div className="grow">
        {name ? (
          <>
            <span className="name">
              {name} {isMe && <span className="tag">{t('seat.you')}</span>}
            </span>
            <span className="meta">
              {/* 同屏 / 复盘里名字本身就是"红方 / 黑方"，不重复 */}
              {name !== sideName(t, side) && <span>{sideName(t, side)}</span>}
              {online !== null && <span className={online ? 'online' : 'offline'}>● {t(online ? 'seat.online' : 'seat.offline')}</span>}
              {toMove && <span>{t('seat.toMove')}</span>}
            </span>
            <CapturedPieces captured={captured} />
          </>
        ) : (
          <>
            <span className="empty">{t('seat.empty', { side: sideName(t, side) })}</span>
            <span className="meta">{t('seat.emptyHint')}</span>
          </>
        )}
      </div>
      {action}
      {clock !== undefined && (
        <span className={`clock${toMove ? ' ticking' : ''}${clock < 30_000 ? ' low' : ''}`} role="timer">
          {formatClock(clock)}
        </span>
      )}
    </div>
  );
}
