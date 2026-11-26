import { useT } from '../../i18n/index.ts';
import { setPref, usePrefs } from '../../stores/prefs.ts';
import { PieceIcon, PieceIconPaths } from '../../themes/PieceIcon.tsx';
import { GLYPHS, PIECE_KINDS, THEME_IDS, THEMES, type ThemeId } from '../../themes/themes.ts';

function ThemePreview({ id }: { id: ThemeId }) {
  const th = THEMES[id];
  const piece = (x: number, side: 'red' | 'black', kind: 'K' | 'N') => {
    const color = side === 'red' ? th.red : th.black;
    return (
      <g key={side}>
        <circle cx={x} cy={30} r={13} fill={th.disc} stroke={th.rim} />
        {th.renderer === 'glyph' ? (
          <text
            x={x}
            y={31}
            fill={color}
            fontFamily="var(--f-display)"
            fontWeight={900}
            fontSize={14}
            textAnchor="middle"
            dominantBaseline="central"
          >
            {GLYPHS[side][kind]}
          </text>
        ) : (
          <g
            transform={`translate(${x - 8} 22) scale(.667)`}
            fill="none"
            stroke={color}
            color={color}
            strokeWidth={2.2}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <PieceIconPaths kind={kind} />
          </g>
        )}
      </g>
    );
  };
  return (
    <svg viewBox="0 0 96 60" aria-hidden="true">
      <rect width={96} height={60} fill={th.board} />
      <g stroke={th.line} strokeWidth={1}>
        <line x1={0} y1={12} x2={96} y2={12} />
        <line x1={0} y1={48} x2={96} y2={48} />
        <line x1={16} y1={0} x2={16} y2={60} />
        <line x1={48} y1={0} x2={48} y2={60} />
        <line x1={80} y1={0} x2={80} y2={60} />
      </g>
      {piece(28, 'red', 'K')}
      {piece(68, 'black', 'N')}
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
      {THEMES[prefs.theme].renderer === 'icon' && (
        <div className="legend">
          {PIECE_KINDS.map((k) => (
            <span key={k}>
              <PieceIcon kind={k} />
              {t(`piece.${k}`)}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}
