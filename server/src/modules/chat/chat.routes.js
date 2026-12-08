import { Router } from 'express';

import { validate } from '../../shared/middleware/validate.js';
import { requireAuth } from '../auth/auth.middleware.js';
import { createChatController } from './chat.controller.js';
import {
  conversationParamsSchema,
  listConversationsSchema,
  listMessagesSchema,
  messageParamsSchema,
  sendMessageSchema,
  startConversationSchema,
} from './chat.validation.js';

/**
 * The buyer-seller chat. Every route is signed-in and every route is scoped to
 * the caller's own conversations: there is no id in a URL that reaches a thread
 * the caller is not part of.
 */
export function createChatRouter({ service, rateLimiters, events = null }) {
  const router = Router();
  const controller = createChatController(service, events);

  router.use(requireAuth);

  router.get('/unread-count', controller.unreadCount);
  router.get('/conversations', validate(listConversationsSchema), controller.list);
  router.post('/conversations', validate(startConversationSchema), controller.start);
  router.get('/conversations/:id', validate(conversationParamsSchema), controller.get);
  router.get('/conversations/:id/messages', validate(listMessagesSchema), controller.messages);
  router.post(
    '/conversations/:id/messages',
    rateLimiters.chat,
    validate(sendMessageSchema),
    controller.send,
  );
  router.delete(
    '/conversations/:id/messages/:messageId',
    validate(messageParamsSchema),
    controller.remove,
  );
  router.post('/conversations/:id/read', validate(conversationParamsSchema), controller.read);
  router.post(
    '/conversations/:id/images/signature',
    validate(conversationParamsSchema),
    controller.imageSignature,
  );

  return router;
}
