export type Pt = { x: number; y: number };

/**
 * SVG 的內部座標系，照原型：viewBox 320×130，左右各留 8。
 * 0 落在 y=112，刻度上限落在 y=112-98；支出面積往下收到 y=120。
 */
export const VIEW = { w: 320, h: 130, padX: 8, zeroY: 112, span: 98, areaBase: 120 } as const;

/** 沒有任何資料時的三條淡色格線（原型的高度），不標金額 */
export const GRID_Y = [14, 56, 98] as const;

/** 刻度最多切成幾格：再多，手機上一格只剩二十幾 px，標籤會擠在一起 */
export const MAX_TICKS = 4;

/** 刻度間距只用這幾種（× 10 的次方），標出來的數字才是好讀的整數 */
const NICE_STEPS = [1, 2, 2.5, 5] as const;

export type Tick = { cents: number; y: number; label: string };
export type ValueScale = {
  /** 刻度上限（分），對到最上面那條格線；0 = 沒有資料 */
  top: number;
  /** 由下往上的格線，不含 0 */
  ticks: Tick[];
};

/**
 * 趨勢圖的金額刻度（使用者要求）：最大值超過哪個級距，就畫到那個級距的格線並標上金額。
 * 例如最高 $3,456 → 每格 $1k，畫 $1k／$2k／$3k／$4k 四條線。
 *
 * 間距取 1／2／2.5／5 × 10 的次方裡，能在 MAX_TICKS 格內蓋住最大值的最小那個；
 * 最小一格 $1，幾毛錢的資料不會切出 $0.25 這種刻度。
 */
export function valueScale(maxCents: number): ValueScale {
  if (maxCents <= 0) return { top: 0, ticks: [] };

  const step = niceStep(maxCents);
  const count = Math.max(1, Math.ceil(maxCents / step));
  const top = step * count;
  const ticks: Tick[] = [];
  for (let i = 1; i <= count; i++) {
    const cents = step * i;
    ticks.push({ cents, y: round(VIEW.zeroY - (VIEW.span * cents) / top), label: tickLabel(cents) });
  }
  return { top, ticks };
}

function niceStep(maxCents: number): number {
  let pow = Math.max(100, 10 ** Math.floor(Math.log10(maxCents / MAX_TICKS)));
  for (;;) {
    for (const k of NICE_STEPS) {
      const step = k * pow;
      if (step * MAX_TICKS >= maxCents) return step;
    }
    pow *= 10;
  }
}

/** 格線旁的金額：$250、$1k、$1.5k、$12k。圖很窄，千以上縮成 k */
export function tickLabel(cents: number): string {
  const dollars = cents / 100;
  if (dollars < 1000) return `$${trimZeros(dollars)}`;
  return `$${trimZeros(dollars / 1000)}k`;
}

function trimZeros(n: number): string {
  return String(Number(n.toFixed(2)));
}

/**
 * §6 折線的資料點座標。
 *
 * 兩條線共用同一個 y 軸刻度（取兩者的最大值），否則收入與支出各自normalise，
 * 看起來會像收入永遠跟支出一樣高。
 *
 * 只有一個資料點時擺在水平中央——擺在左邊會看起來像圖表畫壞了。
 *
 * top 是 valueScale 算出的刻度上限，對到最上面那條格線，點的高度才跟標的金額對得上。
 */
export function chartPoints(values: readonly number[], top: number): Pt[] {
  const n = values.length;
  if (n === 0) return [];

  const usableW = VIEW.w - VIEW.padX * 2;
  // top 為 0（整個期間沒有任何紀錄）時所有點都貼在 0 的位置，不要除以零
  const scale = top > 0 ? VIEW.span / top : 0;

  return values.map((v, i) => ({
    x: n === 1 ? VIEW.w / 2 : VIEW.padX + (usableW * i) / (n - 1),
    y: VIEW.zeroY - v * scale,
  }));
}

/** 兩條線共用的刻度上限 */
export function seriesMax(...series: readonly (readonly number[])[]): number {
  return Math.max(0, ...series.flatMap((s) => [...s]));
}

/** polyline 的 points 屬性 */
export function polyline(pts: readonly Pt[]): string {
  return pts.map((p) => `${round(p.x)},${round(p.y)}`).join(' ');
}

/**
 * §6 支出線下方的淡色面積。沿著折線走一圈再回到底部收尾（原型收在 y=120）。
 * 點數少於 2 時沒有面積可畫（一個點連不成形狀），回空字串。
 */
export function areaPath(pts: readonly Pt[]): string {
  if (pts.length < 2) return '';
  const base = VIEW.areaBase;
  const first = pts[0]!;
  const last = pts[pts.length - 1]!;
  const line = pts.map((p) => `L${round(p.x)},${round(p.y)}`).join('');
  return `M${round(first.x)},${base}${line}L${round(last.x)},${base}Z`;
}

/** 描線動畫要用的長度。用折線各段的直線距離相加，夠精準也不必碰 DOM */
export function pathLength(pts: readonly Pt[]): number {
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    total += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return round(total);
}

function round(n: number): number {
  return Number(n.toFixed(2));
}
