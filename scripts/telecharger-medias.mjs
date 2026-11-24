// Télécharge depuis l'ancien site WordPress tous les médias cités dans l'export XML
// vers _source/uploads/ (même arborescence que wp-content/uploads). Les fichiers déjà présents sont ignorés.
// Usage : node scripts/telecharger-medias.mjs [export.xml]
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const xmlPath =
  process.argv[2] ?? fs.readdirSync(ROOT).filter((f) => /\.wordpress\..*\.xml$/.test(f)).map((f) => path.join(ROOT, f))[0];
const DEST = path.join(ROOT, '_source', 'uploads');
// L'ancien site ne répond qu'en http ; archive.org sert de secours
const SOURCES = ['http://www.efa75.org/wp-content/uploads/', 'https://web.archive.org/web/2024id_/http://www.efa75.org/wp-content/uploads/'];

const xml = fs.readFileSync(xmlPath, 'utf8');
const chemins = new Set();
for (const m of xml.matchAll(/(?:https?:)?\/\/(?:www\.)?efa75\.org\/wp-content\/uploads\/([^\s"'()<>?#\]]+)/gi)) {
  try { chemins.add(decodeURIComponent(m[1].replace(/&amp;/g, '&'))); } catch { chemins.add(m[1]); }
}

let ok = 0, deja = 0;
const echecs = [];
const liste = [...chemins];
const telecharger = async (rel) => {
  const dest = path.join(DEST, rel);
  if (!dest.startsWith(DEST + path.sep)) return echecs.push(rel + ' (chemin refusé)');
  if (fs.existsSync(dest)) return deja++;
  for (const base of SOURCES) {
    try {
      const r = await fetch(base + rel.split('/').map(encodeURIComponent).join('/'), { signal: AbortSignal.timeout(60000) });
      const type = r.headers.get('content-type') ?? '';
      if (!r.ok || type.startsWith('text/html')) continue;
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, Buffer.from(await r.arrayBuffer()));
      return ok++;
    } catch { /* source suivante */ }
  }
  echecs.push(rel);
};

// 6 téléchargements en parallèle
for (let i = 0; i < liste.length; i += 6) {
  await Promise.all(liste.slice(i, i + 6).map(telecharger));
  process.stdout.write(`\r${Math.min(i + 6, liste.length)}/${liste.length}`);
}
console.log(`\nTéléchargés : ${ok} | déjà présents : ${deja} | échecs : ${echecs.length}`);
if (echecs.length) console.log(echecs.map((e) => '  - ' + e).join('\n'));
