// Optimisation automatique des images, lancée après « astro build » (voir package.json).
// Travaille uniquement sur le site généré (dist/) : les fichiers sources ne sont jamais modifiés.
// Chaque image trop grande est réduite à 1600 px de large au maximum et recompressée dans son
// format d'origine (même nom, même extension, donc aucun lien à changer). Le fichier n'est
// remplacé que si le résultat est plus léger. Si sharp est indisponible, le build continue.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';

const DOSSIERS = ['dist/medias', 'dist/images'];
const LARGEUR_MAX = 1600;
const SEUIL = 200 * 1024; // en dessous de 200 Ko et de 1600 px, on ne touche à rien

let sharp;
try {
  sharp = createRequire(import.meta.url)('sharp');
} catch {
  console.warn('[images] sharp introuvable : optimisation ignorée.');
  process.exit(0);
}
sharp.cache(false); // ne garde aucun fichier ouvert (nécessaire sous Windows)

async function* fichiers(dossier) {
  let entrees;
  try {
    entrees = await readdir(dossier, { withFileTypes: true });
  } catch {
    return; // dossier absent
  }
  for (const e of entrees) {
    const chemin = path.join(dossier, e.name);
    if (e.isDirectory()) yield* fichiers(chemin);
    else if (/\.(jpe?g|png|webp)$/i.test(e.name)) yield chemin;
  }
}

let gain = 0;
let traitees = 0;
for (const dossier of DOSSIERS) {
  for await (const fichier of fichiers(dossier)) {
    try {
      const original = await readFile(fichier); // lu en mémoire : le fichier peut ensuite être réécrit
      const avant = original.length;
      const image = sharp(original, { animated: true });
      const meta = await image.metadata();
      if ((meta.pages ?? 1) > 1) continue; // images animées laissées telles quelles
      if (avant < SEUIL && (meta.width ?? 0) <= LARGEUR_MAX) continue;

      let sortie = image.rotate().resize({ width: LARGEUR_MAX, withoutEnlargement: true });
      const ext = path.extname(fichier).toLowerCase();
      if (ext === '.png') sortie = sortie.png({ compressionLevel: 9, palette: true, quality: 85 });
      else if (ext === '.webp') sortie = sortie.webp({ quality: 82 });
      else sortie = sortie.jpeg({ quality: 82, mozjpeg: true });

      const tampon = await sortie.toBuffer();
      if (tampon.length < avant) {
        await writeFile(fichier, tampon);
        gain += avant - tampon.length;
        traitees++;
      }
    } catch (e) {
      console.warn(`[images] ${fichier} ignorée : ${e.message}`);
    }
  }
}
console.log(`[images] ${traitees} image(s) optimisée(s), ${(gain / 1024 / 1024).toFixed(1)} Mo gagnés.`);
