import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

/**
 * The panel's job when the provider is not there: say so and hand the shopper
 * back to the text search. That path is the one that runs today, so it is the
 * one worth pinning down.
 */
vi.mock('../../api/visualSearch', () => ({
  PHOTO_MAX_BYTES: 12 * 1024 * 1024,
  previewOf: async () => 'data:image/jpeg;base64,AAAA',
  searchByImage: vi.fn(async () => {
    throw Object.assign(new Error('unavailable'), { code: 'AI_UNAVAILABLE' });
  }),
}));

const { PhotoSearchPanel } = await import('./PhotoSearchPanel');

describe('the photo search panel', () => {
  it('says the photo search is down and offers the text search instead', async () => {
    const user = userEvent.setup();
    const onTextFallback = vi.fn();

    render(
      <PhotoSearchPanel open onOpenChange={() => {}} onTextFallback={onTextFallback} />,
    );

    await user.upload(
      screen.getByLabelText('اختر صورة'),
      new File(['pixels'], 'photo.jpg', { type: 'image/jpeg' }),
    );

    const fallback = await screen.findByRole('button', { name: /ابحث بالكلمة/ });
    expect(screen.getByText('البحث بالصورة مش متاح دلوقتي')).toBeInTheDocument();

    await user.click(fallback);
    expect(onTextFallback).toHaveBeenCalledTimes(1);
  });

  it('asks for a photo first, and says the search needs an account', () => {
    render(<PhotoSearchPanel open onOpenChange={() => {}} onTextFallback={() => {}} />);

    expect(screen.getByText(/البحث بالصورة بيحتاج تكون داخل حسابك/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'اختر صورة' })).toBeInTheDocument();
  });
});
