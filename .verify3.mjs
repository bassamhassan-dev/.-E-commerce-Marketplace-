import puppeteer from 'puppeteer-core';
const BASE='http://localhost:4000'; const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const login = async (e,p) => { const r = await (await fetch(BASE+'/api/v1/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:e,password:p})})).json(); const d=r.data??r; if(!d.accessToken) throw new Error('login failed '+JSON.stringify(d).slice(0,120)); return { accessToken:d.accessToken, expiresIn:d.expiresIn, user:d.user }; };
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', args:['--no-sandbox','--disable-dev-shm-usage'] });
const sess = { admin: await login('admin@example.com','Admin12345'), customer: await login('customer@example.com','Customer12345'), seller: await login('seller@example.com','Seller12345') };
async function shot(who, path, out, full=false) {
  const p = await b.newPage();
  await p.setViewport({ width: 390, height: 844 });
  await p.evaluateOnNewDocument((s) => { localStorage.setItem('dokkan-lang','ar'); localStorage.setItem('dokkan-theme','light'); localStorage.setItem('dokkan-session-v1', JSON.stringify(s)); localStorage.setItem('dokkan-has-session-v1','1'); }, sess[who]);
  await p.goto(BASE + path, { waitUntil: 'networkidle2' });
  await sleep(1500);
  await p.addStyleTag({ content: '.reveal{opacity:1!important;transform:none!important} *{animation-duration:0s!important}' });
  await p.screenshot({ path: out, fullPage: full });
  console.log(who, path, '->', new URL(p.url()).pathname, 'staffBtn', await p.evaluate(() => !!document.querySelector('button[title="لوحة التحكم"]')));
  await p.close();
}
await shot('admin', '/signin', '/downloads/shots/local/after-admin-landing-390.png');
await shot('customer', '/admin', '/downloads/shots/local/after-guard-390.png');
await shot('seller', '/signin', '/downloads/shots/local/after-seller-landing-390.png');
await b.close();
