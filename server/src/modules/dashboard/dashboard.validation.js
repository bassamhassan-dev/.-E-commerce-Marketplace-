import { z } from 'zod';

/**
 * The dashboard asks one question about time: how far back.
 *
 * Days rather than a date range, because nobody compares two arbitrary dates on
 * a home screen; they pick a window. A closed list keeps the answer predictable
 * and stops a caller asking for ten thousand days of trend.
 */
export const DASHBOARD_DAYS = Object.freeze([7, 14, 30, 90]);

export const dashboardQuerySchema = z.object({
  query: z.object({
    days: z.coerce
      .number()
      .int()
      .refine((value) => DASHBOARD_DAYS.includes(value), {
        message: `days must be one of ${DASHBOARD_DAYS.join(', ')}`,
      })
      .default(14),
  }),
});
