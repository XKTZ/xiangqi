import { RoomCode, type RoomSummary } from '@xq/protocol';
import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { useT } from '../../i18n/index.ts';
import { api } from '../../lib/api.ts';
import { navigate } from '../../lib/router.ts';
import { GamePicker } from '../archive/GamePicker.tsx';

const randomRoom = () => String(Math.floor(Math.random() * 10000)).padStart(4, '0');

export function LobbyPage({ me }: { me: string }) {
  const t = useT();
  const [rooms, setRooms] = useState<RoomSummary[] | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');

  const refresh = useCallback(() => {
    api
      .rooms()
      .then((r) => setRooms(r.rooms))
      .catch(() => setRooms([]));
  }, []);
  useEffect(refresh, [refresh]);

  const join = (event: FormEvent) => {
    event.preventDefault();
    if (!RoomCode.safeParse(code).success) return setError(t('lobby.badCode'));
    navigate(`/room/${code}`);
  };

  const chip = (r: RoomSummary) => {
    const cls = r.status === 'playing' ? 'chip live' : r.status === 'waiting' ? 'chip wait' : 'chip';
    return (
      <span className={cls}>
        {(r.status === 'playing' || r.status === 'waiting') && <span className="dot" />}
        {t(`roomStatus.${r.status}`)}
      </span>
    );
  };

  return (
    <div className="lobby">
      <div className="stack">
        <section>
          <div className="row">
            <h2>{t('lobby.rooms')}</h2>
            <button type="button" className="btn sm push" onClick={refresh}>
              {t('lobby.refresh')}
            </button>
          </div>
          <div className="list">
            {rooms === null ? (
              <div className="hint pad">{t('common.loading')}</div>
            ) : rooms.length === 0 ? (
              <div className="hint pad">{t('lobby.noRooms')}</div>
            ) : (
              rooms.map((r) => (
                <div className="item" key={r.code}>
                  <span className="code">{r.code}</span>
                  <div className="who">
                    <span className="vs">
                      {r.red ?? '—'} <span className="hint">vs</span> {r.black ?? '—'}
                    </span>
                    <small>
                      {t('lobby.plies', { n: r.plies })}
                      {r.online > 0 ? ` · ${t('lobby.online', { n: r.online })}` : ''}
                    </small>
                  </div>
                  {chip(r)}
                  <button type="button" className="btn sm" onClick={() => navigate(`/room/${r.code}`)}>
                    {t('lobby.enter')}
                  </button>
                </div>
              ))
            )}
          </div>
        </section>
        <section>
          <h2>{t('archive.title')}</h2>
          <GamePicker defaultPlayer={me} actionLabel={t('archive.review')} onPick={(g) => navigate(`/review#${g.code}`)} />
        </section>
      </div>

      <aside className="side-card">
        <h3>{t('lobby.join')}</h3>
        <form className="codebox" onSubmit={join}>
          <input
            inputMode="numeric"
            maxLength={4}
            placeholder="0000"
            aria-label={t('lobby.join')}
            value={code}
            onChange={(e) => {
              setCode(e.target.value.replace(/\D/g, ''));
              setError('');
            }}
          />
          <button className="btn primary" type="submit">
            {t('lobby.enter')}
          </button>
        </form>
        <p className="err">{error}</p>
        <button type="button" className="btn" onClick={() => navigate(`/room/${randomRoom()}`)}>
          {t('lobby.newRoom')}
        </button>
        <p className="note">{t('lobby.roomHint')}</p>
        <hr />
        <h3>{t('lobby.local')}</h3>
        <p className="note">{t('lobby.localHint')}</p>
        <button type="button" className="btn" onClick={() => navigate('/local')}>
          {t('lobby.local')}
        </button>
        <h3>{t('lobby.ai')}</h3>
        <p className="note">{t('lobby.aiHint')}</p>
        <button type="button" className="btn" onClick={() => navigate('/ai')}>
          {t('lobby.ai')}
        </button>
      </aside>
    </div>
  );
}
