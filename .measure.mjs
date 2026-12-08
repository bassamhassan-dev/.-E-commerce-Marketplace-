import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox','--disable-dev-shm-usage'] });
for (const w of [360, 390, 430, 768]) {
  const p = await b.newPage();
  await p.setViewport({ width: w, height: 844 });
  await p.evaluateOnNewDocument(() => { localStorage.setItem('dokkan-lang','ar'); localStorage.setItem('dokkan-theme','light'); });
  await p.goto('http://localhost:4000/', { waitUntil: 'networkidle2' });
  await new Promise(r => setTimeout(r, 800));
  const m = await p.evaluate(() => {
    const h = document.querySelector('header');
    return { header: Math.round(h.getBoundingClientRect().height), scrollW: document.documentElement.scrollWidth };
  });
  console.log(w, JSON.stringify(m));
  await p.close();
}
await b.close();
