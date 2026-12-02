import { render, screen } from '@testing-library/react';
import { describe, it, expect, afterEach, vi } from 'vitest';
import type { TrendPoint } from '../../domain/aggregate';
import { TrendChart } from './TrendChart';

afterEach(() => vi.unstubAllGlobals());

function pts(...rows: [string, number, number][]): TrendPoint[] {
  return rows.map(([label, expenseCents, incomeCents]) => ({ label, expenseCents, incomeCents }));
}

const THREE = pts(['W36', 1_000, 0], ['W37', 3_000, 5_000], ['W38', 2_000, 0]);

describe('TrendChart', () => {
  it('標出目前這一期：最後一個軸標籤加重並多一行「本週」，還有一條縱向導引線', () => {
    render(<TrendChart points={THREE} drawKey="week" currentLabel="本週" />);
    const axis = screen.getByTestId('trend-axis');
    expect(axis.lastElementChild).toHaveTextContent('W38本週');
    expect(axis.lastElementChild).toHaveAttribute('data-current');
    expect(axis.firstElementChild).not.toHaveAttribute('data-current');
    expect(screen.getByTestId('trend-current-guide')).toBeInTheDocument();
  });

  it('沒給目前這一期的標籤就不標', () => {
    render(<TrendChart points={THREE} drawKey="week" />);
    expect(screen.queryByTestId('trend-current-guide')).not.toBeInTheDocument();
    expect(screen.getByTestId('trend-axis').lastElementChild).not.toHaveAttribute('data-current');
  });

  it('畫出支出實線、收入虛線與支出面積', () => {
    render(<TrendChart points={THREE} drawKey="month" />);
    expect(screen.getByTestId('trend-expense')).toBeInTheDocument();
    expect(screen.getByTestId('trend-income')).toBeInTheDocument();
    expect(screen.getByTestId('trend-area')).toBeInTheDocument();
  });

  it('最後一點加大', () => {
    render(<TrendChart points={THREE} drawKey="month" />);
    expect(screen.getByTestId('trend-last')).toBeInTheDocument();
  });

  it('X 軸標籤照資料點', () => {
    render(<TrendChart points={THREE} drawKey="month" />);
    expect(screen.getByTestId('trend-axis')).toHaveTextContent('W36');
    expect(screen.getByTestId('trend-axis')).toHaveTextContent('W38');
  });

  it('有無障礙名稱', () => {
    render(<TrendChart points={THREE} drawKey="month" />);
    expect(screen.getByRole('img')).toHaveAccessibleName('收支趨勢');
  });
});

describe('TrendChart 的邊界情況', () => {
  it('沒有資料點時不畫線，也不會炸掉', () => {
    render(<TrendChart points={[]} drawKey="month" />);
    expect(screen.queryByTestId('trend-expense')).not.toBeInTheDocument();
    expect(screen.queryByTestId('trend-last')).not.toBeInTheDocument();
    expect(screen.getByTestId('trend-chart')).toBeInTheDocument();
  });

  it('只有一個資料點時不畫線，但仍標出那一點', () => {
    render(<TrendChart points={pts(['W36', 1_000, 0])} drawKey="month" />);
    expect(screen.queryByTestId('trend-expense')).not.toBeInTheDocument();
    expect(screen.getByTestId('trend-last')).toBeInTheDocument();
  });

  it('整個期間都是 0 時線是平的，不會出現 NaN 座標', () => {
    render(<TrendChart points={pts(['a', 0, 0], ['b', 0, 0])} drawKey="month" />);
    const points = screen.getByTestId('trend-expense').getAttribute('points')!;
    expect(points).not.toMatch(/NaN/);
  });
});

describe('TrendChart 的金額級距線', () => {
  it('格線旁標出級距金額，畫到蓋住最大值的那一級', () => {
    // 最大值是收入 $50 → 每格 $20，畫到 $60
    render(<TrendChart points={THREE} drawKey="month" />);
    const labels = screen.getAllByTestId('trend-tick').map((n) => n.textContent);
    expect(labels).toEqual(['$20', '$40', '$60']);
  });

  it('完全沒有資料時不標金額', () => {
    render(<TrendChart points={pts(['W1', 0, 0], ['W2', 0, 0])} drawKey="month" />);
    expect(screen.queryAllByTestId('trend-tick')).toHaveLength(0);
  });
});
