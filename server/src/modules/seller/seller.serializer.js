function idOf(value) {
  if (value == null) return null;
  if (typeof value === 'object' && (value._id ?? value.id)) return String(value._id ?? value.id);
  return String(value);
}

export function serializeApplication(profile) {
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
    payoutMethod: profile.payoutMethod
      ? {
          type: profile.payoutMethod.type,
          accountName: profile.payoutMethod.accountName,
          accountNumber: profile.payoutMethod.accountNumber,
        }
      : null,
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

  return {
    id: String(store._id),
    name: store.name,
    slug: store.slug,
    description: store.description ?? null,
    phone: store.phone ?? null,
    status: store.status,
    statusReason: store.statusReason ?? null,
    statusChangedAt: store.statusChangedAt,
    createdAt: store.createdAt,
    updatedAt: store.updatedAt,
  };
}
