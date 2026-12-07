# Argile 3D — contexte pour Claude

Projet de Yaiche (compte GitHub yoniyaiche-droid). Il écrit en français, depuis son téléphone, et veut que
Claude s'occupe de tout automatiquement. Appli « comme Meshy, mais 100 % gratuite », pour son imprimante
**Flashforge AD5X** (plateau 220 × 220 × 220 mm, IFS 4 bobines, logiciel Orca-Flashforge).
Il veut le maximum de résolution, de définition et de détails.

## Où vit l'appli

- **Source unique : `www/index.html`** (HTML + CSS + JS dans un seul fichier, three.js r147 en UMD, JSZip).
- **Page claude.ai** (artifact) : slug `9bf992b0-ad14-459a-beae-41d9b7b7eeb7`,
  https://claude.ai/artifact/LG78w6NMv1oekNk6FomSTG — capacités déclarées : `sample` (images), `downloads`, `db`, `user`.
  Republier avec `publish_files` (`as: index.html`, `path: www/index.html`) et le `base_version` de `get_artifact`.
  Les capacités sont conservées par un republish.
- **APK Android** : `.github/workflows/apk.yml` sur chaque push vers `main` → Release `v1.<run_number>` avec `Argile.apk`.
  Lien stable : https://github.com/yoniyaiche-droid/Argile/releases/latest/download/Argile.apk

## Après chaque modification

1. `node scripts/check.mjs` (syntaxe du script principal).
2. Republier la page claude.ai (voir plus haut).
3. Commit + push sur `main` → l'APK se refait tout seul ; l'appli installée propose la mise à jour.

La fabrication lance aussi `scripts/smoke.mjs` : la version hors ligne est ouverte dans Chrome (Playwright)
et testée de bout en bout (exemple, export AD5X .3mf, plaque texte + anneau, plaque image + contour, relief,
GLB animé, Mes créations, Réglages). Une erreur JS bloque la publication. Les captures d'écran sont dans le
journal (lignes `@@SHOT nom base64`) : l'API GitHub publique permet de lire runs, jobs et journaux sans jeton.

## Fonctionnement selon l'endroit

- `INCLAUDE` (window.claude présent) : IA = Claude (`sample`), fichiers = `downloads`, créations = `db` (privé par personne).
- `NATIVE` (Capacitor) : IA = Gemini avec la clé gratuite de l'utilisateur (Réglages, stockée en localStorage
  `argile.gkey`, modèle choisi via la liste des modèles), fichiers = Filesystem (Documents/Argile) + Share,
  créations = localStorage `argile.models` (40 max) + sauvegarde/restauration JSON, mises à jour via l'API GitHub Releases,
  bouton retour Android géré.
- `build-web.mjs` remplace les CDN par des copies locales (hors ligne) et injecte `ARGILE_VERSION` / `ARGILE_REPO`.

## Signature

`keystore/argile.jks` (PKCS12, alias `argile`) est chiffré ; le mot de passe est **uniquement** dans le secret
GitHub `ARGILE_KEY_PASSWORD`. Ne jamais l'écrire dans le dépôt. Garder la même clé, sinon les mises à jour
ne s'installent plus par-dessus.

## Fonctions principales (dans index.html)

Texte → 3D (pièces JSON en flux, niveaux Simple/Normal/Détaillé/Maximum, option « Pensé pour l'AD5X »),
Images & texte (multi-images IA, Plaque couleur 2–4 couleurs avec contour et anneau, Texte → plaque, Relief),
Texture, Retouche, Animation (clip exporté en GLB), Export (mode AD5X : taille, palette 4 couleurs,
.3mf + .stl par couleur + .stl complet, socle ; mode fichier : GLB/OBJ), Mes créations, Réglages.
