import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../lib/router', () => ({ navigate: vi.fn() }));

const { navigate } = await import('../../lib/router');
const { copyFor } = await import('../../lib/copy');
const { formatCount, toDigits } = await import('../../lib/format');
const { AttentionStrip } = await import('./AttentionStrip');
const { RangeSwitch, UpdatedAt } = await import('./DashboardControls');
const { KpiCard } = await import('./KpiCard');
const { Empty, Panel } = await import('./Panel');
const { TrendChart } = await import('./TrendChart');

const ar = (key, vars) => copyFor('ar', key, vars);

beforeEach(() => vi.resetAllMocks());

describe('the dashboard card', () => {
  it('shows its heading, its hint and the thing it was given to do', () => {
    render(
      <Panel title="العنوان" hint="الشرح" action={<button type="button">فعل</button>}>
        <p>المحتوى</p>
      </Panel>,
    );

    expect(screen.getByRole('heading', { name: 'العنوان' })).toBeTruthy();
    expect(screen.getByText('الشرح')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'فعل' })).toBeTruthy();
    expect(screen.getByText('المحتوى')).toBeTruthy();
  });

  it('has no header at all when it was given no title', () => {
    render(<Panel>المحتوى</Panel>);

    expect(screen.queryByRole('heading')).toBeNull();
    expect(screen.getByText('المحتوى')).toBeTruthy();
  });

  it('says plainly what an empty box would have held', () => {
    render(
      <Empty
        Icon={() => <span />}
        title="مفيش حاجة"
        hint="هيظهر هنا أول ما يبقى فيه"
        action={<button type="button">افتح</button>}
      />,
    );

    expect(screen.getByText('مفيش حاجة')).toBeTruthy();
    expect(screen.getByText('هيظهر هنا أول ما يبقى فيه')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'افتح' })).toBeTruthy();
  });
});

describe('one number that matters', () => {
  it('shows the number with its unit and the line that gives it meaning', () => {
    render(<KpiCard label="النهارده" value={toDigits('12')} unit="طلب" hint="امبارح ٩" />);

    expect(screen.getByText('النهارده')).toBeTruthy();
    expect(screen.getByText(toDigits('12'))).toBeTruthy();
    expect(screen.getByText('طلب')).toBeTruthy();
    expect(screen.getByText('امبارح ٩')).toBeTruthy();
  });

  it('shows a rise and a fall as a percentage, and nothing at all for no change', () => {
    const { rerender } = render(<KpiCard label="أ" value="1" delta={{ value: 25 }} />);
    expect(screen.getByText(toDigits('25') + '%')).toBeTruthy();

    rerender(<KpiCard label="أ" value="1" delta={{ value: -8 }} />);
    expect(screen.getByText(toDigits('8') + '%')).toBeTruthy();

    rerender(<KpiCard label="أ" value="1" delta={{ value: 0 }} />);
    expect(screen.queryByText(/%/)).toBeNull();

    rerender(<KpiCard label="أ" value="1" delta={{ value: Number.NaN }} />);
    expect(screen.queryByText(/%/)).toBeNull();
  });

  it('is a door to the thing it counts, and a plain card when there is nowhere to go', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<KpiCard label="أ" value="1" href="/admin/orders" />);

    await user.click(screen.getByRole('button'));
    expect(navigate).toHaveBeenCalledWith('/admin/orders');

    rerender(<KpiCard label="أ" value="1" />);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByRole('article')).toBeTruthy();
  });
});

describe('what is waiting on a person', () => {
  const Icon = () => <span />;

  it('says there is nothing waiting, in one line', () => {
    render(<AttentionStrip items={[]} />);

    expect(screen.getByText(ar('bo.attention.none'))).toBeTruthy();
    expect(screen.queryByRole('list')).toBeNull();
  });

  it('shows each item with its count, its detail and its door', async () => {
    const user = userEvent.setup();
    render(
      <AttentionStrip
        items={[
          {
            key: 'approvals',
            Icon,
            tone: 'gold',
            count: toDigits('3'),
            title: 'طلبات بائعين',
            detail: 'أقدمهم من ٤ أيام',
            href: '/admin/applications',
          },
          { key: 'stock', Icon, tone: 'danger', count: toDigits('7'), title: 'خلص من المخزن' },
        ]}
      />,
    );

    expect(screen.getByRole('region', { name: ar('bo.attention.aria') })).toBeTruthy();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByText('طلبات بائعين')).toBeTruthy();
    expect(screen.getByText('أقدمهم من ٤ أيام')).toBeTruthy();
    expect(screen.getByText(toDigits('7'))).toBeTruthy();

    await user.click(screen.getByText('طلبات بائعين'));
    expect(navigate).toHaveBeenCalledWith('/admin/applications');

    expect(screen.getAllByRole('button')).toHaveLength(1);
  });
});

describe('how far back the screen looks', () => {
  it('offers the four ranges, and marks the one in use', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<RangeSwitch value={14} onChange={onChange} />);

    const group = screen.getByRole('group', { name: ar('bo.range.aria') });
    expect(group).toBeTruthy();
    const buttons = screen.getAllByRole('button');
    expect(buttons).toHaveLength(4);
    expect(buttons[1].getAttribute('aria-pressed')).toBe('true');
    expect(buttons[0].getAttribute('aria-pressed')).toBe('false');

    await user.click(buttons[3]);
    expect(onChange).toHaveBeenCalledWith(90);
  });

  it('cannot be changed while the screen is being read', () => {
    render(<RangeSwitch value={7} onChange={vi.fn()} disabled />);

    for (const button of screen.getAllByRole('button')) expect(button.disabled).toBe(true);
  });
});

describe('when the screen was read', () => {
  it('shows the clock time and a way to read it again', async () => {
    const user = userEvent.setup();
    const onRefresh = vi.fn();
    render(<UpdatedAt at="2026-03-04T10:32:00Z" loading={false} onRefresh={onRefresh} />);

    expect(screen.getByText(new RegExp(toDigits('10') + '|' + toDigits('12') + '|' + toDigits('0')))).toBeTruthy();

    const refresh = screen.getByRole('button', { name: ar('bo.refresh') });
    await user.click(refresh);
    expect(onRefresh).toHaveBeenCalled();
  });

  it('says nothing about a time it does not have', () => {
    render(<UpdatedAt at={null} loading onRefresh={vi.fn()} />);

    expect(screen.queryByText(new RegExp(ar('bo.updated').slice(0, 4)))).toBeNull();
    expect(screen.getByRole('button', { name: ar('bo.refresh') }).disabled).toBe(true);
  });
});

describe('the shape of the last weeks', () => {
  const SERIES = [
    { date: '2026-03-01', value: { amount: 100000 }, orders: 2 },
    { date: '2026-03-02', value: { amount: 300000 }, orders: 5 },
    { date: '2026-03-03', value: { amount: 0 }, orders: 0 },
  ];

  it('adds the days up, names the busiest one, and draws a point per day', () => {
    const { container } = render(<TrendChart series={SERIES} rangeDays={14} />);

    expect(screen.getByText(ar('bo.trend.title'))).toBeTruthy();
    expect(screen.getByRole('img').getAttribute('aria-label')).toContain(formatCount(14));
    expect(container.querySelectorAll('circle')).toHaveLength(3);
    expect(screen.getByText(new RegExp(ar('bo.trend.busiest').slice(0, 3)))).toBeTruthy();
  });

  it('counts orders instead of money when the reader asks for orders', async () => {
    const user = userEvent.setup();
    render(<TrendChart series={SERIES} rangeDays={7} />);

    const buttons = screen.getAllByRole('button');
    expect(buttons[0].getAttribute('aria-pressed')).toBe('true');

    await user.click(buttons[1]);
    expect(buttons[1].getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('img').getAttribute('aria-label')).toContain(
      ar('bo.count.ordersShort', { count: 7 }),
    );
  });

  it('says the period was empty rather than naming a busiest day', () => {
    const quiet = SERIES.map((day) => ({ ...day, value: { amount: 0 }, orders: 0 }));
    render(<TrendChart series={quiet} rangeDays={14} />);

    expect(screen.getByText(ar('bo.trend.empty'))).toBeTruthy();
  });
});
