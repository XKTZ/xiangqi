import { decodeGame, encodeGame, type GameRecord, outcomeOf, withHead } from '@xq/engine';
import { useMemo, useState } from 'react';
import { useT } from '../../i18n/index.ts';
import { navigate, useHash } from '../../lib/router.ts';
import { toast } from '../../stores/toast.ts';
import { AnalysisPanel } from '../analysis/AnalysisPanel.tsx';
import { AccuracyChip } from '../analysis/Badge.tsx';
import { reviewMoves, summarize } from '../analysis/grade.ts';
import { useAnalysis } from '../analysis/useAnalysis.ts';
import { Fold } from '../game/Fold.tsx';
import { GameArea } from '../game/GameArea.tsx';
import { capturedBy, copyText, sideName } from '../game/helpers.ts';
import { MoveList } from '../game/MoveList.tsx';
import { PlayerBar } from '../game/PlayerBar.tsx';
import { ResultOverlay } from '../game/ResultOverlay.tsx';
import { usePlayback } from '../game/usePlayback.ts';
import { DisplaySettings } from '../settings/DisplaySettings.tsx';

/** 本地复盘：棋局码在 URL hash 里，完全不需要服务器。 */
export function ReviewPage() {
  const t = useT();
  const code = useHash();
  const decoded = useMemo(() => decodeGame(code), [code]);
  if (!decoded.ok) {
    return (
      <div className="login">
        <p>{t('review.invalid')}</p>
        <button type="button" className="btn" onClick={() => navigate('/')}>
          {t('review.back')}
        </button>
      </div>
    );
  }
  // 换一局（hash 变了）就整个重新挂载：回放位置、分析进度都从头来
  return <Review key={code} code={code} game={decoded.game} />;
}

function Review({ code, game }: { code: string; game: GameRecord }) {
  const t = useT();
  const playback = usePlayback(game);
  const [flipped, setFlipped] = useState(false);
  const analysis = useAnalysis(game, code);
  const reviews = useMemo(() => reviewMoves(game, analysis.evals), [game, analysis.evals]);
  const outcome = outcomeOf(game);
  const shownReview = playback.shown > 0 ? reviews[playback.shown - 1] : undefined;
  const bar = (side: 'red' | 'black') => (
    <PlayerBar
      side={side}
      name={sideName(t, side)}
      online={null}
      isMe={false}
      toMove={false}
      captured={capturedBy(game, playback.shown, side)}
      action={<AccuracyChip summary={summarize(reviews, side)} />}
    />
  );

  return (
    <div className="room">
      <section className="stage">
        {bar(flipped ? 'red' : 'black')}
        <GameArea
          game={game}
          playback={playback}
          flipped={flipped}
          blockReason={() => t('review.readOnly')}
          onMove={() => undefined}
          // 两个箭头：刚走的这一步引擎原本会怎么走（不是最佳时才画），以及在这个局面下一步引擎会怎么走
          instead={shownReview && shownReview.grade !== 'best' ? shownReview.best : null}
          hint={analysis.evals[playback.shown]?.best ?? null}
          hintOnReplay
          overlay={outcome && <ResultOverlay outcome={outcome} />}
        />
        {bar(flipped ? 'black' : 'red')}
      </section>
      <aside className="panel">
        <AnalysisPanel game={game} analysis={analysis} reviews={reviews} shown={playback.shown} onGo={playback.go} />
        <section>
          <h3>{t('moves.title')}</h3>
          <MoveList game={game} playback={playback} grades={reviews.map((r) => r?.grade)} />
        </section>
        {/* 单独一栏并默认折叠：和翻页按钮隔开，免得点"下一手"误点到这里 */}
        <Fold title={t('review.continueTitle')}>
          <div className="row">
            <button type="button" className="btn sm" onClick={() => navigate(`/local#${encodeGame(withHead(game, playback.shown))}`)}>
              {t('review.continueLocal')}
            </button>
            <button type="button" className="btn sm" onClick={() => navigate(`/ai#${encodeGame(withHead(game, playback.shown))}`)}>
              {t('review.continueAi')}
            </button>
            <button
              type="button"
              className="btn sm"
              onClick={async () => toast((await copyText(code)) ? t('room.gameCopied') : t('toast.copyFailed'))}
            >
              {t('actions.copyGame')}
            </button>
          </div>
        </Fold>
        <DisplaySettings flipped={flipped} onFlip={setFlipped} />
      </aside>
    </div>
  );
}
