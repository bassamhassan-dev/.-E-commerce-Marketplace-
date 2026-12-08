import { createAddressService } from './modules/address/address.service.js';
import { createAiService } from './modules/ai/ai.service.js';
import { createAuthService } from './modules/auth/auth.service.js';
import { createCartService } from './modules/cart/cart.service.js';
import { createCategoryService } from './modules/category/category.service.js';
import { createChatEvents } from './modules/chat/chat.events.js';
import { createChatService } from './modules/chat/chat.service.js';
import { createCouponService } from './modules/coupon/coupon.service.js';
import { createFeedbackService } from './modules/feedback/feedback.service.js';
import { createDashboardAdminService } from './modules/dashboard/dashboard.admin.service.js';
import { createDashboardSellerService } from './modules/dashboard/dashboard.seller.service.js';
import { createInventoryService } from './modules/inventory/inventory.service.js';
import { createLedgerService } from './modules/ledger/ledger.service.js';
import { createMerchService } from './modules/merch/merch.service.js';
import { createMerchCache } from './modules/merch/merch.cache.js';
import { createNotificationService } from './modules/notification/notification.service.js';
import { createOrderService } from './modules/order/order.service.js';
import { createImageStorage } from './modules/product/image.storage.js';
import { Product } from './modules/product/product.model.js';
import { createImportService } from './modules/import/import.service.js';
import { createProductService } from './modules/product/product.service.js';
import { createReturnService } from './modules/return/return.service.js';
import { createReviewService } from './modules/review/review.service.js';
import { createSearchService } from './modules/search/search.service.js';
import { createVisualSearchService } from './modules/search/visual-search.service.js';
import { createWishlistService } from './modules/wishlist/wishlist.service.js';
import { createSellerService } from './modules/seller/seller.service.js';
import { createSiteSettingsService } from './modules/settings/site-settings.service.js';
import { createUserAdminService } from './modules/user/user.admin.service.js';
import { createFieldEncryptor } from './shared/crypto/field-encryption.js';

/**
 * One place where every module's service is built with its dependencies.
 * Routes receive them through createRoutes({ services }).
 */
export function createServices({ config, logger, mailer, googleVerifier }) {
  const payoutEncryption = createFieldEncryptor({ key: config.payout.encryptionKey });
  const inventory = createInventoryService();
  const imageStorage = createImageStorage({ config, logger });
  // The storefront's read cache. Without the Upstash pair in the environment it
  // is a no-op and every merch read is a query, exactly as before.
  const merchCache = createMerchCache({ config, logger });
  const ledger = createLedgerService({ defaultRateBps: config.commission.defaultRateBps });
  // The notifier is built before the order service because the order is what
  // writes a notification: the row is created in the same transaction as the
  // status it describes, and the email is sent after it commits.
  const notifications = createNotificationService({ logger, mailer });
  const seller = createSellerService({ logger, payoutEncryption, ledger });
  const coupons = createCouponService({ logger });
  // The writing service is built before the others because search by photo asks
  // it for a description and a vector.
  const aiService = createAiService({ config, logger });
  const productService = createProductService({ logger, inventory, imageStorage });

  return {
    auth: createAuthService({ config, logger, mailer, googleVerifier }),
    seller,
    category: createCategoryService({
      logger,
      productsInCategory: (categoryId) => Product.exists({ category: categoryId }),
    }),
    product: productService,
    address: createAddressService(),
    cart: createCartService(),
    order: createOrderService({ inventory, ledger, notifier: notifications, coupons }),
    return: createReturnService({ ledger }),
    search: createSearchService(),
    merch: createMerchService({ logger, imageStorage, cache: merchCache }),
    ledger,
    review: createReviewService(),
    visualSearch: createVisualSearchService({ ai: aiService, logger }),
    import: createImportService({ ai: aiService, logger, product: productService }),
    wishlist: createWishlistService(),
    notification: notifications,
    feedback: createFeedbackService(),
    ai: aiService,
    coupon: coupons,
    userAdmin: createUserAdminService({ logger, config }),
    chat: createChatService({ imageStorage }),
    siteSettings: createSiteSettingsService(),
    // The bus the REST handlers announce on; server.js attaches the socket.
    chatEvents: createChatEvents({ logger }),
    // The dashboards read across every module, so they are wired here with the
    // services they ask rather than reaching for models on their own.
    dashboardAdmin: createDashboardAdminService({ ledger }),
    dashboardSeller: createDashboardSellerService({ seller, ledger }),
  };
}
