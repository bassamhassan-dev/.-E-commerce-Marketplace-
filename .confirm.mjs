import puppeteer from 'puppeteer-core';
const BASE=process.env.BASE||'http://localhost:4000'; const OUT='/downloads/shots/local';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', args:['--no-sandbox','--disable-dev-shm-usage'] });
const p = await b.newPage();
await p.setViewport({ width: 390, height: 1000 });
await p.evaluateOnNewDocument(() => { localStorage.setItem('dokkan-lang','ar'); localStorage.setItem('dokkan-theme','light'); });
await p.goto(BASE + '/signin', { waitUntil:'networkidle2' });
await sleep(800);
await p.type('#email', 'admin@example.com');
await p.type('#password', 'Admin12345');
await p.evaluate(() => { const btn=[...document.querySelectorAll('section button')].find(x=>x.type==='submit'); btn && btn.click(); });
await sleep(2500);
for (const w of [390, 1440]) {
  await p.setViewport({ width: w, height: 1000 });
  await p.goto(BASE + '/admin/users', { waitUntil:'networkidle2' });
  await sleep(2000);
  const clicked = await p.evaluate(() => {
    const btn=[...document.querySelectorAll('button')].find(x=>x.textContent.trim()==='مسح' && !x.disabled);
    if(!btn) return false; btn.click(); return true;
  });
  await sleep(700);
  const state = await p.evaluate(() => {
    const dlg=document.querySelector('.dialog-content');
    if(!dlg) return {dialog:false};
    return {dialog:true, inputs:[...dlg.querySelectorAll('input')].length,
      btns:[...dlg.querySelectorAll('button')].map(b=>({t:b.textContent.trim(), d:b.disabled})),
      focused:document.activeElement?.textContent?.trim().slice(0,14)};
  });
  console.log(w, 'clicked', clicked, JSON.stringify(state));
  const dlg = await p.$('.dialog-content');
  if (dlg) await dlg.screenshot({ path: `${OUT}/confirm-delete-${w}.png` });
  if (w === 390) {
    const mail = await p.evaluate(() => document.querySelector('.dialog-content')?.innerText.match(/[\w.+-]+@[\w.-]+/)?.[0] || '');
    await p.type('.dialog-content input', mail);
    await sleep(300);
    const after = await p.evaluate(() => [...document.querySelectorAll('.dialog-content button')].map(b=>({t:b.textContent.trim(), d:b.disabled})));
    console.log('after typing:', JSON.stringify(after));
    const d2 = await p.$('.dialog-content');
    if (d2) await d2.screenshot({ path: `${OUT}/confirm-delete-390-ready.png` });
    await p.keyboard.press('Escape');
    await sleep(400);
  }
}
await b.close();
