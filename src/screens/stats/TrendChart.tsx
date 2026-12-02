import type { TrendPoint } from '../../domain/aggregate';
import { DUR, EASE } from '../../lib/motion';
import { useReducedMotion } from '../../lib/useReducedMotion';
import {
  areaPath, chartPoints, GRID_Y, pathLength, polyline, seriesMax, valueScale, VIEW,
} from './trendGeometry';
import styles from './TrendChart.module.css';

type Props = {
  points: TrendPoint[];
  /** 換維度時重播描線動畫（MOTION #11）用的 key */
  drawKey: string;
  /** 最後一點是哪一期：「本週」「本月」「今年」（使用者要求在圖上標出來） */
  currentLabel?: string;
};

/**
 * §6 趨勢折線。支出實線、收入虛線、支出下方淡色面積、最後一點加大。
 *
 * 座標全部在 trendGeometry 算好（專案分層規則 R1），這支只負責畫。
 */
export function TrendChart({ points, drawKey, currentLabel }: Props) {
  const reduced = useReducedMotion();

  const expense = points.map((p) => p.expenseCents);
  const income = points.map((p) => p.incomeCents);
  const scale = valueScale(seriesMax(expense, income));
  const ePts = chartPoints(expense, scale.top);
  const iPts = chartPoints(income, scale.top);
  // 有資料就照金額級距畫線；完全沒資料時保留原型的三條裝飾線
  const lines: number[] = scale.ticks.length > 0 ? scale.ticks.map((t) => t.y) : [...GRID_Y];
  const topLine = Math.min(...lines);

  // MOTION #11：stroke-dashoffset 100%→0。長度自己算，不必碰 DOM
  const len = pathLength(ePts);
  const drawing = !reduced && len > 0;

  return (
    <div className={styles.wrap} data-testid="trend-chart">
      <svg
        viewBox={`0 0 ${VIEW.w} ${VIEW.h}`}
        className={styles.svg}
        role="img"
        aria-label="收支趨勢"
      >
        {/* 背後的水平淡色虛線（原型是整條橫過去），有資料時每條是一個金額級距 */}
        {lines.map((y) => (
          <line
            key={y}
            x1={0} x2={VIEW.w} y1={y} y2={y}
            className={styles.grid}
          />
        ))}

        {/* 目前這一期（最後一點）：一條淡色縱向虛線，搭配軸上加重的標籤 */}
        {currentLabel && ePts.length > 0 && (
          <line
            x1={ePts[ePts.length - 1]!.x} x2={ePts[ePts.length - 1]!.x}
            y1={topLine} y2={VIEW.areaBase}
            className={styles.currentGuide}
            data-testid="trend-current-guide"
          />
        )}

        {/* key 帶著維度，換維度就重掛一次讓描線動畫重播 */}
        <g key={drawKey}>
          {/* §6：支出下方淡色面積 */}
          {ePts.length >= 2 && (
            <path d={areaPath(ePts)} className={styles.area} data-testid="trend-area" />
          )}

          {/* §6：收入虛線 */}
          {iPts.length >= 2 && (
            <polyline points={polyline(iPts)} className={styles.income} data-testid="trend-income" />
          )}

          {/* §6：支出實線 */}
          {ePts.length >= 2 && (
            <polyline
              points={polyline(ePts)}
              className={drawing ? `${styles.expense} ${styles.drawIn}` : styles.expense}
              style={drawing ? {
                // dasharray 要等於整條線長，dashoffset 才能從「整條藏起來」跑到 0
                strokeDasharray: len,
                ['--len' as string]: len,
                ['--draw' as string]: `${DUR.trendDraw}ms`,
                ['--ease' as string]: EASE.move,
              } : undefined}
              data-testid="trend-expense"
            />
          )}

          {/* §6：每個資料點一個白底圓點，最後一點加大（原型半徑 3.2／5） */}
          {ePts.map((p, i) => {
            const isLast = i === ePts.length - 1;
            return (
              <circle
                key={i}
                cx={p.x} cy={p.y} r={isLast ? 5 : 3.2}
                className={isLast ? styles.lastDot : styles.dot}
                {...(isLast ? { 'data-testid': 'trend-last' } : {})}
              />
            );
          })}
        </g>

        {/* 級距金額標在格線左端上方；畫在折線之後，外框描一圈卡片底色，線穿過時仍讀得到 */}
        {scale.ticks.map((t) => (
          <text
            key={t.cents}
            x={0} y={t.y - 3}
            className={styles.gridLabel}
            data-testid="trend-tick"
          >
            {t.label}
          </text>
        ))}
      </svg>

      <div className={styles.axis} data-testid="trend-axis">
        {points.map((p, i) => {
          const current = Boolean(currentLabel) && i === points.length - 1;
          return (
            <span
              key={`${p.label}-${i}`}
              className={current ? `${styles.tick} ${styles.tickCurrent}` : styles.tick}
              data-current={current ? '' : undefined}
            >
              {p.label}
              {current && <span className={styles.tickNow}>{currentLabel}</span>}
            </span>
          );
        })}
      </div>
    </div>
  );
}
