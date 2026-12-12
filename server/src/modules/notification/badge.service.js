import { Store } from '../seller/store.model.js';
import { Notification } from './notification.model.js';

/**
 * The one place a badge is counted.
 *
 * Every number the rail and the bell show comes from here, read from the
 * records themselves: the notification rows for the bell, the shop's own orders
 * and returns for the seller, the desk's queue for the admin. Nothing is cached
 * and nothing is guessed, so a badge that says 2 is a 2 somebody can act on.
 *
 * The chat count is the one number this does not compute: the chat module
 * already owns it, and asking it is what keeps one number in one place.
 */
export function createBadgeService({ seller, dashboardAdmin, chat }) {
  async function forUser({ user }) {
    const userId = user.id ?? user._id;

    const [notifications, messages] = await Promise.all([
      Notification.countDocuments({ recipient: userId, readAt: null }),
      chat.unreadTotal({ user: userId }).catch(() => 0),
    ]);

    const badges = { notifications, messages };

    if (user.role === 'seller') {
      const store = await Store.findOne({ owner: userId }).select('_id');

      // A seller with no store yet has no shop counts; the bell still works.
      if (store) Object.assign(badges, await seller.badges({ store }));
    }

    if (user.role === 'admin') Object.assign(badges, await dashboardAdmin.badges());

    return badges;
  }

  return { forUser };
}
