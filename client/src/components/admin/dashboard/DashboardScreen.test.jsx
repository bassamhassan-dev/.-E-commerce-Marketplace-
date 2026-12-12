import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../api/dashboard', () => ({ loadAdminDashboard: vi.fn() }));
vi.mock('../AdminLayout', () => ({
  AdminLayout: ({ children, action }) => (
    <div>
      {action}
      {children}
    </div>
  ),
}));
vi.mock('../../backoffice/AttentionStrip', () => ({
  AttentionStrip: ({ items }) => <div>attention:{items.length}</div>,
}));
vi.mock('../../backoffice/KpiCard', () => ({
  KpiCard: ({ label, value, delta }) => (
    <div>
      kpi:{label}|{value}|{delta ? delta.value : 'none'}
    </div>
  ),
}));
vi.mock('../../backoffice/TrendChart', () => ({
  TrendChart: ({ rangeDays }) => <div>trend:{rangeDays}</div>,
}));
vi.mock('../../backoffice/DashboardControls', () => ({
  RangeSwitch: ({ value, onChange }) => (
    <div>
      range:{value}
      <button type="button" onClick={() => onChange(30)}>
        thirty
      </button>
    </div>
  ),
  UpdatedAt: ({ at, onRefresh }) => (
    <div>
      updated:{at || 'none'}
      <button type="button" onClick={onRefresh}>
        refresh
      </button>
    </div>
  ),
}));
vi.mock('./PipelineCard', () => ({ PipelineCard: () => <div>pipeline</div> }));
vi.mock('./TopSellersCard', () => ({ TopSellersCard: () => <div>top sellers</div> }));
vi.mock('./MoneyCard', () => ({ MoneyCard: () => <div>money</div> }));
vi.mock('./ActivityCard', () => ({ ActivityCard: () => <div>activity</div> }));
vi.mock('./CatalogHealth', () => ({ CatalogHealth: () => <div>catalog</div> }));

const api = await import('../../../api/dashboard');
const { ApiError } = await import('../../../lib/api');
const { adminMessage } = await import('../../../lib/adminError');
const { copyFor } = await import('../../../lib/copy');
const { formatCount } = await import('../../../lib/format');
const { DashboardScreen } = await import('./DashboardScreen');

const ar = (key, vars) => copyFor('ar', key, vars);
const money = (amount) => ({ amount, currency: 'EGP' });

const DASH = (over = {}) => ({
  generatedAt: '2026-03-04T10:00:00Z',
  today: { orders: 3 },
  trend: [
    { orders: 2, value: money(1000) },
    { orders: 3, value: money(2000) },
  ],
  totals: {
    value: money(900000),
    pricedOrders: 6,
    collected: money(400000),
    collectedOrders: 2,
    receivable: money(100000),
    disputed: money(0),
  },
  orders: { live: 4, stalePending: 0 },
  pipeline: [],
  topSellers: [],
  activity: [],
  approvals: { pending: 1, oldestWaitingDays: 0 },
  returns: { awaiting: 0 },
  catalog: { outOfStock: 0, lowStock: [] },
  stores: { active: 1, total: 1 },
  ...over,
});

beforeEach(() => vi.resetAllMocks());

describe("the admin's home", () => {
  it('reads the last fortnight and puts the page together', async () => {
    api.loadAdminDashboard.mockResolvedValue(DASH());
    render(<DashboardScreen />);

    expect(await screen.findByText('attention:1')).toBeTruthy();
    expect(api.loadAdminDashboard).toHaveBeenCalledWith(14);
    expect(screen.getByText('range:14')).toBeTruthy();
    expect(screen.getByText(/updated:2026/)).toBeTruthy();
    expect(screen.getByText('trend:14')).toBeTruthy();
    expect(screen.getByText('pipeline')).toBeTruthy();
    expect(screen.getByText('top sellers')).toBeTruthy();
    expect(screen.getByText('money')).toBeTruthy();
    expect(screen.getByText('activity')).toBeTruthy();
    expect(screen.getByText('catalog')).toBeTruthy();
  });

  it('works out the day-on-day change from the trend it was given', async () => {
    api.loadAdminDashboard.mockResolvedValue(
      DASH({ today: { orders: 6 }, trend: [{ orders: 4 }, { orders: 6 }] }),
    );
    render(<DashboardScreen />);
    await screen.findByText('attention:1');

    expect(
      screen.getByText('kpi:' + ar('bo.ad.kpi.todayOrders') + '|' + formatCount(6) + '|50'),
    ).toBeTruthy();
  });

  it('says nothing about a change when yesterday had no orders', async () => {
    api.loadAdminDashboard.mockResolvedValue(
      DASH({ today: { orders: 6 }, trend: [{ orders: 0 }, { orders: 6 }] }),
    );
    render(<DashboardScreen />);
    await screen.findByText('attention:1');

    expect(
      screen.getByText('kpi:' + ar('bo.ad.kpi.todayOrders') + '|' + formatCount(6) + '|none'),
    ).toBeTruthy();
  });

  it('reads a longer range when the desk asks for one', async () => {
    const user = userEvent.setup();
    api.loadAdminDashboard.mockResolvedValue(DASH());
    render(<DashboardScreen />);
    await screen.findByText('attention:1');

    await user.click(screen.getByRole('button', { name: 'thirty' }));

    expect(await screen.findByText('range:30')).toBeTruthy();
    expect(api.loadAdminDashboard).toHaveBeenLastCalledWith(30);
  });

  it('reads the screen again when the desk asks it to', async () => {
    const user = userEvent.setup();
    api.loadAdminDashboard.mockResolvedValue(DASH());
    render(<DashboardScreen />);
    await screen.findByText('attention:1');

    await user.click(screen.getByRole('button', { name: 'refresh' }));

    expect(api.loadAdminDashboard).toHaveBeenCalledTimes(2);
  });

  it("says in the admin's own words why the screen could not be read, and tries again", async () => {
    const user = userEvent.setup();
    const problem = new ApiError('x', { status: 500, code: 'INTERNAL_ERROR' });
    api.loadAdminDashboard.mockRejectedValueOnce(problem);
    render(<DashboardScreen />);

    expect(await screen.findByText(adminMessage(problem))).toBeTruthy();
    expect(screen.getByText(ar('bo.ad.dash.errorTitle'))).toBeTruthy();

    api.loadAdminDashboard.mockResolvedValue(DASH());
    await user.click(screen.getByRole('button', { name: ar('bo.ad.retry') }));

    expect(await screen.findByText('attention:1')).toBeTruthy();
  });

  it('shows the skeleton while it is reading', () => {
    api.loadAdminDashboard.mockReturnValue(new Promise(() => {}));
    const { container } = render(<DashboardScreen />);

    expect(container.querySelectorAll('.animate-pulse').length).toBeGreaterThan(0);
    expect(screen.queryByText(/attention:/)).toBeNull();
  });
});
