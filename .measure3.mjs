import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox','--disable-dev-shm-usage'] });
const p = await b.newPage();
await p.setViewport({ width: 390, height: 844 });
await p.evaluateOnNewDocument(() => { localStorage.setItem('dokkan-lang','ar'); localStorage.setItem('dokkan-theme','light'); });
const r = await fetch('http://localhost:4000/api/v1/products?limit=1');
const d = await r.json();
const slug = (d.data?.items ?? d.data ?? d)[0].slug;
await p.goto('http://localhost:4000/product/' + slug, { waitUntil: 'networkidle2' });
await new Promise(r => setTimeout(r, 1200));
const out = await p.evaluate(() => {
  const main = document.querySelector('main');
  const grid = main.querySelector('div.grid');
  const cs = getComputedStyle(grid);
  const kids = [...grid.children].map(c => { const r = c.getBoundingClientRect(); return { tag: c.tagName.toLowerCase(), cls: (c.className||'').toString().slice(0,50), top: Math.round(r.top + scrollY), h: Math.round(r.height), w: Math.round(r.width), x: Math.round(r.left) }; });
  return { cols: cs.gridTemplateColumns, width: Math.round(grid.getBoundingClientRect().width), kids };
});
console.log(JSON.stringify(out, null, 1));
await b.close();
