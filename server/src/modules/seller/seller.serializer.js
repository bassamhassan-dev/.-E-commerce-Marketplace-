import { money } from '../../shared/money/index.js';
import { maskSecret } from '../../shared/utils/mask.js';

/**
 * The payout account number is encrypted at rest, so the caller hands the
 * serializer the decrypted value and says whether this response may carry it.
 * Only the admin route does. Everyone else gets `accountNumber: null` plus the
 * masked form, so a screen that reads the field cannot show the real number by
 * accident.
 */
function serializePayoutMethod(
  payoutMethod,
  { revealAccountNumber = false, accountNumber = null } = {},
) {
  if (!payoutMethod) return null;

  return {
    type: payoutMethod.type,
    accountName: payoutMethod.accountName,
    accountNumber: revealAccountNumber ? accountNumber : null,
    accountNumberMasked: maskSecret(accountNumber),
  };
}

/** The panel's home: counts stay plain numbers, money becomes EGP. */
export function serializeOverview(overview) {
  return {
    orders: overview.orders,
    returns: overview.returns,
    products: overview.products,
    money: {
      owedToSeller: {
        total: money(overview.money.owedToSeller.amount),
        orders: overview.money.owedToSeller.orders,
      },
      disputed: {
        total: money(overview.money.disputed.amount),
        orders: overview.money.disputed.orders,
      },
      oldest: overview.money.oldest
        ? {
            sellerOrderId: overview.money.oldest.sellerOrderId,
            number: overview.money.oldest.number,
            ageDays: overview.money.oldest.ageDays,
            amount: money(overview.money.oldest.amount),
          }
        : null,
      lastRemittance: overview.money.lastRemittance
        ? {
            id: overview.money.lastRemittance.id,
            amount: money(overview.money.lastRemittance.amount),
            status: overview.money.lastRemittance.status,
            remittedAt: overview.money.lastRemittance.remittedAt,
          }
        : null,
    },
  };
}

function idOf(value) {
  if (value == null) return null;
  if (typeof value === 'object' && (value._id ?? value.id)) return String(value._id ?? value.id);
  return String(value);
}

export function serializeApplication(profile, options = {}) {
  if (!profile) return null;

  const seller =
    profile.user && typeof profile.user === 'object' && profile.user.email
      ? {
          id: String(profile.user._id),
          name: profile.user.name,
          email: profile.user.email,
          emailVerified: Boolean(profile.user.emailVerifiedAt),
        }
      : idOf(profile.user);

  return {
    id: String(profile._id),
    status: profile.status,
    seller,
    storeName: profile.storeName,
    storeSlug: profile.storeSlug,
    storeDescription: profile.storeDescription,
    phone: profile.phone,
    payoutMethod: serializePayoutMethod(profile.payoutMethod, options),
    termsAcceptedAt: profile.termsAcceptedAt,
    submittedAt: profile.submittedAt,
    reviewedAt: profile.reviewedAt ?? null,
    decisionReason: profile.decisionReason ?? null,
    storeId: idOf(profile.store),
    createdAt: profile.createdAt,
    updatedAt: profile.updatedAt,
  };
}

export function serializeStore(store) {
  if (!store) return null;

  const shippingRates =
    store.shippingRates instanceof Map
      ? Object.fromEntries(store.shippingRates.entries())
      : (store.shippingRates ?? {});

  return {
    id: String(store._id),
    name: store.name,
    slug: store.slug,
    description: store.description ?? null,
    phone: store.phone ?? null,
    status: store.status,
    statusReason: store.statusReason ?? null,
    shippingRates,
    shippingCompanies: (store.shippingCompanies ?? []).map((company) => ({
      name: company.name,
      trackingUrlPattern: company.trackingUrlPattern ?? null,
    })),
    // What the checkout promises the buyer, and the courier the store ships
    // with unless the seller picks another one per order (OPEN-07).
    shippingDuration: store.shippingDuration
      ? {
          minDays: store.shippingDuration.minDays ?? null,
          maxDays: store.shippingDuration.maxDays ?? null,
        }
      : null,
    defaultShippingCompany: store.defaultShippingCompany ?? null,
    statusChangedAt: store.statusChangedAt,
    createdAt: store.createdAt,
    updatedAt: store.updatedAt,
  };
}
