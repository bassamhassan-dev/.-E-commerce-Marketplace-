import puppeteer from 'puppeteer-core';

const BASE = process.env.BASE || 'https://dokkan-cqum.onrender.com';
const OUT = process.env.OUT || '/downloads/shots/before';
const WIDTHS = (process.env.WIDTHS || '390').split(',').map(Number);
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function api(path, body) {
  const res = await fetch(BASE + path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {});
  if (!res.ok) throw new Error(path + ' ' + res.status);
  return res.json();
}
const login = async (email, password) => {
  const r = await api('/api/v1/auth/login', { email, password });
  const data = r.data ?? r;
  return { accessToken: data.accessToken, expiresIn: data.expiresIn, user: data.user };
};

const cats = await api('/api/v1/categories');
const prods = await api('/api/v1/products?limit=3');
const catList = cats.data ?? cats;
const prodList = prods.data?.items ?? prods.data ?? prods;
const cat = Array.isArray(catList) ? catList.find((c) => c.slug) : null;
const prod = Array.isArray(prodList) ? prodList.find((p) => p.slug) : null;
console.log('cat', cat?.slug, 'prod', prod?.slug);

const sessions = {
  admin: await login('admin@example.com', 'Admin12345'),
  customer: await login('customer@example.com', 'Customer12345'),
  seller: await login('seller@example.com', 'Seller12345'),
};

const pages = [
  ['home', '/', null],
  ['category', cat ? '/category/' + cat.slug : null, null],
  ['product', prod ? '/product/' + prod.slug : null, null],
  ['cart', '/cart', 'customer'],
  ['checkout', '/checkout', 'customer'],
  ['signin', '/signin', null],
  ['orders', '/orders', 'customer'],
  ['seller', '/seller', 'seller'],
  ['admin', '/admin', 'admin'],
];

const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const errs = [];
for (const width of WIDTHS) {
  for (const [name, path, who] of pages) {
    if (!path) continue;
    if (ONLY && !ONLY.includes(name)) continue;
    const page = await browser.newPage();
    await page.setViewport({ width, height: width < 500 ? 844 : 900, deviceScaleFactor: 1 });
    const session = who ? sessions[who] : null;
    await page.evaluateOnNewDocument((s) => {
      localStorage.setItem('dokkan-lang', 'ar');
      localStorage.setItem('dokkan-theme', 'light');
      if (s) {
        localStorage.setItem('dokkan-session-v1', JSON.stringify(s));
        localStorage.setItem('dokkan-has-session-v1', '1');
      }
    }, session);
    page.on('pageerror', (e) => errs.push(name + ' ' + width + ' ' + (e.message || '').slice(0, 100)));
    await page.goto(BASE + path, { waitUntil: 'networkidle2', timeout: 45000 }).catch((e) => errs.push('goto ' + name + ' ' + e.message.slice(0, 60)));
    await sleep(1200);
    await page.addStyleTag({ content: '.reveal{opacity:1!important;transform:none!important;transition:none!important} *{animation-duration:0s!important;animation-delay:0s!important}' });
    await sleep(600);
    const [scrollW, docH] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight]);
    await page.screenshot({ path: `${OUT}/${name}-${width}.png`, fullPage: true });
    console.log(name, width, 'scrollW', scrollW, 'docH', docH, scrollW > width + 1 ? 'OVERFLOW' : 'ok');
    await page.close();
  }
}
await browser.close();
console.log('ERRORS', errs.slice(0, 8));
