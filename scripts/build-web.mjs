// Prépare le dossier dist/ (version hors ligne de l'appli) à partir de www/index.html.
// Les bibliothèques et polices sont copiées depuis node_modules au lieu d'être chargées sur internet.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const nm = (p) => path.join(root, 'node_modules', p);
const out = path.join(root, 'dist');

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'lib'), { recursive: true });

let html = fs.readFileSync(path.join(root, 'www', 'index.html'), 'utf8');
const need = (cond, msg) => { if (!cond) throw new Error(msg); };

// 1. Bibliothèques JavaScript
const THREE_CDN = 'https://cdn.jsdelivr.net/npm/three@0.147.0/';
const libs = {
  [THREE_CDN + 'build/three.min.js']: 'three/build/three.min.js',
  [THREE_CDN + 'examples/js/controls/OrbitControls.js']: 'three/examples/js/controls/OrbitControls.js',
  [THREE_CDN + 'examples/js/environments/RoomEnvironment.js']: 'three/examples/js/environments/RoomEnvironment.js',
  [THREE_CDN + 'examples/js/exporters/GLTFExporter.js']: 'three/examples/js/exporters/GLTFExporter.js',
  [THREE_CDN + 'examples/js/exporters/STLExporter.js']: 'three/examples/js/exporters/STLExporter.js',
  [THREE_CDN + 'examples/js/exporters/OBJExporter.js']: 'three/examples/js/exporters/OBJExporter.js',
  'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js': 'jszip/dist/jszip.min.js',
};
for (const [url, src] of Object.entries(libs)) {
  const tag = `src="${url}"`;
  need(html.includes(tag), `Lien introuvable dans index.html : ${url}`);
  const name = path.basename(src);
  fs.copyFileSync(nm(src), path.join(out, 'lib', name));
  html = html.replace(tag, `src="lib/${name}"`);
}

// 2. Polices (Unbounded + Manrope), seulement l'alphabet latin
const fontLink = /<link href="https:\/\/fonts\.googleapis\.com\/css2[^"]*" rel="stylesheet">/;
need(fontLink.test(html), 'Lien Google Fonts introuvable dans index.html');
html = html.replace(/<link rel="preconnect"[^>]*>\n?/g, '');
const css = [];
for (const [pkg, weights] of [['unbounded', [600, 800]], ['manrope', [400, 600, 700, 800]]]) {
  const dir = nm('@fontsource/' + pkg);
  const dst = path.join(out, 'fonts', pkg);
  fs.mkdirSync(path.join(dst, 'files'), { recursive: true });
  for (const w of weights) {
    fs.copyFileSync(path.join(dir, `${w}.css`), path.join(dst, `${w}.css`));
    css.push(`<link rel="stylesheet" href="fonts/${pkg}/${w}.css">`);
  }
  for (const f of fs.readdirSync(path.join(dir, 'files'))) {
    if (/latin/.test(f) && f.endsWith('.woff2')) fs.copyFileSync(path.join(dir, 'files', f), path.join(dst, 'files', f));
  }
}
html = html.replace(fontLink, css.join('\n'));

// 3. Numéro de version et dépôt (pour les mises à jour automatiques dans l'appli)
const version = process.env.APP_VERSION || '1.0';
const repo = process.env.APP_REPO || '';
const marker = '<script>\n(()=>{';
need(html.includes(marker), 'Début du script principal introuvable');
html = html.replace(marker, `<script>window.ARGILE_VERSION=${JSON.stringify(version)};window.ARGILE_REPO=${JSON.stringify(repo)};</script>\n${marker}`);

need(!/https:\/\/(cdn\.jsdelivr|cdnjs\.cloudflare|fonts\.googleapis)/.test(html), 'Il reste un lien internet dans la version hors ligne');
fs.writeFileSync(path.join(out, 'index.html'), html);
console.log(`dist/ prêt — Argile ${version}`);
