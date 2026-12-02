import { useCallback, useMemo, useRef, useState } from 'react';
import { ScrollThumb, TAB_BAR_INSET } from '../../components/ScrollThumb';
import { SegmentedControl, type Segment } from '../../components/SegmentedControl';
import { budgetRows, comparePrevious, totalsIn, trendSeries } from '../../domain/aggregate';
import { rangeOf } from '../../domain/date';
import { formatCadWhole } from '../../domain/money';
import type { Dimension } from '../../domain/types';
import { DUR } from '../../lib/motion';
import { selectedDate as selectedDateOf, useLedger } from '../../store/useLedger';
import { useMonthSwipe } from '../daily/useMonthSwipe';
import { BudgetList } from './BudgetList';
import { OverviewCard } from './OverviewCard';
import { balanceTitle, budgetTotal, periodSpan, periodWord } from './statsLabels';
import { TrendChart } from './TrendChart';
import styles from './StatsScreen.module.css';

const DIMENSIONS: readonly Segment<Dimension>[] = [
  { key: 'week', label: '週' },
  { key: 'month', label: '月' },
  { key: 'year', label: '年' },
];

/**
 * §6 統計頁。四塊內容都由 domain/aggregate 算好（Plan 02），這支負責組版面
 * 與維度切換。
 *
 * 錨點用日常頁的選中日，不是今天——使用者在月曆上挑了一天再切到統計頁時，
 * 看的應該是那一天所在的期間。
 *
 * 內容區左右滑換期間（使用者要求）：往右滑看上一週／月／年，往左滑看下一期。
 * 挪的就是那個選中日，所以回到日常頁時月曆也停在同一個月份。
 * 手勢沿用日常頁的換月手勢（同一組門檻與跟手淡出），垂直捲動不受影響。
 */
export function StatsScreen() {
  const dimension = useLedger((s) => s.dimension);
  const setDimension = useLedger((s) => s.setDimension);
  const txns = useLedger((s) => s.txns);
  const categories = useLedger((s) => s.categories);
  const today = useLedger((s) => s.today);
  const anchor = useLedger(selectedDateOf);
  const shiftPeriod = useLedger((s) => s.shiftPeriod);

  // 換期間後從來的方向滑入，跟日常頁換月一樣；計數器當 key 讓同方向連續換也會重播
  const [slide, setSlide] = useState<{ dir: -1 | 1; seq: number }>({ dir: 1, seq: 0 });
  const shift = useCallback(
    (delta: number) => {
      shiftPeriod(dimension, delta);
      setSlide((s) => ({ dir: delta < 0 ? -1 : 1, seq: s.seq + 1 }));
    },
    [shiftPeriod, dimension]
  );
  const swipe = useMonthSwipe(shift);

  const range = useMemo(() => rangeOf(dimension, anchor), [dimension, anchor]);
  const totals = useMemo(
    () => totalsIn(txns, range, categories), [txns, range, categories]
  );
  const delta = useMemo(
    () => comparePrevious(txns, dimension, anchor, categories),
    [txns, dimension, anchor, categories]
  );
  const trend = useMemo(
    () => trendSeries(txns, dimension, anchor, categories),
    [txns, dimension, anchor, categories]
  );
  const budgets = useMemo(
    () => budgetRows(txns, categories, dimension, anchor),
    [txns, categories, dimension, anchor]
  );
  const quotaCents = useMemo(() => budgetTotal(budgets), [budgets]);
  // 只在捲動時出現的捲動條要跟著這個捲動區
  const scrollRef = useRef<HTMLDivElement>(null);

  return (
    <div className={styles.screen} data-testid="stats-screen">
      {/*
        整頁一起捲動（跟原型的單一捲動容器一致），不像日常頁只有明細那一段捲——
        標題與週／月／年分段本來釘在頂端，但原型裡它們也是跟著內容一起捲走的。
      */}
      <ScrollThumb target={scrollRef} bottomInset={TAB_BAR_INSET} />
      <div ref={scrollRef} className={styles.scroll} data-testid="stats-scroll">
        <div className={styles.titleBlock}>
          <h1 className={styles.pageTitle}>統計</h1>
          <p className={styles.subtitle}>how we did</p>
        </div>

        <div className={styles.tabs}>
          <SegmentedControl
            segments={DIMENSIONS}
            value={dimension}
            onChange={setDimension}
            testId="dimension"
          />
        </div>

        <div
          key={slide.seq}
          className={`${styles.sliding} ${slide.seq === 0 ? '' : slide.dir > 0 ? styles.fromRight : styles.fromLeft}`}
          style={{
            ['--slide' as string]: `${DUR.slide}ms`,
            touchAction: swipe.touchAction,
            // 跟手期間直接吃位移，關掉進場動畫免得兩者打架
            transform: swipe.dragging ? `translate3d(${swipe.offset}px, 0, 0)` : undefined,
            opacity: swipe.dragging ? swipe.opacity : undefined,
            animation: swipe.dragging ? 'none' : undefined,
          }}
          data-testid="stats-period"
          {...swipe.handlers}
        >
        <OverviewCard
          totals={totals}
          title={balanceTitle(dimension, range, today)}
          periodLabel={periodSpan(range)}
          delta={delta}
        />

        <section className={styles.section}>
          <div className={styles.sectionHead}>
            <h2 className={styles.title}>趨勢</h2>
            <span className={styles.rule} aria-hidden="true" />
            <div className={styles.legend}>
              {/* 原型：色條在前、文字在後 */}
              <span className={styles.legendItem}>
                <span className={`${styles.swatch} ${styles.swatchExpense}`} aria-hidden="true" />
                支出
              </span>
              <span className={styles.legendItem}>
                <span className={`${styles.swatch} ${styles.swatchIncome}`} aria-hidden="true" />
                收入
              </span>
            </div>
          </div>
          {/* 換維度要重播描線與填充，key 帶著維度 */}
          {/* 最後一點就是總覽卡正在看的那一期，圖上標成本週／本月／今年 */}
          <TrendChart points={trend} drawKey={dimension} currentLabel={periodWord(dimension, range, today)} />
        </section>

        <section className={styles.section}>
          <div className={styles.sectionHead}>
            <h2 className={styles.title}>預算</h2>
            <span className={styles.rule} aria-hidden="true" />
            <span className={styles.quota}>月額度 {formatCadWhole(quotaCents, 'none')}</span>
          </div>
          <BudgetList rows={budgets} fillKey={dimension} />
        </section>
        </div>
      </div>
    </div>
  );
}
