import puppeteer from 'puppeteer-core';
const BASE='http://localhost:4000', OUT='/downloads/shots/local';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', args:['--no-sandbox','--disable-dev-shm-usage'] });
const p = await b.newPage();
await p.setViewport({ width: 390, height: 1000 });
await p.evaluateOnNewDocument(() => { localStorage.setItem('dokkan-lang','ar'); localStorage.setItem('dokkan-theme','light'); });
await p.goto(BASE + '/signin', { waitUntil:'networkidle2' });
await sleep(700);
await p.type('#email','admin@example.com'); await p.type('#password','Admin12345');
await p.evaluate(() => { const btn=[...document.querySelectorAll('section button')].find(x=>x.type==='submit'); btn && btn.click(); });
await sleep(2500);
await p.goto(BASE + '/admin/users', { waitUntil:'networkidle2' });
await sleep(2200);
const clicked = await p.evaluate((word) => {
  const btn=[...document.querySelectorAll('button')].find(x=>x.textContent.trim()===word && !x.disabled);
  if(!btn) return false; btn.click(); return true;
}, process.env.WORD);
await sleep(800);
const state = await p.evaluate(() => {
  const dlg=document.querySelector('.dialog-content');
  return dlg ? {text: dlg.innerText.replace(/\n+/g,' | ').slice(0,240), inputs:[...dlg.querySelectorAll('input')].length} : null;
});
console.log(JSON.stringify(state));
const dlg = await p.$('.dialog-content');
if (dlg) await dlg.screenshot({ path: `${OUT}/confirm-suspend-390.png` });
await b.close();
