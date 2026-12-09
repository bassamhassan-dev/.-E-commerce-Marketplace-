/* global window, document, fetch, console, setTimeout */
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const CLIENT = path.resolve('client/dist');
const API = { host: '127.0.0.1', port: 4000 };
const app = express();
app.use('/api', (req, res) => {
  const up = http.request(
    { ...API, path: req.originalUrl, method: req.method, headers: { ...req.headers, host: '127.0.0.1:4000' } },
    (answer) => {
      res.writeHead(answer.statusCode, answer.headers);
      answer.pipe(res);
    },
  );
  up.on('error', (error) => { res.writeHead(502); res.end('proxy: ' + error.message); });
  req.pipe(up);
});
app.use(express.static(CLIENT));
app.use((req, res) => res.sendFile(path.join(CLIENT, 'index.html')));
const server = app.listen(5173);

const log = (...args) => console.log(...args);
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});

async function open(lang) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });
  await page.evaluateOnNewDocument((value) => {
    window.localStorage.setItem('dokkan-lang', value);
    window.localStorage.setItem('dokkan-theme', 'light');
  }, lang);
  page.on('pageerror', (e) => log(lang, 'PAGEERROR', (e.stack || e.message).slice(0, 400)));
  page.on('console', (m) => { if (m.type() === 'error') log(lang, 'CONSOLE', m.text().slice(0, 200)); });
  return page;
}

async function text(page, selector) {
  return page.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, ' ').slice(0, 220) || '', selector);
}

async function clickText(page, needle) {
  return page.evaluate((value) => {
    const nodes = [...document.querySelectorAll('button, a')];
    const hit = nodes.find((node) => (node.innerText || '').replace(/\s+/g, ' ').trim().includes(value));
    if (!hit) return false;
    hit.click();
    return true;
  }, needle);
}

const slug = await (async () => {
  const answer = await fetch('http://127.0.0.1:4000/api/v1/products?limit=1');
  const body = await answer.json();
  const item = body.items?.[0] || body.data?.[0] || body.products?.[0];
  return item?.slug || item?.id || null;
})();
log('slug', slug);

for (const lang of ['en', 'ar']) {
  const page = await open(lang);
  await page.goto('http://localhost:5173/', { waitUntil: 'networkidle2' });
  const login = await page.evaluate(async () => {
    const answer = await fetch('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ email: 'customer@example.com', password: 'Customer12345' }),
    });
    return { status: answer.status, body: (await answer.text()).slice(0, 120) };
  });
  log(lang, 'login', JSON.stringify(login));

  for (let attempt = 1; attempt <= 3; attempt += 1) {
    await page.reload({ waitUntil: 'networkidle2' });
    await sleep(1500);
    log(lang, 'RELOAD' + attempt, await text(page, 'header'));
  }

  if (slug) {
    await page.goto('http://localhost:5173/product/' + slug, { waitUntil: 'networkidle2' });
    await sleep(1200);
    log(lang, 'PRODUCT', await text(page, 'main'));
    await page.screenshot({ path: `/downloads/signed-${lang}-product.png` });
    const added = await clickText(page, lang === 'en' ? 'Add to the cart' : 'أضف إلى العربة');
    log(lang, 'addToCart', added);
    await sleep(1200);
    await clickText(page, lang === 'en' ? 'Shopping cart' : 'عربة التسوق');
    await sleep(900);
    log(lang, 'CART', await text(page, 'aside, [role="dialog"]'));
    await page.screenshot({ path: `/downloads/signed-${lang}-cart.png` });
  }

  await page.goto('http://localhost:5173/checkout', { waitUntil: 'networkidle2' });
  await sleep(1500);
  log(lang, 'CHECKOUT', await text(page, 'main'));
  await page.screenshot({ path: `/downloads/signed-${lang}-checkout.png` });

  await page.goto('http://localhost:5173/orders', { waitUntil: 'networkidle2' });
  await sleep(1200);
  log(lang, 'ORDERS', await text(page, 'main'));
  await page.screenshot({ path: `/downloads/signed-${lang}-orders.png` });

  await page.goto('http://localhost:5173/brand-book', { waitUntil: 'networkidle2' });
  await sleep(800);
  log(lang, 'BRANDBOOK', await text(page, 'main'));

  await page.close();
}

await browser.close();
server.close();
