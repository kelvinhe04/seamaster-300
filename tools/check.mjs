// Prueba de uso real, en tres navegadores a la vez.   node tools/check.mjs [carpeta de capturas]
import puppeteer from 'puppeteer-core';

const dir = process.argv[2];
const url = process.env.URL || 'http://localhost:5203/#prueba';
let bad = 0;
const ok = (name, cond, extra = '') => { if (!cond) bad++; console.log(cond ? 'bien ' : 'FALLA', name, extra); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function visit(name, view, fn) {
  const b = await puppeteer.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true,
    ignoreDefaultArgs: ['--hide-scrollbars'], args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'],
  });
  try {
    const p = await b.newPage();
    const problems = [];
    p.on('console', (m) => { if (['error', 'warn'].includes(m.type())) problems.push(m.text().slice(0, 300)); });
    p.on('pageerror', (e) => problems.push(e.message));
    p.on('requestfailed', (r) => problems.push(`red: ${r.url()}`));
    p.on('response', (r) => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`); });
    await p.setViewport(view);
    await p.goto(url, { waitUntil: 'load' });
    await p.waitForFunction('window.reloj', { timeout: 40000 });
    const run = (f, ...a) => p.evaluate(f, ...a);
    await fn({ p, run,
      shot: (n) => (dir ? p.screenshot({ path: `${dir}/check_${n}.jpg`, type: 'jpeg', quality: 80 }) : null),
      jump: async (id, u) => { await run((i, k) => reloj.jump(reloj.start[i] + k), id, u); await wait(450); } });
    ok(`${name}: sin errores en consola`, !problems.length, problems.join(' | '));
  } catch (e) { ok(`${name}: ${e.message}`, false); }
  await b.close();
}
const desk = { width: 1440, height: 810 };

await Promise.all([
  visit('bajada', desk, async ({ p, run, shot, jump }) => {
    for (const [i, ms] of [[1, 900], [2, 500], [3, 600]]) { await wait(ms); await shot(`intro${i}`); }
    await wait(1900);
    ok('la intro termina', await run(() => reloj.ui.intro < 0.001));
    ok('el dia del disco es el de hoy', await run(() => Math.abs(reloj.stage.watch.node.date_disc.rotation.z + ((new Date().getDate() - 1) * 2 * Math.PI) / 31) < 1e-6));
    ok('el minutero va en hora', await run(() => { const d = new Date(), m = d.getMinutes() + d.getSeconds() / 60, a = -reloj.stage.watch.node.hand_minute.rotation.z * 180 / Math.PI; return Math.abs(((a - m * 6) % 360 + 540) % 360 - 180) < 0.5; }));
    await p.mouse.move(700, 300);
    for (let i = 0; i < 9; i++) { await p.mouse.wheel({ deltaY: 220 }); await wait(60); }
    await wait(1300);
    ok('la rueda hunde el reloj', await run(() => reloj.S.line > 1 && reloj.S.depth > 5), await run(() => `${reloj.S.depth.toFixed(1)} m, cristal a ${reloj.S.z_crystal.toFixed(1)} mm`));
    await p.click('#nav a[href="#helio"]'); await wait(4200);
    ok('el profundimetro lleva a la valvula', await run(() => document.querySelector('#nav [aria-current]').hash === '#helio' && reloj.S.valve > 0.8), await p.$eval('#depth', (e) => `${e.textContent} m`));
    await jump('calibre', 1);
    const r0 = await run(() => reloj.reserve);
    for (let i = 0; i < 24; i++) { await p.mouse.move(500 + (i % 2 ? 320 : 0), 400, { steps: 4 }); await wait(25); }
    await wait(300); await shot('rotor');
    ok('sacudir el raton da cuerda', await run((r) => reloj.reserve > r + 3 && Math.abs(reloj.rotor.a) > 0.2, r0), await run((r) => `${r.toFixed(0)} a ${reloj.reserve.toFixed(0)} h`, r0));
  }),
  visit('fondo', desk, async ({ p, run, shot, jump }) => {
    await wait(3500);
    // El rojo de la firma: apagado a 60 m, vivo bajo la linterna
    await jump('olas', 0.1);
    const spot = await run(() => { const o = {}; reloj.stage.project(reloj.stage.watch.node.dial, 0, 4.3, 1.8, o); return [o.x, o.y]; });
    const redness = async () => { const s = await p.screenshot({ encoding: 'base64' });
      return run(async (b64, x, y) => { const i = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob()); const c = new OffscreenCanvas(i.width, i.height).getContext('2d'); c.drawImage(i, 0, 0); const d = c.getImageData(Math.round(x) - 60, Math.round(y) - 30, 120, 60).data; let n = 0; for (let k = 0; k < d.length; k += 4) if (d[k] > 90 && d[k] > d[k + 1] * 2 && d[k] > d[k + 2] * 1.6) n++; return n; }, s, ...spot); };
    await p.mouse.move(1380, 760); await wait(900); const off = await redness();
    await p.mouse.move(spot[0], spot[1]); await wait(1100); const on = await redness(); await shot('linterna');
    ok('la linterna devuelve el rojo', on > 40 && off < on / 6, `${off} pixeles rojos sin luz, ${on} con ella`);
    // Los tres ejes del cierre (tapa-horquilla, horquilla-hoja y hoja-brazalete) no se sueltan al plegarse
    const joints = await run(() => {
      const { node, group, bracelet } = reloj.stage.watch, axis = (y) => [0, y, -0.85 - 2 * (y / 15) ** 2];
      const V = node.clasp.position.constructor, M = node.clasp.matrix.constructor;
      const at = (n, y) => { node[n].updateMatrix(); return new V(...axis(y)).applyMatrix4(node[n].matrix); };
      const band = group.strap.children.filter((o) => o.isInstancedMesh).at(-1);
      let gap = 0, inside = true;
      for (let i = 0; i <= 50; i++) {
        bracelet(i / 50, 0);
        const m = new M(); band.getMatrixAt(11, m); m.multiply(band.userData.local.clone().invert());
        const six = new V(0, 8.6 / 2 - 0.6, axis(14)[2] + 2.2).applyMatrix4(m);
        gap = Math.max(gap, at('clasp', 12.6).distanceTo(at('clasp_fork', 12.6)), at('clasp_fork', -12.2).distanceTo(at('clasp_blade', -12.2)), at('clasp_blade', 14).distanceTo(six));
        inside &&= at('clasp_fork', -12.2).z > at('clasp', -12.2).z - 0.01;
      }
      return { gap: +gap.toFixed(2), inside };
    });
    ok('el cierre se pliega sin soltarse', joints.gap < 0.5 && joints.inside, `holgura maxima ${joints.gap} mm`);
    let whole = true;
    for (const [id, u] of [['fondo', 0.1], ['fondo', 1.9], ['fondo', 2.4], ['subida', 0], ['subida', 1], ['manos', 0]]) { await jump(id, u); whole &&= await run(() => reloj.S.open <= 1 && reloj.S.z_strap === 0); }
    ok('desde el fondo el brazalete va siempre entero', whole);
    await jump('fondo', 0.4);
    ok('a 300 m brilla el lumen', await run(() => reloj.S.lume > 0.98 && Math.round(reloj.S.depth) === 300));
    await p.click('#lamp'); await wait(800); await shot('lumen');
    ok('la linterna se apaga', await run(() => reloj.S.torch < 0.01 && document.querySelector('#lamp').textContent === 'Encender la linterna'));
    await p.click('#lamp');
    await run(() => { reloj.jump(document.body.scrollHeight / innerHeight); }); await wait(700); await shot('pie');
    ok('botones con nombre', await run(() => [...document.querySelectorAll('button,a')].every((e) => (e.textContent || e.ariaLabel || '').trim())));
    ok('sin desborde horizontal', await run(() => document.documentElement.scrollWidth <= innerWidth));
    ok('la barra nativa no se ve', await run(() => innerWidth === document.documentElement.clientWidth && getComputedStyle(document.documentElement).scrollbarWidth === 'none'));
    // La aguja se arrastra: a mitad del carril, a mitad de la pagina
    const rail = await run(() => { const b = document.querySelector('#nav').getBoundingClientRect(), n = document.querySelector('#needle').getBoundingClientRect(); return { x: n.x + 24, y: n.y + n.height / 2, top: b.top, h: b.height }; });
    await p.mouse.move(rail.x, rail.y); await p.mouse.down(); await p.mouse.move(rail.x, rail.top + rail.h * 0.5, { steps: 14 }); await wait(900); await shot('barra');
    const mid = await run(() => ({ f: scrollY / (document.documentElement.scrollHeight - innerHeight), text: document.querySelector('#needle p').textContent, on: getComputedStyle(document.querySelector('#needle p')).opacity }));
    await p.mouse.up();
    ok('la barra se arrastra', Math.abs(mid.f - 0.5) < 0.01 && mid.on === '1', JSON.stringify(mid));
    ok('los iconos cargan', await run(async () => { const l = [...document.querySelectorAll('link[rel~=icon],link[rel=apple-touch-icon]')]; return l.length === 3 && (await Promise.all(l.map(async (e) => { const i = new Image(); i.src = e.href; await i.decode(); return i.naturalWidth > 0; }))).every(Boolean); }));
    ok('sin sonido', await run(() => !document.querySelector('#sound') && !document.querySelector('audio')));
    ok('punteros propios', await run(() => { const c = (q) => getComputedStyle(document.querySelector(q)).cursor; return [c('html'), c('#lamp'), c('#manos'), c('#nav')].every((v) => v.startsWith('url(')); }));
  }),
  visit('manos', desk, async ({ p, run, shot, jump }) => {
    await wait(3500);
    await jump('manos', 0.4); await wait(300);
    // El triangulo a las 12 en todas las escenas, salvo en la que explica el bisel
    const tilt = [];
    for (const [id, u] of [['superficie', 0], ['superficie', 0.9], ['zafiro', 0.4], ['despiece', 2], ['despiece', 3.8], ['fondo', 0.1], ['fondo', 1.2], ['fondo', 2], ['subida', 0.6], ['subida', 2.1], ['manos', 0.4]]) {
      await jump(id, u);
      const deg = await run(() => Math.max(...['bezel_ring', 'bezel_insert', 'bezel_pip'].map((n) => Math.abs(reloj.stage.watch.node[n].rotation.z * 180 / Math.PI))));
      if (deg > 0.01) tilt.push(`${id} ${u}: ${deg.toFixed(1)} grados`);
    }
    ok('el triangulo del bisel esta a las 12', !tilt.length, tilt.join(', '));
    const b0 = await run(() => reloj.S.bezel);
    await p.click('#turn'); await wait(900);
    ok('el boton gira el bisel', Math.abs((await run(() => reloj.S.bezel)) - b0 + 5) < 0.01);
    const at = await run(() => { const o = {}; reloj.stage.project(reloj.stage.watch.group.insert, 0, 17.6, 4.6, o); return [o.x, o.y]; });
    await p.mouse.click(...at); await wait(900);
    ok('tocar el bisel del reloj tambien', Math.abs((await run(() => reloj.S.bezel)) - b0 + 10) < 0.01, `en ${at.map(Math.round)}`);
    await p.mouse.move(720, 300); await p.mouse.down(); await p.mouse.move(860, 260, { steps: 12 }); await p.mouse.up(); await wait(700);
    ok('arrastrar lo gira', await run(() => Math.abs(reloj.orbit.az) > 20), await run(() => `${reloj.orbit.az.toFixed(0)} grados`));
    await shot('gira');
    const slide = (v) => p.$eval('#explode', (e, x) => { e.value = x; e.dispatchEvent(new Event('input', { bubbles: true })); }, v);
    await slide(100); await wait(1100); await shot('desarmado');
    ok('desarmar a mano', await run(() => reloj.S.user > 0.98));
    await slide(0); await wait(900);
    await p.click('#lights'); await wait(1800); await shot('noche');
    ok('se hace de noche y se pone de frente', await run(() => reloj.S.lume > 0.98 && Math.abs(reloj.orbit.az) < 2 && document.documentElement.classList.contains('night')));
    await p.click('#lights'); await wait(1700);
    ok('y vuelve el dia', await run(() => reloj.S.lume < 0.02 && !document.documentElement.classList.contains('night')));
  }),
]);
console.log(bad ? `${bad} fallos` : 'todo bien');
process.exit(bad ? 1 : 0);
