import { z } from 'zod';

import { MAX_MESSAGE_BODY } from './chat.message.model.js';

const objectId = z.string().regex(/^[a-f0-9]{24}$/i, 'Invalid id');
const slug = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .regex(/^[a-z0-9-]+$/, 'A store address is lowercase letters, digits and dashes');

/**
 * A conversation is started from one thing: a store's address (the product
 * page, which knows the shop but not the seller's account) or an account id.
 * Sending both is ambiguous, so it is refused rather than guessed.
 */
export const startConversationSchema = z.object({
  body: z
    .object({
      storeSlug: slug.optional(),
      userId: objectId.optional(),
    })
    .refine((value) => Boolean(value.storeSlug) !== Boolean(value.userId), {
      message: 'Send either a store address or an account id, not both',
    }),
});

export const conversationParamsSchema = z.object({ params: z.object({ id: objectId }) });

export const messageParamsSchema = z.object({
  params: z.object({ id: objectId, messageId: objectId }),
});

export const listConversationsSchema = z.object({
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(30),
  }),
});

export const listMessagesSchema = z.object({
  params: z.object({ id: objectId }),
  query: z
    .object({
      after: objectId.optional(),
      before: objectId.optional(),
      limit: z.coerce.number().int().min(1).max(50).default(30),
    })
    .refine((value) => !(value.after && value.before), {
      message: 'Ask for messages after a point or before one, not both',
    }),
});

/** The image the browser uploaded straight to Cloudinary, as the store reports it. */
const imageSchema = z.object({
  publicId: z.string().trim().min(1).max(200),
  // The same rule the product images learned: a photo is a URL over https, and
  // nothing else is stored as one.
  url: z
    .string()
    .trim()
    .max(500)
    .refine((value) => value.startsWith('https://'), 'An image link must start with https://'),
  width: z.coerce.number().int().min(1).max(20000).optional(),
  height: z.coerce.number().int().min(1).max(20000).optional(),
});

export const sendMessageSchema = z.object({
  params: z.object({ id: objectId }),
  body: z
    .object({
      // With a photo this is the caption under it, which is why the two are
      // allowed together: one send is one bubble. What is refused is a send
      // that carries neither.
      body: z.string().trim().min(1).max(MAX_MESSAGE_BODY).optional(),
      image: imageSchema.optional(),
    })
    .refine((value) => Boolean(value.body) || Boolean(value.image), {
      message: 'Send a message or one image',
    }),
});
