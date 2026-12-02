import { describe, it, expect } from 'vitest';
import {
  areaPath, chartPoints, pathLength, polyline, seriesMax, tickLabel, valueScale, VIEW,
} from './trendGeometry';

describe('seriesMax', () => {
  it('取所有數列的最大值', () => {
    expect(seriesMax([1, 5, 3], [2, 9])).toBe(9);
  });

  it('全空時是 0，不是 -Infinity', () => {
    expect(seriesMax([], [])).toBe(0);
  });

  it('全是 0 時是 0', () => {
    expect(seriesMax([0, 0], [0])).toBe(0);
  });
});

describe('chartPoints（原型 X = 8 + i·304/(n−1)、Y = 112 − v/top·98）', () => {
  it('沒有資料點時回空陣列', () => {
    expect(chartPoints([], 100)).toEqual([]);
  });

  it('第一點在 x=8、最後一點在 x=312', () => {
    const pts = chartPoints([0, 0, 0], 100);
    expect(pts[0]!.x).toBe(8);
    expect(pts[2]!.x).toBe(312);
  });

  it('只有一個點時擺在水平中央', () => {
    // 擺在左邊會看起來像圖表畫壞了
    expect(chartPoints([50], 100)[0]!.x).toBe(160);
  });

  it('0 落在 y=112；刻度上限落在最上面那條格線 y=14', () => {
    const pts = chartPoints([0, 100, 50], 100);
    expect(pts[0]!.y).toBe(112);
    expect(pts[1]!.y).toBe(14);
    expect(pts[2]!.y).toBe(63);
  });

  it('點的高度跟同一級距的格線對得上', () => {
    const scale = valueScale(345_600);
    const pt = chartPoints([200_000], scale.top)[0]!;
    expect(scale.ticks.find((t) => t.cents === 200_000)!.y).toBeCloseTo(pt.y, 2);
  });

  it('兩條線共用同一個刻度：同樣的值在兩次呼叫裡高度一致', () => {
    const max = seriesMax([100, 40], [60]);
    expect(chartPoints([60], max)[0]!.y).toBe(chartPoints([0, 60], max)[1]!.y);
  });

  it('max 是 0 時所有點貼在 0 的位置，不會除以零算出 NaN', () => {
    for (const p of chartPoints([0, 0, 0], 0)) expect(p.y).toBe(VIEW.zeroY);
  });

  it('資料點多寡都撐滿寬度', () => {
    for (const n of [2, 7, 12, 31]) {
      const pts = chartPoints(Array(n).fill(0), 10);
      expect(pts[0]!.x).toBe(VIEW.padX);
      expect(pts[n - 1]!.x).toBe(VIEW.w - VIEW.padX);
    }
  });
});

describe('valueScale（使用者要求：超過哪個級距就畫到哪個級距）', () => {
  const cents = (dollars: number) => dollars * 100;
  const labels = (maxDollars: number) => valueScale(cents(maxDollars)).ticks.map((t) => t.label);

  it('$3,456 → 每格 $1k，畫到 $4k', () => {
    expect(labels(3456)).toEqual(['$1k', '$2k', '$3k', '$4k']);
  });

  it('$850 → 每格 $250，畫到 $1k', () => {
    expect(labels(850)).toEqual(['$250', '$500', '$750', '$1k']);
  });

  it('$1,200 → 每格 $500，畫到 $1.5k', () => {
    expect(labels(1200)).toEqual(['$500', '$1k', '$1.5k']);
  });

  it('剛好落在級距上就停在那條線，不多畫一格', () => {
    expect(labels(2000)).toEqual(['$500', '$1k', '$1.5k', '$2k']);
  });

  it('最多四格', () => {
    for (const d of [1, 7, 99, 101, 999, 1001, 23_456, 987_654]) {
      const n = valueScale(cents(d)).ticks.length;
      expect(n).toBeGreaterThanOrEqual(1);
      expect(n).toBeLessThanOrEqual(4);
    }
  });

  it('刻度上限一定蓋得住最大值', () => {
    for (const d of [0.5, 3, 47, 850, 1001, 23_456]) {
      expect(valueScale(cents(d)).top).toBeGreaterThanOrEqual(cents(d));
    }
  });

  it('幾毛錢的資料最小一格 $1，不會出現 $0.25 這種刻度', () => {
    expect(labels(0.5)).toEqual(['$1']);
  });

  it('最上面那條在 y=14，由下往上排', () => {
    const ys = valueScale(cents(3456)).ticks.map((t) => t.y);
    expect(ys[ys.length - 1]).toBe(14);
    expect([...ys].sort((a, b) => b - a)).toEqual(ys);
  });

  it('沒有資料時沒有刻度', () => {
    expect(valueScale(0)).toEqual({ top: 0, ticks: [] });
  });
});

describe('tickLabel', () => {
  it('千以下寫整數，千以上縮成 k', () => {
    expect(tickLabel(25_000)).toBe('$250');
    expect(tickLabel(100_000)).toBe('$1k');
    expect(tickLabel(150_000)).toBe('$1.5k');
    expect(tickLabel(1_250_000)).toBe('$12.5k');
  });
});

describe('polyline', () => {
  it('組成 SVG 的 points 字串', () => {
    expect(polyline([{ x: 1, y: 2 }, { x: 3.456, y: 4 }])).toBe('1,2 3.46,4');
  });

  it('空陣列給空字串', () => {
    expect(polyline([])).toBe('');
  });
});

describe('areaPath', () => {
  it('從底部（y=120）出發、沿折線走、回到底部收尾', () => {
    const d = areaPath([{ x: 10, y: 20 }, { x: 30, y: 40 }]);
    expect(d).toBe('M10,120L10,20L30,40L30,120Z');
  });

  it('少於兩個點時沒有面積可畫', () => {
    expect(areaPath([])).toBe('');
    expect(areaPath([{ x: 1, y: 2 }])).toBe('');
  });
});

describe('pathLength', () => {
  it('各段直線距離相加', () => {
    expect(pathLength([{ x: 0, y: 0 }, { x: 3, y: 4 }])).toBe(5);
    expect(pathLength([{ x: 0, y: 0 }, { x: 3, y: 4 }, { x: 3, y: 14 }])).toBe(15);
  });

  it('少於兩個點時長度是 0', () => {
    expect(pathLength([])).toBe(0);
    expect(pathLength([{ x: 1, y: 1 }])).toBe(0);
  });
});
