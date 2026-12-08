import { z } from 'zod';

/**
 * The photo arrives as base64 rather than a link: the browser downscales it
 * before sending, so the bytes are small and the provider never fetches
 * anything from an address we do not control.
 */
export const searchByImageSchema = z.object({
  body: z.object({
    image: z
      .string()
      .min(64)
      .max(4_000_000)
      .regex(/^[A-Za-z0-9+/=\r\n]+$/, 'Send the image as base64'),
    mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']).default('image/jpeg'),
    limit: z.coerce.number().int().min(1).max(24).default(12),
  }),
});
