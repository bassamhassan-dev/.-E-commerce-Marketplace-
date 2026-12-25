import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../api/returns', () => ({ openReturn: vi.fn() }));
vi.mock('../../lib/router', () => ({ navigate: vi.fn() }));

const { openReturn } = await import('../../api/returns');
const { navigate } = await import('../../lib/router');
const { ReturnAction } = await import('./ReturnAction');

const DAY = 24 * 60 * 60 * 1000;
const seller = (daysAgo = 2) => ({
  id: 's1',
  status: 'delivered',
  shipment: { deliveredAt: new Date(Date.now() - daysAgo * DAY).toISOString() },
});

beforeEach(() => vi.resetAllMocks());

describe('the return action on a parcel', () => {
  it('offers the ask while the window is open, and sends the reason it was given', async () => {
    openReturn.mockResolvedValue({ id: 'r9' });
    render(<ReturnAction seller={seller()} existing={null} />);

    await userEvent.click(screen.getByRole('button', { name: /اطلب مرتجع/ }));
    await userEvent.click(screen.getByRole('radio', { name: /فيه عيب/ }));
    await userEvent.click(screen.getByRole('button', { name: 'ابعت الطلب' }));

    await waitFor(() => expect(openReturn).toHaveBeenCalledTimes(1));
    expect(openReturn).toHaveBeenCalledWith({ sellerOrderId: 's1', reason: 'defective' });
    expect(navigate).toHaveBeenCalledWith('/returns/r9');
  });

  it('asks for a reason before sending anything', async () => {
    render(<ReturnAction seller={seller()} existing={null} />);

    await userEvent.click(screen.getByRole('button', { name: /اطلب مرتجع/ }));
    await userEvent.click(screen.getByRole('button', { name: 'ابعت الطلب' }));

    expect(await screen.findByText('اختار سبب الأول.')).toBeTruthy();
    expect(openReturn).not.toHaveBeenCalled();
  });

  it('says the window closed instead of offering a button', () => {
    render(<ReturnAction seller={seller(20)} existing={null} />);

    expect(screen.queryByRole('button', { name: /اطلب مرتجع/ })).toBe(null);
    expect(screen.getByText(/مدة الـ١٤ يوم للترجيع خلصت/)).toBeTruthy();
  });

  it('shows the return that already exists and the way to follow it', async () => {
    render(
      <ReturnAction
        seller={seller(3)}
        existing={{ id: 'r1', status: 'approved', sellerOrder: { id: 's1' } }}
      />,
    );

    expect(screen.queryByRole('button', { name: /اطلب مرتجع/ })).toBe(null);
    expect(screen.getByText('اتقبل')).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: 'تابع المرتجع' }));
    expect(navigate).toHaveBeenCalledWith('/returns/r1');
  });

  it('turns a refusal from the server into the sentence that explains it', async () => {
    openReturn.mockRejectedValue({ code: 'RETURN_WINDOW_CLOSED', message: 'closed' });
    render(<ReturnAction seller={seller()} existing={null} />);

    await userEvent.click(screen.getByRole('button', { name: /اطلب مرتجع/ }));
    await userEvent.click(screen.getByRole('radio', { name: /غيرت رأيي/ }));
    await userEvent.click(screen.getByRole('button', { name: 'ابعت الطلب' }));

    expect(await screen.findByText(/مدة الـ١٤ يوم للترجيع خلصت/)).toBeTruthy();
    expect(navigate).not.toHaveBeenCalled();
  });
});
