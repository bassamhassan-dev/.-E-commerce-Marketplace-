import { createHash } from 'node:crypto';
import mongoose from 'mongoose';

import { AppError } from '../../shared/errors/app-error.js';
import { escapeRegex } from '../../shared/utils/regex.js';
import { CURRENCY, sumMoney } from '../../shared/money/index.js';
import { Address } from '../address/address.model.js';
import { Cart } from '../cart/cart.model.js';
import { Product } from '../product/product.model.js';
import { PRODUCT_STATUS } from '../product/product.states.js';
import { countSale } from '../product/sold-count.js';
import { STORE_STATUS } from '../seller/seller.states.js';
import { Store } from '../seller/store.model.js';
import { Counter } from './counter.model.js';
import { Order } from './order.model.js';
import { OrderTransition } from './order-transition.model.js';
import { SellerOrder } from './seller-order.model.js';
import { SHIPMENT_STATUS, Shipment } from './shipment.model.js';
import { ShipmentEvent } from './shipment-event.model.js';
import { assertTrackingOpen, TRACKING_OPEN_ORDER_STATUSES } from './tracking.states.js';
import {
  PAYMENT_STATUS,
  SELLER_ORDER_STATUS,
  STOCK_RESTORING_STATUSES,
  assertMove,
  computePaymentStatus,
} from './order.states.js';

/** A customer can stop an order only while the seller has not shipped it. */
const CANCELLABLE_STATUSES = [SELLER_ORDER_STATUS.PENDING, SELLER_ORDER_STATUS.CONFIRMED];

function idOf(value) {
  return value?.id ?? value?._id;
}

function attributesOf(variant) {
  const raw = variant.attributes ?? {};

  return Object.fromEntries(
    (raw instanceof Map ? [...raw.entries()] : Object.entries(raw)).filter(
      ([, value]) => value != null,
    ),
  );
}

function addressSnapshot(address) {
  return {
    recipientName: address.recipientName,
    phone: address.phone,
    governorate: address.governorate,
    city: address.city,
    street: address.street,
    building: address.building,
    floor: address.floor,
    apartment: address.apartment,
    notes: address.notes,
  };
}

/**
 * What a retry of the same checkout must look like to count as the same
 * request: the same address, the same note and the same lines and quantities.
 * A different cart under the same key is a mistake by the client, not a retry.
 */
function requestFingerprint({ address, note, contactPhone, items }) {
  const canonical = JSON.stringify({
    address: addressSnapshot(address),
    contactPhone: contactPhone ?? null,
    note: note ?? null,
    items: items
      .map((item) => ({
        product: String(item.product),
        variant: String(item.variantId),
        quantity: item.quantity,
      }))
      .sort((left, right) =>
        `${left.product}${left.variant}`.localeCompare(`${right.product}${right.variant}`),
      ),
  });

  return createHash('sha256').update(canonical).digest('hex');
}

/**
 * Splits a cart-wide discount across the stores in it, in proportion to what
 * each store's goods cost. Each store's commission is charged on what the buyer
 * actually pays it, so the shares must be exact: the rounding piasters go to the
 * largest store and the shares always add up to the discount.
 */
function allocateDiscount(groups, discountMinor) {
  const shares = new Map();
  if (discountMinor <= 0) return shares;

  const total = sumMoney(groups.map((group) => group.subtotal));
  if (total <= 0) return shares;

  let allocated = 0;
  let largest = null;

  for (const group of groups) {
    const share = Math.floor((discountMinor * group.subtotal) / total);
    shares.set(String(group.store._id), share);
    allocated += share;
    if (!largest || group.subtotal > largest.subtotal) largest = group;
  }

  const remainder = discountMinor - allocated;
  if (remainder > 0 && largest) {
    const key = String(largest.store._id);
    shares.set(key, shares.get(key) + remainder);
  }

  return shares;
}

export function createOrderService({ inventory, ledger, notifier, coupons }) {
  async function nextNumber({ session, key = 'order' }) {
    const counter = await Counter.findOneAndUpdate(
      { _id: key },
      { $inc: { value: 1 } },
      { new: true, upsert: true, session },
    );

    return `MP-${String(counter.value).padStart(6, '0')}`;
  }

  /**
   * Prices and stock are read here, at checkout, and never from the cart: the
   * cart only holds references, so a cart left open for a week cannot lock in
   * an old price or an old stock count.
   */
  async function priceLines({ cart, governorate, strict = true }) {
    const products = await Product.find({
      _id: { $in: cart.items.map((item) => item.product) },
    }).populate('store');

    const byId = new Map(products.map((product) => [String(product._id), product]));
    const groups = new Map();
    const unavailable = [];

    for (const item of cart.items) {
      const product = byId.get(String(item.product));
      const variant = product?.variants.id(item.variantId);
      const store = product?.store;

      let problem = null;
      if (!product || !variant) problem = 'This product is no longer in the catalog';
      else if (!store || store.status !== STORE_STATUS.ACTIVE) {
        problem = 'This store is not selling right now';
      } else if (product.status !== PRODUCT_STATUS.PUBLISHED) {
        problem = 'This product is not published any more';
      } else if (!variant.isActive) problem = 'This option is no longer available';
      else if (variant.stock < item.quantity) problem = `Only ${variant.stock} left in stock`;

      if (problem) {
        unavailable.push({
          productId: String(item.product),
          variantId: String(item.variantId),
          message: problem,
        });
        continue;
      }

      const key = String(store._id);
      if (!groups.has(key)) groups.set(key, { store, items: [], subtotal: 0 });

      const group = groups.get(key);
      // Phase 1 runs no promotion engine, so the line discount is zero; it is
      // recorded anyway because the commission base is the line after it.
      const discountMinor = 0;
      const lineTotalMinor = variant.price * item.quantity - discountMinor;

      group.items.push({
        product,
        variant,
        quantity: item.quantity,
        unitPriceMinor: variant.price,
        discountMinor,
        lineTotalMinor,
      });
      group.subtotal += lineTotalMinor;
    }

    if (strict && unavailable.length > 0) {
      throw new AppError('PRODUCT_UNAVAILABLE', 'Some items in your cart are no longer available', {
        details: unavailable,
      });
    }

    for (const group of groups.values()) {
      const rates = group.store.shippingRates ?? {};
      const fee = typeof rates.get === 'function' ? rates.get(governorate) : rates[governorate];

      if (fee == null) {
        throw new AppError(
          'SHIPPING_NOT_AVAILABLE',
          `${group.store.name} does not ship to this governorate yet`,
          {
            details: [
              {
                field: 'address.governorate',
                message: `${group.store.name} has no shipping rate for ${governorate}`,
              },
            ],
          },
        );
      }

      group.shippingFee = fee;
      // The wait the store promises, so the buyer sees it before confirming
      // (OPEN-07). A store that has not set one says nothing rather than
      // inventing a date.
      group.deliveryDays = group.store.shippingDuration
        ? {
            minDays: group.store.shippingDuration.minDays ?? null,
            maxDays: group.store.shippingDuration.maxDays ?? null,
          }
        : null;
    }

    return { groups: [...groups.values()], unavailable };
  }

  async function resolveAddress({ user, data }) {
    if (data.address) return data.address;

    const address = await Address.findOne({ _id: data.addressId, customer: idOf(user) });
    if (!address) throw new AppError('NOT_FOUND', 'Address not found');

    return address;
  }

  async function loadDetail(orderId) {
    const [order, sellerOrders, shipments, transitions] = await Promise.all([
      Order.findById(orderId),
      SellerOrder.find({ order: orderId }).populate('store', 'name slug').sort({ createdAt: 1 }),
      Shipment.find({ order: orderId }),
      OrderTransition.find({ order: orderId }).sort({ createdAt: 1 }),
    ]);

    if (!order) throw new AppError('NOT_FOUND', 'Order not found');

    const tracking = await trackingForShipments(shipments.map((shipment) => shipment._id));

    return { order, sellerOrders, shipments, transitions, tracking };
  }

  async function replay({ order, requestHash }) {
    if (order.requestHash !== requestHash) {
      throw new AppError(
        'IDEMPOTENCY_KEY_REUSED',
        'This Idempotency-Key was already used for a different order',
      );
    }

    return { order: await loadDetail(order._id), replayed: true };
  }

  /**
   * Prices the buyer's cart for a governorate without creating an order. It runs
   * the same priceLines() the checkout runs, so a quote cannot promise a total
   * the checkout will not charge; only the strictness differs. A quote reports
   * the lines it cannot price instead of refusing the whole cart, because that
   * is what the buyer needs to see and fix.
   */
  async function quote({ user, governorate, couponCode }) {
    const cart = await Cart.findOne({ customer: idOf(user) });
    const items = cart?.items ?? [];

    if (items.length === 0) throw new AppError('CART_EMPTY', 'Your cart is empty');

    const { groups, unavailable } = await priceLines({ cart, governorate, strict: false });
    const subtotalMinor = groups.reduce((total, group) => total + group.subtotal, 0);

    /* The coupon is priced here by the same function the checkout uses, so the
       total on the page is the total the order will charge. A code the buyer
       cannot use is reported beside the price rather than thrown, because the
       rest of the quote is still worth showing. */
    let coupon = null;
    let couponError = null;

    if (couponCode) {
      try {
        const applied = await coupons.quote({
          code: couponCode,
          userId: idOf(user),
          subtotalMinor,
        });
        coupon = { code: applied.coupon.code, discountMinor: applied.discountMinor };
      } catch (error) {
        if (!(error instanceof AppError)) throw error;
        couponError = error.code;
      }
    }

    return {
      quote: {
        governorate,
        coupon,
        couponError,
        stores: groups.map((group) => ({
          store: group.store,
          subtotal: group.subtotal,
          shippingFee: group.shippingFee,
          deliveryDays: group.deliveryDays,
          items: group.items,
        })),
        unavailable,
      },
    };
  }

  /**
   * The checkout. One transaction covers the stock deduction, the parent
   * order, one seller order and one shipment per store, the inventory
   * movements and the empty cart: either the whole order exists or none of it
   * does.
   *
   * The stock guard is in the update itself (`stock: { $gte: quantity }`), not
   * in a read before it, so the same last unit cannot be sold twice: the
   * second update matches nothing and aborts the transaction.
   */
  async function checkout({ user, idempotencyKey, data }) {
    const customer = idOf(user);
    const cart = await Cart.findOne({ customer });
    const items = cart?.items ?? [];

    // The key is checked before the cart: a retry after a successful checkout
    // finds an empty cart, and that retry must still answer with the order it
    // already created rather than with "your cart is empty".
    const existing = await Order.findOne({ customer, idempotencyKey });
    if (existing) {
      if (items.length > 0) {
        const address = await resolveAddress({ user, data });
        const requestHash = requestFingerprint({
          address,
          note: data.note,
          contactPhone: data.contactPhone,
          items,
        });
        if (requestHash !== existing.requestHash) {
          throw new AppError(
            'IDEMPOTENCY_KEY_REUSED',
            'This Idempotency-Key was already used for a different order',
          );
        }
      }

      return { order: await loadDetail(existing._id), replayed: true };
    }

    if (items.length === 0) throw new AppError('CART_EMPTY', 'Your cart is empty');

    const address = await resolveAddress({ user, data });
    const requestHash = requestFingerprint({
      address,
      note: data.note,
      contactPhone: data.contactPhone,
      items,
    });
    const { groups } = await priceLines({ cart, governorate: address.governorate });

    const session = await mongoose.startSession();
    let orderId;
    // Rows written inside the transaction, emailed after it commits: a
    // notification and the status it describes are committed together.
    const notifications = [];

    try {
      await session.withTransaction(async () => {
        for (const group of groups) {
          for (const line of group.items) {
            const updated = await Product.findOneAndUpdate(
              {
                _id: line.product._id,
                variants: {
                  $elemMatch: {
                    _id: line.variant._id,
                    isActive: true,
                    stock: { $gte: line.quantity },
                  },
                },
              },
              { $inc: { 'variants.$.stock': -line.quantity } },
              { new: true, session },
            );

            if (!updated) {
              throw new AppError(
                'OUT_OF_STOCK',
                `${line.product.name?.ar ?? 'An item'} just went out of stock`,
                {
                  details: [
                    {
                      field: 'items',
                      message: `${line.variant.sku} does not have ${line.quantity} left`,
                    },
                  ],
                },
              );
            }

            const variant = updated.variants.id(line.variant._id);

            await inventory.record({
              store: group.store._id,
              product: line.product._id,
              variantId: line.variant._id,
              sku: variant.sku,
              delta: -line.quantity,
              stockAfter: variant.stock,
              reason: 'order',
              actor: user,
              session,
            });
          }
        }

        const number = await nextNumber({ session });
        const subtotal = sumMoney(groups.map((group) => group.subtotal));
        const shippingTotal = sumMoney(groups.map((group) => group.shippingFee));
        // A coupon is checked again here, inside the transaction and against the
        // price this buyer is actually charged, never against a price a cart
        // screen saw earlier.
        const applied = data.couponCode
          ? await coupons.quote({
              code: data.couponCode,
              userId: customer,
              subtotalMinor: subtotal,
            })
          : null;
        const couponDiscount = applied?.discountMinor ?? 0;
        const shares = allocateDiscount(groups, couponDiscount);
        // Phase 1 has no tax and the field is written anyway (OPEN-13): a rate
        // that arrives later applies to new orders, never to a migration.
        const taxMinor = 0;
        const itemsCount = groups.reduce(
          (total, group) => total + group.items.reduce((count, line) => count + line.quantity, 0),
          0,
        );

        const [order] = await Order.create(
          [
            {
              number,
              customer,
              address: addressSnapshot(address),
              contactPhone: data.contactPhone,
              customerEmail: user.email,
              note: data.note,
              itemsCount,
              subtotal,
              shippingTotal,
              taxMinor,
              couponCode: applied?.coupon.code ?? null,
              couponDiscount,
              grandTotal: subtotal - couponDiscount + shippingTotal + taxMinor,
              currency: CURRENCY,
              idempotencyKey,
              requestHash,
            },
          ],
          { session },
        );

        // Spending the coupon belongs to the same transaction: an order that
        // rolls back must not leave a use behind.
        if (applied) {
          await coupons.commit({
            coupon: applied.coupon,
            userId: customer,
            orderId: order._id,
            amountMinor: couponDiscount,
            session,
          });
        }

        // The commission is frozen here, at checkout, from the rate in force
        // for that seller today: a later rate change never rewrites this order.
        const at = new Date();
        const rates = new Map();
        let index = 0;

        for (const group of groups) {
          index += 1;

          const sellerKey = String(group.store.owner);
          if (!rates.has(sellerKey)) {
            rates.set(
              sellerKey,
              await ledger.resolveRate({ seller: group.store.owner, at, session }),
            );
          }
          const commissionRate = rates.get(sellerKey);
          // What this store is actually paid for its goods after its share of
          // the coupon: the commission is charged on that, not on list price.
          const storeDiscount = shares.get(String(group.store._id)) ?? 0;
          const payable = group.subtotal - storeDiscount;
          const commissionAmount = ledger.commissionFor({
            base: payable,
            rateBps: commissionRate.rateBps,
          });

          const [sellerOrder] = await SellerOrder.create(
            [
              {
                order: order._id,
                store: group.store._id,
                seller: group.store.owner,
                number: `${number}-${index}`,
                items: group.items.map((line) => ({
                  product: line.product._id,
                  variantId: line.variant._id,
                  name: { ar: line.product.name.ar, en: line.product.name.en },
                  sku: line.variant.sku,
                  attributes: attributesOf(line.variant),
                  image: line.product.images?.[0]?.url,
                  unitPriceMinor: line.unitPriceMinor,
                  quantity: line.quantity,
                  discountMinor: line.discountMinor,
                  lineTotalMinor: line.lineTotalMinor,
                })),
                subtotal: payable,
                shippingFee: group.shippingFee,
                taxMinor,
                discountMinor: storeDiscount,
                couponCode: applied?.coupon.code ?? null,
                total: payable + group.shippingFee + taxMinor,
                deliveryDuration: group.deliveryDays ?? undefined,
                commissionBase: payable,
                commissionRateBps: commissionRate.rateBps,
                commissionAmount,
                shippingAddress: addressSnapshot(address),
                contactPhone: data.contactPhone,
              },
            ],
            { session },
          );

          await Shipment.create(
            [
              {
                order: order._id,
                sellerOrder: sellerOrder._id,
                store: group.store._id,
                governorate: address.governorate,
                shippingFee: group.shippingFee,
              },
            ],
            { session },
          );

          await OrderTransition.create(
            [
              {
                order: order._id,
                sellerOrder: sellerOrder._id,
                from: 'none',
                to: SELLER_ORDER_STATUS.PENDING,
                actor: customer,
                actorRole: 'customer',
              },
            ],
            { session },
          );

          notifications.push(
            await notifier.orderStatus({
              sellerOrder,
              store: group.store,
              status: SELLER_ORDER_STATUS.PENDING,
              session,
            }),
          );

          // The seller's own copy of the same moment: the work starts here, and
          // until now nothing told them it had.
          notifications.push(
            ...(await notifier.newOrder({
              sellerOrder,
              store: group.store,
              order,
              customerName: user?.name ?? null,
              session,
            })),
          );
        }

        await Cart.updateOne({ _id: cart._id }, { $set: { items: [] } }, { session });

        orderId = order._id;
      });
    } catch (error) {
      // Two checkouts with the same key at the same moment: the unique index
      // lets exactly one through, and the loser answers with the winner's order.
      if (error?.code === 11000) {
        const winner = await Order.findOne({ customer, idempotencyKey });
        if (winner) return replay({ order: winner, requestHash });

        throw new AppError('DUPLICATE_KEY', 'The order could not be created, try again');
      }

      throw error;
    } finally {
      await session.endSession();
    }

    // The commit is done and the answer is owed now; the email is not.
    notifier.dispatchAfterCommit(notifications);

    return { order: await loadDetail(orderId), replayed: false };
  }

  /**
   * The parent order has no status of its own, but it does own the totals and
   * the money state, and those have to follow the parts: when one seller
   * cancels, the buyer's total drops to what is still coming (OPEN-08).
   */
  async function refreshParent({ orderId, session }) {
    const sellerOrders = await SellerOrder.find({ order: orderId }).session(session);
    const live = sellerOrders.filter(
      (sellerOrder) => sellerOrder.status !== SELLER_ORDER_STATUS.CANCELLED,
    );

    const subtotal = sumMoney(live.map((sellerOrder) => sellerOrder.subtotal));
    const shippingTotal = sumMoney(live.map((sellerOrder) => sellerOrder.shippingFee));
    const taxMinor = sumMoney(live.map((sellerOrder) => sellerOrder.taxMinor ?? 0));
    const itemsCount = live.reduce(
      (total, sellerOrder) =>
        total + sellerOrder.items.reduce((count, item) => count + item.quantity, 0),
      0,
    );

    await Order.updateOne(
      { _id: orderId },
      {
        $set: {
          subtotal,
          shippingTotal,
          taxMinor,
          grandTotal: subtotal + shippingTotal + taxMinor,
          itemsCount,
          paymentStatus: computePaymentStatus(live.map((sellerOrder) => sellerOrder.paymentStatus)),
        },
      },
      { session },
    );
  }

  async function restoreStock({ sellerOrder, session, actor, reason }) {
    if (sellerOrder.stockRestoredAt) return;

    for (const item of sellerOrder.items) {
      const updated = await Product.findOneAndUpdate(
        { _id: item.product, 'variants._id': item.variantId },
        { $inc: { 'variants.$.stock': item.quantity } },
        { new: true, session },
      );

      // The product was deleted since the order was placed: there is no shelf
      // to put the units back on.
      if (!updated) continue;

      const variant = updated.variants.id(item.variantId);

      await inventory.record({
        store: sellerOrder.store,
        product: item.product,
        variantId: item.variantId,
        sku: variant.sku,
        delta: item.quantity,
        stockAfter: variant.stock,
        reason,
        note: `Seller order ${sellerOrder.number}`,
        actor,
        session,
      });
    }

    await SellerOrder.updateOne(
      { _id: sellerOrder._id },
      { $set: { stockRestoredAt: new Date() } },
      { session },
    );
  }

  async function applyShipment({ sellerOrder, to, shipping, reason, session }) {
    const set = {};

    if (shipping?.shippingCompany) set.shippingCompany = shipping.shippingCompany;
    if (shipping?.trackingNumber) set.trackingNumber = shipping.trackingNumber;
    if (shipping?.trackingUrl) set.trackingUrl = shipping.trackingUrl;

    if (to === SELLER_ORDER_STATUS.SHIPPED) {
      set.status = SHIPMENT_STATUS.SHIPPED;
      set.shippedAt = new Date();
    }

    if (to === SELLER_ORDER_STATUS.DELIVERED) {
      set.status = SHIPMENT_STATUS.DELIVERED;
      set.deliveredAt = new Date();
    }

    if (to === SELLER_ORDER_STATUS.DELIVERY_FAILED) {
      set.status = SHIPMENT_STATUS.FAILED;
      set.failedReason = reason;
    }

    if (to === SELLER_ORDER_STATUS.RETURNED) set.status = SHIPMENT_STATUS.RETURNED;
    if (to === SELLER_ORDER_STATUS.CANCELLED) set.status = SHIPMENT_STATUS.CANCELLED;

    if (Object.keys(set).length === 0) return;

    await Shipment.updateOne({ sellerOrder: sellerOrder._id }, { $set: set }, { session });
  }

  /**
   * One transition, one transaction, one log entry. The status is written with
   * a filter on the status it was read at, so two people pressing "confirm" at
   * the same time cannot both succeed.
   */
  async function transition({
    sellerOrderId,
    to,
    actor,
    role,
    reason,
    shipping,
    collectedAmount,
    store,
  }) {
    const session = await mongoose.startSession();
    let updatedId;
    const notifications = [];

    try {
      await session.withTransaction(async () => {
        const query = { _id: sellerOrderId };
        if (role === 'seller') query.seller = idOf(actor);
        if (store) query.store = store._id;

        const sellerOrder = await SellerOrder.findOne(query).session(session);
        if (!sellerOrder) throw new AppError('NOT_FOUND', 'Order not found');

        assertMove(sellerOrder.status, to, role);

        if (
          to === SELLER_ORDER_STATUS.SHIPPED &&
          !(shipping?.shippingCompany && shipping?.trackingNumber)
        ) {
          throw new AppError(
            'TRACKING_REQUIRED',
            'A shipped order needs the shipping company and a tracking number',
          );
        }

        // A store that registered its couriers can only ship with one of them,
        // and the tracking link comes from that courier's pattern.
        let trackingUrl;

        if (to === SELLER_ORDER_STATUS.SHIPPED) {
          const store = await Store.findById(sellerOrder.store).session(session);
          const companies = store?.shippingCompanies ?? [];

          const chosen = companies.find((company) => company.name === shipping.shippingCompany);

          if (companies.length > 0 && !chosen) {
            throw new AppError(
              'SHIPPING_COMPANY_UNKNOWN',
              'Choose a shipping company from your own list',
              {
                details: [
                  { field: 'shippingCompany', message: 'Not one of your shipping companies' },
                ],
              },
            );
          }

          if (chosen?.trackingUrlPattern) {
            trackingUrl = chosen.trackingUrlPattern.replace('{tracking}', shipping.trackingNumber);
          }
        }

        const set = { status: to, statusChangedAt: new Date() };

        if (to === SELLER_ORDER_STATUS.CANCELLED) {
          set.cancelledBy = role;
          set.cancelReason = reason;
        }

        if (to === SELLER_ORDER_STATUS.DELIVERED) {
          const amount = collectedAmount ?? sellerOrder.total;

          if (amount !== sellerOrder.total) {
            throw new AppError(
              'PAYMENT_AMOUNT_INVALID',
              'The collected amount must match the order total',
              {
                details: [
                  {
                    field: 'collectedAmount',
                    message: `This order collects ${sellerOrder.total} piasters in cash on delivery`,
                  },
                ],
              },
            );
          }

          set.paymentStatus = PAYMENT_STATUS.COLLECTED;
          set.collectedAmount = amount;
          set.collectedAt = new Date();
          set.deliveredAt = new Date();
        }

        const from = sellerOrder.status;
        const updated = await SellerOrder.findOneAndUpdate(
          { _id: sellerOrder._id, status: from },
          { $set: set },
          { new: true, session },
        );

        if (!updated) {
          throw new AppError(
            'INVALID_STATE_TRANSITION',
            'This order changed while you were updating it, load it again',
          );
        }

        await OrderTransition.create(
          [
            {
              order: updated.order,
              sellerOrder: updated._id,
              from,
              to,
              actor: idOf(actor),
              actorRole: role,
              reason,
              metadata: shipping && Object.keys(shipping).length > 0 ? shipping : undefined,
            },
          ],
          { session },
        );

        // The customer hears about every step, from the confirmation to the
        // delivery, in the same transaction that moved the order.
        notifications.push(
          await notifier.orderStatus({
            sellerOrder: updated,
            store,
            status: to,
            reason,
            shipping: { ...shipping, trackingUrl },
            session,
          }),
        );

        // The seller's own moves are not news to them; someone else's are. And a
        // shop closing an order is the desk's business either way.
        if (role !== 'seller') {
          notifications.push(
            ...(await notifier.sellerOrderStatus({
              sellerOrder: updated,
              store,
              status: to,
              reason,
              actorRole: role,
              session,
            })),
          );
        } else if (
          to === SELLER_ORDER_STATUS.CANCELLED ||
          to === SELLER_ORDER_STATUS.RETURNED
        ) {
          notifications.push(
            ...(await notifier.orderEventForAdmins({
              sellerOrder: updated,
              store,
              status: to,
              reason,
              session,
            })),
          );
        }

        await applyShipment({
          sellerOrder: updated,
          to,
          shipping: { ...shipping, trackingUrl },
          reason,
          session,
        });

        // The cash was collected and the commission became a receivable in the
        // same moment: both entries are posted inside this transaction, so the
        // ledger can never know about a delivery the order does not have.
        if (to === SELLER_ORDER_STATUS.DELIVERED) {
          await ledger.postCollection({ sellerOrder: updated, actor, session });
        }

        if (STOCK_RESTORING_STATUSES.includes(to)) {
          await restoreStock({
            sellerOrder: updated,
            session,
            actor,
            reason: to === SELLER_ORDER_STATUS.RETURNED ? 'return' : 'order_cancelled',
          });
        }

        // The best-sellers shelf reads this counter, so it moves in the same
        // transaction as the status it belongs to: an order that did not
        // commit cannot leave a count behind.
        if (to === SELLER_ORDER_STATUS.DELIVERED) {
          await countSale({ sellerOrder: updated, direction: 1, session });
        }

        if (to === SELLER_ORDER_STATUS.RETURNED) {
          await countSale({ sellerOrder: updated, direction: -1, session });
        }

        await refreshParent({ orderId: updated.order, session });

        updatedId = updated._id;
      });
    } finally {
      await session.endSession();
    }

    // The commit is done and the answer is owed now; the email is not.
    notifier.dispatchAfterCommit(notifications);

    return loadSellerOrder(updatedId);
  }

  /** Newest first: the buyer reads the last thing that happened to the parcel. */
  async function trackingForShipments(shipmentIds) {
    if (!shipmentIds || shipmentIds.length === 0) return [];

    return ShipmentEvent.find({ shipment: { $in: shipmentIds } }).sort({ occurredAt: -1 });
  }

  /**
   * The parcel trail. Whoever is looking at the courier's page records what it
   * says, and that is all this does: it never writes the order status, the
   * payment status or a ledger entry. A courier calling a parcel delivered is
   * not cash in hand, and only the seller's own transition moves money.
   */
  async function recordTracking({ sellerOrderId, store, actor, role, input }) {
    const session = await mongoose.startSession();
    const notifications = [];

    try {
      await session.withTransaction(async () => {
        const query = { _id: sellerOrderId };
        if (store) query.store = store._id;

        const sellerOrder = await SellerOrder.findOne(query).session(session);
        if (!sellerOrder) throw new AppError('NOT_FOUND', 'Order not found');

        if (!TRACKING_OPEN_ORDER_STATUSES.includes(sellerOrder.status)) {
          throw new AppError(
            'INVALID_STATE_TRANSITION',
            'Tracking is recorded only while the parcel is on its way',
          );
        }

        const shipment = await Shipment.findOne({ sellerOrder: sellerOrder._id }).session(session);
        if (!shipment) throw new AppError('NOT_FOUND', 'Shipment not found');

        assertTrackingOpen(shipment);

        const occurredAt = input.occurredAt ? new Date(input.occurredAt) : new Date();

        await ShipmentEvent.create(
          [
            {
              shipment: shipment._id,
              sellerOrder: sellerOrder._id,
              store: sellerOrder.store,
              status: input.status,
              note: input.note,
              location: input.location,
              source: role === 'admin' ? 'admin' : 'seller',
              actor: idOf(actor),
              actorRole: role,
              occurredAt,
            },
          ],
          { session },
        );

        await Shipment.updateOne(
          { _id: shipment._id },
          { $set: { trackingStatus: input.status, trackingUpdatedAt: occurredAt } },
          { session },
        );

        // The courier's own steps are a second chain, and the customer follows
        // both: "shipped" is the seller handing the parcel over, "in transit"
        // is the parcel moving.
        notifications.push(
          await notifier.shipmentStatus({
            sellerOrder,
            store,
            shipment,
            status: input.status,
            note: input.note,
            session,
          }),
        );
      });
    } finally {
      await session.endSession();
    }

    // The commit is done and the answer is owed now; the email is not.
    notifier.dispatchAfterCommit(notifications);

    return loadSellerOrder(sellerOrderId);
  }

  async function loadSellerOrder(sellerOrderId) {
    // The buyer rides along: a seller handling an order is exactly who needs to
    // reach them, and the thread is started from this screen.
    const sellerOrder = await SellerOrder.findById(sellerOrderId)
      .populate('store', 'name slug')
      .populate({
        path: 'order',
        select: 'customer',
        populate: { path: 'customer', select: 'name' },
      });
    if (!sellerOrder) throw new AppError('NOT_FOUND', 'Order not found');

    const [shipment, transitions] = await Promise.all([
      Shipment.findOne({ sellerOrder: sellerOrder._id }),
      OrderTransition.find({ sellerOrder: sellerOrder._id }).sort({ createdAt: 1 }),
    ]);

    const tracking = shipment ? await trackingForShipments([shipment._id]) : [];

    return { sellerOrder, shipment, transitions, tracking };
  }

  async function listMine({ user, page, limit }) {
    const customer = idOf(user);
    const query = { customer };

    const [orders, total] = await Promise.all([
      Order.find(query)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Order.countDocuments(query),
    ]);

    const sellerOrders = await SellerOrder.find({
      order: { $in: orders.map((order) => order._id) },
    }).populate('store', 'name slug');

    const byOrder = new Map();
    for (const sellerOrder of sellerOrders) {
      const key = String(sellerOrder.order);
      if (!byOrder.has(key)) byOrder.set(key, []);
      byOrder.get(key).push(sellerOrder);
    }

    return {
      orders: orders.map((order) => ({
        order,
        sellerOrders: byOrder.get(String(order._id)) ?? [],
      })),
      meta: { page, limit, total, pages: Math.ceil(total / limit) },
    };
  }

  async function getMine({ user, orderId }) {
    const order = await Order.findOne({ _id: orderId, customer: idOf(user) });
    if (!order) throw new AppError('NOT_FOUND', 'Order not found');

    return loadDetail(order._id);
  }

  /**
   * The order a checkout key already made, or nothing.
   *
   * This is the question a client asks when the answer to its checkout never
   * arrived: the order can exist under that key even though the browser gave up
   * waiting for it. Scoped to the caller, so a key is only ever answered to the
   * customer who sent it.
   */
  async function findMineByKey({ user, idempotencyKey }) {
    const order = await Order.findOne({ customer: idOf(user), idempotencyKey });
    if (!order) return null;

    return loadDetail(order._id);
  }

  /** A customer cancels whatever has not shipped; the rest of the order stands. */
  async function cancelMine({ user, orderId, reason }) {
    const order = await Order.findOne({ _id: orderId, customer: idOf(user) });
    if (!order) throw new AppError('NOT_FOUND', 'Order not found');

    const sellerOrders = await SellerOrder.find({ order: order._id });
    const cancellable = sellerOrders.filter((sellerOrder) =>
      CANCELLABLE_STATUSES.includes(sellerOrder.status),
    );

    if (cancellable.length === 0) {
      throw new AppError(
        'ORDER_NOT_CANCELLABLE',
        'This order has already shipped, so it can no longer be cancelled',
      );
    }

    for (const sellerOrder of cancellable) {
      await transition({
        sellerOrderId: sellerOrder._id,
        to: SELLER_ORDER_STATUS.CANCELLED,
        actor: user,
        role: 'customer',
        // No invented sentence here: the buyer's screen says who cancelled in
        // its own words, and a reason the person typed is the only text stored.
        reason: reason ?? null,
      });
    }

    return loadDetail(order._id);
  }

  async function listForStore({ store, status, paymentStatus, q, from, to, page, limit }) {
    const query = { store: store._id };
    if (status) query.status = status;
    if (paymentStatus) query.paymentStatus = paymentStatus;

    if (from || to) {
      query.createdAt = {};
      if (from) query.createdAt.$gte = from;
      // The seller asked for a day, so the last day is included whole.
      if (to) query.createdAt.$lt = new Date(to.getTime() + 24 * 60 * 60 * 1000);
    }

    if (q) {
      const pattern = new RegExp(escapeRegex(q), 'i');

      // The buyer's name and the parent order's number live on the order, not on
      // the seller's part of it, so those matches are resolved first and the
      // seller order is then matched through them.
      const parents = await Order.find({
        $or: [{ number: pattern }, { 'address.recipientName': pattern }],
      }).select('_id');

      query.$or = [
        { number: pattern },
        { contactPhone: pattern },
        { order: { $in: parents.map((order) => order._id) } },
      ];
    }

    const [sellerOrders, total] = await Promise.all([
      SellerOrder.find(query)
        /* The row carries the store it belongs to, and the seller's own list is
           where that shape is read first: without the populate the serializer
           gets a bare ObjectId and writes a null name and slug. */
        .populate('store', 'name slug')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      SellerOrder.countDocuments(query),
    ]);

    const orders = await Order.find({
      _id: { $in: sellerOrders.map((sellerOrder) => sellerOrder.order) },
    }).select('number customer address');

    const byId = new Map(orders.map((order) => [String(order._id), order]));

    return {
      sellerOrders: sellerOrders.map((sellerOrder) => ({
        sellerOrder,
        order: byId.get(String(sellerOrder.order)),
      })),
      meta: { page, limit, total, pages: Math.ceil(total / limit) },
    };
  }

  async function getForStore({ store, sellerOrderId }) {
    const sellerOrder = await SellerOrder.findOne({ _id: sellerOrderId, store: store._id });
    if (!sellerOrder) throw new AppError('NOT_FOUND', 'Order not found');

    const detail = await loadSellerOrder(sellerOrder._id);
    const order = await Order.findById(sellerOrder.order).select('number address note createdAt');

    return { ...detail, order };
  }

  async function listForAdmin({ status, paymentStatus, store, page, limit }) {
    const query = {};
    if (status) query.status = status;
    if (paymentStatus) query.paymentStatus = paymentStatus;
    if (store) query.store = store;

    const [sellerOrders, total] = await Promise.all([
      SellerOrder.find(query)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('store', 'name slug'),
      SellerOrder.countDocuments(query),
    ]);

    const orders = await Order.find({
      _id: { $in: sellerOrders.map((sellerOrder) => sellerOrder.order) },
    }).populate('customer', 'name email');

    const byId = new Map(orders.map((order) => [String(order._id), order]));

    return {
      sellerOrders: sellerOrders.map((sellerOrder) => ({
        sellerOrder,
        order: byId.get(String(sellerOrder.order)),
      })),
      meta: { page, limit, total, pages: Math.ceil(total / limit) },
    };
  }

  /** Admin detail: the seller order plus the parent order it belongs to. */
  async function getForAdmin({ sellerOrderId }) {
    const detail = await loadSellerOrder(sellerOrderId);
    const order = await Order.findById(detail.sellerOrder.order)
      .populate('customer', 'name email')
      .select('number address note createdAt');

    return { ...detail, order };
  }

  return {
    quote,
    checkout,
    listMine,
    getMine,
    findMineByKey,
    cancelMine,
    listForStore,
    getForStore,
    listForAdmin,
    getForAdmin,
    transition,
    recordTracking,
    loadDetail,
  };
}
