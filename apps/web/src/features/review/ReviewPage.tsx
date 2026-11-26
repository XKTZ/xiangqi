import { decodeGame, encodeGame, newGame, outcomeOf, withHead } from '@xq/engine';
import { useMemo, useState } from 'react';
import { useT } from '../../i18n/index.ts';
import { navigate, useHash } from '../../lib/router.ts';
import { toast } from '../../stores/toast.ts';
import { GameArea } from '../game/GameArea.tsx';
import { capturedBy, copyText, sideName } from '../game/helpers.ts';
import { MoveList } from '../game/MoveList.tsx';
import { PlayerBar } from '../game/PlayerBar.tsx';
import { ResultOverlay } from '../game/ResultOverlay.tsx';
import { usePlayback } from '../game/usePlayback.ts';
import { DisplaySettings } from '../settings/DisplaySettings.tsx';

/** 本地复盘：棋局码在 URL hash 里，完全不需要服务器。 */
export function ReviewPage() {
  const t = useT();
  const code = useHash();
  const decoded = useMemo(() => decodeGame(code), [code]);
  const game = decoded.ok ? decoded.game : newGame();
  const playback = usePlayback(game);
  const [flipped, setFlipped] = useState(false);

  if (!decoded.ok) {
    return (
      <div className="login">
        <p>{t('review.invalid')}</p>
        <button type="button" className="btn" onClick={() => navigate('/')}>
          {t('review.back')}
        </button>
      </div>
    );
  }
  const outcome = outcomeOf(game);
  const bar = (side: 'red' | 'black') => (
    <PlayerBar
      side={side}
      name={sideName(t, side)}
      online={null}
      isMe={false}
      toMove={false}
      captured={capturedBy(game, playback.shown, side)}
    />
  );

  return (
    <div className="room">
      <section className="stage">
        {bar(flipped ? 'red' : 'black')}
        <GameArea
          game={game}
          playback={playback}
          flipped={flipped}
          blockReason={() => t('review.readOnly')}
          onMove={() => undefined}
          overlay={outcome && <ResultOverlay outcome={outcome} />}
        />
        {bar(flipped ? 'black' : 'red')}
      </section>
      <aside className="panel">
        <section>
          <h2>{t('review.title')}</h2>
        </section>
        <section>
          <h3>{t('moves.title')}</h3>
          <MoveList game={game} playback={playback} />
          <div className="row">
            <button
              type="button"
              className="btn sm primary"
              onClick={() => navigate(`/local#${encodeGame(withHead(game, playback.shown))}`)}
            >
              {t('review.continueLocal')}
            </button>
            <button
              type="button"
              className="btn sm"
              onClick={async () => toast((await copyText(code)) ? t('room.gameCopied') : t('toast.copyFailed'))}
            >
              {t('actions.copyGame')}
            </button>
          </div>
        </section>
        <DisplaySettings flipped={flipped} onFlip={setFlipped} />
      </aside>
    </div>
  );
}
