import { request, requestPage } from '../lib/api';

/**
 * The buyer's way into a return.
 *
 * The server owns every rule: a parcel can go back only after it was delivered,
 * only inside the fourteen days the law gives, and only once. These calls carry
 * the question and the answer; the screens show what came back instead of
 * deciding any of it themselves.
 */
export function openReturn({ sellerOrderId, reason, note }) {
  return request('/api/v1/returns', {
    method: 'POST',
    body: { sellerOrderId, reason, ...(note ? { note } : {}) },
    timeout: 15000,
  }).then((data) => data.return);
}

export function loadReturns({ status, page = 1, limit = 20 } = {}) {
  const query = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (status) query.set('status', status);

  return requestPage('/api/v1/returns?' + query.toString()).then(({ data, meta }) => ({
    returns: data.returns ?? [],
    meta: meta ?? null,
  }));
}

export function loadReturn(returnId) {
  return request('/api/v1/returns/' + encodeURIComponent(returnId)).then((data) => data.return);
}

/** Only a refused return can be appealed, and the server says so too. */
export function escalateReturn(returnId, note) {
  return request('/api/v1/returns/' + encodeURIComponent(returnId) + '/escalate', {
    method: 'POST',
    body: note ? { note } : {},
  }).then((data) => data.return);
}
