import { asyncHandler } from '../../shared/utils/async-handler.js';
import { sendSuccess } from '../../shared/utils/response.js';
import { serializeConversation, serializeMessage } from './chat.serializer.js';

function viewerId(user) {
  return user.id ?? user._id;
}

export function createChatController(service) {
  return {
    list: asyncHandler(async (req, res) => {
      const { conversations, total } = await service.list({
        user: req.user,
        page: req.query.page,
        limit: req.query.limit,
      });

      return sendSuccess(
        res,
        {
          conversations: conversations.map((row) => serializeConversation(row, viewerId(req.user))),
        },
        { meta: { page: req.query.page, limit: req.query.limit, total } },
      );
    }),

    start: asyncHandler(async (req, res) => {
      const conversation = await service.start({ user: req.user, input: req.body });

      return sendSuccess(
        res,
        { conversation: serializeConversation(conversation, viewerId(req.user)) },
        { status: 201 },
      );
    }),

    get: asyncHandler(async (req, res) => {
      const conversation = await service.load({ user: req.user, conversationId: req.params.id });

      return sendSuccess(res, {
        conversation: serializeConversation(conversation, viewerId(req.user)),
      });
    }),

    messages: asyncHandler(async (req, res) => {
      const { conversation, messages, hasMore } = await service.messages({
        user: req.user,
        conversationId: req.params.id,
        query: req.query,
      });

      return sendSuccess(res, {
        conversation: serializeConversation(conversation, viewerId(req.user)),
        messages: messages.map((message) => serializeMessage(message, viewerId(req.user))),
        hasMore,
      });
    }),

    send: asyncHandler(async (req, res) => {
      const message = await service.send({
        user: req.user,
        conversationId: req.params.id,
        input: req.body,
      });

      return sendSuccess(
        res,
        { message: serializeMessage(message, viewerId(req.user)) },
        { status: 201 },
      );
    }),

    read: asyncHandler(async (req, res) => {
      const result = await service.markRead({
        user: req.user,
        conversationId: req.params.id,
      });

      return sendSuccess(res, result);
    }),

    unreadCount: asyncHandler(async (req, res) => {
      const unread = await service.unreadTotal({ user: req.user });

      return sendSuccess(res, { unread });
    }),

    imageSignature: asyncHandler(async (req, res) => {
      const upload = await service.imageSignature({
        user: req.user,
        conversationId: req.params.id,
      });

      return sendSuccess(res, { upload });
    }),
  };
}
