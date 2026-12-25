import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../api/returns', () => ({ loadReturns: vi.fn() }));
vi.mock('../../context/AuthContext', () => ({ useAuth: vi.fn() }));
vi.mock('../../lib/router', () => ({ navigate: vi.fn() }));

const { loadReturns } = await import('../../api/returns');
const { useAuth } = await import('../../context/AuthContext');
const { ReturnsPage } = await import('./ReturnsPage');

const signedIn = () => useAuth.mockReturnValue({ status: 'ready', isSignedIn: true });

beforeEach(() => {
  vi.resetAllMocks();
  loadReturns.mockResolvedValue({ returns: [], meta: { total: 0 } });
});

describe('my returns', () => {
  it('lists the returns with their reason, store and state', async () => {
    signedIn();
    loadReturns.mockResolvedValue({
      returns: [
        {
          id: 'r1',
          status: 'requested',
          reason: 'defective',
          requestedAt: '2026-12-01T10:00:00Z',
          store: { name: { ar: 'النور', en: 'Al Nour' } },
          sellerOrder: { id: 's1', number: 'DK-1001-A' },
        },
      ],
      meta: { total: 1 },
    });

    render(<ReturnsPage />);

    expect(await screen.findByRole('heading', { level: 1, name: 'مرتجعاتي' })).toBeTruthy();
    expect(await screen.findByText('فيه عيب')).toBeTruthy();
    expect(screen.getByText('مستني قرار المتجر')).toBeTruthy();
    expect(screen.getByText(/النور/)).toBeTruthy();
    expect(screen.getByText(/DK-1001-A/)).toBeTruthy();
  });

  it('says there is nothing yet, and how a return starts', async () => {
    signedIn();
    render(<ReturnsPage />);

    expect(await screen.findByText('مفيش مرتجعات')).toBeTruthy();
    expect(screen.getByText(/قبل ما تعدّي ١٤ يوم من التسليم/)).toBeTruthy();
  });

  it('asks a signed-out visitor to sign in first', () => {
    useAuth.mockReturnValue({ status: 'ready', isSignedIn: false });
    render(<ReturnsPage />);

    expect(screen.getByText('المرتجعات محتاجة تسجيل دخول')).toBeTruthy();
    expect(loadReturns).not.toHaveBeenCalled();
  });
});
