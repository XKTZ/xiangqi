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
import { useDisplay } from './helpers.ts';
import type { Playback } from './usePlayback.ts';

interface GameAreaProps {
  readonly game: GameRecord;
  readonly playback: Playback;
  readonly flipped: boolean;
  /** 能否替这一方走子；不能时返回提示文案。 */
  readonly blockReason: (side: Side) => string | null;
  readonly onMove: (move: Move) => void;
  readonly overlay?: ReactNode;
  /** 引擎提示（虚线箭头），只在最新局面上显示。 */
  readonly hint?: Move | null;
  /** 回放旧局面时也显示 hint（复盘分析用：hint 是「当前显示的局面」的首选）。 */
  readonly hintOnReplay?: boolean;
}

/** 棋盘 + 选子走子交互。联机房间、同屏对弈、复盘共用。 */
export function GameArea({ game, playback, flipped, blockReason, onMove, overlay, hint = null, hintOnReplay = false }: GameAreaProps) {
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
    if (live) setAssist(null); // 左键清除查看与箭头
    if (playback.replaying) {
      playback.live();
      toast(t('toast.backToLive'));
      return;
    }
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
          control: showControl ? controlCounts(position.board) : null,
        }}
        landed={lastMove?.to ?? null}
        label={t('app.name')}
        onSquare={onSquare}
        onRightSquare={onRightSquare}
      />
      {playback.replaying && (
        <div className="banner">
          {t('playback.replaying', { ply: playback.shown, head: playback.head })}
          <button type="button" onClick={playback.live}>
            {t('playback.live')}
          </button>
        </div>
      )}
      {!playback.replaying && overlay}
    </div>
  );
}
