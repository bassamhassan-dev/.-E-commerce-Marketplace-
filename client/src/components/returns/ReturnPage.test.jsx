import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../api/returns', () => ({ loadReturn: vi.fn(), escalateReturn: vi.fn() }));
vi.mock('../../lib/router', () => ({ navigate: vi.fn() }));

const { loadReturn, escalateReturn } = await import('../../api/returns');
const { navigate } = await import('../../lib/router');
const { ReturnPage } = await import('./ReturnPage');

const money = (amount) => ({ amount, currency: 'EGP' });

const REQUEST = (over = {}) => ({
  id: 'r1',
  status: 'requested',
  reason: 'defective',
  reverseShippingPaidBy: 'seller',
  note: 'العلبة كانت مفتوحة',
  requestedAt: '2026-12-01T10:00:00Z',
  order: { id: 'o1', number: 'DK-1001' },
  sellerOrder: { id: 's1', number: 'DK-1001-A', total: money(53000) },
  store: { id: 'st1', name: { ar: 'النور', en: 'Al Nour' } },
  refund: null,
  history: [{ status: 'requested', role: 'customer', note: null, at: '2026-12-01T10:00:00Z' }],
  ...over,
});

const onBack = vi.fn();
beforeEach(() => vi.resetAllMocks());

describe('one return', () => {
  it('shows the reason, the shop, who pays the way back, and the trail', async () => {
    loadReturn.mockResolvedValue(REQUEST());
    render(<ReturnPage returnId="r1" onBack={onBack} />);

    expect(await screen.findByRole('heading', { level: 1, name: 'فيه عيب' })).toBeTruthy();
    expect(loadReturn).toHaveBeenCalledWith('r1');
    expect(screen.getByText('النور')).toBeTruthy();
    expect(screen.getByText(/DK-1001/)).toBeTruthy();
    expect(screen.getByText('الشحن على المتجر')).toBeTruthy();
    expect(screen.getByText('العلبة كانت مفتوحة')).toBeTruthy();
    // The badge and the first step of the trail both name the state.
    expect(screen.getAllByText('مستني قرار المتجر').length).toBeGreaterThan(0);
  });

  it('shows the refund the shop recorded and says the platform is checking it', async () => {
    loadReturn.mockResolvedValue(
      REQUEST({
        status: 'refund_recorded',
        refund: {
          amount: money(53000),
          method: 'cash',
          recordedAt: '2026-12-03T10:00:00Z',
          verifiedAt: null,
        },
      }),
    );

    render(<ReturnPage returnId="r1" onBack={onBack} />);

    expect(await screen.findByText('الفلوس')).toBeTruthy();
    expect(screen.getByText('كاش')).toBeTruthy();
    expect(screen.getByText(/المتجر سجّل إنه ردّ المبلغ/)).toBeTruthy();
  });

  it('offers the appeal only on a refusal, and sends it', async () => {
    loadReturn.mockResolvedValue(REQUEST({ status: 'rejected' }));
    escalateReturn.mockResolvedValue(REQUEST({ status: 'escalated' }));

    render(<ReturnPage returnId="r1" onBack={onBack} />);

    await userEvent.type(await screen.findByLabelText('سبب الشكوى (اختياري)'), 'الرفض مش مبرر');
    await userEvent.click(screen.getByRole('button', { name: 'ارفع للإدارة' }));

    await waitFor(() => expect(escalateReturn).toHaveBeenCalledWith('r1', 'الرفض مش مبرر'));
    expect(await screen.findByText('مع الإدارة')).toBeTruthy();
  });

  it('does not offer an appeal while the shop still has the request', async () => {
    loadReturn.mockResolvedValue(REQUEST());
    render(<ReturnPage returnId="r1" onBack={onBack} />);

    await screen.findByRole('heading', { level: 1, name: 'فيه عيب' });
    expect(screen.queryByRole('button', { name: 'ارفع للإدارة' })).toBe(null);
  });

  it('opens the order it belongs to', async () => {
    loadReturn.mockResolvedValue(REQUEST());
    render(<ReturnPage returnId="r1" onBack={onBack} />);

    await userEvent.click(await screen.findByRole('button', { name: 'طلباتي' }));
    expect(navigate).toHaveBeenCalledWith('/orders/o1');
  });
});
