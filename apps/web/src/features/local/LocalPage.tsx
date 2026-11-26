import {
  currentPosition,
  decodeGame,
  encodeGame,
  type GameRecord,
  newGame,
  outcomeOf,
  playMove,
  redoMoves,
  type Side,
  undoMoves,
} from '@xq/engine';
import { useEffect, useState } from 'react';
import { useT } from '../../i18n/index.ts';
import { navigate } from '../../lib/router.ts';
import { toast } from '../../stores/toast.ts';
import { GameArea } from '../game/GameArea.tsx';
import { capturedBy, copyText, sideName } from '../game/helpers.ts';
import { MoveList } from '../game/MoveList.tsx';
import { PlayerBar } from '../game/PlayerBar.tsx';
import { ResultOverlay } from '../game/ResultOverlay.tsx';
import { usePlayback } from '../game/usePlayback.ts';
import { DisplaySettings } from '../settings/DisplaySettings.tsx';

const KEY = 'xq.local';

function initialGame(): GameRecord {
  // 从复盘页"从这一手接着下"跳过来时，棋局码在 hash 里
  const fromHash = decodeGame(location.hash.slice(1));
  if (fromHash.ok) {
    history.replaceState(null, '', '/local');
    return fromHash.game;
  }
  try {
    const saved = decodeGame(localStorage.getItem(KEY) ?? '');
    if (saved.ok) return saved.game;
  } catch {
    // 读不到本地存储
  }
  return newGame();
}

/** 同屏对弈：完全离线，悔棋 / 重做不需要同意。 */
export function LocalPage() {
  const t = useT();
  const [game, setGame] = useState<GameRecord>(initialGame);
  const [flipped, setFlipped] = useState(false);
  const [pasted, setPasted] = useState('');
  const playback = usePlayback(game);
  const outcome = outcomeOf(game);
  const turn = currentPosition(game).turn;

  useEffect(() => {
    try {
      localStorage.setItem(KEY, encodeGame(game));
    } catch {
      // 存不了就算了
    }
  }, [game]);

  const update = (next: GameRecord | null) => next && setGame(next);
  const pastedGame = decodeGame(pasted);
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
          overlay={outcome && <ResultOverlay outcome={outcome} />}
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
          <details>
            <summary className="hint">{t('local.pasteHint')}</summary>
            <div className="stack tight">
              <textarea
                rows={2}
                value={pasted}
                onChange={(e) => setPasted(e.target.value)}
                placeholder="XQ1-…"
                aria-label={t('local.pasteHint')}
              />
              {pasted.trim() !== '' && !pastedGame.ok && <p className="err">{t('load.invalid')}</p>}
              <button
                type="button"
                className="btn sm"
                disabled={!pastedGame.ok}
                onClick={() => {
                  if (pastedGame.ok) setGame(pastedGame.game);
                  setPasted('');
                }}
              >
                {t('load.pasteButton')}
              </button>
            </div>
          </details>
        </section>
        <DisplaySettings flipped={flipped} onFlip={setFlipped} />
      </aside>
    </div>
  );
}
