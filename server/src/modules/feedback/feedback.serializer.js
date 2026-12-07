/**
 * A message as the admin desk reads it.
 *
 * The sender's address is here because the desk may want to answer them; it is
 * the same address they typed or the one their account carries, never anything
 * derived from an order.
 */
export function serializeFeedback(row) {
  if (!row) return null;

  return {
    id: String(row._id),
    email: row.email,
    name: row.name ?? null,
    type: row.type,
    message: row.message,
    page: row.page ?? null,
    status: row.status,
    adminNote: row.adminNote ?? null,
    createdAt: row.createdAt,
    handledAt: row.handledAt ?? null,
  };
}
