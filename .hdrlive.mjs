import puppeteer from 'puppeteer-core';
const BASE=process.env.BASE||'https://dokkan-cqum.onrender.com'; const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const OUT=process.env.OUT||'/downloads/shots/local';
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', args:['--no-sandbox','--disable-dev-shm-usage'] });
for (const w of [390, 768, 1440]) {
  const p = await b.newPage();
  await p.setViewport({ width: w, height: 900 });
  await p.evaluateOnNewDocument(() => { localStorage.setItem('dokkan-lang','ar'); localStorage.setItem('dokkan-theme','light'); });
  await p.goto(BASE + '/', { waitUntil:'networkidle2' });
  await sleep(1000);
  await p.addStyleTag({ content: '.reveal{opacity:1!important;transform:none!important} *{animation-duration:0s!important}' });
  const h = await p.evaluate(() => Math.round(document.querySelector('header').getBoundingClientRect().height));
  const sw = await p.evaluate(() => document.documentElement.scrollWidth);
  await p.screenshot({ path: `${OUT}/hdr-${w}.png`, clip: { x: 0, y: 0, width: w, height: Math.min(h + 40, 320) } });
  console.log(w, 'header', h, 'scrollW', sw, sw > w ? 'OVERFLOW' : 'ok');
  await p.close();
}
await b.close();
