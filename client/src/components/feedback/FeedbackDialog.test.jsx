import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../api/feedback', () => ({ sendFeedback: vi.fn() }));
vi.mock('../../context/AuthContext', () => ({ useAuth: vi.fn() }));
vi.mock('../../lib/router', () => ({ currentPath: () => '/orders/o1' }));

const { sendFeedback } = await import('../../api/feedback');
const { useAuth } = await import('../../context/AuthContext');
const { ApiError } = await import('../../lib/api');
const { copyFor } = await import('../../lib/copy');
const { FeedbackDialog } = await import('./FeedbackDialog');

const ar = (key) => copyFor('ar', key);
const MESSAGE = 'الصفحة بتتأخر جدا في التحميل';
const onOpenChange = vi.fn();

beforeEach(() => {
  vi.resetAllMocks();
  useAuth.mockReturnValue({ user: null });
});

const mount = () => render(<FeedbackDialog open onOpenChange={onOpenChange} />);
const sendButton = () => screen.getByRole('button', { name: ar('feedback.send') });

describe('site feedback', () => {
  it('names the four kinds in words, not by their copy keys', () => {
    mount();

    for (const kind of ['suggestion', 'complaint', 'bug', 'other']) {
      expect(screen.getByRole('button', { name: ar(`feedback.type.${kind}`) })).toBeTruthy();
    }
    expect(screen.queryByText(/^feedback\./)).toBeNull();
  });

  it('cannot be sent until the message is long enough', async () => {
    const user = userEvent.setup();
    mount();

    expect(sendButton().disabled).toBe(true);
    await user.type(screen.getByLabelText(ar('feedback.messageLabel')), 'قصير');
    expect(sendButton().disabled).toBe(true);
    await user.type(screen.getByLabelText(ar('feedback.messageLabel')), ' ورسالة أطول شوية');
    expect(sendButton().disabled).toBe(false);
  });

  it('asks a visitor for an address and sends the type, the message, the address and the page', async () => {
    const user = userEvent.setup();
    sendFeedback.mockResolvedValue({});
    mount();

    await user.click(screen.getByRole('button', { name: ar('feedback.type.bug') }));
    await user.type(screen.getByLabelText(ar('feedback.messageLabel')), `  ${MESSAGE}  `);
    await user.type(screen.getByLabelText(ar('feedback.emailLabel')), ' me@x.co ');
    await user.click(sendButton());

    expect(sendFeedback).toHaveBeenCalledWith({ type: 'bug', message: MESSAGE, email: 'me@x.co', page: '/orders/o1' });
    expect(await screen.findByText(ar('feedback.thanksTitle'))).toBeTruthy();
  });

  it('does not ask a signed-in buyer for an address, and sends none', async () => {
    const user = userEvent.setup();
    useAuth.mockReturnValue({ user: { id: 'u1' } });
    sendFeedback.mockResolvedValue({});
    mount();

    expect(screen.queryByLabelText(ar('feedback.emailLabel'))).toBeNull();
    await user.type(screen.getByLabelText(ar('feedback.messageLabel')), MESSAGE);
    await user.click(sendButton());

    expect(sendFeedback).toHaveBeenCalledWith({ type: 'suggestion', message: MESSAGE, email: undefined, page: '/orders/o1' });
  });

  it('shows the server\'s first validation message and keeps what was typed', async () => {
    const user = userEvent.setup();
    useAuth.mockReturnValue({ user: { id: 'u1' } });
    sendFeedback.mockRejectedValue(
      new ApiError('bad', { status: 422, code: 'VALIDATION_ERROR', details: [{ message: 'too vague' }] }),
    );
    mount();

    await user.type(screen.getByLabelText(ar('feedback.messageLabel')), MESSAGE);
    await user.click(sendButton());

    expect((await screen.findByRole('alert')).textContent).toBe('too vague');
    expect(screen.getByLabelText(ar('feedback.messageLabel')).value).toBe(MESSAGE);
  });

  it('says it could not be sent when the network fails, and lets the sender try again', async () => {
    const user = userEvent.setup();
    useAuth.mockReturnValue({ user: { id: 'u1' } });
    sendFeedback.mockRejectedValueOnce(new Error(''));
    sendFeedback.mockResolvedValueOnce({});
    mount();

    await user.type(screen.getByLabelText(ar('feedback.messageLabel')), MESSAGE);
    await user.click(sendButton());
    expect((await screen.findByRole('alert')).textContent).toBe(ar('feedback.err.send'));

    await user.click(sendButton());
    expect(await screen.findByText(ar('feedback.thanksTitle'))).toBeTruthy();
  });
});
