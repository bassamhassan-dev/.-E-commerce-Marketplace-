import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox','--disable-dev-shm-usage'] });
const p = await b.newPage();
await p.setViewport({ width: 390, height: 844 });
await p.evaluateOnNewDocument(() => { localStorage.setItem('dokkan-lang','ar'); localStorage.setItem('dokkan-theme','light'); });
await p.goto('http://localhost:4000/', { waitUntil: 'networkidle2' });
await new Promise(r => setTimeout(r, 800));
const out = await p.evaluate(() => {
  const h = document.querySelector('header');
  const walk = (el, d=0) => [...el.children].flatMap(c => {
    const r = c.getBoundingClientRect();
    return [{ d, tag: c.tagName.toLowerCase(), cls: (c.className||'').toString().slice(0,45), h: Math.round(r.height), w: Math.round(r.width) }, ...(d < 1 ? walk(c, d+1) : [])];
  });
  return walk(h);
});
out.forEach(o => console.log(' '.repeat(o.d*2) + `${o.tag} ${o.h}x${o.w} ${o.cls}`));
await b.close();
