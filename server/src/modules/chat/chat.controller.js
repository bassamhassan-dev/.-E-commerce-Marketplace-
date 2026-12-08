import { asyncHandler } from '../../shared/utils/async-handler.js';
import { sendSuccess } from '../../shared/utils/response.js';
import {
  serializeConversation,
  serializeMessage,
  serializeRealtimeMessage,
} from './chat.serializer.js';

function viewerId(user) {
  return user.id ?? user._id;
}

/**
 * `events` is the realtime bus. Every call on it is a no-op when no socket
 * gateway is attached, so the REST answers are complete on their own and the
 * socket only decides how fast the other side hears about them.
 */
export function createChatController(service, events = null) {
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
      const participants = (conversation.participants ?? []).map((side) =>
        String(side.user?._id ?? side.user),
      );

      // Both sides' lists should show the thread the moment it exists.
      events?.started({ conversationId: conversation._id, participants });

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
      const { message, conversation } = await service.send({
        user: req.user,
        conversationId: req.params.id,
        input: req.body,
      });

      events?.messageSent({
        conversationId: req.params.id,
        message: serializeRealtimeMessage(message),
        participants: (conversation.participants ?? []).map((side) => ({
          user: String(side.user?._id ?? side.user),
          unread: side.unread ?? 0,
        })),
      });

      return sendSuccess(
        res,
        { message: serializeMessage(message, viewerId(req.user)) },
        { status: 201 },
      );
    }),

    /**
     * Taking a photo back: the bubble goes, and the file goes with it.
     *
     * The service refuses anything that is not the caller's own photo, so the
     * rule holds even when the button is not on the screen.
     */
    remove: asyncHandler(async (req, res) => {
      const { message, conversation } = await service.removeMessage({
        user: req.user,
        conversationId: req.params.id,
        messageId: req.params.messageId,
      });

      events?.messageDeleted({
        conversationId: req.params.id,
        messageId: String(message._id),
        participants: (conversation.participants ?? []).map((side) =>
          String(side.user?._id ?? side.user),
        ),
      });

      return sendSuccess(res, { id: String(message._id) });
    }),

    read: asyncHandler(async (req, res) => {
      const { read, readAt } = await service.markRead({
        user: req.user,
        conversationId: req.params.id,
      });
      const unread = await service.unreadTotal({ user: req.user });

      events?.read({
        conversationId: req.params.id,
        readerId: viewerId(req.user),
        readAt,
        unread,
      });

      return sendSuccess(res, { read });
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
