import { createServer } from 'node:http';

import request from 'supertest';
import { io as ioClient } from 'socket.io-client';
import { afterEach, describe, expect, it } from 'vitest';

import { attachChatSocket } from '../../src/modules/chat/chat.socket.js';
import { Store } from '../../src/modules/seller/store.model.js';
import { buildTestApp } from '../helpers/app.js';
import { authHeader } from '../helpers/auth.js';
import { customer } from '../helpers/checkout.js';
import { approvedSeller } from '../helpers/seller.js';

/**
 * The socket side of the chat, against a real HTTP server.
 *
 * Each test opens a real server on an ephemeral port and real clients, because
 * the thing being tested is delivery, not the handler: a fake would prove
 * nothing. Everything opened is closed in afterEach, so the file cannot hang on
 * a live connection.
 */
const open = { sockets: [], servers: [], buses: [] };

function listen(app) {
  return new Promise((resolve) => {
    const server = createServer(app);
    open.servers.push(server);
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

function connect(baseUrl, token) {
  return new Promise((resolve, reject) => {
    const socket = ioClient(baseUrl, {
      auth: { token },
      transports: ['websocket'],
      reconnection: false,
      forceNew: true,
    });

    open.sockets.push(socket);

    socket.once('connect', () => resolve(socket));
    socket.once('connect_error', (error) => reject(error));
  });
}

/** Waits for one event, and fails the test rather than hanging the suite. */
function next(socket, event, timeout = 4000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, handler);
      reject(new Error(`no ${event} within ${timeout}ms`));
    }, timeout);

    function handler(payload) {
      clearTimeout(timer);
      socket.off(event, handler);
      resolve(payload);
    }

    socket.on(event, handler);
  });
}

/** True when the event does not arrive: the negative case has to wait to be sure. */
function silent(socket, event, timeout = 600) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, handler);
      resolve(true);
    }, timeout);

    function handler() {
      clearTimeout(timer);
      socket.off(event, handler);
      reject(new Error(`unexpected ${event}`));
    }

    socket.on(event, handler);
  });
}

async function setup() {
  const { app, mailer, services } = buildTestApp();
  const { seller, storeId } = await approvedSeller(app, mailer);
  const store = await Store.findById(storeId).select('slug');

  const server = await listen(app);
  const io = attachChatSocket({
    server,
    config: app.locals.config,
    logger: app.locals.logger,
    service: services.chat,
    events: services.chatEvents,
  });

  open.buses.push(services.chatEvents);

  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const buyer = await customer(app);
  const started = await request(app)
    .post('/api/v1/chat/conversations')
    .set(authHeader(buyer.accessToken))
    .send({ storeSlug: store.slug })
    .expect(201);

  return {
    app,
    io,
    baseUrl,
    buyer,
    seller,
    conversationId: started.body.data.conversation.id,
  };
}

afterEach(async () => {
  for (const socket of open.sockets.splice(0)) socket.close();
  for (const bus of open.buses.splice(0)) bus.detach();

  await Promise.all(
    open.servers.splice(0).map(
      (server) =>
        new Promise((resolve) => {
          server.closeAllConnections?.();
          server.close(() => resolve());
        }),
    ),
  );
});

describe('chat socket: delivery', () => {
  it('pushes a REST message to the other side, with their own unread number', async () => {
    const { app, baseUrl, buyer, seller, conversationId } = await setup();

    const sellerSocket = await connect(baseUrl, seller.accessToken);
    const opened = await new Promise((resolve) => {
      sellerSocket.emit('chat:open', { conversationId }, resolve);
    });
    expect(opened).toEqual({ ok: true });

    const delivered = next(sellerSocket, 'chat:message');
    const inbox = next(sellerSocket, 'chat:inbox');

    await request(app)
      .post(`/api/v1/chat/conversations/${conversationId}/messages`)
      .set(authHeader(buyer.accessToken))
      .send({ body: 'المنتج ده متاح؟' })
      .expect(201);

    const message = await delivered;
    expect(message.conversationId).toBe(conversationId);
    expect(message.message.body).toBe('المنتج ده متاح؟');
    expect(message.message.senderId).toBe(String(buyer.id));

    const badge = await inbox;
    expect(badge.conversationId).toBe(conversationId);
    expect(badge.unread).toBe(1);
  });

  it('turns the sender\'s ticks to seen when the other side opens the thread', async () => {
    const { app, baseUrl, buyer, seller, conversationId } = await setup();

    await request(app)
      .post(`/api/v1/chat/conversations/${conversationId}/messages`)
      .set(authHeader(buyer.accessToken))
      .send({ body: 'السلام عليكم' })
      .expect(201);

    const buyerSocket = await connect(baseUrl, buyer.accessToken);
    await new Promise((resolve) => {
      buyerSocket.emit('chat:open', { conversationId }, resolve);
    });

    const seen = next(buyerSocket, 'chat:read');

    await request(app)
      .post(`/api/v1/chat/conversations/${conversationId}/read`)
      .set(authHeader(seller.accessToken))
      .expect(200);

    const event = await seen;
    expect(event.conversationId).toBe(conversationId);
    expect(event.readerId).toBe(String(seller.id));
    expect(typeof event.readAt).toBe('string');
  });
});

describe('chat socket: who may listen', () => {
  it('refuses a connection with no valid access token', async () => {
    const { baseUrl } = await setup();

    await expect(connect(baseUrl, 'not-a-token')).rejects.toThrow(/UNAUTHENTICATED/);
  });

  it('will not put a stranger in a conversation room', async () => {
    const { app, baseUrl, seller, conversationId } = await setup();

    const stranger = await customer(app);
    const strangerSocket = await connect(baseUrl, stranger.accessToken);

    const answer = await new Promise((resolve) => {
      strangerSocket.emit('chat:open', { conversationId }, resolve);
    });
    expect(answer.ok).toBe(false);

    const nothing = silent(strangerSocket, 'chat:message');
    await request(app)
      .post(`/api/v1/chat/conversations/${conversationId}/messages`)
      .set(authHeader(seller.accessToken))
      .send({ body: 'أيوه متاح' })
      .expect(201);

    expect(await nothing).toBe(true);
  });
});
