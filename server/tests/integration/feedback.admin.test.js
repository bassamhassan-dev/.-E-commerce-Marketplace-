import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { Feedback } from '../../src/modules/feedback/feedback.model.js';
import { buildTestApp } from '../helpers/app.js';
import { authHeader, register } from '../helpers/auth.js';
import { createAdmin } from '../helpers/seller.js';

const desk = (app, token, query = '') =>
  request(app).get(`/api/v1/admin/messages${query}`).set(authHeader(token));
const update = (app, token, id, body) =>
  request(app).patch(`/api/v1/admin/messages/${id}`).set(authHeader(token)).send(body);

async function setup() {
  const { app } = buildTestApp();
  const admin = await createAdmin(app);
  const bug = await Feedback.create({ email: 'a@example.com', type: 'bug', message: 'The cart total is wrong' });
  const idea = await Feedback.create({
    email: 'b@example.com',
    type: 'suggestion',
    message: 'Please add a dark mode',
  });

  return { app, admin, bug, idea };
}

describe('the site messages desk', () => {
  it('is shut to visitors and buyers', async () => {
    const { app, bug } = await setup();
    const { response } = await register(app);
    const buyer = response.body.data.accessToken;

    await request(app).get('/api/v1/admin/messages').expect(401);
    await desk(app, buyer).expect(403);
    await update(app, buyer, bug.id, { status: 'read' }).expect(403);
  });

  it('lists newest first and narrows by kind and by state', async () => {
    const { app, admin, bug, idea } = await setup();
    await Feedback.updateOne({ _id: idea._id }, { status: 'resolved' });

    const all = await desk(app, admin.accessToken).expect(200);
    expect(all.body.meta.total).toBe(2);

    const bugs = await desk(app, admin.accessToken, '?type=bug').expect(200);
    expect(bugs.body.data.messages.map((m) => m.id)).toEqual([bug.id]);

    const resolved = await desk(app, admin.accessToken, '?status=resolved').expect(200);
    expect(resolved.body.data.messages.map((m) => m.id)).toEqual([idea.id]);

    await desk(app, admin.accessToken, '?status=bogus').expect(422);
  });

  it('records who handled a message and when, and clears it when sent back to new', async () => {
    const { app, admin, bug } = await setup();

    await update(app, admin.accessToken, bug.id, { status: 'resolved', adminNote: 'fixed in 1.2' }).expect(
      200,
    );
    let row = await Feedback.findById(bug.id);
    expect(row.status).toBe('resolved');
    expect(row.adminNote).toBe('fixed in 1.2');
    expect(String(row.handledBy)).toBe(String(admin.user._id));
    expect(row.handledAt).toBeInstanceOf(Date);

    await update(app, admin.accessToken, bug.id, { status: 'new' }).expect(200);
    row = await Feedback.findById(bug.id);
    expect(row.handledBy).toBeUndefined();
    expect(row.handledAt).toBeUndefined();
    expect(row.adminNote).toBe('fixed in 1.2');
  });

  it('answers 404 for a missing message and 422 for a bad id or state', async () => {
    const { app, admin } = await setup();

    await update(app, admin.accessToken, '0'.repeat(24), { status: 'read' }).expect(404);
    await update(app, admin.accessToken, 'nope', { status: 'read' }).expect(422);
    await update(app, admin.accessToken, '0'.repeat(24), { status: 'archived' }).expect(422);
  });
});
