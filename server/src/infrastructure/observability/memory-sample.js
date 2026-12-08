/**
 * The memory line.
 *
 * Written for the out-of-memory crash loop of 9 December, when the only trace of
 * the failure was Render's word for it. The sampler logs three numbers and two
 * counts on a fixed interval, so the next crash is a curve in the log instead of
 * a guess: rss, heapUsed and heapTotal say whether memory climbs steadily or
 * spikes, the socket and room counts say whether the chat is holding anything,
 * and the rate-limit store size says whether the one Map that is not per-request
 * state is the thing growing.
 *
 * It is a courtesy, not a feature: it runs on a demo build, so it never throws
 * into the server and it does not keep the process alive.
 */
const PREFIX = 'memory sample';

function countsOf(io) {
  if (!io) return { sockets: null, rooms: null };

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
  intervalMs = 30000,
  memoryUsage = process.memoryUsage,
}) {
  const timer = setInterval(() => {
    try {
      const usage = memoryUsage();
      const { sockets, rooms } = countsOf(io);

      logger.info(
        {
          mem: {
            rssMB: Math.round(usage.rss / 1048576),
            heapUsedMB: Math.round(usage.heapUsed / 1048576),
            heapTotalMB: Math.round(usage.heapTotal / 1048576),
          },
          sockets,
          rooms,
          rateLimitEntries: rateLimitEntries ? rateLimitEntries() : null,
        },
        PREFIX,
      );
    } catch {
      /* A sampler that breaks the process it is watching is worse than none. */
    }
  }, intervalMs);

  // A timer that holds the event loop open would stop a shutdown from finishing.
  timer.unref?.();

  return () => clearInterval(timer);
}

export { PREFIX as MEMORY_SAMPLE_PREFIX };
