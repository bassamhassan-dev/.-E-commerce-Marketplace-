import puppeteer from 'puppeteer-core';
const BASE='http://localhost:4000', OUT='/downloads/shots/local';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', args:['--no-sandbox','--disable-dev-shm-usage'] });
const p = await b.newPage();
await p.setViewport({ width: 1440, height: 1000 });
await p.evaluateOnNewDocument(() => { localStorage.setItem('dokkan-lang','ar'); localStorage.setItem('dokkan-theme','light'); });
await p.goto(BASE + '/signin', { waitUntil:'networkidle2' });
await sleep(700);
await p.type('#email','admin@example.com'); await p.type('#password','Admin12345');
await p.evaluate(() => { const btn=[...document.querySelectorAll('section button')].find(x=>x.type==='submit'); btn && btn.click(); });
await sleep(2500);
await p.goto(BASE + '/admin/settings', { waitUntil:'networkidle2' });
await sleep(2500);
const handle = await p.evaluateHandle(() => {
  let node = [...document.querySelectorAll('h2,h3,div')].find(x => x.textContent.trim().startsWith('أقسام الصفحة'));
  while (node && node.getBoundingClientRect().height < 320) node = node.parentElement;
  return node;
});
const el = handle.asElement();
if (el) { await el.scrollIntoView(); await sleep(300); await el.screenshot({ path: `${OUT}/sections-panel-1440.png` }); }
await p.setViewport({ width: 390, height: 1200 });
await sleep(600);
const el2 = (await p.evaluateHandle(() => {
  let node = [...document.querySelectorAll('h2,h3,div')].find(x => x.textContent.trim().startsWith('أقسام الصفحة'));
  while (node && node.getBoundingClientRect().height < 320) node = node.parentElement;
  return node;
})).asElement();
if (el2) { await el2.scrollIntoView(); await sleep(300); await el2.screenshot({ path: `${OUT}/sections-panel-390.png` }); }
console.log('done', Boolean(el), Boolean(el2));
await b.close();
