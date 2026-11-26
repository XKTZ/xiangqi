import { useT } from '../../i18n/index.ts';
import { setPref, usePrefs } from '../../stores/prefs.ts';
import { PieceToken } from '../../themes/PieceToken.tsx';
import { type IconKind, StauntonPiece } from '../../themes/StauntonPieces.tsx';
import { PIECE_KINDS, THEME_IDS, THEMES, type ThemeId } from '../../themes/themes.ts';

function ThemePreview({ id }: { id: ThemeId }) {
  const th = THEMES[id];
  return (
    <svg viewBox="0 0 96 60" aria-hidden="true">
      <rect width={96} height={60} fill={th.board} />
      {th.cells ? (
        <>
          <rect x={0} y={0} width={48} height={30} fill={th.cells.light} />
          <rect x={48} y={0} width={48} height={30} fill={th.cells.dark} />
          <rect x={0} y={30} width={48} height={30} fill={th.cells.dark} />
          <rect x={48} y={30} width={48} height={30} fill={th.cells.light} />
        </>
      ) : (
        <g stroke={th.line} strokeWidth={1}>
          <line x1={0} y1={12} x2={96} y2={12} />
          <line x1={0} y1={48} x2={96} y2={48} />
          <line x1={16} y1={0} x2={16} y2={60} />
          <line x1={48} y1={0} x2={48} y2={60} />
          <line x1={80} y1={0} x2={80} y2={60} />
        </g>
      )}
      <g transform="translate(28 30)">
        <PieceToken piece={{ side: 'red', kind: 'K' }} theme={th} r={13} halo={th.cells ? undefined : th.board} />
      </g>
      <g transform="translate(68 30)">
        <PieceToken piece={{ side: 'black', kind: 'N' }} theme={th} r={13} halo={th.cells ? undefined : th.board} />
      </g>
    </svg>
  );
}

/** 图例里的小图标：和棋盘上用的是同一套图。 */
function LegendIcon({ kind }: { kind: IconKind }) {
  return (
    <svg width={22} height={22} viewBox="0 0 45 45" aria-hidden="true">
      <StauntonPiece kind={kind} side="red" />
    </svg>
  );
}

/** 主题、记谱、翻转：全部是本地偏好。 */
export function DisplaySettings({ flipped, onFlip }: { flipped: boolean; onFlip: (flipped: boolean) => void }) {
  const t = useT();
  const prefs = usePrefs();
  return (
    <section>
      <div className="row">
        <h3>{t('settings.title')}</h3>
        <span className="hint push">{t('settings.onlyYou')}</span>
      </div>
      <div className="themes">
        {THEME_IDS.map((id) => (
          <button key={id} type="button" className="theme-opt" aria-pressed={prefs.theme === id} onClick={() => setPref('theme', id)}>
            <ThemePreview id={id} />
            <span>{t(`theme.${id}`)}</span>
          </button>
        ))}
      </div>
      <div className="row">
        <label htmlFor="notation" className="hint">
          {t('settings.notation')}
        </label>
        <select
          id="notation"
          value={prefs.notation}
          onChange={(e) => {
            const v = e.target.value;
            if (v === 'auto' || v === 'cn' || v === 'wxf' || v === 'iccs') setPref('notation', v);
          }}
        >
          {(['auto', 'cn', 'wxf', 'iccs'] as const).map((n) => (
            <option key={n} value={n}>
              {t(`notation.${n}`)}
            </option>
          ))}
        </select>
        <button type="button" className="btn sm push" aria-pressed={flipped} onClick={() => onFlip(!flipped)}>
          {t('settings.flip')}
        </button>
      </div>
      <label className="toggle" htmlFor="show-control">
        <input id="show-control" type="checkbox" checked={prefs.showControl} onChange={(e) => setPref('showControl', e.target.checked)} />
        <span>
          {t('assist.control')}
          <small className="hint">{t('assist.controlHint')}</small>
        </span>
      </label>
      <p className="hint">{t('assist.mouseHint')}</p>
      {THEMES[prefs.theme].pieces.style === 'staunton' && (
        <div className="legend">
          {PIECE_KINDS.map((k) => (
            <span key={k}>
              <LegendIcon kind={k} />
              {t(`piece.${k}`)}
            </span>
          ))}
          <span>
            <LegendIcon kind="P+" />
            {t('piece.crossed')}
          </span>
        </div>
      )}
      {THEMES[prefs.theme].pieces.style === 'staunton' && (
        <p className="hint">
          <a href="https://commons.wikimedia.org/wiki/Category:SVG_chess_pieces" target="_blank" rel="noreferrer">
            {t('piece.credit')}
          </a>
        </p>
      )}
    </section>
  );
}
