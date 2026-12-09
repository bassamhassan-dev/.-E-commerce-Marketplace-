import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../lib/site-settings', () => ({ useSiteSettings: vi.fn() }));
vi.mock('./feedback/FeedbackDialog', () => ({
  FeedbackDialog: ({ open }) => <div>feedback:{open ? 'open' : 'shut'}</div>,
}));

const { copyFor } = await import('../lib/copy');
const { toDigits } = await import('../lib/format');
const { useSiteSettings } = await import('../lib/site-settings');
const { Reveal } = await import('./Reveal');
const { BrandMoment } = await import('./home/BrandMoment');
const { CategoryCards } = await import('./home/CategoryCards');
const { Footer } = await import('./layout/Footer');
const { TickerStrip } = await import('./layout/TickerStrip');
const {
  BrandSpinner,
  ChipsSkeleton,
  ProductCardSkeleton,
  ProductGridSkeleton,
  ProductPageSkeleton,
  Skeleton,
} = await import('./ui/skeleton');

const ar = (key, vars) => copyFor('ar', key, vars);

function stubObserver(trigger) {
  const observed = [];
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback) {
        this.callback = callback;
      }
      observe(node) {
        observed.push(node);
        if (trigger) this.callback([{ isIntersecting: true }]);
      }
      disconnect() {}
    },
  );
  return observed;
}

beforeEach(() => {
  vi.resetAllMocks();
  useSiteSettings.mockReturnValue({
    footer: {
      about: { ar: 'عن دكان' },
      columns: [
        { title: { ar: 'تسوّق' }, links: [{ label: { ar: 'الأزياء' } }, { label: { ar: 'إلكترونيات' } }] },
      ],
      payMethods: [{ ar: 'فوري' }, 'Visa'],
    },
  });
});

afterEach(() => vi.unstubAllGlobals());

describe('the scroll reveal', () => {
  it('shows at once when the browser cannot watch the scroll', () => {
    delete window.IntersectionObserver;
    render(<Reveal>المحتوى</Reveal>);

    expect(screen.getByText('المحتوى').className).toContain('is-in');
  });

  it('waits for the section to come into view, then stays shown', () => {
    stubObserver(true);
    render(<Reveal as="section" delay={2}>المحتوى</Reveal>);

    const section = screen.getByText('المحتوى');
    expect(section.tagName).toBe('SECTION');
    expect(section.className).toContain('is-in');
    expect(section.getAttribute('style')).toContain('--i');
  });

  it('starts hidden while it is still below the fold', () => {
    stubObserver(false);
    render(<Reveal>المحتوى</Reveal>);

    expect(screen.getByText('المحتوى').className).not.toContain('is-in');
  });

  it('shows immediately for a reader who asked for less motion', () => {
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    stubObserver(false);
    render(<Reveal>المحتوى</Reveal>);

    expect(screen.getByText('المحتوى').className).toContain('is-in');
  });
});

describe('the loading shapes', () => {
  it('never shows a number it does not have', () => {
    const { container } = render(<ProductCardSkeleton />);

    expect(container.textContent).toBe('');
    expect(container.querySelectorAll('.animate-pulse').length).toBeGreaterThan(3);
  });

  it('draws the grid at the size the grid uses', () => {
    const { container } = render(<ProductGridSkeleton count={4} />);

    expect(container.querySelectorAll('li')).toHaveLength(4);
  });

  it('draws the chip row and the product page', () => {
    const chips = render(<ChipsSkeleton count={3} />);
    expect(chips.container.querySelectorAll('.animate-pulse')).toHaveLength(3);
    chips.unmount();

    const page = render(<ProductPageSkeleton />);
    expect(page.container.querySelectorAll('.animate-pulse').length).toBeGreaterThan(5);
  });

  it('draws one plain block when asked for one', () => {
    const { container } = render(<Skeleton className="h-4 w-4" rounded="rounded-pill" />);
    const block = container.firstChild;

    expect(block.getAttribute('aria-hidden')).toBe('true');
    expect(block.className).toContain('rounded-pill');
    expect(block.className).toContain('h-4');
  });

  it('says the page is loading, with its own words or the app copy', () => {
    const { rerender } = render(<BrandSpinner />);
    expect(screen.getByRole('status').textContent).toContain(ar('shell.pageLoading'));

    rerender(<BrandSpinner label="بنجهز الصفحة" />);
    expect(screen.getByRole('status').textContent).toContain('بنجهز الصفحة');
  });
});

describe('the sign under the header', () => {
  it('says how much there is, and names the newest products', () => {
    render(
      <TickerStrip
        counts={{ products: 128, stores: 9 }}
        products={[
          { id: 'p1', name: { ar: 'حذاء' } },
          { id: 'p2', name: { ar: 'حقيبة' } },
          { id: 'p3', name: { ar: '' } },
        ]}
      />,
    );

    expect(screen.getByLabelText(ar('ticker.label'))).toBeTruthy();
    expect(screen.getAllByText(ar('ticker.products', { count: toDigits(128) })).length).toBe(2);
    expect(screen.getAllByText(ar('ticker.stores', { count: toDigits(9) })).length).toBe(2);
    expect(screen.getAllByText('حذاء').length).toBe(2);
  });

  it('keeps its line of the page even when it has nothing to say', () => {
    const { container } = render(<TickerStrip />);

    expect(container.firstChild.className).toContain('h-[34px]');
    expect(container.querySelector('.ticker-track').className).toContain('invisible');
  });

  it('shows no more than eight products', () => {
    const products = Array.from({ length: 12 }, (_, index) => ({
      id: 'p' + index,
      name: { ar: 'منتج ' + index },
    }));
    render(<TickerStrip products={products} />);

    expect(screen.getAllByText(/منتج/).length).toBe(16);
  });
});

describe('the footer', () => {
  it('goes back to the top of the page', async () => {
    const user = userEvent.setup();
    const scrollTo = vi.fn();
    vi.stubGlobal('scrollTo', scrollTo);
    render(<Footer />);

    await user.click(screen.getByRole('button', { name: ar('footer.backToTop') }));

    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
  });

  it('jumps instead of gliding for a reader who asked for less motion', async () => {
    const user = userEvent.setup();
    const scrollTo = vi.fn();
    vi.stubGlobal('scrollTo', scrollTo);
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    render(<Footer />);

    await user.click(screen.getByRole('button', { name: ar('footer.backToTop') }));

    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'auto' });
  });

  it('shows the columns, the pay methods and the rights line', () => {
    render(<Footer />);

    expect(screen.getByRole('navigation', { name: 'تسوّق' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'الأزياء' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'إلكترونيات' })).toBeTruthy();
    expect(screen.getByText('عن دكان')).toBeTruthy();
    expect(screen.getByText('فوري')).toBeTruthy();
    expect(screen.getByText('Visa')).toBeTruthy();
    expect(screen.getByText(new RegExp(String(new Date().getFullYear())))).toBeTruthy();
  });

  it('opens the site feedback from the footer, and leaves it shut until then', async () => {
    const user = userEvent.setup();
    render(<Footer />);

    expect(screen.getByText('feedback:shut')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: ar('footer.feedback') }));

    expect(screen.getByText('feedback:open')).toBeTruthy();
  });

  it('falls back to the app copy when the site has no about line', () => {
    useSiteSettings.mockReturnValue({
      footer: { about: null, columns: [], payMethods: [] },
    });
    render(<Footer />);

    expect(screen.getByText(ar('footer.about'))).toBeTruthy();
  });
});

describe('the category cards', () => {
  it('sends the shopper to the section they tapped', async () => {
    const user = userEvent.setup();
    const onPick = vi.fn();
    render(<CategoryCards onPick={onPick} />);

    await user.click(screen.getByRole('img', { name: 'سماعات' }));

    expect(onPick).toHaveBeenCalledWith('electronics');
  });

  it('picks the gaming shelf from the arcade card, and the fashion shelf from its own', async () => {
    const user = userEvent.setup();
    const onPick = vi.fn();
    render(<CategoryCards onPick={onPick} />);

    await user.click(screen.getByRole('img', { name: 'أذرع تحكم' }));
    expect(onPick).toHaveBeenLastCalledWith('gaming');

    await user.click(screen.getByRole('link', { name: /تصفح كل الأزياء/ }));
    expect(onPick).toHaveBeenLastCalledWith('fashion');
  });
});

describe('the brand moment', () => {
  it('shows the line the admin wrote, word by word, once it is on screen', () => {
    stubObserver(true);
    render(<BrandMoment line={{ ar: 'كل حاجة محتاجها في مكان واحد' }} />);

    expect(screen.getByLabelText(ar('app.brandMoment'))).toBeTruthy();
    for (const word of ['كل', 'حاجة', 'محتاجها', 'في', 'مكان', 'واحد']) {
      expect(screen.getByText(word)).toBeTruthy();
    }
  });

  it('uses the app line when the record has none', () => {
    stubObserver(true);
    render(<BrandMoment line={null} />);

    const words = ar('app.portalLine').split(/\s+/).filter(Boolean);
    expect(screen.getByText(words[0])).toBeTruthy();
  });

  it('shows the line at once for a reader who asked for less motion', () => {
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    stubObserver(false);
    render(<BrandMoment line={{ ar: 'أهلا بيك' }} />);

    expect(screen.getByText('أهلا').getAttribute('style')).toContain('opacity: 1');
  });

  it('keeps the line hidden until the section is in view', () => {
    stubObserver(false);
    render(<BrandMoment line={{ ar: 'أهلا بيك' }} />);

    expect(screen.getByText('أهلا').getAttribute('style')).toContain('opacity: 0');
  });
});
