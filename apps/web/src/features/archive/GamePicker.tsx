import type { GameSummary } from '@xq/protocol';
import { useEffect, useState } from 'react';
import { useT } from '../../i18n/index.ts';
import { api } from '../../lib/api.ts';
import { sideName } from '../game/helpers.ts';

interface GamePickerProps {
  /** 每一行右侧的按钮。 */
  readonly actionLabel: string;
  readonly onPick: (game: GameSummary) => void;
  /** 默认筛选的玩家（一般是自己）。 */
  readonly defaultPlayer: string;
}

type ResultFilter = '' | 'finished' | 'unfinished';

/** 历史对局：按玩家 / 对手 / 结果筛选，D1 只读查询，游标分页。 */
export function GamePicker({ actionLabel, onPick, defaultPlayer }: GamePickerProps) {
  const t = useT();
  const [players, setPlayers] = useState<string[]>([]);
  const [player, setPlayer] = useState(defaultPlayer);
  const [opponent, setOpponent] = useState('');
  const [result, setResult] = useState<ResultFilter>('');
  const [games, setGames] = useState<GameSummary[]>([]);
  const [nextBefore, setNextBefore] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .players()
      .then((r) => setPlayers(r.players))
      .catch(() => setPlayers([]));
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .games({ player: player || undefined, opponent: opponent || undefined, result: result || undefined })
      .then((page) => {
        if (cancelled) return;
        setGames(page.games);
        setNextBefore(page.nextBefore);
      })
      .catch(() => !cancelled && setGames([]))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [player, opponent, result]);

  const loadMore = async () => {
    if (nextBefore === null) return;
    const page = await api.games({
      player: player || undefined,
      opponent: opponent || undefined,
      result: result || undefined,
      before: nextBefore,
    });
    setGames((prev) => [...prev, ...page.games]);
    setNextBefore(page.nextBefore);
  };

  const resultChip = (g: GameSummary) => {
    if (g.result === 'unfinished') return <span className="chip">{t('result.unfinished')}</span>;
    if (g.result === 'draw') return <span className="chip">{t('result.draw')}</span>;
    return (
      <span className={`chip${g.result === 'red' ? ' live' : ''}`}>
        {t('result.win', { side: sideName(t, g.result) })}
        {g.reason ? ` · ${t(`reason.${g.reason}`)}` : ''}
      </span>
    );
  };

  const options = (current: string) =>
    players.map((p) => (
      <option key={p} value={p} disabled={p === current}>
        {p}
      </option>
    ));

  return (
    <div className="picker">
      <div className="filters">
        <select aria-label={t('archive.anyPlayer')} value={player} onChange={(e) => setPlayer(e.target.value)}>
          <option value="">{t('archive.anyPlayer')}</option>
          {options(opponent)}
        </select>
        <span className="hint">{t('archive.vs')}</span>
        <select aria-label={t('archive.anyOpponent')} value={opponent} onChange={(e) => setOpponent(e.target.value)}>
          <option value="">{t('archive.anyOpponent')}</option>
          {options(player)}
        </select>
        <select
          aria-label={t('archive.allResults')}
          value={result}
          onChange={(e) => {
            const v = e.target.value;
            if (v === '' || v === 'finished' || v === 'unfinished') setResult(v);
          }}
        >
          <option value="">{t('archive.allResults')}</option>
          <option value="finished">{t('archive.finished')}</option>
          <option value="unfinished">{t('archive.unfinished')}</option>
        </select>
      </div>
      <div className="archive">
        {loading ? (
          <div className="hint pad">{t('archive.loading')}</div>
        ) : games.length === 0 ? (
          <div className="hint pad">{t('archive.empty')}</div>
        ) : (
          games.map((g) => (
            <div className="arow" key={g.id}>
              <div className="who">
                <span className="vs">
                  <span className="dot-side red" />
                  {g.red ?? '—'} <span className="hint">{t('archive.vs')}</span> <span className="dot-side black" />
                  {g.black ?? '—'}
                </span>
                <small>
                  {new Date(g.endedAt).toLocaleDateString()} · {t('archive.plies', { n: g.plies })} · #{g.room}
                </small>
              </div>
              {resultChip(g)}
              <button type="button" className="btn sm" onClick={() => onPick(g)}>
                {actionLabel}
              </button>
            </div>
          ))
        )}
      </div>
      {nextBefore !== null && !loading && (
        <button type="button" className="btn sm" onClick={loadMore}>
          {t('archive.more')}
        </button>
      )}
    </div>
  );
}
