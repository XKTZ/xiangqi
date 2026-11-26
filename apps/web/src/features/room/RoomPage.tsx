import {
  currentPosition,
  decodeGame,
  encodeGame,
  type GameRecord,
  iccsOf,
  type Move,
  newGame,
  opponent,
  outcomeOf,
  playMove,
  type Side,
} from '@xq/engine';
import type { ClientMsgInput, Notice, PendingRequest, RoomView } from '@xq/protocol';
import { useEffect, useMemo, useRef, useState } from 'react';
import { type Translate, useT } from '../../i18n/index.ts';
import { RoomSocket, type SocketStatus } from '../../lib/socket.ts';
import { toast } from '../../stores/toast.ts';
import { GamePicker } from '../archive/GamePicker.tsx';
import { GameArea } from '../game/GameArea.tsx';
import { capturedBy, copyText, outcomeReason, outcomeTitle, sideName } from '../game/helpers.ts';
import { MoveList } from '../game/MoveList.tsx';
import { PlayerBar } from '../game/PlayerBar.tsx';
import { ResultOverlay } from '../game/ResultOverlay.tsx';
import { usePlayback } from '../game/usePlayback.ts';
import { DisplaySettings } from '../settings/DisplaySettings.tsx';

const requestText = (t: Translate, p: Pick<PendingRequest, 'kind'> & { plies?: number }) => t(`request.${p.kind}`, { n: p.plies ?? 1 });

function noticeText(t: Translate, n: Notice): string {
  switch (n.kind) {
    case 'resigned':
      return t('notice.resigned', { name: n.by });
    case 'cancelled':
      return t('notice.cancelled', { name: n.by });
    default:
      return t(n.kind === 'accepted' ? 'notice.accepted' : 'notice.declined', { name: n.by, what: t(`request.${n.request}`, { n: 1 }) });
  }
}

export function RoomPage({ code, me }: { code: string; me: string }) {
  const t = useT();
  const [room, setRoom] = useState<RoomView | null>(null);
  const [status, setStatus] = useState<SocketStatus>('connecting');
  const [optimistic, setOptimistic] = useState<GameRecord | null>(null);
  const [flipOverride, setFlipOverride] = useState<boolean | null>(null);
  const [confirmResign, setConfirmResign] = useState(false);
  const [showLoad, setShowLoad] = useState(false);
  const [pasted, setPasted] = useState('');
  const socketRef = useRef<RoomSocket | null>(null);
  const tRef = useRef(t);
  tRef.current = t;

  useEffect(() => {
    const socket = new RoomSocket(code, {
      onStatus: setStatus,
      onMessage: (msg) => {
        switch (msg.t) {
          case 'snapshot':
            setRoom(msg.room);
            setOptimistic(null);
            break;
          case 'notice':
            toast(noticeText(tRef.current, msg.notice));
            break;
          case 'error':
            setOptimistic(null);
            toast(tRef.current(`error.${msg.code}`));
            break;
          case 'pong':
            break;
        }
      },
    });
    socketRef.current = socket;
    return () => socket.close();
  }, [code]);

  const send = (msg: ClientMsgInput) => {
    if (!socketRef.current?.send(msg)) toast(t('room.reconnecting'));
  };

  const serverGame = useMemo(() => {
    if (!room) return newGame();
    const decoded = decodeGame(room.game);
    return decoded.ok ? decoded.game : newGame();
  }, [room]);
  const game = optimistic ?? serverGame;
  const playback = usePlayback(game);

  if (!room) {
    return <p className="hint pad">{t(status === 'reconnecting' ? 'room.reconnecting' : 'room.connecting')}</p>;
  }

  const mySide: Side | null = room.seats.red?.name === me ? 'red' : room.seats.black?.name === me ? 'black' : null;
  const flipped = flipOverride ?? mySide === 'black';
  const outcome = outcomeOf(game);
  const pending = room.pending;
  const canAct = mySide !== null && pending === null;
  const turn = currentPosition(game).turn;

  const blockReason = (side: Side): string | null => {
    if (!mySide) return t('toast.spectating');
    if (pending) return t('toast.pendingFirst');
    if (side !== mySide) return t('toast.notYourSide');
    return null;
  };

  const onMove = (move: Move) => {
    const next = playMove(game, move);
    if (next) setOptimistic(next);
    send({ t: 'move', move: iccsOf(move), atPly: game.head });
  };

  const bar = (side: Side) => {
    const seat = room.seats[side];
    const isMe = seat?.name === me;
    const action = !seat ? (
      <button type="button" className="btn sm primary" onClick={() => send({ t: 'sit', side })}>
        {t('seat.sit')}
      </button>
    ) : isMe ? (
      <button type="button" className="btn sm" onClick={() => send({ t: 'stand' })}>
        {t('seat.stand')}
      </button>
    ) : !seat.online ? (
      <button type="button" className="btn sm" onClick={() => send({ t: 'sit', side })}>
        {t('seat.sit')}
      </button>
    ) : null;
    return (
      <PlayerBar
        side={side}
        name={seat?.name ?? null}
        online={seat ? seat.online : null}
        isMe={isMe}
        toMove={!outcome && turn === side}
        captured={capturedBy(game, playback.shown, side)}
        action={action}
      />
    );
  };

  const copyGame = async () => toast((await copyText(encodeGame(game))) ? t('room.gameCopied') : t('toast.copyFailed'));
  const pastedOk = pasted.trim() !== '' && decodeGame(pasted).ok;

  return (
    <div className="room">
      <section className="stage">
        {bar(flipped ? 'red' : 'black')}
        <GameArea
          game={game}
          playback={playback}
          flipped={flipped}
          blockReason={blockReason}
          onMove={onMove}
          overlay={
            outcome && (
              <ResultOverlay outcome={outcome}>
                <button type="button" className="btn sm" onClick={() => playback.go(0)}>
                  {t('archive.review')}
                </button>
                {mySide && (
                  <button type="button" className="btn sm primary" onClick={() => setShowLoad(true)}>
                    {t('actions.load')}
                  </button>
                )}
              </ResultOverlay>
            )
          }
        />
        {bar(flipped ? 'black' : 'red')}
        {status === 'reconnecting' && <p className="hint">{t('room.reconnecting')}</p>}
      </section>

      <aside className="panel">
        <section>
          <div className="room-head">
            <span className="label">{t('room.label')}</span>
            <span className="code">{room.code}</span>
            <button
              type="button"
              className="btn sm"
              onClick={async () => toast((await copyText(room.code)) ? `${t('room.copied')} ${room.code}` : room.code)}
            >
              {t('room.copyCode')}
            </button>
          </div>
          <div className="status-line">
            {outcome ? (
              <>
                <strong>{outcomeTitle(t, outcome)}</strong> · {outcomeReason(t, outcome)}
              </>
            ) : (
              <>
                <strong>{t('status.turn', { side: sideName(t, turn) })}</strong> · {t('status.ply', { n: game.head })}
              </>
            )}
          </div>
        </section>

        {pending && (
          <section>
            <div className="pending" role="status">
              {pending.by === me ? (
                <>
                  <span className="t">
                    {t('pending.mine', { what: requestText(t, pending), name: mySide ? (room.seats[opponent(mySide)]?.name ?? '') : '' })}
                  </span>
                  <div className="row">
                    <button type="button" className="btn sm" onClick={() => send({ t: 'cancel', id: pending.id })}>
                      {t('pending.cancel')}
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <span className="t">{t('pending.theirs', { name: pending.by, what: requestText(t, pending) })}</span>
                  {mySide && (
                    <div className="row">
                      <button type="button" className="btn sm primary" onClick={() => send({ t: 'respond', id: pending.id, accept: true })}>
                        {t('pending.accept')}
                      </button>
                      <button type="button" className="btn sm" onClick={() => send({ t: 'respond', id: pending.id, accept: false })}>
                        {t('pending.decline')}
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </section>
        )}

        <section>
          <h3>{t('moves.title')}</h3>
          <MoveList game={game} playback={playback} />
          <p className="hint">{t('playback.hint')}</p>
        </section>

        <section>
          <h3>{t('actions.title')}</h3>
          <div className="actions">
            <button
              type="button"
              className="btn"
              disabled={!canAct || game.head === 0}
              onClick={() => send({ t: 'request', kind: 'undo', plies: 1 })}
            >
              {t('actions.undo')}
            </button>
            <button
              type="button"
              className="btn"
              disabled={!canAct || game.head >= game.moves.length}
              onClick={() => send({ t: 'request', kind: 'redo', plies: 1 })}
            >
              {t('actions.redo')}
            </button>
            <button type="button" className="btn" disabled={!canAct} onClick={() => send({ t: 'request', kind: 'swap' })}>
              {t('actions.swap')}
            </button>
            <button type="button" className="btn" disabled={!canAct || !!outcome} onClick={() => send({ t: 'request', kind: 'draw' })}>
              {t('actions.draw')}
            </button>
            <button
              type="button"
              className="btn danger"
              disabled={!mySide || !!outcome}
              onClick={() => {
                if (!confirmResign) return setConfirmResign(true);
                setConfirmResign(false);
                send({ t: 'resign' });
              }}
              onBlur={() => setConfirmResign(false)}
            >
              {t(confirmResign ? 'actions.resignConfirm' : 'actions.resign')}
            </button>
            <button type="button" className="btn" disabled={!canAct} aria-expanded={showLoad} onClick={() => setShowLoad(!showLoad)}>
              {t('actions.load')}
            </button>
          </div>
          {!mySide && <p className="hint">{t('actions.spectating')}</p>}
          {showLoad && canAct && (
            <div className="loadmenu">
              <span className="hint">{t('load.hint')}</span>
              <button
                type="button"
                className="btn sm"
                onClick={() => {
                  send({ t: 'request', kind: 'load', code: encodeGame(newGame()) });
                  setShowLoad(false);
                }}
              >
                {t('load.standard')}
              </button>
              <span className="label">{t('archive.title')}</span>
              <GamePicker
                defaultPlayer={me}
                actionLabel={t('archive.load')}
                onPick={(g) => {
                  send({ t: 'request', kind: 'load', code: g.code });
                  setShowLoad(false);
                }}
              />
              <details>
                <summary className="hint">{t('load.paste')}</summary>
                <div className="stack tight">
                  <textarea
                    rows={2}
                    value={pasted}
                    onChange={(e) => setPasted(e.target.value)}
                    placeholder="XQ1-…"
                    aria-label={t('load.paste')}
                  />
                  {pasted.trim() !== '' && !pastedOk && <p className="err">{t('load.invalid')}</p>}
                  <button
                    type="button"
                    className="btn sm"
                    disabled={!pastedOk}
                    onClick={() => {
                      send({ t: 'request', kind: 'load', code: pasted.trim() });
                      setPasted('');
                      setShowLoad(false);
                    }}
                  >
                    {t('load.pasteButton')}
                  </button>
                </div>
              </details>
            </div>
          )}
          <button type="button" className="btn sm" onClick={copyGame}>
            {t('actions.copyGame')}
          </button>
        </section>

        <DisplaySettings flipped={flipped} onFlip={setFlipOverride} />

        <section>
          <div className="row">
            <h3>{t('room.spectators')}</h3>
            <span className="hint">{room.spectators.length}</span>
          </div>
          <div className="people">
            {room.spectators.length === 0 ? (
              <span className="hint">{t('room.noSpectators')}</span>
            ) : (
              room.spectators.map((n) => (
                <span key={n} className="chip">
                  {n}
                  {n === me ? ` (${t('seat.you')})` : ''}
                </span>
              ))
            )}
          </div>
        </section>
      </aside>
    </div>
  );
}
