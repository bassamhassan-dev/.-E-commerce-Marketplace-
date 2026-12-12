import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { StatusTrail } from './StatusTrail';

const steps = (container) => [...container.querySelectorAll('ol > li')];
/* a step is "done" when its marker is the filled gold one */
const doneCount = (container) => steps(container).filter((li) => li.querySelector('span[aria-hidden="true"]').className.includes('bg-gold')).length;

describe('the order trail', () => {
  it('draws five steps and marks only the ones reached', () => {
    const { container } = render(<StatusTrail order={{ status: 'pending', timeline: [] }} />);

    expect(steps(container)).toHaveLength(5);
    expect(doneCount(container)).toBeLessThan(5);
  });

  it('moves further along as the order does', () => {
    const at = (status) => doneCount(render(<StatusTrail order={{ status, timeline: [] }} />).container);

    expect(at('delivered')).toBeGreaterThan(at('shipped'));
    expect(at('shipped')).toBeGreaterThan(at('pending'));
  });

  it('prints the time only for a step the timeline recorded', () => {
    const none = render(<StatusTrail order={{ status: 'shipped', timeline: [] }} />).container.textContent;
    const some = render(
      <StatusTrail order={{ status: 'shipped', timeline: [{ to: 'shipped', at: '2026-03-04T10:00:00Z' }] }} />,
    ).container.textContent;

    expect(some).not.toBe(none);
  });

  it.each(['cancelled', 'delivery_failed', 'returned'])('says so at the end of a %s order', (status) => {
    const { container } = render(<StatusTrail order={{ status, timeline: [] }} />);

    expect(container.querySelector('p')).toBeTruthy();
  });

  it('says nothing extra for an order still moving', () => {
    const { container } = render(<StatusTrail order={{ status: 'confirmed', timeline: [] }} />);

    expect(container.querySelector('p')).toBeNull();
  });
});
