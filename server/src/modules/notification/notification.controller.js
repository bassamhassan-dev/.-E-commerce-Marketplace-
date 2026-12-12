import { asyncHandler } from '../../shared/utils/async-handler.js';
import { sendSuccess } from '../../shared/utils/response.js';
import { serializeNotification } from './notification.serializer.js';

export function createNotificationController(service, badges = null) {
  return {
    list: asyncHandler(async (req, res) => {
      const { notifications, total, unread } = await service.list({
        user: req.user,
        page: req.query.page,
        limit: req.query.limit,
        unreadOnly: req.query.unread === true,
      });

      return sendSuccess(res, { notifications: notifications.map(serializeNotification) }, {
        meta: { page: req.query.page, limit: req.query.limit, total, unread },
      });
    }),

    unreadCount: asyncHandler(async (req, res) => {
      const unread = await service.unreadCount({ user: req.user });

      return sendSuccess(res, { unread });
    }),

    /**
     * Every count the person's own rail shows, in one answer: the bell, the
     * chat, and whatever their role has waiting. One request, one source, so
     * the numbers on a screen cannot disagree with each other.
     */
    badges: asyncHandler(async (req, res) => {
      if (!badges) return sendSuccess(res, { badges: {} });

      const counts = await badges.forUser({ user: req.user });

      return sendSuccess(res, { badges: counts });
    }),

    read: asyncHandler(async (req, res) => {
      const notification = await service.markRead({
        user: req.user,
        notificationId: req.params.id,
      });

      return sendSuccess(res, { notification: serializeNotification(notification) });
    }),

    readAll: asyncHandler(async (req, res) => {
      const result = await service.markAllRead({ user: req.user });

      return sendSuccess(res, result);
    }),
  };
}
