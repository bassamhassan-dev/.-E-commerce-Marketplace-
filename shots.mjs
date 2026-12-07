import express from 'express';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const CLIENT = path.resolve('client/dist');
const app = express();
app.use(express.static(CLIENT));
app.use((req, res) => res.sendFile(path.join(CLIENT, 'index.html')));
const server = app.listen(5173);

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});

for (const lang of ['ar', 'en']) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 760 });
  await page.evaluateOnNewDocument((value) => {
    window.localStorage.setItem('dokkan-lang', value);
    window.localStorage.setItem('dokkan-theme', 'light');
  }, lang);
  page.on('pageerror', (error) => console.log(lang, 'PAGEERROR', (error.stack || error.message).slice(0, 900)));
  page.on('console', (message) => {
    if (message.type() === 'error') console.log(lang, 'CONSOLE', message.text().slice(0, 300));
  });
  await page.goto('http://localhost:5173/', { waitUntil: 'networkidle2' });
  await new Promise((done) => setTimeout(done, 1500));
  const dir = await page.evaluate(() => document.documentElement.dir);
  const text = await page.evaluate(() => {
    const node = document.querySelector('header');
    return node ? node.innerText.replace(/\s+/g, ' ').slice(0, 220) : 'no header';
  });
  const size = await page.evaluate(() => document.getElementById('root')?.innerHTML.length ?? -1);
  console.log(lang, '| dir:', dir, '| root html:', size, '|', text);
  await page.screenshot({ path: `/downloads/lang-${lang}.png` });
  const foot = await page.evaluate(() => {
    const node = document.querySelector('footer');
    return node ? node.innerText.replace(/\s+/g, ' ').slice(0, 260) : 'no footer';
  });
  console.log(lang, 'FOOTER', foot);
  await page.close();
}

await browser.close();
server.close();
