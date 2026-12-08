import puppeteer from 'puppeteer-core';
const BASE = 'http://localhost:4000';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const login = async (e, p) => { const r = await (await fetch(BASE + '/api/v1/auth/login', { method:'POST', headers:{'content-type':'application/json'}, body: JSON.stringify({email:e,password:p}) })).json(); const d = r.data ?? r; return { accessToken: d.accessToken, expiresIn: d.expiresIn, user: d.user }; };
const sessions = { admin: await login('admin@example.com','Admin12345'), customer: await login('customer@example.com','Customer12345'), seller: await login('seller@example.com','Seller12345') };
const r0 = await (await fetch(BASE + '/api/v1/products?limit=1')).json();
const slug = (r0.data?.items ?? r0.data ?? r0)[0].slug;
const pages = [['home','/',null],['product','/product/'+slug,null],['checkout','/checkout','customer'],['signin','/signin',null],['orders','/orders','customer'],['seller','/seller','seller'],['admin','/admin','admin'],['wishlist','/wishlist','customer'],['messages','/messages','customer']];
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', args:['--no-sandbox','--disable-dev-shm-usage'] });
for (const w of [360,390,430,768,1280]) {
  const row = [];
  for (const [name, path, who] of pages) {
    const p = await b.newPage();
    await p.setViewport({ width: w, height: 800 });
    await p.evaluateOnNewDocument((s) => { localStorage.setItem('dokkan-lang','ar'); localStorage.setItem('dokkan-theme','light'); if (s) { localStorage.setItem('dokkan-session-v1', JSON.stringify(s)); localStorage.setItem('dokkan-has-session-v1','1'); } }, who ? sessions[who] : null);
    await p.goto(BASE + path, { waitUntil: 'domcontentloaded', timeout: 20000 }).catch(()=>{});
    await sleep(900);
    let sw = -1;
    try { sw = await p.evaluate(() => document.documentElement.scrollWidth); } catch (e) { sw = -2; }
    row.push(`${name}:${sw === -2 ? 'ERR' : sw > w + 1 ? 'OVERFLOW ' + sw : 'ok'}`);
    await p.close();
  }
  console.log(w, row.join(' '));
}
await b.close();
