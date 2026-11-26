import type { Side } from '@xq/engine';
import type { ReactNode } from 'react';
import { useT } from '../../i18n/index.ts';
import { CapturedPieces } from './CapturedPieces.tsx';
import { type Captured, sideName } from './helpers.ts';

interface PlayerBarProps {
  readonly side: Side;
  readonly name: string | null;
  readonly online: boolean | null;
  readonly isMe: boolean;
  readonly toMove: boolean;
  readonly captured: readonly Captured[];
  readonly action?: ReactNode;
}

export function PlayerBar({ side, name, online, isMe, toMove, captured, action }: PlayerBarProps) {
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
              {sideName(t, side)}
              {online !== null && (
                <>
                  {' · '}
                  <span className={online ? 'online' : 'offline'}>● {t(online ? 'seat.online' : 'seat.offline')}</span>
                </>
              )}
              {toMove && ` · ${t('seat.toMove')}`}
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
    </div>
  );
}
