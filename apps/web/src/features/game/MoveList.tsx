import { type GameRecord, notate, positionAt } from '@xq/engine';
import { useEffect, useRef } from 'react';
import { useT } from '../../i18n/index.ts';
import type { Grade } from '../analysis/grade.ts';
import { sideName, useDisplay } from './helpers.ts';
import type { Playback } from './usePlayback.ts';

const icons = {
  first: 'M6 5h2v14H6zM19 5v14l-10-7z',
  prev: 'M17 5v14L7 12z',
  next: 'M7 5v14l10-7z',
  last: 'M16 5h2v14h-2zM5 5v14l10-7z',
} as const;

/** 着法后面的等级记号（好棋不标）。 */
export const GRADE_MARK: Readonly<Record<Grade, string>> = { best: '★', good: '', inaccuracy: '?!', mistake: '?', blunder: '??' };

interface MoveListProps {
  readonly game: GameRecord;
  readonly playback: Playback;
  /** 复盘分析：grades[ply - 1] 是第 ply 手的等级。 */
  readonly grades?: readonly (Grade | undefined)[];
}

/** 着法列表 + 回放按钮。head 之后（redo 栈）的着法划线显示。 */
export function MoveList({ game, playback, grades }: MoveListProps) {
  const t = useT();
  const { notation } = useDisplay();
  const listRef = useRef<HTMLDivElement>(null);

  // 显示的手数变化时，只滚动着法列表自己，让当前着法可见。
  // 不用 scrollIntoView：它会连整个页面一起滚，手机上列表在棋盘下方，每走一步页面就往下跳。
  useEffect(() => {
    const list = listRef.current;
    const current = list?.querySelector('.cur');
    if (!list) return;
    if (!(current instanceof HTMLElement)) {
      if (playback.shown === 0) list.scrollTop = 0; // 回到开局：列表回到顶部
      return;
    }
    const box = list.getBoundingClientRect();
    const cur = current.getBoundingClientRect();
    if (cur.top < box.top) list.scrollTop += cur.top - box.top;
    else if (cur.bottom > box.bottom) list.scrollTop += cur.bottom - box.bottom;
  }, [playback.shown]);

  const startsWithBlack = game.start.turn === 'black';
  const cells: (number | null)[] = [...(startsWithBlack ? [null] : []), ...game.moves.map((_, i) => i + 1)];
  const rows: (number | null)[][] = [];
  for (let i = 0; i < cells.length; i += 2) rows.push(cells.slice(i, i + 2));

  const cell = (ply: number | null, key: string) => {
    if (ply === null) return <td key={key}>…</td>;
    const move = game.moves[ply - 1];
    if (!move) return <td key={key} />;
    const text = notate(positionAt(game, ply - 1), move, notation);
    const grade = grades?.[ply - 1];
    const classes = ['m', ply === playback.shown ? 'cur' : '', ply > game.head ? 'redo' : '', grade ? `g-${grade}` : ''].join(' ');
    return (
      <td key={key} className={classes}>
        <button type="button" disabled={ply > game.head} onClick={() => playback.go(ply)} className={notation === 'cn' ? 'cn' : 'mono'}>
          {text}
          {grade && GRADE_MARK[grade] && <span className="gm">{GRADE_MARK[grade]}</span>}
        </button>
      </td>
    );
  };

  const control = (name: keyof typeof icons, target: number, disabled: boolean, label: string) => (
    <button type="button" className="btn" aria-label={label} title={label} disabled={disabled} onClick={() => playback.go(target)}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d={icons[name]} />
      </svg>
    </button>
  );

  return (
    <>
      <div className="moves" ref={listRef}>
        {game.moves.length === 0 ? (
          <div className="empty">{t('moves.empty', { side: sideName(t, game.start.turn) })}</div>
        ) : (
          <table>
            <tbody>
              {rows.map((row, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: 行号就是这一行的身份
                <tr key={i}>
                  <td className="n">{i + 1}.</td>
                  {cell(row[0] ?? null, 'a')}
                  {row.length > 1 ? cell(row[1] ?? null, 'b') : <td />}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <div className="playback">
        {control('first', 0, playback.shown === 0, t('playback.first'))}
        {control('prev', playback.shown - 1, playback.shown === 0, t('playback.prev'))}
        {control('next', playback.shown + 1, playback.shown >= playback.head, t('playback.next'))}
        {control('last', playback.head, playback.shown >= playback.head, t('playback.last'))}
        <span className="pos">
          {playback.shown} / {playback.head}
        </span>
      </div>
    </>
  );
}
