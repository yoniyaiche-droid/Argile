// Vérifie que le script principal de l'appli n'a pas d'erreur de syntaxe avant de fabriquer l'APK.
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('../www/index.html', import.meta.url), 'utf8');
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
if (!scripts.length) throw new Error('Aucun script trouvé dans www/index.html');
scripts.forEach((code, i) => new vm.Script(code, { filename: `index.html#script${i + 1}` }));
console.log(`Syntaxe OK (${scripts.length} script${scripts.length > 1 ? 's' : ''})`);
