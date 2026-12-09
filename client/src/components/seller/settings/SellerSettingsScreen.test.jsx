import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../api/seller', () => ({
  loadSellerApplication: vi.fn(),
  updateSellerApplication: vi.fn(),
  updateSellerPayout: vi.fn(),
  updateSellerShipping: vi.fn(),
  updateSellerShippingCompanies: vi.fn(),
  updateSellerStore: vi.fn(),
}));
vi.mock('../../../api/orders', () => ({ loadGovernorates: vi.fn() }));
const show = vi.fn();
vi.mock('../../../context/ToastContext', () => ({ useToast: () => ({ show }) }));
vi.mock('../../account/GoogleLinkRow', () => ({ GoogleLinkRow: () => <div>google row</div> }));
vi.mock('../SellerLayout', () => ({ SellerLayout: ({ children, action }) => <div>{action}{children}</div> }));

const api = await import('../../../api/seller');
const ordersApi = await import('../../../api/orders');
const { copyFor } = await import('../../../lib/copy');
const { SellerSettingsScreen } = await import('./SellerSettingsScreen');

const ar = (key, vars) => copyFor('ar', key, vars);
const STORE = (over = {}) => ({
  name: 'النور',
  description: 'حاجات بيت',
  phone: '01000000000',
  status: 'active',
  shippingRates: { alex: 3500, cairo: 5000 },
  shippingDuration: { minDays: 2, maxDays: 4 },
  defaultShippingCompany: 'Aramex',
  shippingCompanies: [{ name: 'Aramex', trackingUrlPattern: 'https://a/{tracking}' }],
  ...over,
});
const APPLICATION = (over = {}) => ({
  payoutMethod: { type: 'wallet', accountName: 'منى', accountNumberMasked: '•••• 1234' },
  ...over,
});

beforeEach(() => {
  vi.resetAllMocks();
  api.loadSellerApplication.mockResolvedValue({ store: STORE(), application: APPLICATION() });
  ordersApi.loadGovernorates.mockResolvedValue([
    { code: 'cairo', name: { ar: 'القاهرة' } },
    { code: 'alex', name: { ar: 'الإسكندرية' } },
  ]);
});

describe('the shop settings', () => {
  it('shows the shop as it is stored, with the rates in pounds', async () => {
    render(<SellerSettingsScreen />);

    expect(await screen.findByDisplayValue('النور')).toBeTruthy();
    expect(screen.getByDisplayValue('حاجات بيت')).toBeTruthy();
    expect(screen.getByLabelText(ar('bo.set.rateAria', { name: 'الإسكندرية' })).value).toBe('35');
    expect(screen.getByLabelText(ar('bo.set.rateAria', { name: 'القاهرة' })).value).toBe('50');
    expect(screen.getByDisplayValue('2')).toBeTruthy();
    expect(screen.getByLabelText(ar('bo.set.companyNameAria', { n: 1 })).value).toBe('Aramex');
    expect(screen.getByText(ar('bo.set.storeState', { state: ar('bo.set.state.active') }))).toBeTruthy();
  });

  it('says the shop is not open yet when it has not been approved', async () => {
    api.loadSellerApplication.mockResolvedValue({ store: STORE({ status: 'pending' }), application: null });
    render(<SellerSettingsScreen />);

    expect(await screen.findByText(ar('bo.set.storeState', { state: ar('bo.set.state.pending') }))).toBeTruthy();
    expect(screen.getByText(ar('bo.set.noNumber'))).toBeTruthy();
  });

  it('saves the name and the words with the spaces trimmed', async () => {
    const user = userEvent.setup();
    api.updateSellerStore.mockResolvedValue(STORE({ name: 'النور الجديد' }));
    render(<SellerSettingsScreen />);
    await screen.findByDisplayValue('النور');

    await user.clear(screen.getByLabelText(ar('bo.set.storeName')));
    await user.type(screen.getByLabelText(ar('bo.set.storeName')), '  النور الجديد ');
    await user.click(screen.getByRole('button', { name: ar('bo.set.saveDetails') }));

    expect(api.updateSellerStore).toHaveBeenCalledWith({ name: 'النور الجديد', description: 'حاجات بيت', phone: '01000000000' });
    await waitFor(() => expect(show).toHaveBeenCalledWith(ar('bo.set.detailsSaved')));
  });

  it('saves the rates in piasters, leaving an empty one out', async () => {
    const user = userEvent.setup();
    api.updateSellerShipping.mockResolvedValue(STORE());
    render(<SellerSettingsScreen />);
    await screen.findByLabelText(ar('bo.set.rateAria', { name: 'القاهرة' }));

    await user.clear(screen.getByLabelText(ar('bo.set.rateAria', { name: 'القاهرة' })));
    await user.type(screen.getByLabelText(ar('bo.set.rateAria', { name: 'الإسكندرية' })), '.5');
    await user.click(screen.getByRole('button', { name: ar('bo.set.saveShipping') }));

    expect(api.updateSellerShipping).toHaveBeenCalledWith({
      rates: { alex: 3550 },
      duration: { minDays: 2, maxDays: 4 },
      defaultCompany: 'Aramex',
    });
  });

  it('leaves the duration out when either day is blank', async () => {
    const user = userEvent.setup();
    api.updateSellerShipping.mockResolvedValue(STORE());
    render(<SellerSettingsScreen />);
    await screen.findByDisplayValue('2');

    await user.clear(screen.getByLabelText(ar('bo.set.maxDays')));
    await user.click(screen.getByRole('button', { name: ar('bo.set.saveShipping') }));

    expect(api.updateSellerShipping.mock.calls[0][0]).not.toHaveProperty('duration');
  });

  it('sends no default carrier when none is chosen', async () => {
    const user = userEvent.setup();
    api.updateSellerShipping.mockResolvedValue(STORE());
    render(<SellerSettingsScreen />);
    await screen.findByLabelText(ar('bo.set.companyNameAria', { n: 1 }));

    await user.selectOptions(screen.getByLabelText(ar('bo.set.defaultCompany')), '');
    await user.click(screen.getByRole('button', { name: ar('bo.set.saveShipping') }));

    expect(api.updateSellerShipping.mock.calls[0][0].defaultCompany).toBeNull();
  });

  it('adds a carrier, and drops one that has no name', async () => {
    const user = userEvent.setup();
    api.updateSellerShippingCompanies.mockResolvedValue(STORE());
    render(<SellerSettingsScreen />);
    await screen.findByLabelText(ar('bo.set.companyNameAria', { n: 1 }));

    await user.click(screen.getByRole('button', { name: new RegExp(ar('bo.set.addCompany')) }));
    await user.type(screen.getByLabelText(ar('bo.set.companyNameAria', { n: 2 })), 'Bosta');
    await user.type(screen.getByLabelText(ar('bo.set.trackingAria', { n: 2 })), ' https://b/track/ ');
    await user.click(screen.getByRole('button', { name: ar('bo.set.saveCompanies') }));

    expect(api.updateSellerShippingCompanies).toHaveBeenCalledWith([
      { name: 'Aramex', trackingUrlPattern: 'https://a/{tracking}' },
      { name: 'Bosta', trackingUrlPattern: 'https://b/track/' },
    ]);
  });

  it('removes a carrier', async () => {
    const user = userEvent.setup();
    api.updateSellerShippingCompanies.mockResolvedValue(STORE({ shippingCompanies: [] }));
    render(<SellerSettingsScreen />);
    await screen.findByLabelText(ar('bo.set.companyNameAria', { n: 1 }));

    await user.click(screen.getByRole('button', { name: ar('bo.set.removeAria', { n: 1 }) }));
    await user.click(screen.getByRole('button', { name: ar('bo.set.saveCompanies') }));

    expect(api.updateSellerShippingCompanies).toHaveBeenCalledWith([]);
  });

  it('says a shop with no carriers has none', async () => {
    api.loadSellerApplication.mockResolvedValue({ store: STORE({ shippingCompanies: [] }), application: null });
    render(<SellerSettingsScreen />);

    expect(await screen.findByText(ar('bo.set.noCompanies'))).toBeTruthy();
  });

  it('keeps the number on file when the field is left empty', async () => {
    const user = userEvent.setup();
    api.updateSellerPayout.mockResolvedValue({});
    render(<SellerSettingsScreen />);
    await screen.findByText(/1234/);

    await user.type(screen.getByLabelText(new RegExp(ar('bo.set.payoutPassword'))), 'Seller12345');
    await user.click(screen.getByRole('button', { name: ar('bo.set.savePayout') }));

    /* The screen shows the last four digits and says an empty field keeps the
       account, so the save must not carry an empty number at all. */
    expect(api.updateSellerPayout).toHaveBeenCalledWith({
      type: 'wallet',
      accountName: 'منى',
      password: 'Seller12345',
    });
    await waitFor(() => expect(show).toHaveBeenCalledWith(ar('bo.set.payoutSaved')));
  });

  it('asks for the password before it saves the payout', async () => {
    const user = userEvent.setup();
    render(<SellerSettingsScreen />);
    await screen.findByText(/1234/);

    await user.click(screen.getByRole('button', { name: ar('bo.set.savePayout') }));

    expect(api.updateSellerPayout).not.toHaveBeenCalled();
    expect((await screen.findByRole('alert')).textContent).toBe(ar('bo.set.payoutPasswordRequired'));
  });

  it('says the password is wrong in its own words, and the number stays', async () => {
    const user = userEvent.setup();
    const { ApiError } = await import('../../../lib/api');
    api.updateSellerPayout.mockRejectedValue(
      new ApiError('That password is not right', { status: 400, code: 'PASSWORD_MISMATCH' }),
    );
    render(<SellerSettingsScreen />);
    await screen.findByText(/1234/);

    await user.type(screen.getByLabelText(new RegExp(ar('bo.set.payoutPassword'))), 'wrong-password');
    await user.click(screen.getByRole('button', { name: ar('bo.set.savePayout') }));

    expect((await screen.findByRole('alert')).textContent).toBe(ar('bo.set.payoutPasswordWrong'));
    expect(show).not.toHaveBeenCalled();
    expect(screen.getByText(/•••• 1234/)).toBeTruthy();
  });

  it('refuses to save a payout account with no number on file, and says why', async () => {
    const user = userEvent.setup();
    api.loadSellerApplication.mockResolvedValue({
      store: STORE(),
      application: APPLICATION({ status: 'approved', payoutMethod: null }),
    });
    render(<SellerSettingsScreen />);
    await screen.findByDisplayValue('النور');

    await user.type(screen.getByLabelText(new RegExp(ar('bo.set.payoutPassword'))), 'Seller12345');
    await user.click(screen.getByRole('button', { name: ar('bo.set.savePayout') }));

    expect(api.updateSellerPayout).not.toHaveBeenCalled();
    expect((await screen.findByRole('alert')).textContent).toBe(ar('bo.set.accountRequired'));
  });

  it('refuses a new account type without the new number, and says why', async () => {
    const user = userEvent.setup();
    render(<SellerSettingsScreen />);
    await screen.findByText(/1234/);

    await user.selectOptions(
      screen.getByRole('combobox', { name: new RegExp(ar('bo.set.accountType')) }),
      'bank',
    );
    await user.click(screen.getByRole('button', { name: ar('bo.set.savePayout') }));

    expect(api.updateSellerPayout).not.toHaveBeenCalled();
    expect((await screen.findByRole('alert')).textContent).toBe(ar('bo.set.accountNumberForType'));
    expect(api.updateSellerPayout).not.toHaveBeenCalled();
  });

  it('saves a new payout number, then reads the shop again', async () => {
    const user = userEvent.setup();
    api.updateSellerPayout.mockResolvedValue({});
    render(<SellerSettingsScreen />);
    await screen.findByText(/1234/);

    await user.type(screen.getByPlaceholderText(/1234/), ' 01099998888 ');
    await user.selectOptions(screen.getByRole('combobox', { name: new RegExp(ar('bo.set.accountType')) }), 'bank');
    await user.type(screen.getByLabelText(new RegExp(ar('bo.set.payoutPassword'))), 'Seller12345');
    await user.click(screen.getByRole('button', { name: ar('bo.set.savePayout') }));

    expect(api.updateSellerPayout).toHaveBeenCalledWith({
      type: 'bank',
      accountName: 'منى',
      accountNumber: '01099998888',
      password: 'Seller12345',
    });
    await waitFor(() => expect(api.loadSellerApplication).toHaveBeenCalledTimes(2));
    expect(show).toHaveBeenCalledWith(ar('bo.set.payoutSaved'));
  });

  it('keeps the payout card open on an approved shop', async () => {
    api.loadSellerApplication.mockResolvedValue({
      store: STORE(),
      application: APPLICATION({ status: 'approved' }),
    });
    render(<SellerSettingsScreen />);
    await screen.findByText(/1234/);

    /* An approved shop can still change where its money goes: that is the whole
       point of the payout route. */
    expect(screen.getByRole('button', { name: ar('bo.set.savePayout') })).toBeTruthy();
    expect(screen.queryByText(ar('bo.set.payoutLocked'))).toBeNull();
    expect(screen.getByPlaceholderText(/1234/).disabled).toBe(false);
  });

  it('offers no payout save at all when there is no application', async () => {
    api.loadSellerApplication.mockResolvedValue({ store: STORE(), application: null });
    render(<SellerSettingsScreen />);
    await screen.findByDisplayValue('النور');

    expect(screen.queryByRole('button', { name: ar('bo.set.savePayout') })).toBeNull();
    expect(screen.getByText(ar('bo.set.payoutLocked'))).toBeTruthy();
  });

  it('says the payout card is closed on a turned-down application', async () => {
    api.loadSellerApplication.mockResolvedValue({
      store: STORE(),
      application: APPLICATION({ status: 'rejected' }),
    });
    render(<SellerSettingsScreen />);
    await screen.findByText(/1234/);

    expect(screen.queryByRole('button', { name: ar('bo.set.savePayout') })).toBeNull();
    expect(screen.getByText(ar('bo.set.payoutLocked'))).toBeTruthy();
    expect(screen.getByPlaceholderText(/1234/).disabled).toBe(true);
  });

  it('keeps the save while the application is still open', async () => {
    api.loadSellerApplication.mockResolvedValue({
      store: STORE(),
      application: APPLICATION({ status: 'pending' }),
    });
    render(<SellerSettingsScreen />);
    await screen.findByText(/1234/);

    expect(screen.getByRole('button', { name: ar('bo.set.savePayout') })).toBeTruthy();
    expect(screen.queryByText(ar('bo.set.payoutLocked'))).toBeNull();
    expect(screen.getByPlaceholderText(/1234/).disabled).toBe(false);
  });

  it('says a save failed, in the app\'s words', async () => {
    const user = userEvent.setup();
    api.updateSellerStore.mockRejectedValue(new Error('socket closed'));
    render(<SellerSettingsScreen />);
    await screen.findByDisplayValue('النور');

    await user.click(screen.getByRole('button', { name: ar('bo.set.saveDetails') }));

    await waitFor(() => expect(show).toHaveBeenCalledWith(ar('bo.set.saveFailed')));
    expect(screen.queryByText('socket closed')).toBeNull();
  });

  it('says the shop could not be read', async () => {
    api.loadSellerApplication.mockRejectedValue(new Error('down'));
    render(<SellerSettingsScreen />);

    await waitFor(() => expect(show).toHaveBeenCalledWith(ar('bo.set.loadFailed')));
  });

  it('says it is still reading, before the shop arrives', () => {
    api.loadSellerApplication.mockReturnValue(new Promise(() => {}));
    render(<SellerSettingsScreen />);

    expect(screen.getByText(ar('bo.set.loading'))).toBeTruthy();
  });

  it('shows the Google row beside the shop', async () => {
    render(<SellerSettingsScreen />);
    await screen.findByDisplayValue('النور');

    expect(screen.getByText('google row')).toBeTruthy();
  });
});
