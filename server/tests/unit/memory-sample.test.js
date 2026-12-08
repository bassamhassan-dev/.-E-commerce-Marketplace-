import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  MEMORY_SAMPLE_PREFIX,
  startMemorySampler,
} from '../../src/infrastructure/observability/memory-sample.js';

function fakeLogger() {
  const lines = [];
  return {
    lines,
    info: (fields, message) => lines.push({ fields, message }),
  };
}

function fakeIo({ sockets = 3, rooms = 2 } = {}) {
  return {
    of: () => ({
      sockets: new Map(Array.from({ length: sockets }, (_, i) => [`s${i}`, {}])),
      adapter: {
        rooms: new Map(Array.from({ length: rooms }, (_, i) => [`r${i}`, {}])),
      },
    }),
  };
}

const usage = {
  rss: 200 * 1048576,
  heapUsed: 50.5 * 1048576,
  heapTotal: 80 * 1048576,
  external: 1,
  arrayBuffers: 1,
};

describe('memory sampler', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('logs one line per interval with the numbers and counts', () => {
    const logger = fakeLogger();
    const stop = startMemorySampler({
      logger,
      io: fakeIo(),
      rateLimitEntries: () => 12,
      memoryUsage: () => usage,
    });

    expect(logger.lines).toHaveLength(0);

    vi.advanceTimersByTime(30000);

    expect(logger.lines).toHaveLength(1);
    expect(logger.lines[0].message).toBe(MEMORY_SAMPLE_PREFIX);
    expect(logger.lines[0].fields).toEqual({
      mem: { rssMB: 200, heapUsedMB: 51, heapTotalMB: 80 },
      sockets: 3,
      rooms: 2,
      rateLimitEntries: 12,
    });

    vi.advanceTimersByTime(30000);

    expect(logger.lines).toHaveLength(2);

    stop();
  });

  it('stops logging once stopped', () => {
    const logger = fakeLogger();
    const stop = startMemorySampler({
      logger,
      io: fakeIo(),
      memoryUsage: () => usage,
    });

    stop();
    vi.advanceTimersByTime(120000);

    expect(logger.lines).toHaveLength(0);
  });

  it('swallows anything a sample throws and keeps sampling', () => {
    const logger = fakeLogger();
    let calls = 0;

    const stop = startMemorySampler({
      logger,
      io: fakeIo(),
      memoryUsage: () => {
        calls += 1;
        if (calls === 1) throw new Error('reading memory failed');
        return usage;
      },
    });

    expect(() => vi.advanceTimersByTime(30000)).not.toThrow();
    expect(logger.lines).toHaveLength(0);

    vi.advanceTimersByTime(30000);

    expect(logger.lines).toHaveLength(1);

    stop();
  });

  it('logs only the three numbers when there is no socket server and no store', () => {
    const logger = fakeLogger();
    const stop = startMemorySampler({ logger, memoryUsage: () => usage });

    vi.advanceTimersByTime(30000);

    expect(logger.lines[0].fields).toEqual({
      mem: { rssMB: 200, heapUsedMB: 51, heapTotalMB: 80 },
    });

    stop();
  });

  it('takes a prefix and adds a counter the caller supplies', () => {
    const logger = fakeLogger();
    const stop = startMemorySampler({
      logger,
      prefix: 'proxy memory sample',
      counters: { tunnels: () => 4 },
      memoryUsage: () => usage,
    });

    vi.advanceTimersByTime(30000);

    expect(logger.lines[0].message).toBe('proxy memory sample');
    expect(logger.lines[0].fields).toEqual({
      mem: { rssMB: 200, heapUsedMB: 51, heapTotalMB: 80 },
      tunnels: 4,
    });

    stop();
  });
});
