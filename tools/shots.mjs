// Capturas de la pagina en puntos del scroll:
//   node tools/shots.mjs <carpeta> <ancho>x<alto> <seccion:desfase> ...
import puppeteer from 'puppeteer-core';
const [dir, size, ...marks] = process.argv.slice(2);
const [width, height] = size.split('x').map(Number);
const mobile = width < 700;
const b = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars'],
});
const p = await b.newPage();
p.on('console', (m) => { if (['error', 'warn'].includes(m.type())) console.log(m.type(), m.text().slice(0, 400)); });
p.on('pageerror', (e) => console.log('pageerror', e.message.slice(0, 600)));
await p.setViewport({ width, height, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile });
const t0 = Date.now();
await p.goto(process.env.URL || 'http://localhost:5203/', { waitUntil: 'load' });
await p.waitForFunction('window.reloj', { timeout: 60000 });
console.log('listo en', Date.now() - t0, 'ms');
await p.evaluate(() => { reloj.ui.intro = 0; });
await new Promise((r) => setTimeout(r, 3300));
for (const m of marks) {
  const [id, u = 0] = m.split(':');
  await p.evaluate((i, x) => reloj.jump(reloj.start[i] + x), id, +u);
  await new Promise((r) => setTimeout(r, 700));
  await p.screenshot({ path: `${dir}/${size}_${id}_${u}.jpg`, quality: 82, type: 'jpeg' });
}
console.log(JSON.stringify(await p.evaluate(() => reloj.stage.info)));
await b.close();
