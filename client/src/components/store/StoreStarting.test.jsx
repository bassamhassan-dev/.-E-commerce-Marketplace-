import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { copyFor } from '../../lib/copy';
import { StoreStarting } from './StoreStarting';

/**
 * What a visitor reads while the shop is booting. It says so in the language
 * being read, offers one way on, and never shows an empty catalogue.
 */
describe('the shop saying it is not open yet', () => {
  it('says it in Arabic, and takes the visitor on when they ask', async () => {
    const onRetry = vi.fn();
    render(<StoreStarting onRetry={onRetry} />);

    expect(screen.getByRole('heading', { name: copyFor('ar', 'app.startingTitle') })).toBeTruthy();
    expect(screen.getByText(copyFor('ar', 'app.startingAuto'))).toBeTruthy();

    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: copyFor('ar', 'app.startingRetry') }));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
