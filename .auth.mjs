import puppeteer from 'puppeteer-core';
const BASE=process.env.BASE||'http://localhost:4000'; const OUT=process.env.OUT||'/downloads/shots/local';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', args:['--no-sandbox','--disable-dev-shm-usage'] });
async function shot(w){
  const p = await b.newPage();
  await p.setViewport({ width: w, height: 1000 });
  await p.evaluateOnNewDocument(() => { localStorage.setItem('dokkan-lang','ar'); localStorage.setItem('dokkan-theme','light'); });
  await p.goto(BASE + '/signin', { waitUntil:'networkidle2' });
  await sleep(1600);
  let card = await p.$('main > div.grid');
  await card.screenshot({ path: `${OUT}/auth-signin-${w}.png` });
  await p.evaluate(() => { const btn=[...document.querySelectorAll('button')].find(x=>x.className.includes('text-link-text')); btn && btn.click(); });
  await sleep(1400);
  card = await p.$('main > div.grid');
  await card.screenshot({ path: `${OUT}/auth-register-${w}.png` });
  const h = await p.evaluate(() => Math.round(document.querySelector('main > div.grid').getBoundingClientRect().height));
  const fields = await p.evaluate(() => [...document.querySelectorAll('section input')].map(i=>i.id));
  console.log(w, 'card', h, 'fields', fields.join(','));
  if (w === 390) {
    await p.type('#name', 'سارة');
    await p.type('#email', 'sara@example.com');
    await p.type('#password', 'Passw0rd1');
    await p.type('#confirm', 'Passw0rd2');
    await p.evaluate(() => { const btn=[...document.querySelectorAll('section button')].find(x=>x.type==='submit'); btn && btn.click(); });
    await sleep(900);
    const alert = await p.evaluate(() => { const a=document.querySelector('[role=alert]'); return a ? a.textContent.trim() : 'NO ALERT'; });
    console.log('mismatch alert:', alert);
    card = await p.$('main > div.grid');
    await card.screenshot({ path: `${OUT}/auth-mismatch-390.png` });
  }
  await p.close();
}
for (const w of [390, 1440]) await shot(w);
await b.close();
