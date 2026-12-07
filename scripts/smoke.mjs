// Test automatique : ouvre la version hors ligne (dist/) dans Chrome et vérifie les fonctions principales.
// Si quelque chose casse, la fabrication de l'APK s'arrête avant publication.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';
import JSZip from 'jszip';

const root = path.resolve('dist');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]);
  if (p === '/') p = '/index.html';
  const f = path.join(root, p);
  if (!f.startsWith(root) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(r);
}).listen(4173);

const errors = [];
const step = (m) => console.log('• ' + m);
const shots = process.env.SMOKE_SHOTS === '1';
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 412, height: 915 }, acceptDownloads: true });
page.on('pageerror', (e) => errors.push('Erreur JS : ' + e.message));
page.on('console', (m) => {
  const url = (m.location() && m.location().url) || '';
  // Ignorés : icône d'onglet, et recherche de mise à jour tant qu'aucune version n'est publiée
  if (m.type() === 'error' && !/favicon|api\.github\.com/i.test(url) && !/WebGL|GPU|GL_/i.test(m.text())) errors.push(`Console : ${m.text()} ${url}`);
});
const shot = async (name) => {
  if (!shots) return;
  const b = await page.screenshot({ type: 'jpeg', quality: 55 });
  console.log(`@@SHOT ${name} ${b.toString('base64')}`);
};
const stats = () => page.textContent('#stats');
const waitStats = (re, t = 30000) => page.waitForFunction((s) => new RegExp(s).test(document.querySelector('#stats').textContent), re, { timeout: t });
const download = async (selector) => {
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 120000 }), page.click(selector)]);
  const buf = fs.readFileSync(await dl.path());
  const zip = await JSZip.loadAsync(buf);
  return { name: dl.suggestedFilename(), size: buf.length, files: Object.keys(zip.files), zip };
};
const openTab = (t) => page.click(`.tabs button[data-t=${t}]`);

try {
  await page.goto('http://localhost:4173/', { waitUntil: 'load' });
  await waitStats('pièces');
  step('Démarrage : ' + (await stats()));
  await page.waitForTimeout(800);
  await shot('accueil');

  // Exemple → export AD5X 4 couleurs
  await openTab('exp');
  if ((await page.inputValue('#fil')) !== 'plapro') errors.push('Filament par défaut incorrect');
  if (!/PLA Pro/.test(await page.textContent('#steps'))) errors.push('Réglages PLA Pro absents des étapes');
  const r1 = await download('#printB');
  const readme = await r1.zip.file('LISEZMOI.txt').async('string');
  if (!/PLA Pro/.test(readme)) errors.push('Réglages PLA Pro absents du LISEZMOI');
  step(`Export AD5X robot : ${r1.name} (${Math.round(r1.size / 1024)} Ko) ${r1.files.join(', ')}`);
  if (!r1.files.some((f) => f.endsWith('.3mf'))) errors.push('Pas de .3mf dans l’export AD5X');
  if (r1.files.filter((f) => /couleur-\d\.stl$/.test(f)).length < 2) errors.push('Pas assez de fichiers couleur');
  const model3mf = await (await JSZip.loadAsync(await r1.zip.file(r1.files.find((f) => f.endsWith('.3mf'))).async('uint8array'))).file('3D/3dmodel.model').async('string');
  if (!/<components>/.test(model3mf) || !/unit="millimeter"/.test(model3mf)) errors.push('3MF mal formé');
  await shot('export');

  // Texte → plaque avec anneau
  await openTab('img');
  await page.click('#imode button[data-v=texte]');
  await page.fill('#ptxt', 'Argile AD5X');
  await page.check('#pring');
  await page.click('#genImg');
  await page.waitForFunction(() => document.querySelector('#nm').value === 'Argile AD5X', null, { timeout: 60000 });
  step('Plaque texte : ' + (await stats()));
  await page.waitForTimeout(500);
  await shot('plaque-texte');
  const r2 = await download('#printB');
  step(`Export plaque : ${r2.name} ${r2.files.join(', ')}`);

  // Image → plaque couleur avec contour, puis relief
  await openTab('img');
  await page.click('#imode button[data-v=plaque]');
  await page.setInputFiles('#file', 'assets/icon-512.png');
  await page.click('#pout button[data-v="#f4f4f2"]');
  await page.fill('#icap', 'Joyeux anniversaire');
  const t0 = Date.now();
  await page.click('#genImg');
  await page.waitForFunction(() => document.querySelector('#nm').value === 'Joyeux anniversaire', null, { timeout: 90000 });
  step(`Plaque image + texte créée en ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  await page.evaluate(() => scrollTo(0, 0));
  await page.waitForTimeout(600);
  step('Plaque image + texte : ' + (await stats()) + ' — ' + (await page.inputValue('#nm')));
  await shot('plaque-image-texte');
  await openTab('img');
  await page.click('#imode button[data-v=relief]');
  await page.click('#genImg');
  await waitStats('Relief photo', 90000);
  step('Relief : ' + (await stats()));
  const r3 = await download('#printB');
  step(`Export relief : ${r3.files.join(', ')}`);

  // Fichier 3D (GLB) avec animation
  await openTab('gal');
  await page.click('[data-ex="0"]');
  await waitStats('pièces');
  await openTab('anim');
  await page.click('#anims button[data-v=marcher]');
  await openTab('exp');
  await page.click('#emode button[data-v=file]');
  const r4 = await download('#expB');
  step(`Export GLB : ${r4.files.join(', ')}`);
  if (!r4.files.some((f) => f.endsWith('.glb'))) errors.push('Pas de .glb');

  // Enregistrer dans Mes créations, réglages
  await openTab('gal');
  await page.click('#saveB');
  await page.waitForFunction(() => document.querySelectorAll('#gal .card').length > 0);
  step('Créations : ' + (await page.$$eval('#gal .card', (c) => c.length)) + ' enregistrée(s)');
  await page.click('#setB');
  await page.waitForSelector('#dlg:not([hidden])');
  await shot('reglages');
  await page.click('#dlgX');
} catch (e) {
  errors.push('Étape échouée : ' + e.message.split('\n')[0]);
  await shot('erreur').catch(() => {});
}

await browser.close();
srv.close();
if (errors.length) {
  console.error('\nPROBLÈMES :\n' + errors.join('\n'));
  process.exit(1);
}
console.log('\nTest de l’appli : tout fonctionne.');
