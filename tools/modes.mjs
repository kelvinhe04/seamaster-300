// Casos menos comunes: movimiento reducido, sin WebGL, ventanas raras y ritmo de
// dibujo. Con --og guarda ademas la imagen para compartir.   node tools/modes.mjs [carpeta]
import puppeteer from 'puppeteer-core';

const dir = process.argv.slice(2).find((a) => !a.startsWith('--'));
const url = process.env.URL || 'http://localhost:5203/#prueba';
const exe = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const gpu = ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars'];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let bad = 0;
const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'bien ' : 'FALLA', n, x); };
const open = async (args, view, before) => {
  const b = await puppeteer.launch({ executablePath: exe, headless: true, args });
  const p = await b.newPage();
  await p.setViewport(view);
  await before?.(p);
  await p.goto(url, { waitUntil: 'load' });
  return [b, p];
};

const cases = [
  async () => {
    const [b, p] = await open(gpu, { width: 1280, height: 720 }, (p) => p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]));
    await p.waitForFunction('window.reloj', { timeout: 40000 });
    await wait(500);
    ok('movimiento reducido: sin intro', await p.evaluate(() => reloj.ui.intro === 0));
    await b.close();
  },
  async () => {
    const [b, p] = await open(['--disable-3d-apis', '--disable-gpu'], { width: 1280, height: 720 });
    await wait(2500);
    ok('sin WebGL: aviso y texto legible', await p.evaluate(() => !!document.querySelector('.nogl') && document.querySelector('#helio h2').getBoundingClientRect().width > 0 && getComputedStyle(document.querySelector('.loader')).visibility === 'hidden'));
    if (dir) await p.screenshot({ path: `${dir}/modo_sinwebgl.jpg`, type: 'jpeg' });
    await b.close();
  },
  async () => {
    const [b, p] = await open(gpu, { width: 1920, height: 1080, deviceScaleFactor: 2 });
    await p.waitForFunction('window.reloj', { timeout: 40000 });
    await wait(3300);
    const r = await p.evaluate(async () => {
      const gaps = [];
      let last = performance.now();
      const end = document.querySelector('footer').offsetTop - innerHeight;
      const t0 = last;
      while (performance.now() - t0 < 9000) {
        await new Promise(requestAnimationFrame);
        const n = performance.now();
        gaps.push(n - last); last = n;
        scrollTo(0, ((n - t0) / 9000) * end);
      }
      gaps.sort((a, b) => a - b);
      return { fotogramas: gaps.length, mediana: +gaps[gaps.length >> 1].toFixed(1), p95: +gaps[Math.floor(gaps.length * 0.95)].toFixed(1), peor: +gaps.at(-1).toFixed(0), ...reloj.stage.info };
    });
    ok('recorrido completo fluido a 3840x2160', r.p95 < 25, JSON.stringify(r));
    await b.close();
  },
  async () => {
    for (const [w, h] of [[820, 1180], [844, 390], [2560, 1080]]) {
      const [b, p] = await open(gpu, { width: w, height: h });
      await p.waitForFunction('window.reloj', { timeout: 40000 });
      await wait(3300);
      for (const [id, u] of [['superficie', 0], ['calibre', 1], ['despiece', 1.4]]) {
        await p.evaluate((i, k) => reloj.jump(reloj.start[i] + k), id, u);
        await wait(500);
        if (dir) await p.screenshot({ path: `${dir}/modo_${w}_${id}.jpg`, type: 'jpeg', quality: 80 });
      }
      ok(`${w}x${h} sin desborde`, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await b.close();
    }
  },
];
if (process.argv.includes('--og')) cases.push(async () => {
  const [b, p] = await open(gpu, { width: 1200, height: 630 });
  await p.waitForFunction('window.reloj', { timeout: 40000 });
  await wait(3600);
  await p.addStyleTag({ content: '.bar button, .dial-nav, .panel-hero .live, .panel-hero p, .depth { display: none !important }' });
  await wait(200);
  await p.screenshot({ path: 'public/og.jpg', type: 'jpeg', quality: 86 });
  await b.close();
});
await Promise.all(cases.map((c) => c().catch((e) => { bad++; console.log('FALLA', e.message); })));
process.exit(bad ? 1 : 0);
