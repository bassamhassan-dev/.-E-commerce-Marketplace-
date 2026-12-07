import { execSync } from 'node:child_process';
import path from 'node:path';

import express from 'express';
import puppeteer from 'puppeteer-core';
import request from 'supertest';
import { describe, it } from 'vitest';

import { buildTestApp } from '../helpers/app.js';
import { PASSWORD } from '../helpers/auth.js';
import { createAdmin } from '../helpers/seller.js';

const OUT = '/downloads';

async function shot(page, name, { fullPage = false } = {}) {
  await page.screenshot({ path: path.join(OUT, name), fullPage });
}

const BANNERS = [
  {
    key: 'ramadan',
    bg: '/img/hero-home.jpg',
    badgeIcon: 'sparkles',
    badgeText: 'عرض رمضان',
    titleFirst: 'جهّز بيتك',
    titlePre: 'قبل ',
    titleEm: 'الزحمة',
    sub: 'خصومات على المطبخ والأجهزة لحد آخر الشهر، والتوصيل على دكان.',
    ctaLabel: 'شوف العرض',
    ctaHref: '#grid',
    ghostLabel: 'كل الأقسام',
    ghostHref: '#cats',
    cardTag: 'الأكثر مبيعاً',
    cardImg: '/img/f-carafe.jpg',
    cardAlt: 'ترمس قهوة زجاجي',
    cardFoot: 'خصم حتى ٣٠٪',
    isActive: true,
  },
  {
    key: 'tech',
    bg: '/img/hero-tech.jpg',
    badgeIcon: 'zap',
    badgeText: 'تقنية بأسعار مخفّضة',
    titleFirst: 'تقنية تسمعها',
    titlePre: '',
    titleEm: 'وتشعر بها',
    sub: 'سماعات وأجهزة ذكية مختارة بعناية، بخصومات تصل إلى ٤٠٪.',
    ctaLabel: 'تسوّق الإلكترونيات',
    ctaHref: '#grid',
    ghostLabel: 'العروض الخاطفة',
    ghostHref: '#flash',
    cardTag: 'صوت نقي بلا ضجيج',
    cardImg: '/img/cat-e3.jpg',
    cardAlt: 'سماعات أذن لاسلكية',
    cardFoot: 'خصم حتى ٣٥٪',
    isActive: true,
  },
];

const PAYLOAD = {
  announcement: { text: 'توصيل مجاني فوق ٥٠٠ ج.م', href: '#grid', isActive: true },
  promise: { ar: 'كل حاجة من محلات مصر، في مكان واحد' },
  nav: [
    { label: 'إلكترونيات', href: '#grid', cat: 'electronics', isActive: true },
    { label: 'الأزياء والموضة', href: '#grid', cat: 'fashion', isActive: true },
    { label: 'المنزل والمطبخ', href: '#grid', cat: 'home', isActive: true },
    { label: 'ألعاب الفيديو', href: '#grid', cat: 'gaming', isActive: true },
    { label: 'العروض', href: '#flash', isActive: true },
  ],
  banners: BANNERS,
  trust: [
    { icon: 'truck', title: 'توصيل في ٤٨ ساعة', text: 'لكل المحافظات' },
    { icon: 'undo', title: 'استرجاع ١٤ يوم', text: 'من غير أسئلة' },
    { icon: 'check', title: 'دفع عند الاستلام', text: 'أو بالكارت' },
    { icon: 'heart', title: 'محلات مصرية', text: 'من كل محافظة' },
  ],
  footer: {
    about: 'دكان بيجمع أحسن المحلات المصرية في مكان واحد.',
    note: 'الأسعار بتتغير مع العروض.',
    columns: [
      {
        title: 'دكان',
        links: [
          { label: 'عن دكان', href: '/about' },
          { label: 'الشروط', href: '/terms' },
        ],
      },
      { title: 'للمحلات', links: [{ label: 'افتح محل', href: '/sell' }] },
    ],
    payMethods: ['VISA', 'Mastercard', 'ميزة'],
  },
  sections: [
    { key: 'ticker', isVisible: true, order: 0 },
    { key: 'hero', isVisible: true, order: 1 },
    { key: 'promos', isVisible: true, order: 2 },
    { key: 'shelves', isVisible: true, order: 3 },
    { key: 'grid', isVisible: true, order: 4 },
    { key: 'window', isVisible: false, order: 5 },
    { key: 'trust', isVisible: false, order: 6 },
  ],
};

describe('shots', () => {
  it('captures the storefront and the settings screen', async () => {
    try {
      execSync('node scripts/seed.js', {
        cwd: path.resolve('.'),
        env: { ...process.env, MONGODB_ALLOW_STANDALONE: 'true' },
        stdio: 'pipe',
      });
    } catch (error) {
      console.log('SEED STDOUT', String(error.stdout));
      console.log('SEED STDERR', String(error.stderr));
      throw error;
    }

    const { app } = buildTestApp();
    const admin = await createAdmin(app);
    const api = app.listen(4000);

    const dist = path.resolve('../client/dist');
    const web = express();
    web.use(express.static(dist));
    web.get(/.*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')));
    const site = web.listen(5173);

    const browser = await puppeteer.launch({
      executablePath: '/usr/bin/google-chrome',
      headless: 'new',
      args: ['--no-sandbox', '--disable-dev-shm-usage'],
    });

    try {
      const page = await browser.newPage();
      await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 1 });
      await page.goto('http://localhost:5173/', { waitUntil: 'networkidle2' });

      const session = await page.evaluate(
        async (email, password) => {
          const res = await fetch('http://localhost:4000/api/v1/auth/login', {
            method: 'POST',
            credentials: 'include',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ email, password }),
          });
          return res.json();
        },
        admin.user.email,
        PASSWORD,
      );

      await page.evaluate((data) => {
        window.localStorage.setItem(
          'dokkan-session-v1',
          JSON.stringify({
            accessToken: data.accessToken,
            expiresIn: data.expiresIn,
            user: data.user,
          }),
        );
        window.localStorage.setItem('dokkan-has-session-v1', '1');
      }, session.data);

      await page.goto('http://localhost:5173/', { waitUntil: 'networkidle2' });
      await new Promise((resolve) => setTimeout(resolve, 1200));
      await shot(page, 'site-default-1440-light.png');

      await request(app)
        .put('/api/v1/admin/settings')
        .set({ authorization: `Bearer ${admin.accessToken}` })
        .send(PAYLOAD)
        .expect(200);

      await page.goto('http://localhost:5173/', { waitUntil: 'networkidle2' });
      await new Promise((resolve) => setTimeout(resolve, 1500));
      await shot(page, 'site-custom-1440-light.png');

      await page.goto('http://localhost:5173/admin/settings', { waitUntil: 'networkidle2' });
      await new Promise((resolve) => setTimeout(resolve, 1500));
      await shot(page, 'settings-1440-light.png', { fullPage: true });

      await page.evaluate(() => window.localStorage.setItem('dokkan-theme', 'dark'));
      await page.reload({ waitUntil: 'networkidle2' });
      await new Promise((resolve) => setTimeout(resolve, 1200));
      await shot(page, 'settings-1440-dark.png', { fullPage: true });

      await page.evaluate(() => window.localStorage.setItem('dokkan-theme', 'light'));
      await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
      await page.reload({ waitUntil: 'networkidle2' });
      await new Promise((resolve) => setTimeout(resolve, 1200));
      await shot(page, 'settings-390-light.png', { fullPage: true });
    } finally {
      await browser.close();
      site.close();
      api.close();
    }
  }, 240000);
});
