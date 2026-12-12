import { describe, expect, it } from 'vitest';

import { imageUrl } from './image';
import {
  ENDED,
  LIVE,
  OFF,
  SCHEDULED,
  fromLocalInput,
  stateBadge,
  stateOf,
  toLocalInput,
  windowLabel,
} from './adminStatus';

const NOW = Date.parse('2026-12-09T12:00:00Z');
const hours = (n) => new Date(NOW + n * 3_600_000).toISOString();

describe('the state of a card or shelf', () => {
  it('is off when switched off, whatever the dates say', () => {
    expect(stateOf({ isActive: false, startsAt: hours(-1), endsAt: hours(1) }, NOW)).toBe(OFF);
  });

  it('is scheduled before its start, ended after its end, live in between or with no edges', () => {
    expect(stateOf({ isActive: true, startsAt: hours(2) }, NOW)).toBe(SCHEDULED);
    expect(stateOf({ isActive: true, endsAt: hours(-2) }, NOW)).toBe(ENDED);
    expect(stateOf({ isActive: true, endsAt: NOW ? new Date(NOW).toISOString() : null }, NOW)).toBe(ENDED);
    expect(stateOf({ isActive: true, startsAt: hours(-2), endsAt: hours(2) }, NOW)).toBe(LIVE);
    expect(stateOf({ isActive: true }, NOW)).toBe(LIVE);
  });

  it('gives each state its own badge', () => {
    expect(stateBadge({ isActive: true }, NOW).label).toBe('bo.ad.st.live');
    expect(stateBadge({ isActive: false }, NOW).label).toBe('bo.ad.st.off');
  });

  it('writes the window the way a person reads it', () => {
    expect(windowLabel({})).toBeTruthy();
    const both = windowLabel({ startsAt: hours(-24), endsAt: hours(24) }, (k) => k, 'en');
    expect(both).toContain('←');
    expect(windowLabel({ startsAt: hours(1) }, (k, v) => `${k}:${v.date}`, 'en')).toMatch(/^bo\.ad\.st\.from:/);
    expect(windowLabel({ endsAt: hours(1) }, (k, v) => `${k}:${v.date}`, 'en')).toMatch(/^bo\.ad\.st\.until:/);
    expect(windowLabel({}, (k) => k)).toBe('bo.ad.st.always');
  });

  it('round-trips a datetime-local value, and treats empty as no edge', () => {
    const iso = '2026-12-09T12:30:00.000Z';
    expect(fromLocalInput(toLocalInput(iso))).toBe(iso);
    expect(toLocalInput('')).toBe('');
    expect(fromLocalInput('')).toBeNull();
    expect(fromLocalInput('garbage')).toBeNull();
  });
});

describe('image urls', () => {
  const url = 'https://res.cloudinary.com/demo/image/upload/v1/sample.jpg';

  it('asks Cloudinary for the size the slot renders at', () => {
    expect(imageUrl(url, 'thumb')).toBe('https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,c_limit,w_96/v1/sample.jpg');
    expect(imageUrl(url)).toContain('w_640');
    expect(imageUrl(url, 'unknown-slot')).toContain('w_640');
  });

  it('leaves any other address alone', () => {
    expect(imageUrl('/img/hero-home.jpg')).toBe('/img/hero-home.jpg');
    expect(imageUrl('https://example.com/a.jpg')).toBe('https://example.com/a.jpg');
    expect(imageUrl(null)).toBeNull();
    expect(imageUrl(undefined)).toBeUndefined();
  });
});
