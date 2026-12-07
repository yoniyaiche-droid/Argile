// Personnalise le projet Android créé par Capacitor : version, signature, icônes, écran de démarrage.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const app = path.join(root, 'android', 'app');
const res = path.join(app, 'src', 'main', 'res');
const need = (cond, msg) => { if (!cond) throw new Error(msg); };

// 1. Version (versionCode = numéro de fabrication, versionName = 1.N)
const version = process.env.APP_VERSION || '1.0';
const code = parseInt(process.env.APP_CODE || '1', 10);
const gradlePath = path.join(app, 'build.gradle');
let g = fs.readFileSync(gradlePath, 'utf8');
need(/versionCode\s+\d+/.test(g) && /versionName\s+"[^"]*"/.test(g), 'versionCode/versionName introuvables');
g = g.replace(/versionCode\s+\d+/, `versionCode ${code}`).replace(/versionName\s+"[^"]*"/, `versionName "${version}"`);

// 2. Signature : toujours la même clé, pour que chaque nouvelle version s'installe par-dessus l'ancienne
if (!g.includes('signingConfigs')) {
  const before = g;
  g = g.replace(/(buildTypes\s*\{\s*release\s*\{)/, '$1\n            signingConfig signingConfigs.release');
  need(g !== before, 'Bloc buildTypes.release introuvable');
  g = g.replace(/(\n\s*)buildTypes\s*\{/, `$1signingConfigs {
        release {
            storeFile file(System.getenv("ARGILE_KEYSTORE"))
            storePassword System.getenv("ARGILE_KEY_PASSWORD")
            keyAlias "argile"
            keyPassword System.getenv("ARGILE_KEY_PASSWORD")
        }
    }$1buildTypes {`);
}
fs.writeFileSync(gradlePath, g);

// 3. Icônes, couleurs et écran de démarrage
for (const dir of fs.readdirSync(res)) {
  if (!dir.startsWith('drawable')) continue;
  const f = path.join(res, dir, 'splash.png');
  if (fs.existsSync(f)) fs.rmSync(f);
}
fs.cpSync(path.join(root, 'assets', 'res'), res, { recursive: true });

console.log(`Android personnalisé — version ${version} (${code})`);
