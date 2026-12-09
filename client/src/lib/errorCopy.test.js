import { describe, expect, it } from 'vitest';

import { adminMessage, fieldErrors } from './adminError';
import { ApiError } from './api';
import { sellerMessage } from './sellerError';

const t = (key) => key;

describe('admin error messages', () => {
  it('gives a generic line for anything that is not an API error', () => {
    expect(adminMessage(new Error('boom'))).toContain('مش متوقعة');
    expect(adminMessage(null)).toContain('مش متوقعة');
  });

  it('names the missing upload settings and passes nothing else of the server through', () => {
    const named = adminMessage(
      new ApiError('x', { status: 503, code: 'IMAGE_UPLOAD_UNAVAILABLE', details: [{ field: 'CLOUDINARY_KEY' }, { field: 'CLOUDINARY_SECRET' }] }),
    );
    expect(named).toContain('CLOUDINARY_KEY و CLOUDINARY_SECRET');

    expect(
      adminMessage(new ApiError('x', { status: 503, code: 'IMAGE_UPLOAD_UNAVAILABLE' })),
    ).toBe('رفع الصور مش متظبط على السيرفر.');
  });

  it('maps known codes and statuses, then the first field message, then the server text', () => {
    expect(adminMessage(new ApiError('x', { code: 'RATE_LIMITED' }))).toContain('محاولات كتير');
    expect(adminMessage(new ApiError('x', { code: 'NETWORK' }))).toContain('نوصل بالسيرفر');
    expect(adminMessage(new ApiError('x', { status: 403, code: 'FORBIDDEN' }))).toContain('مش أدمن');
    expect(
      adminMessage(new ApiError('x', { status: 422, code: 'V', details: [{ field: 'a', message: 'Too short' }] })),
    ).toBe('Too short');
    expect(adminMessage(new ApiError('plain server text', { status: 500, code: 'X' }))).toBe('plain server text');
  });

  it('keys field errors by the form field and keeps the first one per field', () => {
    const error = new ApiError('x', {
      status: 422,
      details: [
        { field: 'body.title', message: 'first' },
        { field: 'title', message: 'second' },
        { field: '', message: 'no field' },
      ],
    });

    expect(fieldErrors(error)).toEqual({ title: 'first' });
    expect(fieldErrors(new Error('x'))).toEqual({});
  });
});

describe('seller error messages', () => {
  it('maps the codes a seller can act on', () => {
    expect(sellerMessage(new ApiError('x', { code: 'INVALID_STATE_TRANSITION' }), t)).toBe('bo.order.stateChanged');
    expect(sellerMessage(new ApiError('x', { code: 'TRACKING_REQUIRED' }), t)).toBe('bo.order.trackingRequired');
    expect(sellerMessage(new ApiError('x', { code: 'RATE_LIMITED' }), t)).toBe('bo.order.tooMany');
    expect(sellerMessage(new ApiError('x', { code: 'NETWORK' }), t)).toBe('bo.order.serverUnreachable');
  });

  it('points at the field on a 422 and otherwise says it in the app words, never the server English', () => {
    expect(
      sellerMessage(new ApiError('Some English', { status: 422, code: 'V', details: [{ field: 'trackingNumber' }] }), t),
    ).toBe('bo.err.checkFields');
    expect(sellerMessage(new ApiError('Some English', { status: 500, code: 'X' }), t)).toBe('bo.err.serverBusy');
    expect(sellerMessage(new ApiError('Some English', { status: 403, code: 'X' }), t)).toBe('bo.order.notAllowed');
    expect(sellerMessage(new Error('x'), t)).toBe('bo.err.generic');
  });
});
