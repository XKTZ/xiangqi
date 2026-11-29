import { type GameRecord, notate, positionAt } from '@xq/engine';
import { useRef, useState } from 'react';
import { useT } from '../../i18n/index.ts';
import { useDisplay } from '../game/helpers.ts';
import { type MoveReview, type PositionEval, redWinChance } from './grade.ts';
import { moveLabel } from './labels.ts';

/** 图上只标出这三种坏棋；最佳 / 好棋不打点，免得满屏都是点。 */
const MARKED = new Set(['inaccuracy', 'mistake', 'blunder']);

interface WinChartProps {
  readonly game: GameRecord;
  readonly evals: readonly (PositionEval | undefined)[];
  readonly reviews: readonly (MoveReview | undefined)[];
  readonly shown: number;
  readonly onGo: (ply: number) => void;
}

/**
 * 整局的红方胜率曲线：中线以上红方占优（红色淡底），以下黑方占优（深色淡底）。
 * 坏棋在曲线上打点，竖线标出当前显示的那一手；悬停看数值，点击跳到那一手。
 * 曲线用拉伸的 SVG 画（线宽不随拉伸变化），点、竖线和提示框用 HTML 叠在上面，保证是正圆。
 */
export function WinChart({ game, evals, reviews, shown, onGo }: WinChartProps) {
  const t = useT();
  const { notation } = useDisplay();
  const box = useRef<HTMLButtonElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const last = Math.max(1, game.head);
  const red = (ply: number): number | null => {
    const ev = evals[ply];
    return ev ? redWinChance(ev, positionAt(game, ply).turn) : null;
  };
  const x = (ply: number) => (ply / last) * 100;
  const y = (pct: number) => 100 - pct;

  // 曲线：没分析到的局面断开
  let line = '';
  let area = '';
  let run: string[] = [];
  const flush = () => {
    if (run.length > 1) {
      line += `M${run.join('L')}`;
      const first = run[0]?.split(',')[0] ?? '0';
      const lastX = run[run.length - 1]?.split(',')[0] ?? '0';
      area += `M${first},50L${run.join('L')}L${lastX},50Z`;
    }
    run = [];
  };
  for (let ply = 0; ply <= game.head; ply++) {
    const pct = red(ply);
    if (pct === null) flush();
    else run.push(`${x(ply).toFixed(2)},${y(pct).toFixed(2)}`);
  }
  flush();

  const plyAt = (clientX: number): number => {
    const rect = box.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return 0;
    return Math.max(0, Math.min(game.head, Math.round(((clientX - rect.left) / rect.width) * last)));
  };

  const tip = hover ?? null;
  const tipPct = tip === null ? null : red(tip);
  const tipMove = tip !== null && tip > 0 ? game.moves[tip - 1] : undefined;
  const tipReview = tip !== null && tip > 0 ? reviews[tip - 1] : undefined;

  return (
    <button
      type="button"
      className="winchart"
      ref={box}
      aria-label={t('analysis.chartLabel')}
      onPointerMove={(e) => setHover(plyAt(e.clientX))}
      onPointerLeave={() => setHover(null)}
      // 键盘触发的点击没有坐标（detail = 0），忽略；键盘用着法列表和 ← → 翻
      onClick={(e) => e.detail > 0 && onGo(plyAt(e.clientX))}
    >
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <clipPath id="wc-top">
            <rect x="0" y="0" width="100" height="50" />
          </clipPath>
          <clipPath id="wc-bottom">
            <rect x="0" y="50" width="100" height="50" />
          </clipPath>
        </defs>
        <path d={area} className="wc-red" clipPath="url(#wc-top)" />
        <path d={area} className="wc-black" clipPath="url(#wc-bottom)" />
        <line x1="0" y1="50" x2="100" y2="50" className="wc-mid" vectorEffect="non-scaling-stroke" />
        <path d={line} className="wc-line" vectorEffect="non-scaling-stroke" />
      </svg>
      <span className="wc-axis top">{t('side.red')}</span>
      <span className="wc-axis bottom">{t('side.black')}</span>
      <span className="wc-cursor" style={{ left: `${x(shown)}%` }} />
      {hover !== null && <span className="wc-cursor hover" style={{ left: `${x(hover)}%` }} />}
      {reviews.map((r) => {
        const pct = r ? red(r.ply) : null;
        if (!r || pct === null || !MARKED.has(r.grade)) return null;
        return <span key={r.ply} className={`wc-dot g-${r.grade}`} style={{ left: `${x(r.ply)}%`, top: `${y(pct)}%` }} />;
      })}
      {tip !== null && tipPct !== null && (
        <span className={`wc-tip${x(tip) > 60 ? ' left' : ''}`} style={{ left: `${x(tip)}%` }}>
          <strong>
            {tipMove ? `${moveLabel(game, tip)} ${notate(positionAt(game, tip - 1), tipMove, notation)}` : t('analysis.startPos')}
          </strong>
          <span>{t('analysis.redChance', { n: Math.round(tipPct) })}</span>
          {tipReview && <span className={`g-${tipReview.grade}`}>{t(`analysis.grade.${tipReview.grade}`)}</span>}
        </span>
      )}
    </button>
  );
}
