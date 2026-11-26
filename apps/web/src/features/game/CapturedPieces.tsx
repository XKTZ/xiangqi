import type { PieceKind } from '@xq/engine';
import { useT } from '../../i18n/index.ts';
import { PieceIconPaths } from '../../themes/PieceIcon.tsx';
import { GLYPHS } from '../../themes/themes.ts';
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
          {group.map(({ piece, ply }) => {
            const color = piece.side === 'red' ? theme.red : theme.black;
            return (
              <svg key={ply} className="captured-piece" viewBox="-14 -14 28 28" aria-hidden="true">
                <circle r={13} fill={theme.disc} stroke={theme.rim} strokeWidth={1.2} />
                <circle r={10.5} fill="none" stroke={color} strokeWidth={0.9} />
                {theme.renderer === 'glyph' ? (
                  <text
                    fill={color}
                    fontFamily="var(--f-display)"
                    fontWeight={900}
                    fontSize={13}
                    textAnchor="middle"
                    dominantBaseline="central"
                    y={0.5}
                  >
                    {GLYPHS[piece.side][piece.kind]}
                  </text>
                ) : (
                  <g
                    transform="translate(-7.5 -7.5) scale(.625)"
                    fill="none"
                    stroke={color}
                    color={color}
                    strokeWidth={2.2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <PieceIconPaths kind={piece.kind} />
                  </g>
                )}
              </svg>
            );
          })}
        </span>
      ))}
    </span>
  );
}
