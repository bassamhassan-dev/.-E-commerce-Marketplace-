import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { Store } from '../../src/modules/seller/store.model.js';
import { buildTestApp } from '../helpers/app.js';
import { authHeader } from '../helpers/auth.js';
import { customer } from '../helpers/checkout.js';
import { approvedSeller } from '../helpers/seller.js';

async function setup() {
  const { app, mailer } = buildTestApp();
  const { seller, storeId } = await approvedSeller(app, mailer);
  const store = await Store.findById(storeId).select('slug');

  return { app, seller, storeId, storeSlug: store.slug };
}

const start = (app, token, body) =>
  request(app).post('/api/v1/chat/conversations').set(authHeader(token)).send(body);

const list = (app, token) => request(app).get('/api/v1/chat/conversations').set(authHeader(token));

const thread = (app, token, id, query = '') =>
  request(app).get(`/api/v1/chat/conversations/${id}/messages${query}`).set(authHeader(token));

const send = (app, token, id, body) =>
  request(app).post(`/api/v1/chat/conversations/${id}/messages`).set(authHeader(token)).send(body);

const read = (app, token, id) =>
  request(app).post(`/api/v1/chat/conversations/${id}/read`).set(authHeader(token));

const unread = (app, token) => request(app).get('/api/v1/chat/unread-count').set(authHeader(token));

/** The buyer's side of a thread with the seller's store, and its id. */
async function threadWithStore(app, storeSlug) {
  const buyer = await customer(app);
  const response = await start(app, buyer.accessToken, { storeSlug }).expect(201);

  return { buyer, conversationId: response.body.data.conversation.id };
}

describe('chat: starting a conversation', () => {
  it('starts from the store address and shows each side the other person', async () => {
    const { app, seller, storeSlug } = await setup();
    const buyer = await customer(app);

    const created = await start(app, buyer.accessToken, { storeSlug }).expect(201);
    const conversation = created.body.data.conversation;

    expect(conversation.peer.role).toBe('seller');
    expect(conversation.peer.store.name).toBeTruthy();
    expect(conversation.peer.store.slug).toBe(storeSlug);
    expect(conversation.unread).toBe(0);

    const sellerList = await list(app, seller.accessToken).expect(200);

    expect(sellerList.body.data.conversations).toHaveLength(1);
    expect(sellerList.body.data.conversations[0].id).toBe(conversation.id);
    expect(sellerList.body.data.conversations[0].peer.role).toBe('customer');
  });

  it('hands back the same thread when the same two people open it again', async () => {
    const { app, storeSlug } = await setup();
    const buyer = await customer(app);

    const first = await start(app, buyer.accessToken, { storeSlug }).expect(201);
    const second = await start(app, buyer.accessToken, { storeSlug }).expect(201);

    expect(second.body.data.conversation.id).toBe(first.body.data.conversation.id);
    expect((await list(app, buyer.accessToken).expect(200)).body.meta.total).toBe(1);
  });

  it('refuses a conversation with your own account', async () => {
    const { app, seller, storeSlug } = await setup();
    const own = await start(app, seller.accessToken, { storeSlug }).expect(409);

    expect(own.body.error.code).toBe('CHAT_SELF_MESSAGE');
  });

  it('refuses a store that does not exist, and a body that names no target', async () => {
    const { app } = await setup();
    const buyer = await customer(app);

    await start(app, buyer.accessToken, { storeSlug: 'no-such-store' }).expect(404);
    await start(app, buyer.accessToken, {}).expect(422);
    await start(app, buyer.accessToken, {
      storeSlug: 'cairo-books',
      userId: 'aaaaaaaaaaaaaaaaaaaaaaaa',
    }).expect(422);
  });
});

describe('chat: messages', () => {
  it('delivers a message to the other side, with one unread each way', async () => {
    const { app, seller, storeSlug } = await setup();
    const { buyer, conversationId } = await threadWithStore(app, storeSlug);

    const sent = await send(app, buyer.accessToken, conversationId, {
      body: 'السلام عليكم',
    }).expect(201);

    expect(sent.body.data.message.mine).toBe(true);
    expect(sent.body.data.message.read).toBe(false);

    const sellerInbox = await list(app, seller.accessToken).expect(200);
    const row = sellerInbox.body.data.conversations[0];

    expect(row.unread).toBe(1);
    expect(row.lastMessage.body).toBe('السلام عليكم');
    expect(row.lastMessage.mine).toBe(false);
    expect((await unread(app, seller.accessToken).expect(200)).body.data.unread).toBe(1);
    expect((await unread(app, buyer.accessToken).expect(200)).body.data.unread).toBe(0);

    const seen = await thread(app, seller.accessToken, conversationId).expect(200);

    expect(seen.body.data.messages).toHaveLength(1);
    expect(seen.body.data.messages[0].mine).toBe(false);
  });

  it('turns the tick into two when the other side opens the thread', async () => {
    const { app, seller, storeSlug } = await setup();
    const { buyer, conversationId } = await threadWithStore(app, storeSlug);

    await send(app, buyer.accessToken, conversationId, { body: 'في متاح؟' }).expect(201);
    await read(app, seller.accessToken, conversationId).expect(200);

    const threadForBuyer = await thread(app, buyer.accessToken, conversationId).expect(200);

    expect(threadForBuyer.body.data.messages[0].read).toBe(true);
    expect((await unread(app, seller.accessToken).expect(200)).body.data.unread).toBe(0);
  });

  it('answers with only what is newer, so the screen can append', async () => {
    const { app, seller, storeSlug } = await setup();
    const { buyer, conversationId } = await threadWithStore(app, storeSlug);

    const first = await send(app, buyer.accessToken, conversationId, { body: 'واحد' }).expect(201);
    await send(app, seller.accessToken, conversationId, { body: 'اتنين' }).expect(201);
    await send(app, buyer.accessToken, conversationId, { body: 'تلاتة' }).expect(201);

    const after = await thread(
      app,
      buyer.accessToken,
      conversationId,
      `?after=${first.body.data.message.id}`,
    ).expect(200);

    expect(after.body.data.messages.map((message) => message.body)).toEqual(['اتنين', 'تلاتة']);
  });

  it('stores a photo over https and refuses anything else', async () => {
    const { app, storeSlug } = await setup();
    const { buyer, conversationId } = await threadWithStore(app, storeSlug);
    const image = {
      publicId: 'marketplace/chat/one',
      url: 'https://res.cloudinary.com/demo/image/upload/one.jpg',
      width: 800,
      height: 600,
    };

    const sent = await send(app, buyer.accessToken, conversationId, { image }).expect(201);

    expect(sent.body.data.message.kind).toBe('image');
    expect(sent.body.data.message.body).toBeNull();
    expect(sent.body.data.message.image.url).toBe(image.url);

    await send(app, buyer.accessToken, conversationId, {
      image: { ...image, url: 'http://res.cloudinary.com/demo/one.jpg' },
    }).expect(422);
    await send(app, buyer.accessToken, conversationId, {
      image: { ...image, url: 'javascript:alert(1)' },
    }).expect(422);
  });

  it('refuses an empty send, and keeps a caption with its photo', async () => {
    const { app, storeSlug } = await setup();
    const { buyer, conversationId } = await threadWithStore(app, storeSlug);

    await send(app, buyer.accessToken, conversationId, { body: '   ' }).expect(422);
    await send(app, buyer.accessToken, conversationId, {}).expect(422);
    await send(app, buyer.accessToken, conversationId, { body: 'x'.repeat(2001) }).expect(422);

    // One bubble: the words travel with the photo instead of arriving after it.
    const captioned = await send(app, buyer.accessToken, conversationId, {
      body: 'مع صورة',
      image: { publicId: 'one', url: 'https://res.cloudinary.com/demo/one.jpg' },
    }).expect(201);

    expect(captioned.body.data.message.kind).toBe('image');
    expect(captioned.body.data.message.body).toBe('مع صورة');
    expect(captioned.body.data.message.image.url).toBe('https://res.cloudinary.com/demo/one.jpg');
  });

  it('answers 503 for a photo signature when Cloudinary is not configured', async () => {
    const { app, storeSlug } = await setup();
    const { buyer, conversationId } = await threadWithStore(app, storeSlug);

    const response = await request(app)
      .post(`/api/v1/chat/conversations/${conversationId}/images/signature`)
      .set(authHeader(buyer.accessToken))
      .expect(503);

    expect(response.body.error.code).toBe('IMAGE_UPLOAD_UNAVAILABLE');
  });
});

describe('chat: who may read a thread', () => {
  it('hides a thread from anyone who is not in it, on every route', async () => {
    const { app, storeSlug } = await setup();
    const { conversationId } = await threadWithStore(app, storeSlug);
    const stranger = await customer(app);

    await thread(app, stranger.accessToken, conversationId).expect(404);
    await send(app, stranger.accessToken, conversationId, { body: 'أنا مين' }).expect(404);
    await read(app, stranger.accessToken, conversationId).expect(404);
    await request(app)
      .get(`/api/v1/chat/conversations/${conversationId}`)
      .set(authHeader(stranger.accessToken))
      .expect(404);
    expect(
      (await list(app, stranger.accessToken).expect(200)).body.data.conversations,
    ).toHaveLength(0);
  });

  it('needs a signed-in caller for every route', async () => {
    const { app } = await setup();

    await request(app).get('/api/v1/chat/conversations').expect(401);
    await request(app).get('/api/v1/chat/unread-count').expect(401);
    await request(app)
      .get('/api/v1/chat/conversations/aaaaaaaaaaaaaaaaaaaaaaaa/messages')
      .expect(401);
  });
});

/**
 * Taking a photo back is two acts that must not come apart: the file is
 * destroyed on Cloudinary, and only then does the row go. These tests hold the
 * two together, and hold the rule that only the sender may ask.
 */
async function withCloudinary(destroyResult = 'ok') {
  const calls = [];
  vi.stubGlobal('fetch', async (url, options) => {
    calls.push({ url: String(url), body: String(options?.body ?? '') });

    return { ok: destroyResult === 'ok', json: async () => ({ result: destroyResult }) };
  });

  const { app, mailer } = buildTestApp({
    env: {
      CLOUDINARY_CLOUD_NAME: 'demo',
      CLOUDINARY_API_KEY: 'key',
      CLOUDINARY_API_SECRET: 'secret',
    },
  });
  const { seller, storeId } = await approvedSeller(app, mailer);
  const store = await Store.findById(storeId).select('slug');

  return { app, seller, storeSlug: store.slug, calls };
}

const photo = {
  publicId: 'marketplace/chat/one/photo',
  url: 'https://res.cloudinary.com/demo/image/upload/v1/marketplace/chat/one/photo.png',
  width: 800,
  height: 600,
};

const removeMessage = (app, token, conversationId, messageId) =>
  request(app)
    .delete(`/api/v1/chat/conversations/${conversationId}/messages/${messageId}`)
    .set(authHeader(token));

describe('chat: taking a photo back', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('destroys the file, drops the bubble, and moves the preview back', async () => {
    const { app, storeSlug, calls } = await withCloudinary();
    const { buyer, conversationId } = await threadWithStore(app, storeSlug);

    await send(app, buyer.accessToken, conversationId, { body: 'السعر كام؟' }).expect(201);
    const sent = await send(app, buyer.accessToken, conversationId, { image: photo }).expect(201);

    await removeMessage(app, buyer.accessToken, conversationId, sent.body.data.message.id).expect(
      200,
    );

    const after = await thread(app, buyer.accessToken, conversationId).expect(200);
    expect(after.body.data.messages.map((message) => message.kind)).toEqual(['text']);

    // The destroy went to Cloudinary with the id stored at upload time.
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toContain('/v1_1/demo/image/destroy');
    expect(decodeURIComponent(calls[0].body)).toContain('public_id=marketplace/chat/one/photo');

    // The list no longer previews a photo that is gone.
    const list_ = await list(app, buyer.accessToken).expect(200);
    expect(list_.body.data.conversations[0].lastMessage.body).toBe('السعر كام؟');
  });

  it('refuses a photo the caller did not send, and leaves it alone', async () => {
    const { app, seller, storeSlug, calls } = await withCloudinary();
    const { buyer, conversationId } = await threadWithStore(app, storeSlug);

    const sent = await send(app, buyer.accessToken, conversationId, { image: photo }).expect(201);

    const refused = await removeMessage(
      app,
      seller.accessToken,
      conversationId,
      sent.body.data.message.id,
    ).expect(403);
    expect(refused.body.error.code).toBe('NOT_RESOURCE_OWNER');

    const after = await thread(app, buyer.accessToken, conversationId).expect(200);
    expect(after.body.data.messages).toHaveLength(1);
    expect(calls).toHaveLength(0);
  });

  it('refuses a text message: only a photo can be taken back', async () => {
    const { app, storeSlug } = await withCloudinary();
    const { buyer, conversationId } = await threadWithStore(app, storeSlug);

    const sent = await send(app, buyer.accessToken, conversationId, { body: 'كلام' }).expect(201);

    const refused = await removeMessage(
      app,
      buyer.accessToken,
      conversationId,
      sent.body.data.message.id,
    ).expect(422);
    expect(refused.body.error.code).toBe('CHAT_MESSAGE_NOT_AN_IMAGE');
  });

  it('keeps the photo in the thread when storage will not delete it', async () => {
    const { app, storeSlug } = await withCloudinary('error');
    const { buyer, conversationId } = await threadWithStore(app, storeSlug);

    const sent = await send(app, buyer.accessToken, conversationId, { image: photo }).expect(201);

    const failed = await removeMessage(
      app,
      buyer.accessToken,
      conversationId,
      sent.body.data.message.id,
    ).expect(502);
    expect(failed.body.error.code).toBe('CHAT_IMAGE_DELETE_FAILED');

    const after = await thread(app, buyer.accessToken, conversationId).expect(200);
    expect(after.body.data.messages).toHaveLength(1);
  });
});
