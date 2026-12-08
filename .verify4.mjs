import puppeteer from 'puppeteer-core';
const BASE='http://localhost:4000'; const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const login = async (e,p) => { const r = await (await fetch(BASE+'/api/v1/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:e,password:p})})).json(); const d=r.data??r; return { accessToken:d.accessToken, expiresIn:d.expiresIn, user:d.user }; };
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', args:['--no-sandbox','--disable-dev-shm-usage'] });
for (const [e,pw] of [['admin@example.com','Admin12345'],['customer@example.com','Customer12345']]) {
  const s = await login(e,pw);
  const p = await b.newPage();
  await p.setViewport({ width: 390, height: 844 });
  await p.evaluateOnNewDocument((sess) => { localStorage.setItem('dokkan-lang','ar'); localStorage.setItem('dokkan-theme','light'); localStorage.setItem('dokkan-session-v1', JSON.stringify(sess)); localStorage.setItem('dokkan-has-session-v1','1'); }, s);
  await p.goto(BASE + '/', { waitUntil: 'networkidle2' });
  await sleep(1200);
  const found = await p.evaluate(() => {
    const btns = [...document.querySelectorAll('header button')];
    const hit = btns.find(x => /لوحة التحكم|Dashboard/.test(x.textContent || '') || /لوحة التحكم|Dashboard/.test(x.getAttribute('title') || ''));
    return hit ? hit.textContent.trim().slice(0,30) + '|' + hit.getAttribute('aria-label') : null;
  });
  console.log(e, 'role', s.user?.role, 'staff button:', found);
  if (e.startsWith('admin')) await p.screenshot({ path: '/downloads/shots/local/after-header-staff-390.png' });
  await p.close();
}
await b.close();
