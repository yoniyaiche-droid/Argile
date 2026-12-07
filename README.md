# Argile 3D

Studio 3D gratuit avec IA, prêt pour l'imprimante **Flashforge AD5X**.

## Installer sur Android

1. Sur ton téléphone, ouvre : **https://github.com/yoniyaiche-droid/Argile/releases/latest/download/Argile.apk**
2. Ouvre le fichier téléchargé et accepte l'installation (Android peut demander d'autoriser ton navigateur à installer des applis).
3. Les nouvelles versions s'annoncent toutes seules dans l'appli : touche **Installer**, elles se mettent par-dessus en gardant tes créations.

## Ce que fait l'appli

- **Texte → 3D** : décris un objet, l'IA le sculpte pièce par pièce (niveau de détail Maximum par défaut).
- **Images & texte** : jusqu'à 4 photos → objet 3D (IA), plaque en 2 à 4 couleurs, relief, ou une plaque avec ton texte (lettres en relief, anneau de porte-clés, contour).
- **Texture, Retouche, Animation** : recolorer, modifier en une phrase, animer.
- **Export AD5X** : taille vérifiée sur le plateau 220 × 220 × 220 mm, jusqu'à 4 couleurs pour l'IFS, fichiers .3mf et .stl prêts pour Orca-Flashforge.
- **Mes créations** : enregistrées dans l'appareil, avec sauvegarde et restauration dans un fichier (Réglages).

## L'IA dans l'appli Android

Hors de claude.ai, l'IA utilise Google Gemini, gratuit avec une clé personnelle :
Réglages (roue en haut à droite) → suis les 3 étapes → colle la clé → **Tester**.
Les plaques, textes et reliefs marchent sans IA et sans internet.

## Comment c'est fabriqué (automatique)

Chaque modification envoyée sur `main` déclenche **Actions → Fabriquer l'APK Android**, qui :
vérifie le code, prépare la version hors ligne, crée le projet Android (Capacitor), signe l'APK
et publie une nouvelle version **v1.N** dans *Releases*.

| Dossier | Rôle |
| --- | --- |
| `www/index.html` | L'appli entière (aussi publiée telle quelle sur claude.ai) |
| `scripts/` | Vérification, version hors ligne, personnalisation Android |
| `assets/res/` | Icône et écran de démarrage |
| `keystore/argile.jks` | Clé de signature chiffrée (son mot de passe est le secret `ARGILE_KEY_PASSWORD`) |
