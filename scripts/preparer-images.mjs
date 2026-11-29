// Prépare les images manuelles avant de les commiter : `npm run images`
// - renomme les .jfif (exports d'outils d'images, en réalité du JPEG) en .jpg, que le site sait lire ;
// - réduit les JPEG trop lourds (1408 px de large max, qualité 82) : le site les reconvertit
//   de toute façon en WebP, et des fichiers de 1 Mo font échouer l'envoi vers GitHub.
// Seuls les fichiers nommés comme une référence d'article sont traités (261128-05, 261114-D3-dessin,
// LECTURE-01-dessin…) ; les autres sont ignorés et signalés.
// Option : un autre dossier en argument (par défaut site/src/assets/manual).
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

sharp.cache(false); // Windows : ne pas garder les fichiers ouverts, sinon l'écriture échoue
const LARGEUR_MAX = 1408;
const SEUIL_KO = 400; // en dessous, l'image est déjà assez légère : on n'y touche pas (pas de recompression à chaque passage)
const NOM_REF = /^[A-Z0-9]+-[A-Z0-9]+(-dessin)?\.(jfif|jpe?g)$/i;

const dossier = path.resolve(process.argv[2] ?? 'site/src/assets/manual');
const ko = (n) => Math.round(n / 1024) + ' Ko';
let traites = 0;
const ignores = [];

for (const nom of fs.readdirSync(dossier).sort()) {
  if (!/\.(jfif|jpe?g)$/i.test(nom)) continue;
  if (!NOM_REF.test(nom)) { ignores.push(nom); continue; }
  let fichier = path.join(dossier, nom);

  if (/\.jfif$/i.test(nom)) {
    const cible = fichier.replace(/\.jfif$/i, '.jpg');
    if (fs.existsSync(cible)) { console.log(`⚠ ${nom} : ${path.basename(cible)} existe déjà, rien fait (supprimez le doublon)`); continue; }
    fs.renameSync(fichier, cible);
    console.log(`↪ ${nom} renommé en ${path.basename(cible)}`);
    fichier = cible;
    traites++;
  }

  const source = fs.readFileSync(fichier);
  const meta = await sharp(source).metadata();
  if (source.length <= SEUIL_KO * 1024 && meta.width <= LARGEUR_MAX) continue;
  const reduit = await sharp(source).resize({ width: LARGEUR_MAX, withoutEnlargement: true }).jpeg({ quality: 82, mozjpeg: true }).toBuffer();
  if (reduit.length >= source.length) continue;
  fs.writeFileSync(fichier, reduit);
  console.log(`✔ ${path.basename(fichier)} : ${ko(source.length)} → ${ko(reduit.length)}`);
  traites++;
}

if (ignores.length) console.log(`\nIgnorés (nom qui n'est pas une référence d'article) : ${ignores.join(', ')}`);
console.log(traites ? `\n${traites} opération(s). Vous pouvez commiter les images.` : '\nRien à faire : toutes les images sont prêtes.');
