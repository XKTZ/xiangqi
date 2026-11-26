import type { PieceKind } from '@xq/engine';
import { useT } from '../../i18n/index.ts';
import { PieceToken } from '../../themes/PieceToken.tsx';
import { type Captured, useDisplay } from './helpers.ts';

/** 大子在前，与 chess.com 一样只列出来，不计分。 */
const ORDER: readonly PieceKind[] = ['R', 'C', 'N', 'B', 'A', 'P', 'K'];

/** 一方吃掉的对方棋子：按兵种分组的小棋子，同兵种叠放。 */
export function CapturedPieces({ captured }: { captured: readonly Captured[] }) {
  const t = useT();
  const { theme } = useDisplay();
  if (captured.length === 0) return null;
  const groups = ORDER.map((kind) => captured.filter((c) => c.piece.kind === kind)).filter((g) => g.length > 0);
  const label = captured.map((c) => t(`piece.${c.piece.kind}`)).join(', ');

  return (
    <span className="captured" title={label} role="img" aria-label={label}>
      {groups.map((group) => (
        <span className="captured-group" key={group[0]?.piece.kind}>
          {group.map(({ piece, ply }) => (
            <svg key={ply} className="captured-piece" viewBox="-14 -14 28 28" aria-hidden="true">
              <PieceToken piece={piece} theme={theme} r={13} />
            </svg>
          ))}
        </span>
      ))}
    </span>
  );
}
