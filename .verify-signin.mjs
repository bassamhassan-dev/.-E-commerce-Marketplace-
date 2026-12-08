import puppeteer from 'puppeteer-core';
const BASE='http://localhost:4000'; const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', args:['--no-sandbox','--disable-dev-shm-usage'] });
for (const [email, pw] of [['admin@example.com','Admin12345'],['seller@example.com','Seller12345'],['customer@example.com','Customer12345']]) {
  const p = await b.newPage();
  await p.setViewport({ width: 390, height: 844 });
  await p.evaluateOnNewDocument(() => { localStorage.setItem('dokkan-lang','ar'); localStorage.setItem('dokkan-theme','light'); });
  await p.goto(BASE + '/signin', { waitUntil: 'networkidle2' });
  await sleep(700);
  const meta = await p.evaluate(() => [...document.querySelectorAll('input')].map(i => ({ name: i.name, type: i.type, id: i.id })));
  const emailSel = 'input[name="email"], input[type="email"]';
  const passSel = 'input[name="password"], input[type="password"]';
  await p.click(emailSel); await p.type(emailSel, email, { delay: 5 });
  await p.click(passSel); await p.type(passSel, pw, { delay: 5 });
  const submitted = await p.evaluate(() => {
    const form = document.querySelector('form');
    const btn = form ? form.querySelector('button[type="submit"]') || form.querySelector('button') : null;
    if (btn) { btn.click(); return btn.textContent.trim().slice(0, 24); } return 'NOFORM';
  });
  await sleep(3000);
  console.log(email, 'btn=', submitted, 'inputs=', JSON.stringify(meta), '->', new URL(p.url()).pathname);
  await p.close();
}
await b.close();
