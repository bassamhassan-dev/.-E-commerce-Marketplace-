/**
 * The four screens shown inside the phones on the showreel section.
 *
 * Real captures of this site at phone width, not mockups: the homepage, a
 * category grid, a product page and the cart with something in it. They land in
 * client/public/showreel/ and are committed, so the section has no runtime
 * dependency on a browser.
 *
 * Run through scripts/capture-showreel.sh, which brings up the API and the app.
 */
import puppeteer from 'puppeteer-core';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

const BASE = process.env.BASE || 'http://localhost:5173';
const API = process.env.API || 'http://localhost:4000/api/v1';
const OUT = path.resolve('client/public/showreel');
const WIDTH = 390;
const HEIGHT = 844;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function firstProduct() {
  const res = await fetch(`${API}/products?limit=1`);
  const body = await res.json();
  const row = body.data && body.data[0];
  if (!row) throw new Error('the API returned no products to shoot');
  return row;
}

async function firstCategory() {
  const res = await fetch(`${API}/categories`);
  const body = await res.json();
  const root = (body.data || []).find((row) => row.productCount > 0);
  if (!root) throw new Error('the API returned no category with products');
  return root;
}

const product = await firstProduct();
const category = await firstCategory();

const screens = [
  { name: 'home', url: '/' },
  { name: 'category', url: `/?category=${encodeURIComponent(category.slug)}`, grid: true },
  { name: 'product', url: `/product/${product.slug}` },
  { name: 'cart', url: '/', cart: true },
];

await mkdir(OUT, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--force-color-profile=srgb'],
});

try {
  for (const screen of screens) {
    const page = await browser.newPage();
    await page.setViewport({ width: WIDTH, height: HEIGHT, deviceScaleFactor: 2 });
    await page.emulateMediaFeatures([
      { name: 'prefers-color-scheme', value: 'light' },
      { name: 'prefers-reduced-motion', value: 'reduce' },
    ]);
    await page.evaluateOnNewDocument(() => window.localStorage.setItem('dokkan-theme', 'light'));

    if (screen.cart) {
      // A cart with one real thing in it, and the drawer open over the page, so
      // the screen shows a cart rather than an empty state or a product page.
      await page.goto(`${BASE}/product/${product.slug}`, { waitUntil: 'networkidle2' });
      const added = await page.evaluate(() => {
        const button = [...document.querySelectorAll('button')].find((node) =>
          (node.textContent || '').includes('أضف إلى العربة'),
        );
        if (!button) return false;
        button.click();
        return true;
      });
      if (!added) throw new Error('no add-to-cart button on the product page');
      await sleep(600);
      const opened = await page.evaluate(() => {
        const button = document.querySelector('button[aria-label="عربة التسوق"]');
        if (!button) return false;
        button.click();
        return true;
      });
      if (!opened) throw new Error('no cart button in the header');
      // Long enough for the add-to-cart toast to clear, so the shot is the
      // drawer and not a notification lying over the checkout button.
      await sleep(3200);

      await page.screenshot({ path: path.join(OUT, 'cart.png') });
      console.log('SHOT', path.join(OUT, 'cart.png'), 'cart drawer');
      await page.close();
      continue;
    }

    await page.goto(`${BASE}${screen.url}`, { waitUntil: 'networkidle2' });
    if (screen.grid) {
      // The filtered grid sits below the hero: bring the first product card into
      // view, so the shot is the catalogue and not the top of the page.
      await page.evaluate(() => {
        // The grid itself, not the shelves above it: #grid is the filtered
        // catalogue, and it carries its own scroll margin under the header.
        const grid = document.querySelector('#grid');
        if (grid) grid.scrollIntoView({ block: 'start', behavior: 'instant' });
      });
      await sleep(500);
    }

    await sleep(900);
    const file = path.join(OUT, `${screen.name}.png`);
    await page.screenshot({ path: file });
    console.log('SHOT', file, screen.url);
    await page.close();
  }
} finally {
  await browser.close();
}
