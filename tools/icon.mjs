// Favicon: la omega sola, sin fondo.   npm run icon
import { writeFileSync } from 'node:fs';
import sharp from 'sharp';
import { OMEGA } from './omega.mjs';

const RED = '#d2101f', BRIGHT = '#ff3642'; // el rojo de la marca se apaga sobre una pestana oscura
// Un borde del mismo color engorda los trazos finos: a 16 px se perderian
const svg = (width, extra = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${extra}<path d="${OMEGA}" transform="translate(32 32) scale(${(width / 229).toFixed(4)}) translate(-595 -120.5)" fill="${RED}" stroke="${RED}" stroke-width="7" stroke-linejoin="round"/></svg>`;
const png = (art, size, name) => sharp(Buffer.from(art), { density: 288 }).resize(size, size).png().toFile(`public/${name}`);

writeFileSync('public/omega.svg', svg(63, `<style>@media(prefers-color-scheme:dark){path{fill:${BRIGHT};stroke:${BRIGHT}}}</style>`));
await png(svg(63), 48, 'omega-48.png'); // navegadores sin favicon SVG
// iOS no admite iconos transparentes: pinta de negro lo que falte
await png(svg(46, '<rect width="64" height="64" fill="#fff"/>'), 180, 'apple-touch-icon.png');
