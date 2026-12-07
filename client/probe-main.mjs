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
  return item?.slug || null;
})();

const page = await open('en');
page.on('request', (r) => {
  const u = r.url();
  if (u.includes('/api/v1/cart') || u.includes('/api/v1/auth')) {
    log('REQ', r.method(), u.replace('http://localhost:5173', ''), 'auth=' + Boolean(r.headers()['authorization']));
  }
});
page.on('response', async (r) => {
  const u = r.url();
  if (u.includes('/api/v1/cart') || u.includes('/api/v1/auth')) {
    let body = '';
    try { body = (await r.text()).slice(0, 160); } catch (e) { body = 'unreadable'; }
    log('RES', r.status(), u.replace('http://localhost:5173', ''), body);
  }
});

await page.goto('http://localhost:5173/', { waitUntil: 'networkidle2' });
const login = await page.evaluate(async () => {
  const answer = await fetch('/api/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ email: 'customer@example.com', password: 'Customer12345' }),
  });
  return answer.status;
});
log('login', login);

await page.goto('http://localhost:5173/product/' + slug, { waitUntil: 'networkidle2' });
await sleep(1200);
const added = (await clickText(page, 'Add to the cart')) || (await clickText(page, 'أضف إلى العربة'));
log('clicked-add', added);
await sleep(1500);
log('HEADER-after-add', await text(page, 'header'));

await page.goto('http://localhost:5173/checkout', { waitUntil: 'networkidle2' });
await sleep(2500);
log('CHECKOUT', await text(page, 'main'));

await page.reload({ waitUntil: 'networkidle2' });
await sleep(2500);
log('CHECKOUT-after-reload', await text(page, 'main'));
await page.screenshot({ path: '/downloads/probe-checkout.png' });

await browser.close();
server.close();
