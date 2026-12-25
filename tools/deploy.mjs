// Publica dist/ en GitHub Pages: la rama gh-pages solo lleva la web compilada
// y main, el codigo.   npm run deploy
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const OWNER = 'kelvinhe04', REPO = 'seamaster-300', BRANCH = 'gh-pages', dir = '.pages';
const git = (...a) => execFileSync('git', ['-C', dir, ...a], { encoding: 'utf8' }).trim();

if (!existsSync('dist/index.html')) throw new Error('Falta dist/: ejecuta antes npm run build');
if (!existsSync(join(dir, '.git'))) execFileSync('git', ['clone', '--branch', BRANCH, '--single-branch', `https://github.com/${OWNER}/${REPO}.git`, dir], { stdio: 'inherit' });
// Correo anonimo de GitHub: el historial es publico
git('config', 'user.name', OWNER);
git('config', 'user.email', `91310516+${OWNER}@users.noreply.github.com`);
git('config', 'core.autocrlf', 'false');
for (const f of readdirSync(dir)) if (f !== '.git') rmSync(join(dir, f), { recursive: true });
cpSync('dist', dir, { recursive: true });
writeFileSync(join(dir, '.nojekyll'), '');
git('add', '-A');
if (!git('status', '--porcelain')) console.log('Sin cambios que publicar');
else {
  git('commit', '-q', '-m', process.argv[2] || 'Actualiza la web');
  git('push', '-q', '-u', 'origin', `HEAD:${BRANCH}`);
  console.log(`Publicado: https://${OWNER}.github.io/${REPO}/`);
}
