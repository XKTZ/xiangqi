import {
  controlCounts,
  currentPosition,
  findKing,
  type GameRecord,
  inCheck,
  legalTargets,
  type Move,
  outcomeOf,
  positionAt,
  pseudoTargets,
  type Side,
  type Square,
} from '@xq/engine';
import { type ReactNode, useState } from 'react';
import { useT } from '../../i18n/index.ts';
import { usePrefs } from '../../stores/prefs.ts';
import { toast } from '../../stores/toast.ts';
import { Board } from '../board/Board.tsx';
import { sideName, useDisplay } from './helpers.ts';
import type { Playback } from './usePlayback.ts';

interface GameAreaProps {
  readonly game: GameRecord;
  readonly playback: Playback;
  readonly flipped: boolean;
  /** 能否替这一方走子；不能时返回提示文案。 */
  readonly blockReason: (side: Side) => string | null;
  readonly onMove: (move: Move) => void;
  /** 对局结束时放进状态条的内容（ResultOverlay）；没结束传 null。 */
  readonly overlay?: ReactNode;
  /** 引擎提示（虚线箭头），只在最新局面上显示。 */
  readonly hint?: Move | null;
  /** 回放旧局面时也显示 hint（复盘分析用：hint 是「当前显示的局面」的首选）。 */
  readonly hintOnReplay?: boolean;
  /** 复盘分析：刚走的这一步，引擎原本会怎么走。 */
  readonly instead?: Move | null;
}

/** 棋盘 + 选子走子交互。联机房间、同屏对弈、复盘共用。 */
export function GameArea({
  game,
  playback,
  flipped,
  blockReason,
  onMove,
  overlay,
  hint = null,
  hintOnReplay = false,
  instead = null,
}: GameAreaProps) {
  const t = useT();
  const { theme, notation } = useDisplay();
  // 选中状态绑定在"哪一局、第几手"上：局面一变（对方走子、悔棋、回放）自动失效
  const [selection, setSelection] = useState<{ game: GameRecord; ply: number; sq: Square } | null>(null);
  const selected = selection?.game === game && selection.ply === playback.shown ? selection.sq : null;
  const setSelected = (sq: Square | null) => setSelection(sq === null ? null : { game, ply: playback.shown, sq });

  // 辅助标记（右键查看走法、箭头）同样绑定在当前局面上，局面一变就清掉
  const [assist, setAssist] = useState<{ game: GameRecord; ply: number; peek: Square | null; arrows: readonly Move[] } | null>(null);
  const live = assist?.game === game && assist.ply === playback.shown ? assist : null;
  const updateAssist = (peek: Square | null, arrows: readonly Move[]) => setAssist({ game, ply: playback.shown, peek, arrows });
  const { showControl } = usePrefs();

  const position = positionAt(game, playback.shown);
  const lastMove = playback.shown > 0 ? (game.moves[playback.shown - 1] ?? null) : null;
  const checked = inCheck(position.board, position.turn) ? findKing(position.board, position.turn) : null;

  const onRightSquare = (from: Square, to: Square) => {
    const arrows = live?.arrows ?? [];
    if (from !== to) {
      const exists = arrows.some((a) => a.from === from && a.to === to);
      updateAssist(live?.peek ?? null, exists ? arrows.filter((a) => a.from !== from || a.to !== to) : [...arrows, { from, to }]);
      return;
    }
    const piece = position.board[from];
    updateAssist(piece && live?.peek !== from ? from : null, arrows);
  };

  const onSquare = (sq: Square) => {
    // 回放旧局面时左键只用来"看"：点棋子标出它在这个局面能走哪里，再点一次或点空处取消。
    // 不再自动跳回最新局面；回到最新用横幅上的按钮、→ 键或着法列表。
    if (playback.replaying) {
      const piece = position.board[sq];
      updateAssist(piece && live?.peek !== sq ? sq : null, []);
      return;
    }
    if (live) setAssist(null); // 左键清除查看与箭头
    if (outcomeOf(game)) return;
    const pos = currentPosition(game);
    if (selected !== null) {
      if (legalTargets(pos.board, selected).includes(sq)) {
        setSelected(null);
        onMove({ from: selected, to: sq });
        return;
      }
      if (pseudoTargets(pos.board, selected).includes(sq)) {
        toast(t('toast.exposesKing'));
        setSelected(null);
        return;
      }
    }
    const piece = pos.board[sq];
    if (!piece || piece.side !== pos.turn) {
      setSelected(null);
      return;
    }
    const reason = blockReason(pos.turn);
    if (reason) {
      toast(reason);
      return;
    }
    setSelected(selected === sq ? null : sq);
  };

  return (
    <>
      <div className="board-wrap">
        <Board
          position={position}
          theme={theme}
          notation={notation}
          flipped={flipped}
          marks={{
            selected,
            targets: selected === null || playback.replaying ? [] : legalTargets(position.board, selected),
            lastMove,
            check: checked,
            peek: live?.peek != null ? { sq: live.peek, targets: legalTargets(position.board, live.peek) } : null,
            arrows: live?.arrows ?? [],
            hint: playback.replaying && !hintOnReplay ? null : hint,
            instead: playback.replaying && !hintOnReplay ? null : instead,
            control: showControl ? controlCounts(position.board) : null,
          }}
          landed={lastMove?.to ?? null}
          label={t('app.name')}
          onSquare={onSquare}
          onRightSquare={onRightSquare}
        />
      </div>
      {/*
        棋盘下方常驻的状态条：进行中显示轮到谁、第几手；结束后显示结果；回放时右侧显示回放位置。
        它一直存在、高度固定，所以棋盘大小不随对局状态变化，也没有任何东西盖在棋盘上。
      */}
      <div className={`statusbar${overlay ? ' over' : ''}${playback.replaying ? ' replaying' : ''}`}>
        {overlay ? (
          overlay
        ) : (
          <span className="st-turn">
            <strong>{t('status.turn', { side: sideName(t, position.turn) })}</strong>
            <span className="sub">{t('status.ply', { n: playback.shown })}</span>
            {checked !== null && <span className="st-check">{t('status.check')}</span>}
          </span>
        )}
        {playback.replaying && (
          <span className="st-replay">
            {t('playback.replaying', { ply: playback.shown, head: playback.head })}
            <button type="button" className="btn sm" onClick={playback.live}>
              {t('playback.live')}
            </button>
          </span>
        )}
      </div>
    </>
  );
}
