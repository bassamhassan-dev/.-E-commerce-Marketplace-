import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Toast } from './toast';

describe('the toast line', () => {
  it('says the message it was given', () => {
    render(<Toast message="أُضيف إلى العربة" />);

    expect(screen.getByRole('status').textContent).toContain('أُضيف إلى العربة');
  });

  it('draws nothing when there is nothing to say', () => {
    const { container } = render(<Toast message="" />);

    expect(container.firstChild).toBeNull();
  });
});
