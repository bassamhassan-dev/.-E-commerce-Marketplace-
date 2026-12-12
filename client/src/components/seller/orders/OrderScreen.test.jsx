import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../api/chat', () => ({ startConversation: vi.fn() }));
vi.mock('../../../api/seller', () => ({
  loadSellerOrder: vi.fn(),
  loadSellerStore: vi.fn(),
  transitionSellerOrder: vi.fn(),
}));
vi.mock('../../../lib/router', () => ({
  navigate: vi.fn(),
  messagesPath: (id) => `/messages/${id}`,
}));
const show = vi.fn();
vi.mock('../../../stores/toast', () => ({ useToast: () => ({ show }) }));
vi.mock('../SellerLayout', () => ({ SellerLayout: ({ children }) => <div>{children}</div> }));

const api = await import('../../../api/seller');
const { startConversation } = await import('../../../api/chat');
const { navigate } = await import('../../../lib/router');
const { ApiError } = await import('../../../lib/api');
const { copyFor } = await import('../../../lib/copy');
const { OrderScreen } = await import('./OrderScreen');
const { orderStatus } = await import('../../../lib/orderStatus');

const ar = (key, vars) => copyFor('ar', key, vars);
const ORDER = (over = {}) => ({
  id: 's1',
  number: 'DK-1-A',
  status: 'pending',
  paymentStatus: 'unpaid',
  createdAt: new Date().toISOString(),
  total: { amount: 125050, currency: 'EGP' },
  customer: { id: 'buyer-1' },
  shippingAddress: { recipientName: 'منى', street: 'النصر', city: 'الإسكندرية' },
  items: [],
  timeline: [],
  ...over,
});

function mount() {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <OrderScreen orderId="s1" />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  api.loadSellerStore.mockResolvedValue({
    shippingCompanies: [{ name: 'Aramex' }, { name: 'Bosta' }],
  });
  api.loadSellerOrder.mockResolvedValue(ORDER());
});

describe('where the next step sits', () => {
  const stubMatch = (matches) => {
    const original = window.matchMedia;
    window.matchMedia = (query) => ({
      matches,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    });

    return () => {
      window.matchMedia = original;
    };
  };

  it('puts the next step above the customer on a phone, and under the order on a wide screen', async () => {
    const restorePhone = stubMatch(true);
    mount();
    const accept = await screen.findByRole('button', { name: ar('bo.move.accept') });
    const customer = screen.getByText(ar('bo.order.customer'));

    // On a phone the action comes before the customer block, in the same card.
    expect(
      accept.compareDocumentPosition(customer) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    restorePhone();
  });

  it('keeps the next step below the order on a wide screen', async () => {
    const restore = stubMatch(false);
    mount();
    const accept = await screen.findByRole('button', { name: ar('bo.move.accept') });
    const customer = screen.getByText(ar('bo.order.customer'));

    expect(
      accept.compareDocumentPosition(customer) & Node.DOCUMENT_POSITION_PRECEDING,
    ).toBeTruthy();
    restore();
  });
});

describe('a seller order', () => {
  it('offers only the moves that exist from where the order stands', async () => {
    mount();
    await screen.findByRole('button', { name: ar('bo.move.accept') });
    expect(screen.getByRole('button', { name: ar('bo.move.cancel') })).toBeTruthy();
    expect(screen.queryByRole('button', { name: ar('bo.move.ship') })).toBeNull();
  });

  it('offers no move on a closed order', async () => {
    api.loadSellerOrder.mockResolvedValue(ORDER({ status: 'delivered' }));
    mount();

    expect(await screen.findByText(ar('bo.order.nothingToDo'))).toBeTruthy();
  });

  it('accepts in one press, and shows the row the server answered', async () => {
    api.transitionSellerOrder.mockResolvedValue(ORDER({ status: 'confirmed' }));
    mount();

    await userEvent
      .setup()
      .click(await screen.findByRole('button', { name: ar('bo.move.accept') }));

    expect(api.transitionSellerOrder).toHaveBeenCalledWith('s1', { to: 'confirmed' });
    expect(await screen.findByRole('button', { name: ar('bo.move.start') })).toBeTruthy();
    expect(show).toHaveBeenCalled();
  });

  it('sends a trimmed reason with a cancellation, after a confirm step', async () => {
    const user = userEvent.setup();
    api.transitionSellerOrder.mockResolvedValue(ORDER({ status: 'cancelled' }));
    mount();

    await user.click(await screen.findByRole('button', { name: ar('bo.move.cancel') }));
    await user.type(screen.getByRole('textbox'), '  out of stock ');
    expect(api.transitionSellerOrder).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: ar('bo.order.confirm') }));

    expect(api.transitionSellerOrder).toHaveBeenCalledWith('s1', {
      to: 'cancelled',
      reason: 'out of stock',
    });
  });

  it('ships with the chosen carrier and a trimmed tracking number', async () => {
    const user = userEvent.setup();
    api.loadSellerOrder.mockResolvedValue(ORDER({ status: 'processing' }));
    api.transitionSellerOrder.mockResolvedValue(ORDER({ status: 'shipped' }));
    mount();

    await user.click(await screen.findByRole('button', { name: ar('bo.move.ship') }));
    await user.selectOptions(screen.getByRole('combobox'), 'Bosta');
    await user.type(screen.getByRole('textbox'), ' TRK-1 ');
    await user.click(screen.getByRole('button', { name: ar('bo.order.confirm') }));

    expect(api.transitionSellerOrder).toHaveBeenCalledWith('s1', {
      to: 'shipped',
      shippingCompany: 'Bosta',
      trackingNumber: 'TRK-1',
    });
  });

  it('proposes the order total as the cash collected, in piasters, and sends what the seller types', async () => {
    const user = userEvent.setup();
    api.loadSellerOrder.mockResolvedValue(ORDER({ status: 'shipped' }));
    api.transitionSellerOrder.mockResolvedValue(ORDER({ status: 'delivered' }));
    mount();

    await user.click(await screen.findByRole('button', { name: ar('bo.move.delivered') }));
    const box = screen.getByRole('textbox');
    expect(box.value).toBe('1250.5');
    await user.click(screen.getByRole('button', { name: ar('bo.order.confirm') }));
    expect(api.transitionSellerOrder).toHaveBeenLastCalledWith('s1', {
      to: 'delivered',
      collectedAmount: 125050,
    });
  });

  it('treats a lost answer as success when a re-read shows the order did move', async () => {
    api.transitionSellerOrder.mockRejectedValue(new ApiError('timeout', { code: 'TIMEOUT' }));
    mount();
    await screen.findByRole('button', { name: ar('bo.move.accept') });
    api.loadSellerOrder.mockResolvedValue(ORDER({ status: 'confirmed' }));

    await userEvent.setup().click(screen.getByRole('button', { name: ar('bo.move.accept') }));

    expect(await screen.findByRole('button', { name: ar('bo.move.start') })).toBeTruthy();
    expect(show).toHaveBeenCalledWith(
      ar('bo.order.moved', { status: orderStatus('confirmed').label }),
    );
  });

  it('says the order moved elsewhere meanwhile, instead of blaming the move', async () => {
    const user = userEvent.setup();
    api.loadSellerOrder.mockResolvedValue(ORDER({ status: 'pending' }));
    api.transitionSellerOrder.mockRejectedValue(
      new ApiError('x', { status: 409, code: 'INVALID_STATE_TRANSITION' }),
    );
    mount();
    await user.click(await screen.findByRole('button', { name: ar('bo.move.cancel') }));
    api.loadSellerOrder.mockResolvedValue(ORDER({ status: 'confirmed' }));
    await user.type(screen.getByRole('textbox'), 'x');
    await user.click(screen.getByRole('button', { name: ar('bo.order.confirm') }));

    expect(await screen.findByText(ar('bo.order.stateChanged'))).toBeTruthy();
    expect(show).not.toHaveBeenCalled();
  });

  it('says the move failed, in words, when nothing moved', async () => {
    const user = userEvent.setup();
    api.transitionSellerOrder.mockRejectedValue(
      new ApiError('English', { status: 500, code: 'X' }),
    );
    mount();
    await screen.findByRole('button', { name: ar('bo.move.accept') });
    await user.click(screen.getByRole('button', { name: ar('bo.move.accept') }));

    await waitFor(() => expect(screen.queryByText('English')).toBeNull());
    expect(show).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: ar('bo.move.accept') })).toBeTruthy();
  });

  it('opens the conversation with the buyer', async () => {
    startConversation.mockResolvedValue({ id: 'c9' });
    mount();

    await userEvent
      .setup()
      .click(await screen.findByRole('button', { name: ar('bo.order.message') }));

    expect(startConversation).toHaveBeenCalledWith({ userId: 'buyer-1' });
    expect(navigate).toHaveBeenCalledWith('/messages/c9');
  });

  it('says the conversation could not be opened, in words', async () => {
    startConversation.mockRejectedValue(new Error('socket closed'));
    mount();

    await userEvent
      .setup()
      .click(await screen.findByRole('button', { name: ar('bo.order.message') }));

    expect(await screen.findByText(ar('bo.order.chatFailed'))).toBeTruthy();
    expect(screen.queryByText('socket closed')).toBeNull();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('writes the address without repeating the city as the governorate', async () => {
    api.loadSellerOrder.mockResolvedValue(
      ORDER({
        shippingAddress: {
          street: '٣ شارع النصر',
          building: 12,
          city: 'الإسكندرية',
          governorateName: { ar: 'الإسكندرية', en: 'Alexandria' },
        },
      }),
    );
    mount();
    const line = await screen.findByText(/٣ شارع النصر/);

    expect(line.textContent.match(/الإسكندرية/g)).toHaveLength(1);
    expect(line.textContent).toContain('١٢');
  });

  it('shows the history, with the placement line separate from the states', async () => {
    api.loadSellerOrder.mockResolvedValue(
      ORDER({
        status: 'confirmed',
        timeline: [
          { from: 'none', to: 'pending', actorRole: 'customer' },
          { from: 'pending', to: 'confirmed', actorRole: 'seller', reason: 'اتأكد' },
        ],
      }),
    );
    mount();
    await screen.findByText(ar('bo.order.placed'));

    expect(screen.getAllByText(new RegExp(ar('bo.actor.seller'))).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/اتأكد/).length).toBeGreaterThan(0);
  });

  it('says the order could not be read, in words', async () => {
    const failure = new ApiError('English', { status: 404, code: 'NOT_FOUND' });
    api.loadSellerOrder.mockRejectedValue(failure);
    mount();

    expect(await screen.findByText(ar('bo.order.loadFailed'))).toBeTruthy();
    expect(screen.queryByText('English')).toBeNull();
  });
});
