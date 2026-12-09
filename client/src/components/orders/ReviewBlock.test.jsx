import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../api/account', () => ({ createReview: vi.fn(), updateReview: vi.fn() }));
vi.mock('../../context/ToastContext', () => {
  const show = vi.fn();
  return { useToast: () => ({ show }), __show: show };
});

const api = await import('../../api/account');
const { __show } = await import('../../context/ToastContext');
const { ReviewBlock } = await import('./ReviewBlock');

beforeEach(() => vi.resetAllMocks());

const reviewable = { id: 'o1', reviewable: true, review: null };
const reviewed = {
  id: 'o1',
  reviewable: false,
  review: { id: 'r1', rating: 4, comment: 'جيد', status: 'published', createdAt: '2026-12-01T10:00:00Z' },
};

describe('the review block', () => {
  it('does not offer a form before the parcel is delivered', () => {
    render(<ReviewBlock order={{ id: 'o1', reviewable: false, review: null }} onSaved={() => {}} />);

    expect(screen.queryByRole('radiogroup')).toBeNull();
    expect(screen.queryByRole('button', { name: /ابعت|send/i })).toBeNull();
  });

  it('sends one rating for the order, defaulting to five stars, with the comment trimmed', async () => {
    const user = userEvent.setup();
    const onSaved = vi.fn();
    api.createReview.mockResolvedValue({});
    render(<ReviewBlock order={reviewable} onSaved={onSaved} />);

    await user.type(screen.getByRole('textbox'), '  ممتاز  ');
    await user.click(screen.getAllByRole('button').at(-1));

    await waitFor(() => expect(api.createReview).toHaveBeenCalledTimes(1));
    expect(api.createReview).toHaveBeenCalledWith({ orderId: 'o1', rating: 5, comment: 'ممتاز' });
    expect(onSaved).toHaveBeenCalled();
    expect(__show).toHaveBeenCalled();
  });

  it('sends the star the buyer picked, and leaves the comment out when it is empty', async () => {
    const user = userEvent.setup();
    api.createReview.mockResolvedValue({});
    render(<ReviewBlock order={reviewable} onSaved={() => {}} />);

    const stars = screen.getAllByRole('radio');
    expect(stars).toHaveLength(5);
    await user.click(stars[1]);
    await user.click(screen.getAllByRole('button').at(-1));

    await waitFor(() => expect(api.createReview).toHaveBeenCalled());
    expect(api.createReview).toHaveBeenCalledWith({ orderId: 'o1', rating: 2, comment: undefined });
  });

  it('shows the server\'s refusal and keeps the form, and does not call onSaved', async () => {
    const user = userEvent.setup();
    const onSaved = vi.fn();
    api.createReview.mockRejectedValue(new Error('You already reviewed this order'));
    render(<ReviewBlock order={reviewable} onSaved={onSaved} />);

    await user.click(screen.getAllByRole('button').at(-1));

    expect((await screen.findByRole('alert')).textContent).toContain('You already reviewed this order');
    expect(onSaved).not.toHaveBeenCalled();
    expect(screen.getAllByRole('radio')).toHaveLength(5);
  });

  it('shows an existing review read-only, then edits it in place with an update, not a second review', async () => {
    const user = userEvent.setup();
    api.updateReview.mockResolvedValue({});
    render(<ReviewBlock order={reviewed} onSaved={() => {}} />);

    expect(screen.getByText('جيد')).toBeTruthy();
    expect(screen.queryByRole('radiogroup')).toBeNull();

    await user.click(screen.getAllByRole('button')[0]);
    await user.click(screen.getAllByRole('radio')[4]);
    await user.click(screen.getAllByRole('button').at(-1));

    await waitFor(() => expect(api.updateReview).toHaveBeenCalledWith('r1', { rating: 5, comment: 'جيد' }));
    expect(api.createReview).not.toHaveBeenCalled();
  });

  it('says a hidden review is hidden', () => {
    const hidden = { ...reviewed, review: { ...reviewed.review, status: 'hidden' } };

    const { container } = render(<ReviewBlock order={hidden} onSaved={() => {}} />);

    expect(container.textContent.length).toBeGreaterThan(reviewed.review.comment.length);
    expect(container.querySelectorAll('p').length).toBe(2);
  });

  it('caps the comment at a thousand characters', async () => {
    const user = userEvent.setup();
    render(<ReviewBlock order={reviewable} onSaved={() => {}} />);

    await user.click(screen.getByRole('textbox'));
    await user.paste('a'.repeat(1200));

    expect(screen.getByRole('textbox').value).toHaveLength(1000);
  });
});
