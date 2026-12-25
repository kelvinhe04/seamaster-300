// Cursores nativos (sin retardo) dibujados con las piezas del reloj.   node tools/cursors.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import sharp from 'sharp';

const DARK = '#04202e', STEEL = '#c9d2d6', LUME = '#f4fffc', GLOW = '#8ff3ea', RED = '#e0262d';
// Minutero calado: punta en flecha, brazos abiertos y buje. Apunta hacia arriba con la punta en 0,0
const hand = (lume) => `<g transform="translate(3 2) rotate(-33)">
  <path d="M0 0L6.6 11.4L3.5 13.2L2.3 23.4H-2.3L-3.5 13.2L-6.6 11.4Z" fill="${DARK}" stroke="${DARK}" stroke-width="3.2" stroke-linejoin="round"/>
  <path d="M0 0L6.6 11.4L3.5 13.2L2.3 23.4H-2.3L-3.5 13.2L-6.6 11.4Z" fill="${STEEL}" stroke="#fff" stroke-width=".7" stroke-linejoin="round"/>
  <path d="M0 3.2L4.1 10.6H-4.1Z" fill="${lume}"/>
  <path d="M-1.5 13.4H1.5L.9 21H-.9Z" fill="${DARK}"/>
  <circle cy="24" r="3" fill="${DARK}"/><circle cy="24" r="2" fill="${STEEL}"/></g>`;
// Bisel en miniatura: aro negro, triangulo con su punto y marcas cada cinco minutos
const ring = (inner) => `<circle cx="16" cy="16" r="12.6" fill="none" stroke="#fff" stroke-width="6.6"/><circle cx="16" cy="16" r="12.6" fill="none" stroke="${DARK}" stroke-width="5"/>
  ${Array.from({ length: 11 }, (_, i) => `<path d="M16 2V4.6" stroke="#fff" stroke-width="1.1" transform="rotate(${(i + 1) * 30} 16 16)"/>`).join('')}
  <path d="M12.9 1.6H19.1L16 6.4Z" fill="${GLOW}"/>${inner}`;
const art = {
  hand: hand(LUME),
  link: `${hand(GLOW)}<circle cx="25.5" cy="7.5" r="4.6" fill="${DARK}"/><circle cx="25.5" cy="7.5" r="3.4" fill="${RED}"/><circle cx="25.5" cy="7.5" r="1.5" fill="${LUME}"/>`,
  bezel: ring(`<path d="M20.6 16A4.6 4.6 0 1 0 16 20.6" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/><path d="M20.6 16A4.6 4.6 0 1 0 16 20.6" fill="none" stroke="${RED}" stroke-width="2.2" stroke-linecap="round"/><path d="M20.4 20.6L15.6 17.4V23.8Z" fill="${RED}" stroke="#fff" stroke-width=".9"/>`),
  grab: ring(`<path d="M7.8 16L11.4 13.2V18.8ZM24.2 16L20.6 13.2V18.8Z" fill="#fff" stroke="${DARK}" stroke-width=".9"/><circle cx="16" cy="16" r="2.1" fill="#fff" stroke="${DARK}" stroke-width=".9"/>`),
  grabbing: ring(`<circle cx="16" cy="16" r="4.4" fill="${GLOW}" stroke="${DARK}" stroke-width="1.2"/>`),
};
mkdirSync('src/cursors', { recursive: true });
for (const [k, g] of Object.entries(art)) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">${g.replace(/\n\s*/g, '')}</svg>`;
  writeFileSync(`src/cursors/${k}.svg`, svg);
  await sharp(Buffer.from(svg), { density: 72 }).png().toFile(`src/cursors/${k}.png`); // para Safari
}
// Muestra ampliada sobre los fondos de la pagina
if (process.argv[2]) {
  const cells = Object.values(art).flatMap((g, i) => ['#e9f3f0', '#2aa3a8', '#05263f'].map((bg, j) => `<g transform="translate(${i * 200} ${j * 200})"><rect width="200" height="200" fill="${bg}"/><g transform="translate(20 20) scale(4)">${g}</g><g transform="translate(160 160)">${g}</g></g>`));
  await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="600">${cells.join('')}</svg>`)).png().toFile(process.argv[2]);
}
