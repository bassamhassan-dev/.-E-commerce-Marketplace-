/**
 * The words for each operation: what it does, and what it answers with.
 *
 * Everything structural - path, method, auth, roles, permissions, body, query,
 * responses - is read off the routes themselves (see collect.js and openapi.js).
 * This file holds only the prose, keyed by `METHOD /path`, and the docs test
 * fails if a route has no entry here or an entry no longer has a route.
 */
export const OPERATIONS = {
  // ---------------------------------------------------------------- Meta
  'GET /': {
    summary: 'Is the API up',
    returns: 'the service name and `ok`.',
  },

  // ---------------------------------------------------------------- Auth
  'POST /auth/register': {
    summary: 'Register a customer or seller account',
    description:
      'Creates the account and signs it in: the response carries the access token and sets ' +
      'the refresh cookie. `admin` cannot be chosen here; it is created with `npm run create-admin`.',
    returns: 'the new account, an access token and its lifetime.',
  },
  'POST /auth/login': {
    summary: 'Sign in with email and password',
    returns: 'the account, an access token, and the refresh cookie.',
  },
  'POST /auth/google': {
    summary: 'Sign in with a Google ID token',
    description:
      'Verifies the ID token Google issued to the browser, links the account by Google subject, ' +
      'and answers 503 when no Google client id is configured.',
    returns: 'the account, an access token, and the refresh cookie.',
  },
  'POST /auth/google/link': {
    summary: 'Attach a Google identity to the signed-in account',
    description:
      'Verifies the ID token and binds its Google subject to the account making the request, ' +
      'never to an account named in the body. An identity already bound to a different account ' +
      'is refused, and a cancelled or failed prompt leaves the account exactly as it was.',
    returns: 'the account, with the Google address now attached to it.',
  },
  'DELETE /auth/google/link': {
    summary: 'Remove the Google identity from the signed-in account',
    description:
      'Refused when Google is the only way into the account: set a password first, so removing ' +
      'the link cannot lock the person out of their own account.',
    returns: 'the account, with no Google identity attached.',
  },
  'POST /auth/refresh': {
    summary: 'Renew the access token',
    description:
      'Reads the httpOnly refresh cookie, rotates it, and answers a new access token. Reusing an ' +
      'already-rotated token wipes every session for that account.',
    returns: 'a new access token and its lifetime.',
  },
  'POST /auth/logout': {
    summary: 'End this session',
    returns: 'a confirmation and a cleared refresh cookie.',
  },
  'POST /auth/verify-email': {
    summary: 'Confirm an email address',
    returns: 'the confirmed account.',
  },
  'POST /auth/verify-email/resend': {
    summary: 'Send the confirmation email again',
    returns: 'a confirmation that the message was queued.',
  },
  'POST /auth/forgot-password': {
    summary: 'Start a password reset',
    description: 'Answers the same way whether or not the address exists.',
    returns: 'a confirmation that the message was queued.',
  },
  'POST /auth/reset-password': {
    summary: 'Set a new password with a reset token',
    returns: 'a confirmation that the password changed.',
  },
  'GET /auth/me': {
    summary: 'The signed-in account',
    returns: 'the account behind the access token.',
  },
  'PATCH /auth/password': {
    summary: 'Change the password of the signed-in account',
    returns: 'a confirmation that the password changed.',
  },

  // ------------------------------------------------------------- Catalog
  'GET /categories': {
    summary: 'The category tree',
    returns: 'the three-level tree a visitor browses.',
  },
  'GET /categories/{slug}': {
    summary: 'One category by slug',
    returns: 'the category and its children.',
  },
  'GET /governorates': {
    summary: 'The 27 governorates',
    description: 'The same list the address rules validate against, in Arabic and English.',
    returns: 'every governorate with its slug and both names.',
  },
  'GET /search/suggestions': {
    summary: 'Search suggestions for the search box',
    returns: 'matching categories, stores and products for the typed text.',
  },
  'GET /products': {
    summary: 'Browse the published catalogue',
    returns: 'one page of published products from active stores, with the total.',
  },
  'GET /products/{slug}': {
    summary: 'One published product by slug',
    returns: 'the product, its variants, its store and its reviews summary.',
  },
  'GET /stores/{slug}': {
    summary: 'One active storefront',
    description: 'Includes the shipping price list: a buyer needs it before checkout.',
    returns: 'the store and its shipping prices.',
  },
  'GET /promos': {
    summary: 'The promo cards for one slot',
    returns: 'the active promo cards in their order.',
  },
  'GET /merch': {
    summary: 'The merchandising shelves',
    description: 'Every active deal block, already resolved against the live catalogue.',
    returns: 'the shelves, each with its resolved products.',
  },
  'GET /merch/window': {
    summary: 'الشباك: the featured window',
    returns: 'the single window row and its resolved products.',
  },
  'GET /merch/strip': {
    summary: 'The newest-products strip',
    returns: 'the newest products and the real counts, counted per request.',
  },
  'GET /merch/street': {
    summary: 'الشارع: one door per shop',
    returns: 'each active store with the product that stands in its door.',
  },

  // --------------------------------------------------------------- Buyer
  'GET /addresses': {
    summary: "The buyer's saved addresses",
    returns: 'every address on the account, the default one first.',
  },
  'POST /addresses': {
    summary: 'Save a new address',
    returns: 'the saved address.',
    status: 201,
  },
  'PATCH /addresses/{id}': {
    summary: 'Edit a saved address',
    returns: 'the updated address.',
  },
  'DELETE /addresses/{id}': {
    summary: 'Delete a saved address',
    returns: 'a confirmation.',
  },
  'POST /addresses/{id}/default': {
    summary: 'Make an address the default',
    returns: 'the updated addresses.',
  },
  'GET /cart': {
    summary: 'The signed-in cart',
    description: 'Prices and stock are re-read on every request, never stored on the cart.',
    returns: 'the cart lines, per-store groups, and the summary.',
  },
  'POST /cart/items': {
    summary: 'Add an item to the cart',
    returns: 'the whole cart after the change.',
    status: 201,
  },
  'PATCH /cart/items/{itemId}': {
    summary: 'Change the quantity of a cart line',
    returns: 'the whole cart after the change.',
  },
  'DELETE /cart/items/{itemId}': {
    summary: 'Remove a cart line',
    returns: 'the whole cart after the change.',
  },
  'DELETE /cart': {
    summary: 'Empty the cart',
    returns: 'the empty cart.',
  },
  'POST /coupons/quote': {
    summary: 'Ask what a coupon would take off this cart',
    description: 'Prices the discount without spending a use of the code.',
    returns: 'the code, its discount, and the resulting total.',
  },
  'POST /orders/quote': {
    summary: 'Price a checkout without placing it',
    description:
      'The same pricing path as the checkout - items, shipping per store, coupon - with no stock ' +
      'movement and no idempotency key.',
    returns: 'the priced order: items, shipping, discount and total, per store.',
  },
  'POST /orders': {
    summary: 'Place the order (multi-vendor checkout)',
    description:
      'One transaction: stock is taken atomically, the parent order and one seller order per ' +
      'store are written, and the commission rate is snapshotted. Requires an `Idempotency-Key` ' +
      'header; replaying the same key answers the same order instead of placing a second one.',
    returns: 'the parent order, its seller orders and the payment state.',
    status: 201,
  },
  'GET /orders': {
    summary: "The buyer's own orders",
    returns: "one page of the caller's parent orders, newest first.",
  },
  'GET /orders/by-key/{idempotencyKey}': {
    summary: 'Did this checkout land',
    description:
      'The order a given `Idempotency-Key` already made, or `null`. A client whose checkout answer ' +
      'was lost asks this before it tells the buyer anything, so a slow reply is never reported as ' +
      'a failed order. Scoped to the caller: a key is only answered to the customer who sent it.',
    returns: 'the order that key made, or `null` when it made none.',
  },
  'GET /orders/{id}': {
    summary: "One of the buyer's orders",
    description: 'Carries the review of the order, so the order screen is one request.',
    returns: "the order, its seller orders, its shipments and the caller's review.",
  },
  'POST /orders/{id}/cancel': {
    summary: 'Cancel an order the buyer may still cancel',
    description: 'Allowed while the seller order is pending or confirmed; the stock goes back.',
    returns: 'the order after the cancellation.',
  },
  'POST /reviews': {
    summary: 'Review a delivered order',
    description: 'One review per order, written by its buyer only.',
    returns: 'the review.',
    status: 201,
  },
  'PATCH /reviews/{id}': {
    summary: 'Edit your own review',
    returns: 'the updated review.',
  },
  'GET /notifications': {
    summary: "The account's notifications",
    returns: 'one page of notifications, newest first.',
  },
  'GET /notifications/badges': {
    summary: 'Every counter the signed-in account sees',
    returns: "the counters for the bell, the messages and the rail, shaped by the caller's role.",
  },
  'GET /notifications/unread-count': {
    summary: 'How many notifications are unread',
    returns: 'the unread count for the header bell.',
  },
  'POST /notifications/read-all': {
    summary: 'Mark every notification read',
    returns: 'a confirmation.',
  },
  'POST /notifications/{id}/read': {
    summary: 'Mark one notification read',
    returns: 'the notification.',
  },
  'POST /returns': {
    summary: 'Open a return on a delivered order',
    returns: 'the return request.',
    status: 201,
  },
  'GET /returns': {
    summary: "The buyer's own return requests",
    returns: "one page of the caller's return requests.",
  },
  'GET /returns/{id}': {
    summary: "One of the buyer's return requests",
    returns: 'the return request with its order and items.',
  },
  'POST /returns/{id}/escalate': {
    summary: 'Escalate a return the seller has not answered',
    returns: 'the return request, escalated to the admin.',
  },
  'POST /feedback': {
    summary: 'Send feedback about the site',
    description:
      'Open to a visitor as well as a signed-in account; a session, when present, ties the ' +
      'message to the account instead of the address typed in the form.',
    returns: 'the id of the stored message.',
    status: 201,
  },

  // ---------------------------------------------------------------- Chat
  'GET /chat/unread-count': {
    summary: 'Unread chat messages for the signed-in account',
    returns: "the unread count across the caller's conversations.",
  },
  'GET /chat/conversations': {
    summary: "The caller's conversations",
    returns: 'one page of conversations with the last message and the unread count.',
  },
  'POST /chat/conversations': {
    summary: 'Start, or reopen, the conversation with a store',
    returns: 'the conversation.',
    status: 201,
  },
  'GET /chat/conversations/{id}': {
    summary: 'One conversation',
    returns: 'the conversation and both parties.',
  },
  'GET /chat/conversations/{id}/messages': {
    summary: 'The messages in a conversation',
    returns: 'one page of messages, oldest first.',
  },
  'POST /chat/conversations/{id}/messages': {
    summary: 'Send a message',
    description: 'Also published on the chat socket, so the other side sees it without polling.',
    returns: 'the stored message.',
    status: 201,
  },
  'DELETE /chat/conversations/{id}/messages/{messageId}': {
    summary: 'Take back a photo you sent',
    description:
      'The file is destroyed on Cloudinary with the server secret, then the message is removed. Only the sender may do it, and only for a photo.',
    returns: 'the id of the message that is gone.',
  },
  'POST /chat/conversations/{id}/read': {
    summary: 'Mark a conversation read',
    returns: 'the conversation with its unread count cleared.',
  },
  'POST /chat/conversations/{id}/images/signature': {
    summary: 'A signed direct upload for a chat image',
    returns: 'the signature and the folder the browser uploads to.',
  },
  // -------------------------------------------------------------- Seller
  'POST /ai/products/description': {
    summary: 'Draft a product description',
    description:
      'A seller or an admin asks the writing service for a draft. The provider key stays on this ' +
      'server; without a key the route answers AI_UNAVAILABLE and the seller types their own text.',
    returns: 'the drafted title and description in the language asked for.',
  },
  'GET /seller/returns': {
    summary: "Returns opened against the seller's orders",
    returns: "one page of return requests for the caller's store.",
  },
  'GET /seller/returns/{id}': {
    summary: "One return on the seller's store",
    returns: 'the return request with its order and items.',
  },
  'POST /seller/returns/{id}/decision': {
    summary: 'Accept or refuse a return',
    returns: 'the return request after the decision.',
  },
  'POST /seller/returns/{id}/refund': {
    summary: 'Record that the buyer was refunded',
    description: 'The money moved outside the system; this records it, and the admin verifies it.',
    returns: 'the return request with the refund recorded.',
  },
  'GET /seller/dashboard': {
    summary: "The seller's home screen",
    returns: "the counts and money for the caller's store, all read at the same moment.",
  },
  'POST /seller/application': {
    summary: 'Apply to sell',
    returns: 'the application as submitted.',
    status: 201,
  },
  'GET /seller/application': {
    summary: "The seller's own application and store",
    returns: 'the application, its state, and the store once it exists.',
  },
  'PATCH /seller/application': {
    summary: 'Edit an application that is still being reviewed',
    returns: 'the updated application.',
  },
  'PATCH /seller/payout': {
    summary: 'Change where the money goes',
    description:
      'Its own write, so an approved seller can still move the account. Needs the password on file.',
    returns: 'the application with the payout account masked.',
  },
  'GET /seller/overview': {
    summary: 'The shop at a glance',
    returns: 'the store, its state and its headline numbers.',
  },
  'GET /seller/store': {
    summary: "The seller's store",
    returns: 'the store profile and its shipping settings.',
  },
  'PATCH /seller/store': {
    summary: 'Edit the store profile',
    returns: 'the updated store.',
  },
  'PATCH /seller/store/shipping': {
    summary: 'Set the shipping price per governorate',
    returns: 'the updated store with its price list.',
  },
  'PUT /seller/store/shipping-companies': {
    summary: "Replace the seller's courier companies",
    description: 'A full replace, in order: the list is the configuration.',
    returns: 'the updated store with its courier companies.',
  },
  'POST /seller/store/deactivate': {
    summary: 'Pause the store',
    description: 'Selling stops; orders already taken can still be finished.',
    returns: 'the store in its paused state.',
  },
  'POST /seller/store/reactivate': {
    summary: 'Reopen a paused store',
    returns: 'the store in its active state.',
  },
  'GET /seller/products': {
    summary: "The seller's catalogue, drafts included",
    returns: "one page of the caller's products.",
  },
  'POST /seller/products': {
    summary: 'Create a product',
    returns: 'the created product, with its first variant.',
    status: 201,
  },
  'POST /seller/import/preview': {
    summary: 'Read a product sheet and fill it',
    description:
      'Takes an Excel or CSV sheet, fills every row into the fixed product template and says what each row still needs. Creates nothing.',
    returns:
      'the rows with their suggested description, category and attributes, and the counts still missing a photo, a price or a category.',
  },
  'POST /seller/import/commit': {
    summary: 'Create the rows the seller kept',
    description:
      'Every product is created as a draft; publishing stays a separate action on each one.',
    returns: 'the products created, and the rows that failed with their reason.',
  },
  'GET /seller/products/low-stock': {
    summary: 'Variants at or below a stock threshold',
    returns: 'the variants under the threshold, with the total.',
  },
  'GET /seller/products/{id}': {
    summary: "One of the seller's products",
    returns: 'the product with its variants, images and stock.',
  },
  'PATCH /seller/products/{id}': {
    summary: 'Edit a product',
    returns: 'the updated product.',
  },
  'POST /seller/products/{id}/publish': {
    summary: 'Publish a product',
    description: 'Allowed once the product passes the publishing rules.',
    returns: 'the published product.',
  },
  'POST /seller/products/{id}/unpublish': {
    summary: 'Take a product out of the catalogue',
    returns: 'the unpublished product.',
  },
  'POST /seller/products/{id}/variants': {
    summary: 'Add a variant',
    returns: 'the product with the new variant.',
    status: 201,
  },
  'PATCH /seller/products/{id}/variants/{variantId}': {
    summary: 'Edit a variant',
    returns: 'the product with the updated variant.',
  },
  'DELETE /seller/products/{id}/variants/{variantId}': {
    summary: 'Delete a variant',
    returns: 'the product without it.',
  },
  'POST /seller/products/{id}/variants/{variantId}/stock': {
    summary: 'Set the stock of a variant',
    description: 'Every change writes an append-only inventory movement.',
    returns: 'the variant with its new stock.',
  },
  'GET /seller/products/{id}/movements': {
    summary: 'The inventory history of a product',
    returns: 'one page of inventory movements, newest first.',
  },
  'POST /seller/products/{id}/images/signature': {
    summary: 'A signed direct upload for a product image',
    returns: 'the signature and the folder the browser uploads to.',
  },
  'POST /seller/products/{id}/images': {
    summary: 'Attach an uploaded image to a product',
    returns: 'the product with the new image.',
    status: 201,
  },
  'DELETE /seller/products/{id}/images': {
    summary: 'Remove an image from a product',
    returns: 'the product without it.',
  },
  'GET /seller/orders': {
    summary: "The seller's orders",
    returns: 'one page of seller orders, filterable by state, payment state, text and date.',
  },
  'GET /seller/orders/{id}': {
    summary: "One of the seller's orders",
    returns: 'the seller order, its shipment and its timeline.',
  },
  'POST /seller/orders/{id}/transitions': {
    summary: 'Move a seller order to its next state',
    description: 'One endpoint for every transition; the state machine decides which are allowed.',
    returns: 'the seller order with its timeline.',
  },
  'POST /seller/orders/{id}/shipment/events': {
    summary: 'Record a tracking event on the shipment',
    returns: 'the seller order with the shipment timeline.',
    status: 201,
  },
  'GET /seller/ledger': {
    summary: "The seller's statement",
    returns: "one page of ledger entries for the caller's store.",
  },
  'GET /seller/dues': {
    summary: 'What the seller is owed, and how old it is',
    returns: 'the dues and their ageing.',
  },
  'POST /seller/orders/{id}/remittance': {
    summary: 'Record a remittance from the courier',
    returns: 'the remittance.',
    status: 201,
  },

  'POST /search/by-image': {
    summary: 'Find products that look like a photo',
    description:
      'The photo is described by the vision model and that description is compared with the catalogue. The number beside each result is a computed similarity, not a measured match.',
    returns:
      'what the photo was understood to show, and the closest products with a similarity percentage.',
  },
  'GET /wishlist': {
    summary: 'What this account wants but has not bought',
    returns: 'the products on the list, read through the catalogue.',
  },
  'POST /wishlist/{productId}': {
    summary: 'Put a product on the wishlist',
    returns: 'the list after the change.',
  },
  'DELETE /wishlist/{productId}': {
    summary: 'Take a product off the wishlist',
    returns: 'the list after the change.',
  },

  // --------------------------------------------------------------- Admin
  'GET /admin/returns': {
    summary: 'Every return request, for the escalation desk',
    returns: 'one page of return requests across all stores.',
  },
  'GET /admin/returns/{id}': {
    summary: 'One return request',
    returns: 'the return request with its order and items.',
  },
  'POST /admin/returns/{id}/decision': {
    summary: 'Decide an escalated return',
    returns: 'the return request after the decision.',
  },
  'POST /admin/returns/{id}/refund/verify': {
    summary: 'Verify that the buyer was refunded',
    description: 'Writes the two reversal entries: the money and the commission.',
    returns: 'the return request with the reversal recorded.',
  },
  'GET /admin/messages': {
    summary: 'What people wrote to the site, newest first',
    returns: 'one page of messages, filtered by state or kind.',
  },
  'PATCH /admin/messages/{id}': {
    summary: 'Move a message through its states',
    returns: 'the message after the change, with who handled it and when.',
  },
  'GET /admin/reviews': {
    summary: 'Reviews for the moderation desk',
    returns: 'one page of reviews with their order, stores and moderation state.',
  },
  'PATCH /admin/reviews/{id}': {
    summary: 'Hide a review with a reason, or publish it again',
    description:
      'Hiding keeps the reason beside the review; publishing again clears it. A review is never deleted.',
    returns: 'the review after the decision.',
  },
  'GET /admin/dashboard': {
    summary: 'The admin home screen',
    returns: 'the counts, money and recent activity, all read at the same moment.',
  },
  'GET /admin/coupons': {
    summary: 'Every coupon',
    returns: 'one page of coupons with their usage.',
  },
  'POST /admin/coupons': {
    summary: 'Create a coupon',
    returns: 'the coupon.',
    status: 201,
  },
  'PATCH /admin/coupons/{id}': {
    summary: 'Edit a coupon',
    returns: 'the updated coupon.',
  },
  'POST /admin/coupons/{id}/active': {
    summary: 'Switch a coupon on or off',
    returns: 'the updated coupon.',
  },
  'GET /admin/users': {
    summary: 'Every account',
    returns: 'one page of accounts, filterable by role, state and text.',
  },
  'POST /admin/users/{id}/suspend': {
    summary: 'Suspend an account',
    description: 'Takes effect on the next request, not when the access token expires.',
    returns: 'the suspended account.',
  },
  'POST /admin/users/{id}/reactivate': {
    summary: 'Reactivate a suspended account',
    returns: 'the account.',
  },
  'POST /admin/users/{id}/role': {
    summary: 'Change the role of an account',
    description: 'Refuses to demote the last active admin.',
    returns: 'the account with its new role.',
  },
  'PATCH /admin/users/{id}/permissions': {
    summary: "Replace an account's own capability list",
    description:
      'The list sits on top of what the role already grants. Names come from the permission catalogue; an unknown name is refused.',
    returns: 'the account with the capabilities it now holds.',
  },
  'DELETE /admin/users/{id}': {
    summary: 'Delete an account',
    description: 'A soft delete: the row stays because orders and the ledger point at it.',
    returns: 'a confirmation.',
  },
  'GET /admin/seller-applications': {
    summary: 'Seller applications',
    returns: 'one page of applications, filterable by state.',
  },
  'GET /admin/seller-applications/{id}': {
    summary: 'One seller application',
    returns: 'the application, its documents and the store it would create.',
  },
  'POST /admin/seller-applications/{id}/approve': {
    summary: 'Approve a seller',
    returns: 'the application and the created store.',
  },
  'POST /admin/seller-applications/{id}/reject': {
    summary: 'Reject a seller application',
    returns: 'the application in its rejected state.',
  },
  'POST /admin/seller-applications/{id}/request-information': {
    summary: 'Ask the applicant for more information',
    returns: 'the application in its awaiting-information state.',
  },
  'GET /admin/stores': {
    summary: 'Every store',
    returns: 'one page of stores, filterable by state and text.',
  },
  'POST /admin/stores/{id}/suspend': {
    summary: 'Suspend a store',
    returns: 'the store in its suspended state.',
  },
  'POST /admin/stores/{id}/reactivate': {
    summary: 'Reactivate a suspended store',
    returns: 'the store in its active state.',
  },
  'GET /admin/categories': {
    summary: 'The category tree, drafts included',
    returns: 'every category, with the counts an admin needs.',
  },
  'POST /admin/categories': {
    summary: 'Create a category',
    returns: 'the category.',
    status: 201,
  },
  'PATCH /admin/categories/{id}': {
    summary: 'Edit a category',
    returns: 'the updated category.',
  },
  'DELETE /admin/categories/{id}': {
    summary: 'Delete an empty category',
    returns: 'a confirmation.',
  },
  'GET /admin/products': {
    summary: 'Every product, whatever its state',
    returns: 'one page of products with their store and state.',
  },
  'POST /admin/products/{id}/hide': {
    summary: 'Hide a product from the catalogue',
    description: 'The reason and the admin are written to the audit log.',
    returns: 'the hidden product.',
  },
  'POST /admin/products/{id}/restore': {
    summary: 'Restore a hidden product',
    returns: 'the restored product.',
  },
  'GET /admin/orders': {
    summary: 'Every order, by seller order',
    returns: 'one page of seller orders with their store, buyer and payment state.',
  },
  'GET /admin/orders/{id}': {
    summary: 'One seller order',
    returns: 'the seller order, its shipment and its timeline.',
  },
  'POST /admin/orders/{id}/transitions': {
    summary: 'Move a seller order to its next state',
    returns: 'the seller order with its timeline.',
  },
  'GET /admin/promos': {
    summary: 'Every promo card',
    returns: 'the promo cards in their order, active and not.',
  },
  'POST /admin/promos': {
    summary: 'Create a promo card',
    returns: 'the card.',
    status: 201,
  },
  'POST /admin/promos/reorder': {
    summary: 'Reorder the promo cards',
    returns: 'the cards in their new order.',
  },
  'POST /admin/promos/images/signature': {
    summary: 'A signed direct upload for a promo image',
    returns: 'the signature and the folder the browser uploads to.',
  },
  'PATCH /admin/promos/{id}': {
    summary: 'Edit a promo card',
    returns: 'the updated card.',
  },
  'POST /admin/promos/{id}/active': {
    summary: 'Switch a promo card on or off',
    returns: 'the updated card.',
  },
  'GET /admin/merch/blocks': {
    summary: 'The merchandising shelves',
    returns: 'every shelf in its order, active and not.',
  },
  'POST /admin/merch/blocks': {
    summary: 'Create a shelf',
    returns: 'the shelf.',
    status: 201,
  },
  'POST /admin/merch/blocks/reorder': {
    summary: 'Reorder the shelves',
    returns: 'the shelves in their new order.',
  },
  'POST /admin/merch/blocks/preview': {
    summary: 'Resolve a shelf that has not been saved',
    description: 'The same resolution the storefront shows, for a rule set being edited.',
    returns: 'the products the shelf would show.',
  },
  'PATCH /admin/merch/blocks/{id}': {
    summary: 'Edit a shelf',
    returns: 'the updated shelf.',
  },
  'POST /admin/merch/blocks/{id}/active': {
    summary: 'Switch a shelf on or off',
    returns: 'the updated shelf.',
  },
  'GET /admin/merch/window': {
    summary: 'الشباك: the featured window',
    returns: 'the window row and its resolved products.',
  },
  'PATCH /admin/merch/window': {
    summary: 'Save the featured window',
    returns: 'the saved window.',
  },
  'POST /admin/commission-rates': {
    summary: 'Set the commission rate of a seller',
    description: 'Dated: the rate in force at the moment of checkout is the one snapshotted.',
    returns: 'the rate.',
    status: 201,
  },
  'GET /admin/commission-rates/{sellerId}': {
    summary: 'The commission rate history of a seller',
    returns: 'every rate for that seller, newest first.',
  },
  'POST /admin/commission-payments': {
    summary: 'Record a commission payment received',
    returns: 'the payment.',
    status: 201,
  },
  'GET /admin/dues': {
    summary: 'What every seller is owed',
    returns: 'the dues per seller and their ageing.',
  },
  'GET /admin/ledger/summary': {
    summary: 'The ledger in totals',
    returns: 'the totals per account type for the period.',
  },
  'GET /admin/ledger/reconciliation': {
    summary: 'Reconcile a period',
    description: 'Computed from the entries themselves; this route writes nothing.',
    returns: 'what the ledger says against what the courier remitted.',
  },
  'GET /admin/ledger': {
    summary: 'The ledger entries',
    returns: 'one page of entries, filterable by account, type and date.',
  },
  'POST /admin/ledger/{id}/reverse': {
    summary: 'Reverse a ledger entry',
    description:
      'The ledger is append-only: a correction is a new entry that reverses the old one.',
    returns: 'the reversal entry.',
    status: 201,
  },
  'POST /admin/remittances/{id}/reconcile': {
    summary: 'Match a courier remittance',
    returns: 'the remittance, reconciled.',
  },
  'POST /admin/remittances/{id}/dispute': {
    summary: 'Open a dispute on a remittance',
    returns: 'the remittance, disputed.',
  },

  // ---------------------------------------------------------------- Site
  'GET /settings': {
    summary: "The storefront's own words",
    description:
      'What the admin wrote for the site: the announcement line, the nav links, the banners, ' +
      'the trust rows, the footer and the order of the homepage sections. Only the blocks he ' +
      'saved come back, so the storefront merges them over its own copy and a field he never ' +
      'wrote renders the text the page has always had.',
    returns: 'the saved blocks, or an empty object on a site nobody has customised.',
  },
  'GET /admin/settings': {
    summary: 'Read the site settings as stored',
    returns: 'every block the admin has saved, plus when he last changed it.',
  },
  'PUT /admin/settings': {
    summary: "Write the site's words",
    description:
      'Replaces the blocks it is sent, whole: a link the admin deleted stays deleted. Blocks it ' +
      'is not sent are untouched. A link may only be a #anchor, a /path or an https address.',
    returns: 'the settings row as stored after the write.',
  },

  // ---------------------------------------------------------------- Docs
  'GET /docs/openapi.json': {
    summary: 'This document, as JSON',
    returns: 'the OpenAPI 3.1 document, generated from the live routes.',
  },
};

export const TAG_DESCRIPTIONS = {
  Meta: 'Liveness and the version of the API.',
  Auth: 'Registration, sign-in (password and Google), sessions, email verification and password reset.',
  Catalog:
    'What anyone may browse before signing in: categories, products, stores, promos and search.',
  Buyer: 'The signed-in buyer: addresses, cart, coupons, checkout, orders, reviews, notifications.',
  Chat: 'The buyer-seller conversation, one thread per store.',
  Seller: 'The seller panel: application, store, shipping, products, orders, returns, dues.',
  Admin: 'The admin panels. Every route needs a permission from shared/constants/permissions.js.',
  Docs: 'This document.',
};
