import { decodeGame, type GameRecord } from '@xq/engine';
import { useState } from 'react';
import { useT } from '../../i18n/index.ts';

/** 折叠的"粘贴棋局码"输入框。同屏对弈与人机对弈共用。 */
export function PasteGame({ onLoad }: { onLoad: (game: GameRecord) => void }) {
  const t = useT();
  const [pasted, setPasted] = useState('');
  const pastedGame = decodeGame(pasted);
  return (
    <details>
      <summary className="hint">{t('local.pasteHint')}</summary>
      <div className="stack tight">
        <textarea
          rows={2}
          value={pasted}
          onChange={(e) => setPasted(e.target.value)}
          placeholder="XQ1-…"
          aria-label={t('local.pasteHint')}
        />
        {pasted.trim() !== '' && !pastedGame.ok && <p className="err">{t('load.invalid')}</p>}
        <button
          type="button"
          className="btn sm"
          disabled={!pastedGame.ok}
          onClick={() => {
            if (pastedGame.ok) onLoad(pastedGame.game);
            setPasted('');
          }}
        >
          {t('load.pasteButton')}
        </button>
      </div>
    </details>
  );
}
