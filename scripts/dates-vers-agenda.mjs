// Transforme les dates saisies dans une activité (« Dates dans l'agenda ») en vrais événements
// de l'agenda, modifiables ensuite dans l'admin (Agenda – Événements), puis retire ces dates de
// l'activité. Lancé automatiquement par GitHub Actions (.github/workflows/dates-activites.yml)
// après chaque modification d'activité ; peut aussi être lancé à la main : node scripts/dates-vers-agenda.mjs
import { readdir, readFile, writeFile, access } from 'node:fs/promises';
import path from 'node:path';
import { parseDocument, stringify } from 'yaml';

const ACTIVITES = 'src/content/activites';
const EVENEMENTS = 'src/content/evenements';

const existe = (f) => access(f).then(() => true, () => false);
const vide = (v) => v === undefined || v === null || v === '';
// Une date YAML peut être lue comme texte ou comme objet Date : on garde AAAA-MM-JJ
const jour = (v) => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v).slice(0, 10));

const crees = [];
for (const nom of (await readdir(ACTIVITES)).filter((f) => f.endsWith('.md'))) {
  const fichier = path.join(ACTIVITES, nom);
  const texte = (await readFile(fichier, 'utf8')).replace(/\r\n/g, '\n');
  const m = texte.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) continue;
  const doc = parseDocument(m[1]);
  const a = doc.toJS() ?? {};
  const dates = Array.isArray(a.dates) ? a.dates.filter((d) => d && !vide(d.date)) : [];
  if (!dates.length) continue; // pas de date à transformer (une liste vide est laissée telle quelle)

  const idActivite = nom.replace(/\.md$/, '');
  const corps = m[2].replace(/^\n+/, '');
  for (const d of dates) {
    const date = jour(d.date);
    const cible = path.join(EVENEMENTS, `${date}-${idActivite}.md`);
    if (await existe(cible)) continue; // déjà créé : on ne l'écrase jamais
    const ev = {
      titre: a.titre,
      date,
      dateFin: vide(d.dateFin) ? undefined : jour(d.dateFin),
      heureDebut: vide(d.heureDebut) ? undefined : String(d.heureDebut),
      heureFin: vide(d.heureFin) ? undefined : String(d.heureFin),
      lieu: vide(d.lieu) ? undefined : d.lieu,
      categorie: 'Activité',
      inscription: vide(d.inscription) ? 'aucune' : d.inscription,
      lienInscription: vide(d.lienInscription) ? undefined : d.lienInscription,
      image: vide(a.image) ? undefined : a.image,
      activite: idActivite,
    };
    Object.keys(ev).forEach((k) => ev[k] === undefined && delete ev[k]);
    // Valeurs entre guillemets, comme l'admin : « 15:00 » reste bien une heure et non un nombre
    await writeFile(cible, `---\n${stringify(ev, { defaultStringType: 'QUOTE_SINGLE', defaultKeyType: 'PLAIN', lineWidth: 0 })}---\n\n${corps}`);
    crees.push(cible);
  }

  // Les dates sont maintenant dans l'agenda : on vide le bloc de l'activité
  doc.delete('dates');
  await writeFile(fichier, `---\n${doc.toString({ lineWidth: 0 })}---\n${m[2]}`);
}

console.log(crees.length ? `Événements créés :\n${crees.map((c) => ' - ' + c).join('\n')}` : 'Aucune nouvelle date à transformer.');
