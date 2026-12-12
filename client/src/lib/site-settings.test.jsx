import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./api', () => ({ request: vi.fn() }));

const { request } = await import('./api');
const {
  DEFAULT_SITE_SETTINGS,
  FOOTER_ABOUT,
  HOME_SECTIONS,
  mergeSiteSettings,
  orderedSections,
  useAdminSiteSettings,
  useSiteSettings,
} = await import('./site-settings');

const wrapper = ({ children }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{children}</QueryClientProvider>
);

beforeEach(() => vi.resetAllMocks());

describe('what the storefront shows', () => {
  it('is the site as it is today when the admin wrote nothing', () => {
    const settings = mergeSiteSettings(null);

    expect(settings.nav).toBe(DEFAULT_SITE_SETTINGS.nav);
    expect(settings.banners).toBe(DEFAULT_SITE_SETTINGS.banners);
    expect(settings.footer.about).toBe(FOOTER_ABOUT);
    expect(settings.sections).toBeNull();
  });

  it('keeps the columns when the admin only wrote the footer line', () => {
    const settings = mergeSiteSettings({ footer: { about: { ar: 'سطر' } } });

    expect(settings.footer.about).toEqual({ ar: 'سطر' });
    expect(settings.footer.columns).toBe(DEFAULT_SITE_SETTINGS.footer.columns);
  });

  it('takes a saved list whole, but falls back when it arrives empty', () => {
    expect(mergeSiteSettings({ nav: [] }).nav).toBe(DEFAULT_SITE_SETTINGS.nav);
    const one = [{ label: { ar: 'واحد' }, href: '/one', isActive: true }];
    expect(mergeSiteSettings({ nav: one }).nav).toHaveLength(1);
  });

  it('leaves out the nav links and banners the admin switched off', () => {
    const settings = mergeSiteSettings({
      nav: [
        { label: { ar: 'ظاهر' }, href: '/a', isActive: true },
        { label: { ar: 'مخفي' }, href: '/b', isActive: false },
      ],
      banners: [
        { key: 'b1', title: { ar: 'بانر' }, isActive: true },
        { key: 'b2', title: { ar: 'مخفي' }, isActive: false },
      ],
    });

    expect(settings.nav).toHaveLength(1);
    expect(settings.banners).toHaveLength(1);
    expect(settings.banners[0].id).toBe('b1');
  });

  it('gives a banner the shape the hero already draws', () => {
    const [slide] = mergeSiteSettings({ banners: [{ key: 'b1', title: { ar: 'عنوان' }, isActive: true }] }).banners;

    expect(slide).toMatchObject({
      id: 'b1',
      badge: { icon: 'sparkles', text: '' },
      title: { ar: 'عنوان' },
      cta: { label: '', href: '#grid' },
      ghost: null,
      card: null,
    });
  });

  it('ignores an announcement with no words and a promise with no Arabic', () => {
    expect(mergeSiteSettings({ announcement: { text: null }, promise: { en: 'x' } })).toMatchObject({
      announcement: null,
      promise: null,
    });
  });
});

describe('the homepage block order', () => {
  it('is the page as it draws today when nobody ordered it', () => {
    expect(orderedSections(null)).toEqual(HOME_SECTIONS.map((section) => section.key));
    expect(orderedSections([])).toEqual(HOME_SECTIONS.map((section) => section.key));
  });

  it('follows the admin order, drops what he hid, and ignores what it does not know', () => {
    const order = orderedSections([
      { key: 'grid', order: 1, isVisible: true },
      { key: 'hero', order: 2, isVisible: false },
      { key: 'nonsense', order: 3, isVisible: true },
      { key: 'ticker', order: 0, isVisible: true },
    ]);

    expect(order.slice(0, 2)).toEqual(['ticker', 'grid']);
    expect(order).not.toContain('hero');
    expect(order).not.toContain('nonsense');
  });

  it('keeps a block the admin never mentioned, after the ones he ordered', () => {
    const order = orderedSections([{ key: 'grid', order: 1, isVisible: true }]);

    expect(order[0]).toBe('grid');
    expect(order).toContain('hero');
    expect(order).toContain('trust');
  });

  it('does not draw the same block twice', () => {
    const order = orderedSections([
      { key: 'grid', order: 1 },
      { key: 'grid', order: 2 },
    ]);

    expect(order.filter((key) => key === 'grid')).toHaveLength(1);
  });
});

describe('reading the settings', () => {
  it('shares one read and merges the admin copy over the defaults', async () => {
    request.mockResolvedValue({ settings: { nav: [{ label: { ar: 'واحد' }, href: '/one', isActive: true }] } });
    const { result } = renderHook(() => useSiteSettings(), { wrapper });

    await waitFor(() => expect(result.current.nav).toHaveLength(1));
    expect(request).toHaveBeenCalledWith('/api/v1/settings', { auth: false });
  });

  it('draws the site as it is today when the request fails', async () => {
    request.mockRejectedValue(new Error('down'));
    const { result } = renderHook(() => useSiteSettings(), { wrapper });

    expect(result.current).toBe(DEFAULT_SITE_SETTINGS);
  });
});

describe('the admin settings screen', () => {
  it('reads the stored row, and says so when it cannot', async () => {
    request.mockResolvedValueOnce({ settings: { nav: [] } });
    const { result } = renderHook(() => useAdminSiteSettings(), { wrapper });

    await waitFor(() => expect(result.current.settings).toEqual({ nav: [] }));
    expect(result.current.problem).toBeNull();

    request.mockRejectedValueOnce(new Error('nope'));
    await result.current.reload();
    await waitFor(() => expect(result.current.problem).toBeTruthy());
  });

  it('writes the blocks back and hands the saved row over', async () => {
    request.mockResolvedValueOnce({ settings: {} });
    const { result } = renderHook(() => useAdminSiteSettings(), { wrapper });
    await waitFor(() => expect(result.current.settings).toEqual({}));

    request.mockResolvedValueOnce({ settings: { promise: { ar: 'وعد' } } });
    const saved = await result.current.save({ promise: { ar: 'وعد' } });

    expect(request).toHaveBeenLastCalledWith('/api/v1/admin/settings', { method: 'PUT', body: { promise: { ar: 'وعد' } } });
    expect(saved).toEqual({ promise: { ar: 'وعد' } });
    await waitFor(() => expect(result.current.settings).toEqual({ promise: { ar: 'وعد' } }));
  });
});
