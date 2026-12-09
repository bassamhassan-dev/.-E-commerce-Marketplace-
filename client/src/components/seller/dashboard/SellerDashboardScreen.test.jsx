import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../api/dashboard', () => ({ loadSellerDashboard: vi.fn() }));
vi.mock('../SellerLayout', () => ({ SellerLayout: ({ children, action }) => <div>{action}{children}</div> }));
vi.mock('../../backoffice/AttentionStrip', () => ({ AttentionStrip: ({ items }) => <div>attention:{items.length}</div> }));
vi.mock('../../backoffice/KpiCard', () => ({ KpiCard: ({ label, value, delta }) => <div>kpi:{label}|{value}|{delta ? delta.value : 'none'}</div> }));
vi.mock('../../backoffice/TrendChart', () => ({ TrendChart: ({ rangeDays }) => <div>trend:{rangeDays}</div> }));
vi.mock('../../backoffice/DashboardControls', () => ({
  RangeSwitch: ({ value, onChange }) => (
    <div>
      range:{value}
      <button type="button" onClick={() => onChange(30)}>thirty</button>
    </div>
  ),
  UpdatedAt: ({ at, loading, onRefresh }) => (
    <div>
      updated:{at || 'none'}
      <button type="button" onClick={onRefresh}>refresh</button>
    </div>
  ),
}));
vi.mock('./OrdersByStatus', () => ({ OrdersByStatus: () => <div>by status</div> }));
vi.mock('./TopProductsCard', () => ({ TopProductsCard: () => <div>top products</div> }));
vi.mock('./SellerMoneyCard', () => ({ SellerMoneyCard: () => <div>money card</div> }));
vi.mock('./RecentOrdersCard', () => ({ RecentOrdersCard: () => <div>recent orders</div> }));
vi.mock('./StockCard', () => ({ StockCard: () => <div>stock card</div> }));

const api = await import('../../../api/dashboard');
const { copyFor } = await import('../../../lib/copy');
const { toDigits } = await import('../../../lib/format');
const { SellerDashboardScreen } = await import('./SellerDashboardScreen');

const ar = (key, vars) => copyFor('ar', key, vars);
const DASH = (over = {}) => ({
  generatedAt: '2026-03-04T10:00:00Z',
  today: { orders: 4 },
  trend: [{ orders: 2 }, { orders: 2 }],
  totals: {
    value: { amount: 500000, currency: 'EGP' },
    pricedOrders: 6,
    collected: { amount: 300000, currency: 'EGP' },
    collectedOrders: 3,
    commissionOwed: { amount: 25000, currency: 'EGP' },
  },
  overview: {
    money: { disputed: { total: { amount: 0 } } },
    orders: { needsAction: { toConfirm: 1, toShip: 0 } },
    returns: { awaitingDecision: 0 },
    products: 3,
  },
  catalog: { outOfStock: 0 },
  topProducts: [],
  recentOrders: [],
  ...over,
});

beforeEach(() => vi.resetAllMocks());

describe('the shop home screen', () => {
  it('reads the last fortnight, and shows what it found', async () => {
    api.loadSellerDashboard.mockResolvedValue(DASH());
    render(<SellerDashboardScreen />);

    expect(await screen.findByText('attention:1')).toBeTruthy();
    expect(api.loadSellerDashboard).toHaveBeenCalledWith(14);
    expect(screen.getByText('range:14')).toBeTruthy();
    expect(screen.getByText(/updated:2026/)).toBeTruthy();
    expect(screen.getByText('trend:14')).toBeTruthy();
    expect(screen.getByText('by status')).toBeTruthy();
    expect(screen.getByText('top products')).toBeTruthy();
    expect(screen.getByText('money card')).toBeTruthy();
    expect(screen.getByText('recent orders')).toBeTruthy();
    expect(screen.getByText('stock card')).toBeTruthy();
  });

  it('works out the day-on-day change from the trend it was given', async () => {
    api.loadSellerDashboard.mockResolvedValue(DASH({ today: { orders: 6 }, trend: [{ orders: 4 }, { orders: 6 }] }));
    render(<SellerDashboardScreen />);
    await screen.findByText('attention:1');

    expect(screen.getByText('kpi:' + ar('bo.kpi.today') + '|' + toDigits('6') + '|50')).toBeTruthy();
  });

  it('says nothing about a change when yesterday had no orders', async () => {
    api.loadSellerDashboard.mockResolvedValue(DASH({ today: { orders: 6 }, trend: [{ orders: 0 }, { orders: 6 }] }));
    render(<SellerDashboardScreen />);
    await screen.findByText('attention:1');

    expect(screen.getByText('kpi:' + ar('bo.kpi.today') + '|' + toDigits('6') + '|none')).toBeTruthy();
  });

  it('reads a longer range when the owner asks for one', async () => {
    const user = userEvent.setup();
    api.loadSellerDashboard.mockResolvedValue(DASH());
    render(<SellerDashboardScreen />);
    await screen.findByText('attention:1');

    await user.click(screen.getByRole('button', { name: 'thirty' }));

    expect(await screen.findByText('range:30')).toBeTruthy();
    expect(api.loadSellerDashboard).toHaveBeenLastCalledWith(30);
  });

  it('says the screen could not be read, and tries again', async () => {
    const user = userEvent.setup();
    api.loadSellerDashboard.mockRejectedValueOnce(new Error('down'));
    render(<SellerDashboardScreen />);

    expect(await screen.findByText(ar('bo.dash.error'))).toBeTruthy();
    api.loadSellerDashboard.mockResolvedValue(DASH());
    await user.click(screen.getByRole('button', { name: ar('bo.dash.retry') }));

    expect(await screen.findByText('attention:1')).toBeTruthy();
  });

  it('shows the skeletons while it is reading', () => {
    api.loadSellerDashboard.mockReturnValue(new Promise(() => {}));
    render(<SellerDashboardScreen />);

    expect(screen.queryByText(/attention:/)).toBeNull();
    expect(screen.getByText('range:14')).toBeTruthy();
  });
});
