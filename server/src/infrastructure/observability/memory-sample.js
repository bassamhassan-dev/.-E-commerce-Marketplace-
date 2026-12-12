/**
 * The memory line.
 *
 * Written for the out-of-memory crash loop of 9 December, when the only trace of
 * the failure was Render's word for it. The sampler logs three numbers and, when
 * it is given them, the socket, room and rate-limit counts on a fixed interval,
 * so the next crash is a curve in the log instead of a guess: rss, heapUsed and
 * heapTotal say whether memory climbs steadily or spikes, the socket and room
 * counts say whether the chat is holding anything, and the rate-limit store size
 * says whether the one Map that is not per-request state is the thing growing.
 *
 * Two processes run on the host and both call this: the API under the
 * "memory sample" prefix, and the proxy that owns the public port under
 * "proxy memory sample". The proxy passes no io and no store, so its line is the
 * three numbers and its own tunnel count.
 *
 * `counters` is how a caller adds a number of its own: a name and a function
 * that reads it, merged into the sample.
 *
 * It is a courtesy, not a feature: it runs on a demo build, so it never throws
 * into the process it watches and it does not keep that process alive.
 */
const PREFIX = 'memory sample';

function countsOf(io) {
  const namespace = io.of('/');

  return {
    sockets: namespace.sockets.size,
    rooms: namespace.adapter.rooms.size,
  };
}

/**
 * Start sampling. Returns the function that stops it, which shutdown calls.
 *
 * `rateLimitEntries` is passed as a function so a store that cannot be read
 * costs a null in the log rather than an exception here.
 */
export function startMemorySampler({
  logger,
  io,
  rateLimitEntries,
  counters = {},
  intervalMs = 30000,
  prefix = PREFIX,
  memoryUsage = process.memoryUsage,
}) {
  const timer = setInterval(() => {
    try {
      const usage = memoryUsage();
      const sample = {
        mem: {
          rssMB: Math.round(usage.rss / 1048576),
          heapUsedMB: Math.round(usage.heapUsed / 1048576),
          heapTotalMB: Math.round(usage.heapTotal / 1048576),
        },
      };

      if (io) Object.assign(sample, countsOf(io));
      if (rateLimitEntries) sample.rateLimitEntries = rateLimitEntries();
      for (const [name, read] of Object.entries(counters)) sample[name] = read();

      logger.info(sample, prefix);
    } catch {
      /* A sampler that breaks the process it is watching is worse than none. */
    }
  }, intervalMs);

  // A timer that holds the event loop open would stop a shutdown from finishing.
  timer.unref?.();

  return () => clearInterval(timer);
}

export { PREFIX as MEMORY_SAMPLE_PREFIX };
