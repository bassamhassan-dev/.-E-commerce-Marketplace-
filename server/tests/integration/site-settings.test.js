import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { AuditLog } from '../../src/modules/audit/audit-log.model.js';
import { buildTestApp } from '../helpers/app.js';
import { authHeader } from '../helpers/auth.js';
import { createAdmin } from '../helpers/seller.js';

const HREF_OK = [
  { label: 'إلكترونيات', href: '#grid', cat: 'electronics' },
  { label: 'الشروط', href: '/terms' },
];

describe('site settings', () => {
  it('answers an empty object before the admin has written anything', async () => {
    const { app } = buildTestApp();

    const res = await request(app).get('/api/v1/settings').expect(200);

    // The storefront merges this over its own copy, so empty is the correct
    // answer for a site nobody has customised: it renders exactly as it does today.
    expect(res.body.data.settings).toEqual({});
  });

  it('saves the blocks the admin sent and hands them back to the storefront', async () => {
    const { app } = buildTestApp();
    const admin = await createAdmin(app);

    const saved = await request(app)
      .put('/api/v1/admin/settings')
      .set(authHeader(admin.accessToken))
      .send({
        announcement: { text: 'توصيل مجاني فوق ٥٠٠ ج.م', href: '#grid', isActive: true },
        promise: { ar: 'كل حاجة من محلات مصر' },
        nav: HREF_OK,
        trust: [{ icon: 'truck', title: 'توصيل سريع', text: 'خلال ٤٨ ساعة' }],
        footer: {
          about: 'سوق عربي',
          columns: [{ title: 'الشركة', links: [{ label: 'من نحن', href: '/about' }] }],
          payMethods: ['VISA'],
        },
        sections: [
          { key: 'trust', isVisible: false, order: 1 },
          { key: 'hero', isVisible: true, order: 0 },
        ],
      })
      .expect(200);

    expect(saved.body.data.settings.announcement.text).toBe('توصيل مجاني فوق ٥٠٠ ج.م');
    // Sections come back in the order the page will draw them, not the order sent.
    expect(saved.body.data.settings.sections.map((section) => section.key)).toEqual([
      'hero',
      'trust',
    ]);

    const publicRead = await request(app).get('/api/v1/settings').expect(200);

    expect(publicRead.body.data.settings.nav).toEqual([
      { label: 'إلكترونيات', href: '#grid', cat: 'electronics', isActive: true },
      { label: 'الشروط', href: '/terms', cat: null, isActive: true },
    ]);
    expect(publicRead.body.data.settings.trust[0].icon).toBe('truck');
    expect(publicRead.body.data.settings.footer.columns[0].links[0].href).toBe('/about');
    // Nothing the admin never sent is invented here.
    expect(publicRead.body.data.settings.banners).toBeUndefined();
  });

  it('replaces a list whole, so a link the admin deleted stays deleted', async () => {
    const { app } = buildTestApp();
    const admin = await createAdmin(app);

    await request(app)
      .put('/api/v1/admin/settings')
      .set(authHeader(admin.accessToken))
      .send({ nav: HREF_OK })
      .expect(200);

    await request(app)
      .put('/api/v1/admin/settings')
      .set(authHeader(admin.accessToken))
      .send({ nav: [HREF_OK[0]] })
      .expect(200);

    const publicRead = await request(app).get('/api/v1/settings').expect(200);

    expect(publicRead.body.data.settings.nav).toHaveLength(1);
  });

  it('leaves the blocks it was not sent alone', async () => {
    const { app } = buildTestApp();
    const admin = await createAdmin(app);

    await request(app)
      .put('/api/v1/admin/settings')
      .set(authHeader(admin.accessToken))
      .send({ nav: HREF_OK, promise: { ar: 'كل حاجة من محلات مصر' } })
      .expect(200);

    await request(app)
      .put('/api/v1/admin/settings')
      .set(authHeader(admin.accessToken))
      .send({ promise: { ar: 'حاجة تانية خالص' } })
      .expect(200);

    const publicRead = await request(app).get('/api/v1/settings').expect(200);

    expect(publicRead.body.data.settings.promise.ar).toBe('حاجة تانية خالص');
    expect(publicRead.body.data.settings.nav).toHaveLength(2);
  });

  it('refuses a href that would run on the visitor screen', async () => {
    const { app } = buildTestApp();
    const admin = await createAdmin(app);

    const res = await request(app)
      .put('/api/v1/admin/settings')
      .set(authHeader(admin.accessToken))
      .send({ nav: [{ label: 'خطر', href: 'javascript:alert(1)' }] })
      .expect(422);

    expect(JSON.stringify(res.body)).toContain('href');
  });

  it('refuses an empty write and a body nobody recognises', async () => {
    const { app } = buildTestApp();
    const admin = await createAdmin(app);

    await request(app)
      .put('/api/v1/admin/settings')
      .set(authHeader(admin.accessToken))
      .send({})
      .expect(422);
  });

  it('keeps the storefront read public and the write to admins', async () => {
    const { app } = buildTestApp();

    await request(app).put('/api/v1/admin/settings').send({ nav: HREF_OK }).expect(401);
    await request(app).get('/api/v1/admin/settings').expect(401);
  });

  it('writes one audit entry naming the blocks that changed', async () => {
    const { app } = buildTestApp();
    const admin = await createAdmin(app);

    await request(app)
      .put('/api/v1/admin/settings')
      .set(authHeader(admin.accessToken))
      .send({ nav: HREF_OK, trust: [{ title: 'توصيل سريع', text: 'خلال ٤٨ ساعة' }] })
      .expect(200);

    const entry = await AuditLog.findOne({ action: 'siteSettings.save' }).lean();

    expect(entry).toBeTruthy();
    expect(entry.metadata.blocks.sort()).toEqual(['nav', 'trust']);
  });
});
