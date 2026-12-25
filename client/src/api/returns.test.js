import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../lib/api', () => ({ request: vi.fn(), requestPage: vi.fn() }));

const { request, requestPage } = await import('../lib/api');
const returns = await import('./returns');

beforeEach(() => {
  vi.resetAllMocks();
  request.mockResolvedValue({});
  requestPage.mockResolvedValue({ data: { returns: [] }, meta: { total: 0 } });
});

describe("the buyer's returns", () => {
  it('opens a return with the seller order and the reason, and leaves an empty note out', async () => {
    request.mockResolvedValue({ return: { id: 'r1' } });

    expect(await returns.openReturn({ sellerOrderId: 's1', reason: 'defective' })).toEqual({
      id: 'r1',
    });
    expect(request).toHaveBeenLastCalledWith('/api/v1/returns', {
      method: 'POST',
      body: { sellerOrderId: 's1', reason: 'defective' },
      timeout: 15000,
    });

    await returns.openReturn({ sellerOrderId: 's1', reason: 'changed_mind', note: 'مقاسة غلط' });
    expect(request).toHaveBeenLastCalledWith('/api/v1/returns', {
      method: 'POST',
      body: { sellerOrderId: 's1', reason: 'changed_mind', note: 'مقاسة غلط' },
      timeout: 15000,
    });
  });

  it('asks for a page of returns and keeps the total the server sent', async () => {
    requestPage.mockResolvedValue({ data: { returns: [{ id: 'r1' }] }, meta: { total: 7 } });

    expect(await returns.loadReturns({ status: 'requested', page: 2, limit: 10 })).toEqual({
      returns: [{ id: 'r1' }],
      meta: { total: 7 },
    });
    expect(requestPage).toHaveBeenLastCalledWith(
      '/api/v1/returns?page=2&limit=10&status=requested',
    );
  });

  it('reads one return and appeals a refusal with or without a note', async () => {
    request.mockResolvedValue({ return: { id: 'r1', status: 'escalated' } });

    expect(await returns.loadReturn('r1')).toEqual({ id: 'r1', status: 'escalated' });
    expect(request).toHaveBeenLastCalledWith('/api/v1/returns/r1');

    await returns.escalateReturn('r1');
    expect(request).toHaveBeenLastCalledWith('/api/v1/returns/r1/escalate', {
      method: 'POST',
      body: {},
    });

    await returns.escalateReturn('r1', 'العلبة كانت مفتوحة');
    expect(request).toHaveBeenLastCalledWith('/api/v1/returns/r1/escalate', {
      method: 'POST',
      body: { note: 'العلبة كانت مفتوحة' },
    });
  });
});
