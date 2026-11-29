import { currentPosition, encodeGame, type GameRecord, newGame, outcomeOf, playMove, redoMoves, type Side, undoMoves } from '@xq/engine';
import { useState } from 'react';
import { useT } from '../../i18n/index.ts';
import { navigate } from '../../lib/router.ts';
import { toast } from '../../stores/toast.ts';
import { useHint } from '../ai/useHint.ts';
import { GameArea } from '../game/GameArea.tsx';
import { capturedBy, copyText, sideName } from '../game/helpers.ts';
import { MoveList } from '../game/MoveList.tsx';
import { PasteGame } from '../game/PasteGame.tsx';
import { PlayerBar } from '../game/PlayerBar.tsx';
import { ResultOverlay } from '../game/ResultOverlay.tsx';
import { usePlayback } from '../game/usePlayback.ts';
import { useSavedGame } from '../game/useSavedGame.ts';
import { DisplaySettings } from '../settings/DisplaySettings.tsx';

/** 同屏对弈：完全离线，悔棋 / 重做不需要同意。 */
export function LocalPage() {
  const t = useT();
  const [game, setGame] = useSavedGame('xq.local', '/local');
  const [flipped, setFlipped] = useState(false);
  const playback = usePlayback(game);
  const outcome = outcomeOf(game);
  const turn = currentPosition(game).turn;
  const hint = useHint(game);

  const update = (next: GameRecord | null) => next && setGame(next);
  const bar = (side: Side) => (
    <PlayerBar
      side={side}
      name={sideName(t, side)}
      online={null}
      isMe={false}
      toMove={!outcome && turn === side}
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
          blockReason={() => null}
          onMove={(move) => update(playMove(game, move))}
          overlay={
            outcome && (
              <ResultOverlay outcome={outcome}>
                <button type="button" className="btn sm" onClick={() => navigate(`/review#${encodeGame(game)}`)}>
                  {t('analysis.start')}
                </button>
              </ResultOverlay>
            )
          }
          hint={hint.move}
        />
        {bar(flipped ? 'black' : 'red')}
      </section>

      <aside className="panel">
        <section>
          <div className="row">
            <h2>{t('local.title')}</h2>
          </div>
          <p className="hint">{t('local.hint')}</p>
        </section>
        <section>
          <h3>{t('moves.title')}</h3>
          <MoveList game={game} playback={playback} />
        </section>
        <section>
          <h3>{t('actions.title')}</h3>
          <div className="actions">
            <button type="button" className="btn" disabled={outcome !== null || playback.replaying || hint.thinking} onClick={hint.request}>
              {t(hint.thinking ? 'hint.thinking' : 'hint.button')}
            </button>
            <button type="button" className="btn" disabled={game.head === 0} onClick={() => update(undoMoves(game))}>
              {t('actions.undo')}
            </button>
            <button type="button" className="btn" disabled={game.head >= game.moves.length} onClick={() => update(redoMoves(game))}>
              {t('actions.redo')}
            </button>
            <button type="button" className="btn" onClick={() => setGame(newGame())}>
              {t('local.new')}
            </button>
          </div>
          <div className="row">
            <button
              type="button"
              className="btn sm"
              onClick={async () => toast((await copyText(encodeGame(game))) ? t('room.gameCopied') : t('toast.copyFailed'))}
            >
              {t('actions.copyGame')}
            </button>
            <button type="button" className="btn sm" onClick={() => navigate(`/review#${encodeGame(game)}`)}>
              {t('archive.review')}
            </button>
          </div>
          <PasteGame onLoad={setGame} />
        </section>
        <DisplaySettings flipped={flipped} onFlip={setFlipped} />
      </aside>
    </div>
  );
}
