// Dibuja las impresiones y grabados del reloj en SVG (en milimetros) y los
// rasteriza con Chrome. Salida: blender/out/*.png
import { OMEGA } from './omega.mjs';
import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';

const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = 'blender/out';
mkdirSync(OUT, { recursive: true });

const font = (family, file, weight = 400) =>
  `@font-face{font-family:"${family}";font-weight:${weight};src:url(data:font/woff2;base64,${readFileSync(`node_modules/@fontsource/${file}`).toString('base64')})}`;
const FONTS = [
  font('Michroma', 'michroma/files/michroma-latin-400-normal.woff2'),
  font('Jost', 'jost/files/jost-latin-400-normal.woff2', 400),
  font('Jost', 'jost/files/jost-latin-500-normal.woff2', 500),
].join('\n');

const rad = (d) => (d * Math.PI) / 180;
// Angulo horario desde las 12, en mm. SVG tiene la Y hacia abajo.
const pol = (r, deg) => [r * Math.sin(rad(deg)), -r * Math.cos(rad(deg))];
const f = (n) => n.toFixed(4);
const tick = (r0, r1, deg, w, c = [0, 0], cap = 'butt') => {
  const [x0, y0] = pol(r0, deg);
  const [x1, y1] = pol(r1, deg);
  return `<line x1="${f(c[0] + x0)}" y1="${f(c[1] + y0)}" x2="${f(c[0] + x1)}" y2="${f(c[1] + y1)}" stroke-width="${w}" stroke-linecap="${cap}"/>`;
};
const text = (s, x, y, size, fam, extra = '') =>
  `<text x="${f(x)}" y="${f(y)}" font-size="${size}" font-family="${fam}" text-anchor="middle" ${extra}>${s}</text>`;

let uid = 0;
// Texto sobre arco. inward: mayusculas apuntando al centro (se lee por abajo).
function arcText(s, r, mid, size, fam, { inward = false, span = 0, weight = 400 } = {}) {
  const id = `p${uid++}`;
  const a0 = inward ? mid + 120 : mid - 120;
  const a1 = inward ? mid - 120 : mid + 120;
  const [x0, y0] = pol(r, a0);
  const [x1, y1] = pol(r, a1);
  const len = span ? `textLength="${f(rad(span) * r)}" lengthAdjust="spacing"` : '';
  return `<path id="${id}" d="M${f(x0)} ${f(y0)}A${r} ${r} 0 1 ${inward ? 0 : 1} ${f(x1)} ${f(y1)}" fill="none" stroke="none"/>
  <text font-size="${size}" font-family="${fam}" font-weight="${weight}" text-anchor="middle" ${len}><textPath href="#${id}" startOffset="50%">${s}</textPath></text>`;
}
function spline(pts, closed = false) {
  const n = pts.length;
  const g = (i) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [p0, p1, p2, p3] = [g(i - 1), g(i), g(i + 1), g(i + 2)];
    d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d + (closed ? 'Z' : '');
}

const omega = (x, y, h, fill) => `<path d="${OMEGA}" fill="${fill}" stroke="none" transform="translate(${x} ${y}) scale(${h / 191}) translate(-595 -120.5)"/>`;

// ---------------------------------------------------------------- Esfera
function dial() {
  const ink = '#eef0ee', red = '#d0171e';
  let s = '';
  // Minutero: trazos de cinco minutos y, entre ellos, peines cerrados por fuera
  for (let i = 0; i < 12; i++) s += i % 6 === 3 ? tick(13.5, 14.7, i * 30, 0.29) : tick(13.6, 14.86, i * 30, 0.29);
  const comb = (m0, m1) => {
    const [x0, y0] = pol(14.8, m0 * 6 - 0.28), [x1, y1] = pol(14.8, m1 * 6 + 0.28);
    let o = `<path d="M${f(x0)} ${f(y0)}A14.8 14.8 0 0 1 ${f(x1)} ${f(y1)}" fill="none" stroke-width="0.09"/>`;
    for (let m = m0; m <= m1; m++) o += tick(14.0, 14.8, m * 6, 0.14);
    return o;
  };
  for (let i = 0; i < 12; i++) if (i !== 5 && i !== 6) s += comb(i * 5 + 1, i * 5 + 4);
  s += comb(26, 28) + comb(32, 34) + tick(14.0, 14.35, 174, 0.12) + tick(14.0, 14.35, 186, 0.12);

  const W = 'translate(-4.778 -8.482) scale(0.00791)';
  const word = `<g transform="${W}" fill="none" stroke="${ink}" stroke-width="23" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="289" cy="334" r="66"/>
    <path d="M387 400L425 270L465 398L506 270L541 400"/>
    <path d="M655 269H588V400H655M588 336H649"/>
    <path d="M826 291A66 66 0 1 0 829 340H766"/>
    <path d="M860 400L921 270L985 400M886 368H957"/></g>`;

  // Firma calcada del original, en pixeles de la ampliacion
  const L = [
    [[310, 245], [350, 222], [400, 215], [450, 192], [485, 160], [470, 133], [430, 125], [385, 142], [362, 180], [358, 220], [375, 248], [410, 259], [452, 246], [490, 215], [520, 178]],
    [[606, 146], [580, 127], [548, 131], [520, 165], [510, 215], [521, 250], [547, 258], [575, 238], [603, 190], [637, 131]],
    [[637, 131], [610, 190], [597, 236], [606, 256], [634, 250], [662, 226], [690, 180], [716, 134]],
    [[652, 256], [684, 196], [716, 134]],
    [[694, 184], [722, 150], [752, 130], [778, 132], [778, 158], [756, 206], [731, 256]],
    [[756, 206], [786, 160], [820, 134], [856, 127], [880, 136], [872, 168], [842, 214], [830, 242], [842, 258], [872, 250], [908, 220], [934, 178]],
    [[1016, 146], [990, 127], [958, 131], [930, 165], [920, 215], [931, 250], [957, 258], [985, 238], [1013, 190], [1047, 131]],
    [[1047, 131], [1020, 190], [1007, 236], [1016, 256], [1040, 248], [1070, 210], [1118, 148], [1168, 101]],
    [[1168, 101], [1158, 146], [1174, 196], [1172, 236], [1140, 257], [1102, 255], [1077, 240]],
    [[1168, 226], [1206, 200], [1240, 160], [1266, 112], [1310, 41]],
    [[1310, 41], [1276, 100], [1230, 180], [1204, 226], [1200, 250], [1220, 260], [1256, 246], [1298, 221], [1350, 215], [1398, 192], [1430, 160], [1416, 132], [1376, 125], [1332, 142], [1309, 180], [1305, 220], [1322, 248], [1358, 259], [1400, 248], [1440, 218], [1482, 160], [1520, 99]],
    [[1520, 99], [1514, 122], [1540, 131], [1562, 130], [1548, 168], [1528, 216], [1524, 246], [1540, 258], [1572, 244]],
  ];
  const S = [[330, 141], [322, 105], [288, 72], [230, 54], [162, 62], [118, 94], [112, 136], [138, 168], [196, 188], [244, 208], [265, 240], [254, 278], [214, 303], [156, 309], [98, 298], [62, 272], [50, 240], [60, 214]];
  s += `<g transform="translate(-3.66 -5.045) scale(0.00452)" fill="none" stroke="${red}" stroke-width="23" stroke-linecap="round" stroke-linejoin="round">${L.map((l) => `<path d="${spline(l)}"/>`).join('')}<path d="M1222 102H1330"/><path d="${spline(S)}" stroke-width="33"/></g>`;
  s += word + omega(0.03, -7.5, 1.53, ink);
  const t = (str, y, cap, w, fam, col = ink, k = 0.7, extra = '') => text(str, 0, y + cap / 2, cap / k, fam, `textLength="${w}" lengthAdjust="spacingAndGlyphs" fill="${col}" stroke="none" ${extra}`);
  s += t('PROFESSIONAL', -2.95, 0.42, 7.0, 'Michroma', ink, 0.735);
  s += t('[ZrO<tspan font-size="0.52" dy="0.12">2</tspan><tspan dy="-0.12">]</tspan>', 1.96, 0.62, 2.75, 'Jost', '#6d7073');
  s += t('CO-AXIAL', 4.07, 0.5, 4.04, 'Jost', ink, 0.7, 'font-weight="500"') + t('MASTER CHRONOMETER', 4.99, 0.47, 8.36, 'Jost', ink, 0.7, 'font-weight="500"') + t('300m / 1000ft', 5.93, 0.6, 6.27, 'Jost', ink, 0.7, 'font-weight="500"');
  s += `<g fill="${ink}" stroke="none">${arcText('SWISS', 14.84, 187, 0.54, 'Jost', { inward: true, span: 7.4, weight: 500 })}${arcText('MADE', 14.84, 173, 0.54, 'Jost', { inward: true, span: 7.0, weight: 500 })}</g>`;
  return { r: 15.6, bg: '#060607', body: `<g stroke="${ink}">${s}</g>` };
}

// ---------------------------------------------------------------- Bisel
// Cifras de un solo trazo en una caja redondeada de 3 x 1.94 (ejes)
const Q = (h, v) => ({ w: h, h: v });
const DIGIT = (() => {
  const { w, h } = Q(1.5, 0.97), q = 0.55;
  return {
    0: `M${-w + q + 0.1} ${-h}H${w - q - 0.1}Q${w} ${-h} ${w} ${-h + q + 0.1}V${h - q - 0.1}Q${w} ${h} ${w - q - 0.1} ${h}H${-w + q + 0.1}Q${-w} ${h} ${-w} ${h - q - 0.1}V${-h + q + 0.1}Q${-w} ${-h} ${-w + q + 0.1} ${-h}Z`,
    1: `M-0.62 -0.42L0.12 ${-h}V${h}`,
    2: `M${-w} ${-h}H${w - q}Q${w} ${-h} ${w} ${-h / 2}Q${w} 0 ${w - q} 0H${-w + q}Q${-w} 0 ${-w} ${q}V${h}H${w}`,
    3: `M${-w} ${-h}H${w - q}Q${w} ${-h} ${w} ${-h / 2}Q${w} 0 ${w - q} 0H${-w * 0.6}M${w - q} 0Q${w} 0 ${w} ${h / 2}Q${w} ${h} ${w - q} ${h}H${-w}`,
    4: `M0.72 ${h}V${-h}H0.5L${-w} 0.4V0.5H${w}`,
    5: `M${w} ${-h}H${-w}V-0.02H${w - q}Q${w} -0.02 ${w} ${h / 2}Q${w} ${h} ${w - q} ${h}H${-w}`,
  };
})();
function bezel() {
  const ink = '#f1f2ef';
  let s = '';
  for (let m = 0; m < 60; m++) {
    const a = m * 6;
    if (!m) continue;
    if (m % 10 === 0) {
      s += tick(15.9, 16.6, a, 0.43);
      const n = String(m), one = n[0] === '1';
      const put = (d, da) => `<path d="${DIGIT[d]}" fill="none" stroke-width="0.36" stroke-linejoin="round" transform="rotate(${a + da}) translate(0 -18.22)"/>`;
      s += put(n[0], one ? -5.0 : -6.05) + put('0', one ? 4.7 : 6.05);
    } else if (m % 5 === 0) s += tick(15.8, 19.3, a, 0.38);
    else { const [x, y] = pol(16.35, a); s += `<circle cx="${f(x)}" cy="${f(y)}" r="0.27" fill="${ink}" stroke="none"/>`; }
  }
  s += '<path d="M-2.32 -19.15H2.32L0 -16.62Z" fill="none" stroke-width="0.32" stroke-linejoin="miter"/>';
  return { r: 20.0, bg: '#050506', body: `<g stroke="${ink}">${s}</g>` };
}

// ---------------------------------------------------------------- Disco de fecha
function date() {
  let s = '';
  for (let d = 1; d <= 31; d++) {
    const n = String(d);
    s += `<g transform="rotate(${f(-(d - 1) * 360 / 31)})">${text(n, 0, 10.33 + 1.0, 2.86, 'Jost', `font-weight="500" ${n.length > 1 ? 'textLength="1.86" lengthAdjust="spacingAndGlyphs"' : ''}`)}</g>`;
  }
  return { r: 12.6, bg: '#070708', body: `<g fill="#f2f3f0" stroke="none">${s}</g>` };
}

// ---------------------------------------------------------------- Tapa
function caseback(bg, ink) {
  const o = { weight: 400 };
  // Versalitas: la D y las cifras son mas altas
  const s = arcText('D<tspan font-size="1.28">IVER</tspan> 300M', 14.95, 0, 1.62, 'Michroma', { span: 48, ...o }) + arcText('300m / 1000ft', 16.15, 180, 1.62, 'Michroma', { inward: true, span: 58, ...o });
  return { r: 19.5, bg, body: `<g fill="${ink}" stroke="none">${s}</g>` };
}

// ---------------------------------------------------------------- Calibre
const RED = '#a3171c';
function bridges(bg, ink) {
  let s = arcText('SWISS', 11.35, 284.5, 0.98, 'Jost', { span: 11.5, weight: 500 }) + arcText('JEWELS', 12.1, 82.5, 0.98, 'Jost', { inward: true, span: 14.5, weight: 500 });
  return { r: 13.2, bg, body: `<g fill="${ink}" stroke="none">${s}</g>` };
}
function rotor(bg, ink) {
  const o = { inward: true, weight: 500 };
  const s = arcText('OMEGA', 10.55, 232, 1.18, 'Jost', { span: 24, ...o }) + arcText('MASTER CO-AXIAL', 10.55, 178, 1.18, 'Jost', { span: 62, ...o }) + arcText('8800', 10.55, 121, 1.18, 'Jost', { span: 15, ...o }) +
    `<g transform="rotate(${251 - 180}) translate(0 10.1)">${omega(0, 0, 0.98, ink)}</g>`;
  return { r: 13.2, bg, body: `<g fill="${ink}" stroke="none">${s}</g>` };
}

const jobs = [
  ['dial', dial(), 4096],
  ['bezel', bezel(), 4096],
  ['date', date(), 2048],
  ['caseback_color', caseback('#ffffff', '#1c1c1e'), 2048],
  ['caseback_height', caseback('#ffffff', '#000000'), 2048],
  ['bridge_color', bridges('#ffffff', RED), 2048],
  ['bridge_height', bridges('#ffffff', '#000000'), 2048],
  ['rotor_color', rotor('#ffffff', RED), 2048],
  ['rotor_height', rotor('#ffffff', '#000000'), 2048],
];

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true });
for (const [name, { r, bg, body }, size] of jobs) {
  const page = await browser.newPage();
  await page.setViewport({ width: size / 2, height: size / 2, deviceScaleFactor: 2 });
  await page.setContent(`<style>${FONTS}body{margin:0;background:${bg}}svg{display:block}</style><svg width="${size / 2}" height="${size / 2}" viewBox="${-r} ${-r} ${2 * r} ${2 * r}">${body}</svg>`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  await page.close();
  console.log(name, size);
}
await browser.close();
