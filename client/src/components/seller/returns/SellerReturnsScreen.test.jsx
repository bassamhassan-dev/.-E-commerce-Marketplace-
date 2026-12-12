import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../api/seller', () => ({
  decideSellerReturn: vi.fn(),
  loadSellerReturns: vi.fn(),
  recordSellerRefund: vi.fn(),
}));
vi.mock('../SellerLayout', () => ({ SellerLayout: ({ children, action }) => <div>{action}{children}</div> }));

const api = await import('../../../api/seller');
const { ApiError } = await import('../../../lib/api');
const { copyFor } = await import('../../../lib/copy');
const { sellerMessage } = await import('../../../lib/sellerError');
const { SellerReturnsScreen } = await import('./SellerReturnsScreen');

const ar = (key) => copyFor('ar', key);
const ROW = (over = {}) => ({ id: 'r1', status: 'requested', reason: 'defective', sellerOrder: { number: 'DK-1-A', total: { amount: 100000, currency: 'EGP' } }, requestedAt: new Date().toISOString(), ...over });

beforeEach(() => vi.resetAllMocks());

describe('the seller returns desk', () => {
  it('asks the server for one status when a filter is pressed', async () => {
    api.loadSellerReturns.mockResolvedValue([]);
    render(<SellerReturnsScreen />);
    await waitFor(() => expect(api.loadSellerReturns).toHaveBeenCalledWith({}));

    await userEvent.setup().click(screen.getByRole('button', { name: ar('bo.ret.status.approved') }));

    await waitFor(() => expect(api.loadSellerReturns).toHaveBeenCalledWith({ status: 'approved' }));
    expect(await screen.findByText(ar('bo.ret.empty'))).toBeTruthy();
  });

  it('opens the decision, sends it with the note, and shows the row the server answered', async () => {
    const user = userEvent.setup();
    api.loadSellerReturns.mockResolvedValue([ROW()]);
    api.decideSellerReturn.mockResolvedValue(ROW({ status: 'approved' }));
    render(<SellerReturnsScreen />);

    await user.click(await screen.findByRole('button', { name: ar('bo.ret.yourDecision') }));
    await user.type(screen.getByPlaceholderText(ar('bo.ret.decisionPlaceholder')), 'ok');
    await user.click(screen.getByRole('button', { name: ar('bo.ret.approve') }));

    expect(api.decideSellerReturn).toHaveBeenCalledWith('r1', { decision: 'approve', note: 'ok' });
    expect(await screen.findByRole('button', { name: ar('bo.ret.recordRefund') })).toBeTruthy();
  });

  it('sends a refusal without a note key when none was written', async () => {
    const user = userEvent.setup();
    api.loadSellerReturns.mockResolvedValue([ROW()]);
    api.decideSellerReturn.mockResolvedValue(ROW({ status: 'rejected' }));
    render(<SellerReturnsScreen />);

    await user.click(await screen.findByRole('button', { name: ar('bo.ret.yourDecision') }));
    await user.click(screen.getByRole('button', { name: ar('bo.ret.refuse') }));

    expect(api.decideSellerReturn).toHaveBeenCalledWith('r1', { decision: 'reject' });
  });

  it('records a refund in piasters from the pounds typed, and cannot be pressed with no amount', async () => {
    const user = userEvent.setup();
    api.loadSellerReturns.mockResolvedValue([ROW({ status: 'approved' })]);
    api.recordSellerRefund.mockResolvedValue(
      ROW({ status: 'refund_recorded', refund: { amount: 125050, method: 'wallet', reference: 'TX1' } }),
    );
    render(<SellerReturnsScreen />);

    await user.click(await screen.findByRole('button', { name: ar('bo.ret.recordRefund') }));
    const save = screen.getByRole('button', { name: ar('bo.ret.record') });
    expect(save.disabled).toBe(true);

    await user.type(screen.getByPlaceholderText(ar('bo.ret.amountPlaceholder')), '1250.5');
    await user.selectOptions(screen.getByRole('combobox'), 'wallet');
    await user.type(screen.getByPlaceholderText(ar('bo.ret.referencePlaceholder')), 'TX1');
    await user.click(save);

    expect(api.recordSellerRefund).toHaveBeenCalledWith('r1', { amount: 125050, method: 'wallet', reference: 'TX1' });
    expect(await screen.findByText(/TX1/)).toBeTruthy();
  });

  it('keeps the refund button shut for an amount that is not a number', async () => {
    const user = userEvent.setup();
    api.loadSellerReturns.mockResolvedValue([ROW({ status: 'approved' })]);
    render(<SellerReturnsScreen />);

    await user.click(await screen.findByRole('button', { name: ar('bo.ret.recordRefund') }));
    await user.type(screen.getByPlaceholderText(ar('bo.ret.amountPlaceholder')), 'abc');

    expect(screen.getByRole('button', { name: ar('bo.ret.record') }).disabled).toBe(true);
  });

  it('offers no decision on a refused return and no second refund on one already recorded', async () => {
    api.loadSellerReturns.mockResolvedValue([
      ROW({ id: 'a', status: 'rejected' }),
      ROW({ id: 'b', status: 'approved', refund: { amount: 100, method: 'cash' } }),
    ]);
    render(<SellerReturnsScreen />);
    await screen.findAllByText(/DK-1-A/);

    expect(screen.queryByRole('button', { name: ar('bo.ret.yourDecision') })).toBeNull();
    expect(screen.queryByRole('button', { name: ar('bo.ret.recordRefund') })).toBeNull();
  });

  it('says it could not load, in the app\'s words', async () => {
    const failure = new ApiError('English', { status: 500, code: 'X' });
    api.loadSellerReturns.mockRejectedValue(failure);
    render(<SellerReturnsScreen />);

    expect(await screen.findByText(ar('bo.ret.loadFailed'))).toBeTruthy();
    expect(screen.getByText(sellerMessage(failure, (k) => ar(k), 'bo.ret.loadFailedHint'))).toBeTruthy();
    expect(screen.queryByText('English')).toBeNull();
  });
});
