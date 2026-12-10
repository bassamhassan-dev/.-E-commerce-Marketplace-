import { describe, expect, it, vi } from 'vitest';

const { ApiError } = await import('./api');
const { adminMessage, fieldErrors } = await import('./adminError');
const { RECONCILE_DELAYS_MS, reconcileCheckout } = await import('./checkoutReconcile');
const { imageSrcSet, imageUrl } = await import('./image');
const { sellerMessage } = await import('./sellerError');

const t = (key) => 'copy:' + key;

describe("the admin screen's error line", () => {
  it('names the setting that is missing instead of saying something went wrong', () => {
    const error = new ApiError('nope', {
      code: 'IMAGE_UPLOAD_UNAVAILABLE',
      status: 503,
      details: [{ field: 'CLOUDINARY_CLOUD_NAME' }, { field: 'CLOUDINARY_API_KEY' }, {}],
    });

    expect(adminMessage(error)).toContain('CLOUDINARY_CLOUD_NAME');
    expect(adminMessage(error)).toContain('CLOUDINARY_API_KEY');
  });

  it('still says something when the setting was not named', () => {
    const error = new ApiError('nope', { code: 'IMAGE_UPLOAD_UNAVAILABLE', status: 503 });

    expect(adminMessage(error)).toBe('رفع الصور مش متظبط على السيرفر.');
  });

  it('says the code it knows in the words the person can act on', () => {
    expect(adminMessage(new ApiError('x', { code: 'RATE_LIMITED', status: 429 }))).toContain(
      'محاولات كتير',
    );
    expect(adminMessage(new ApiError('x', { code: 'DUPLICATE_KEY', status: 409 }))).toContain(
      'مستخدم',
    );
  });

  it('says an account is not an admin, and passes a field message through', () => {
    expect(adminMessage(new ApiError('x', { status: 403, code: 'SOMETHING' }))).toContain('مش أدمن');
    expect(
      adminMessage(new ApiError('x', { status: 422, code: 'SOMETHING', details: [{ field: 'name', message: 'مطلوب' }] })),
    ).toBe('مطلوب');
  });

  it("passes the server's own sentence through when there is nothing better", () => {
    expect(adminMessage(new ApiError('الاسم مطلوب', { status: 400, code: 'SOMETHING' }))).toBe('الاسم مطلوب');
  });

  it('treats anything that is not an api error as unexpected', () => {
    expect(adminMessage(new Error('boom'))).toBe('حصلت مشكلة مش متوقعة. جرّب تاني.');
    expect(adminMessage({ status: 500 })).toBe('حصلت مشكلة مش متوقعة. جرّب تاني.');
  });

  it('keys the field errors by the form field name, first message wins', () => {
    const error = new ApiError('x', {
      status: 422,
      details: [
        { field: 'body.name', message: 'الاسم مطلوب' },
        { field: 'body.name', message: 'الاسم قصير' },
        { field: 'price', message: 'السعر غلط' },
        { message: 'no field' },
      ],
    });

    expect(fieldErrors(error)).toEqual({ name: 'الاسم مطلوب', price: 'السعر غلط' });
  });

  it('has no field errors for anything else', () => {
    expect(fieldErrors(new Error('boom'))).toEqual({});
    expect(fieldErrors(new ApiError('x', { status: 400, code: 'SOMETHING' }))).toEqual({});
    expect(fieldErrors(null)).toEqual({});
  });
});

describe("the seller's error line", () => {
  it('says the code it knows', () => {
    expect(sellerMessage(new ApiError('x', { code: 'STOCK_CONFLICT' }), t)).toBe(
      'copy:bo.err.stockConflict',
    );
    expect(sellerMessage(new ApiError('x', { code: 'NOT_RESOURCE_OWNER' }), t)).toBe(
      'copy:bo.order.notAllowed',
    );
  });

  it('sends a 422 back to the fields, and a 403 to the permission line', () => {
    expect(sellerMessage(new ApiError('x', { status: 422, code: 'SOMETHING' }), t)).toBe('copy:bo.err.checkFields');
    expect(sellerMessage(new ApiError('x', { status: 403, code: 'SOMETHING' }), t)).toBe('copy:bo.order.notAllowed');
  });

  it('blames the server for a 5xx rather than the seller', () => {
    expect(sellerMessage(new ApiError('x', { status: 500, code: 'SOMETHING' }), t)).toBe('copy:bo.err.serverBusy');
    expect(sellerMessage(new ApiError('x', { status: 503, code: 'SOMETHING' }), t)).toBe('copy:bo.err.serverBusy');
  });

  it("uses the screen's own sentence when the code says nothing useful", () => {
    expect(sellerMessage(new ApiError('x', { status: 400, code: 'SOMETHING' }), t)).toBe('copy:bo.err.generic');
    expect(sellerMessage(new ApiError('x', { status: 400, code: 'SOMETHING' }), t, 'bo.products.loadFailed')).toBe(
      'copy:bo.products.loadFailed',
    );
  });

  it('never puts an english api sentence in front of a seller', () => {
    expect(sellerMessage(new ApiError('Request validation failed', { status: 400, code: 'SOMETHING' }), t)).toBe(
      'copy:bo.err.generic',
    );
    expect(sellerMessage(new Error('boom'), t)).toBe('copy:bo.err.generic');
    expect(sellerMessage({}, t)).toBe('copy:bo.err.generic');
  });
});

describe('asking whether a lost checkout landed', () => {
  it('answers with the order as soon as the server has one', async () => {
    const lookup = vi.fn().mockResolvedValue({ id: 'o1' });
    const sleep = vi.fn().mockResolvedValue();

    const answer = await reconcileCheckout({ key: 'k1', lookup, sleep, delays: [1, 2, 3] });

    expect(answer).toEqual({ order: { id: 'o1' }, checked: true });
    expect(lookup).toHaveBeenCalledWith('k1');
    expect(lookup).toHaveBeenCalledTimes(1);
  });

  it('keeps asking while the answer is no, and reports that the server said so', async () => {
    const lookup = vi.fn().mockResolvedValue(null);
    const sleep = vi.fn().mockResolvedValue();

    const answer = await reconcileCheckout({ key: 'k1', lookup, sleep, delays: [1, 2, 3] });

    expect(answer).toEqual({ order: null, checked: true });
    expect(lookup).toHaveBeenCalledTimes(3);
  });

  it('says the question could not be answered when the last try failed', async () => {
    const lookup = vi.fn().mockRejectedValue(new Error('offline'));
    const sleep = vi.fn().mockResolvedValue();

    const answer = await reconcileCheckout({ key: 'k1', lookup, sleep, delays: [1, 2] });

    expect(answer).toEqual({ order: null, checked: false });
  });

  it('counts a failed try as unanswered even if an earlier one said no', async () => {
    const lookup = vi
      .fn()
      .mockResolvedValueOnce(null)
      .mockRejectedValueOnce(new Error('offline'));
    const sleep = vi.fn().mockResolvedValue();

    const answer = await reconcileCheckout({ key: 'k1', lookup, sleep, delays: [1, 2] });

    expect(answer).toEqual({ order: null, checked: false });
  });

  it('waits longer each time it asks', async () => {
    const lookup = vi.fn().mockResolvedValue(null);
    const sleep = vi.fn().mockResolvedValue();

    await reconcileCheckout({ key: 'k1', lookup, sleep });

    expect(sleep.mock.calls.map(([ms]) => ms)).toEqual(RECONCILE_DELAYS_MS);
    expect(RECONCILE_DELAYS_MS).toHaveLength(6);
  });

  it('posts nothing itself: the only call it makes is the lookup', async () => {
    const lookup = vi.fn().mockResolvedValue(null);
    const sleep = vi.fn().mockResolvedValue();
    const post = vi.fn();

    await reconcileCheckout({ key: 'k1', lookup, sleep, delays: [1], post });

    expect(post).not.toHaveBeenCalled();
    expect(lookup).toHaveBeenCalledTimes(1);
  });
});

describe('the size a photo is asked for', () => {
  const CLOUD = 'https://res.cloudinary.com/shop/image/upload/v1/products/a.jpg';

  it('asks cloudinary for the size the slot renders at, in the best format', () => {
    expect(imageUrl(CLOUD, 'thumb')).toBe(
      'https://res.cloudinary.com/shop/image/upload/f_auto,q_auto,c_limit,w_96/v1/products/a.jpg',
    );
    expect(imageUrl(CLOUD, 'tile')).toContain('w_240/');
    expect(imageUrl(CLOUD, 'card')).toContain('w_640/');
    expect(imageUrl(CLOUD, 'promo')).toContain('w_560/');
    expect(imageUrl(CLOUD, 'hero')).toContain('w_1200/');
  });

  it('never asks for a photo wider than it is: c_limit, not an upscale', () => {
    expect(imageUrl(CLOUD, 'hero')).toContain('c_limit');
  });

  it('offers a phone and a retina screen their own candidate', () => {
    expect(imageSrcSet(CLOUD, 'card')).toBe(
      'https://res.cloudinary.com/shop/image/upload/f_auto,q_auto,c_limit,w_320/v1/products/a.jpg 320w, ' +
        'https://res.cloudinary.com/shop/image/upload/f_auto,q_auto,c_limit,w_640/v1/products/a.jpg 640w',
    );
    expect(imageSrcSet(CLOUD, 'hero')).toContain('w_480/');
    expect(imageSrcSet(CLOUD, 'hero')).toContain('1200w');
    expect(imageSrcSet(CLOUD, 'nonsense')).toContain('640w');
  });

  it('offers no candidates for a photo it does not own', () => {
    expect(imageSrcSet('/seed/a.jpg', 'card')).toBeUndefined();
    expect(imageSrcSet('https://cdn.example.com/image/upload/a.jpg', 'card')).toBeUndefined();
    expect(imageSrcSet(null, 'card')).toBeUndefined();
  });

  it('falls back to the card size for a slot it does not know', () => {
    expect(imageUrl(CLOUD, 'nonsense')).toContain('w_640/');
    expect(imageUrl(CLOUD)).toContain('w_640/');
  });

  it('leaves a photo it does not own untouched', () => {
    const local = '/uploads/a.jpg';
    const elsewhere = 'https://cdn.example.com/image/upload/a.jpg';
    const notUpload = 'https://res.cloudinary.com/shop/raw/a.jpg';

    expect(imageUrl(local, 'thumb')).toBe(local);
    expect(imageUrl(elsewhere, 'thumb')).toBe(elsewhere);
    expect(imageUrl(notUpload, 'thumb')).toBe(notUpload);
  });

  it('copes with no photo at all', () => {
    expect(imageUrl(null)).toBeNull();
    expect(imageUrl(undefined, 'thumb')).toBeUndefined();
    expect(imageUrl('')).toBe('');
    expect(imageUrl(42, 'thumb')).toBe(42);
  });
});
