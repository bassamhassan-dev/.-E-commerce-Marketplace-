import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

/**
 * The hero is the page's largest paint, so its photograph is the one image that
 * must not be a CSS background: a background is discovered late, cannot carry a
 * `srcset`, and cannot tell the browser to fetch it first. These assertions are
 * the three things that make the difference measurable - an `<img>`, a set of
 * candidates the phone and the desktop each choose from, and the first slide
 * eager and high priority while the two behind it wait.
 */
vi.mock('../../lib/api', () => ({
  request: vi.fn(() => Promise.resolve({ data: { settings: {} } })),
}));

const { HeroSlider } = await import('./HeroSlider');

const wrapper = ({ children }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    {children}
  </QueryClientProvider>
);

const slidePhotos = (container) => [...container.querySelectorAll('img.slide-bg')];

describe('the hero photograph', () => {
  it('is an image element, not a background on a div', () => {
    const { container } = render(<HeroSlider />, { wrapper });

    expect(slidePhotos(container)).toHaveLength(3);
    expect(container.querySelectorAll('div.slide-bg')).toHaveLength(0);
  });

  it('offers the browser a size for every screen, capped at the photo itself', () => {
    const { container } = render(<HeroSlider />, { wrapper });
    const [first] = slidePhotos(container);

    expect(first.getAttribute('srcset')).toContain('480w');
    expect(first.getAttribute('srcset')).toContain('1200w');
    expect(first.getAttribute('sizes')).toBe('100vw');
    expect(first.getAttribute('src')).toContain('c_limit,w_1200');
  });

  it('loads the first slide first and lets the other two wait', () => {
    const { container } = render(<HeroSlider />, { wrapper });
    const [first, ...rest] = slidePhotos(container);

    expect(first.getAttribute('loading')).toBe('eager');
    expect(first.getAttribute('fetchpriority')).toBe('high');
    expect(first.getAttribute('decoding')).toBe('async');

    for (const photo of rest) {
      expect(photo.getAttribute('loading')).toBe('lazy');
      expect(photo.getAttribute('fetchpriority')).toBe('auto');
    }
  });

  it('gives the photo a box before it arrives, so nothing jumps', () => {
    const { container } = render(<HeroSlider />, { wrapper });
    const [first] = slidePhotos(container);

    expect(first.getAttribute('width')).toBe('1200');
    expect(first.getAttribute('height')).toBe('800');
    expect(first.getAttribute('alt')).toBe('');
  });
});
