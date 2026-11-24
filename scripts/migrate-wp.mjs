// Migration de l'export WordPress (WXR) vers des fichiers Markdown Astro.
// Usage : node scripts/migrate-wp.mjs [chemin/vers/export.xml]
// Les médias sont copiés depuis _source/uploads/ (copie du dossier wp-content/uploads) s'il existe.

import fs from 'node:fs';
import path from 'node:path';
import { XMLParser } from 'fast-xml-parser';
import TurndownService from 'turndown';

const ROOT = path.resolve(import.meta.dirname, '..');
const xmlPath =
  process.argv[2] ??
  fs.readdirSync(ROOT).filter((f) => /\.wordpress\..*\.xml$/.test(f)).map((f) => path.join(ROOT, f))[0];
if (!xmlPath || !fs.existsSync(xmlPath)) {
  console.error("Export WordPress introuvable. Passez son chemin en argument.");
  process.exit(1);
}

const UPLOADS_SRC = path.join(ROOT, '_source', 'uploads');
const MEDIA_DEST = path.join(ROOT, 'public', 'medias');
const CONTENT = path.join(ROOT, 'src', 'content');
const DATA = path.join(ROOT, 'src', 'data');

// ---------- Correspondance anciennes pages -> nouvelles URL ----------
// id WordPress -> slug du nouveau fichier (null = page ignorée)
const PAGE_MAP = {
  23: 'accueil',
  25: 'association',
  2: 'adoption',
  835: 'adherer',
  838: 'liens-utiles',
  841: 'bibliographie',
  330: null, // « L'équipe » : page vide (« ... ») — redirigée vers /association/
  29: null, // « Contactez-nous » : réécrite à la main dans src/content/pages/contact.md
  27: 'communique-creation-du-cna',
  // Pages techniques Events Manager / doublons : ignorées
  318: null, 319: null, 320: null, 321: null,
  493: null, 494: null, 495: null, 496: null, 497: null,
  393: null, // doublon de l'article « Fédération EFA : alerte poliomyélite »
};

// ---------- Lecture XML ----------
const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@',
  isArray: (name) => ['item', 'wp:postmeta', 'category', 'wp:category', 'wp:tag'].includes(name),
  processEntities: true,
  htmlEntities: true,
  trimValues: false,
  parseTagValue: false,
});
const xml = parser.parse(fs.readFileSync(xmlPath, 'utf8'));
const items = xml.rss.channel.item;

const s = (v) => (v == null ? '' : typeof v === 'object' ? String(v['#text'] ?? '') : String(v)).trim();
const metaOf = (it) => {
  const m = {};
  for (const pm of it['wp:postmeta'] ?? []) m[s(pm['wp:meta_key'])] = s(pm['wp:meta_value']);
  return m;
};
const type = (it) => s(it['wp:post_type']);
const status = (it) => s(it['wp:status']);
const id = (it) => Number(s(it['wp:post_id']));

// ---------- Médias ----------
const attachments = new Map(); // id -> url
for (const it of items.filter((i) => type(i) === 'attachment')) attachments.set(id(it), s(it['wp:attachment_url']));

const report = { mediasCopies: new Set(), mediasManquants: new Set(), liensInternes: new Set(), avertissements: [] };
const UPLOAD_RE = /(?:https?:)?\/\/(?:www\.)?efa75\.org\/wp-content\/uploads\/([^\s"'()<>?#]+)/gi;

function mediaPath(rel) {
  rel = decodeURIComponent(rel);
  const src = path.join(UPLOADS_SRC, rel);
  if (fs.existsSync(src)) {
    const dest = path.join(MEDIA_DEST, rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
    report.mediasCopies.add(rel);
  } else {
    report.mediasManquants.add(rel);
  }
  return '/medias/' + rel.split('/').map(encodeURIComponent).join('/');
}

// ---------- Liens internes ----------
const oldLinkToNew = new Map();
const OLD_SITE_RE = /https?:\/\/(?:www\.)?efa75\.org(\/[^\s"'<>]*)?/gi;

function rewriteHtml(html) {
  return html
    .replace(UPLOAD_RE, (_, rel) => mediaPath(rel))
    .replace(OLD_SITE_RE, (full, p = '/') => {
      const key = p.replace(/[?#].*$/, '').replace(/\/?$/, '/');
      if (oldLinkToNew.has(key)) return oldLinkToNew.get(key);
      report.liensInternes.add(full);
      return p;
    })
    .replace(/\[\/?caption[^\]]*\]/g, '')
    .replace(/&nbsp;/g, ' ');
}

// ---------- HTML -> Markdown ----------
const td = new TurndownService({ headingStyle: 'atx', bulletListMarker: '-', emDelimiter: '*' });
td.remove(['script', 'style']);
// Images : on conserve l'alignement et la taille du site d'origine (HTML brut dans le Markdown)
td.addRule('image', {
  filter: 'img',
  replacement: (_, node) => {
    const src = node.getAttribute('src') ?? '';
    if (!src || /mail\.google\.com|^cid:/.test(src)) {
      report.avertissements.push(`Image Gmail privée retirée (déjà invisible sur l'ancien site) : ${src.slice(0, 60)}…`);
      return '';
    }
    const cls = node.getAttribute('class') ?? '';
    const style = node.getAttribute('style') ?? '';
    const align =
      cls.match(/\balign(left|right|center|none)\b/)?.[1] ??
      (/float:\s*left/.test(style) ? 'left' : /float:\s*right/.test(style) ? 'right' : 'none');
    const attrs = [
      `src="${src}"`,
      `alt="${(node.getAttribute('alt') ?? '').replace(/"/g, '&quot;').replace(/^image\.png$/, '')}"`,
      `class="align${align}"`,
      node.getAttribute('width') && `width="${node.getAttribute('width')}"`,
      node.getAttribute('height') && `height="${node.getAttribute('height')}"`,
      'loading="lazy"',
    ].filter(Boolean);
    return `<img ${attrs.join(' ')}>`;
  },
});
td.addRule('iframe', {
  filter: 'iframe',
  replacement: (_, node) => `\n\n<iframe src="${node.getAttribute('src')}" loading="lazy" allowfullscreen title="Vidéo"></iframe>\n\n`,
});
const escRe = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const toMd = (html, title = '') => {
  // Équivalent simplifié de wpautop : WordPress transforme à l'affichage les lignes vides en
  // paragraphes et les retours à la ligne simples en <br>. Sans cela, des paragraphes se collent.
  const withP = html
    .replace(/\r\n/g, '\n')
    .replace(/\n[ \t]*\n\s*/g, '\n<p></p>\n')
    .replace(/([^>\s])[ \t]*\n[ \t]*(?=[^<\s])/g, '$1<br>');
  let md = td
    .turndown(rewriteHtml(withP))
    .replace(/\[([^\]]*)\]\(file:[^)]*\)/gi, '$1') // liens vers des fichiers locaux d'un ordinateur
    .replace(/\*\*([ \t]*)\*\*/g, '$1') // gras vides ou adjacents
    .replace(/^#{1,6}[ \t]+\d+[ \t]*(?=<img|$)/gm, '') // titres parasites du constructeur de pages (« # 31 »)
    .replace(/^#{1,6}[ \t]+(<img [^>]*>)[ \t]*$/gm, '$1') // images placées dans un titre
    .replace(/^#{1,6}[ \t]*$/gm, '')
    .replace(/[ \t]+$/gm, '');
  if (title) md = md.replace(new RegExp(`^#{1,6}[ \\t]+${escRe(title)}[ \\t]*$`, 'm'), ''); // titre dupliqué
  return md.replace(/\n{3,}/g, '\n\n').trim();
};

// ---------- Utilitaires ----------
const slugify = (t) =>
  t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70);
const yaml = (obj) =>
  '---\n' +
  Object.entries(obj)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : typeof v === 'string' ? JSON.stringify(v) : v}`)
    .join('\n') +
  '\n---\n\n';
const generes = [];
const write = (dir, name, front, body) => {
  fs.mkdirSync(dir, { recursive: true });
  const f = path.join(dir, name + '.md');
  fs.writeFileSync(f, yaml(front) + body + '\n', 'utf8');
  generes.push(path.relative(ROOT, f));
};
const oldPath = (it) => {
  try { return new URL(s(it.link)).pathname.replace(/\/?$/, '/'); } catch { return null; }
};
const cats = (it, domain) => (it.category ?? []).filter((c) => c['@domain'] === domain).map((c) => s(c));

// Nettoyage des fichiers générés par une précédente migration (jamais ceux créés à la main ou via /admin).
// Attention : les fichiers migrés modifiés depuis seront écrasés.
const LISTE_GENERES = path.join(ROOT, 'scripts', '.fichiers-migres.json');
if (fs.existsSync(LISTE_GENERES)) {
  for (const f of JSON.parse(fs.readFileSync(LISTE_GENERES, 'utf8'))) fs.rmSync(path.join(ROOT, f), { force: true });
}

// ---------- 1. Table de correspondance des URL ----------
const published = items.filter((i) => status(i) === 'publish');
const postSlug = (it) => s(it['wp:post_name']) || slugify(s(it.title));
const eventSlug = (it) => `${metaOf(it)._event_start_date || 'sans-date'}-${postSlug(it)}`.slice(0, 80);
for (const it of published) {
  const p = oldPath(it);
  if (!p) continue;
  if (type(it) === 'page' && PAGE_MAP[id(it)]) oldLinkToNew.set(p, PAGE_MAP[id(it)] === 'accueil' ? '/' : `/${PAGE_MAP[id(it)]}/`);
  if (type(it) === 'post') oldLinkToNew.set(p, `/actualites/${postSlug(it)}/`);
  if (type(it) === 'event') oldLinkToNew.set(p, `/agenda/${eventSlug(it)}/`);
}

// ---------- 2. Lieux ----------
const lieux = {};
const locIdToSlug = {};
for (const it of published.filter((i) => type(i) === 'location')) {
  const slug = postSlug(it);
  // Un même lieu peut contenir plusieurs blocs de méta : on garde le plus complet
  const records = [];
  let cur = null;
  for (const pm of it['wp:postmeta'] ?? []) {
    const k = s(pm['wp:meta_key']), v = s(pm['wp:meta_value']);
    if (k === '_location_id') { cur = { id: v }; records.push(cur); } else if (cur) cur[k] = v;
  }
  const best = records.reduce((a, b) => ((b._location_address || '').length > (a._location_address || '').length ? b : a), records[0] ?? {});
  for (const r of records) locIdToSlug[r.id] = slug;
  const lat = Number(best._location_latitude), lng = Number(best._location_longitude);
  lieux[slug] = {
    nom: s(it.title),
    adresse: best._location_address || '',
    codePostal: best._location_postcode || '',
    ville: best._location_town || '',
    ...(lat && lng ? { lat, lng } : {}),
  };
}
fs.mkdirSync(DATA, { recursive: true });

// ---------- 3. Pages ----------
let nPages = 0;
let accueilComplet = '';
for (const it of published.filter((i) => type(i) === 'page')) {
  const slug = PAGE_MAP[id(it)];
  if (slug === null) continue;
  if (slug === undefined) report.avertissements.push(`Page non mappée, migrée telle quelle : ${s(it.title)}`);
  const finalSlug = slug ?? postSlug(it);
  let body = toMd(s(it['content:encoded']), s(it.title));
  let titre = s(it.title);
  if (finalSlug === 'accueil') {
    fs.mkdirSync(path.join(ROOT, '_source'), { recursive: true });
    fs.writeFileSync(path.join(ROOT, '_source', 'accueil-complet.md'), body, 'utf8');
    accueilComplet = body;
    // On ne garde que le texte de présentation : agenda et actualités sont désormais dynamiques
    titre = "Bienvenue sur le site d'EFA 75";
    const m = body.match(/## Bienvenue[^\n]*\n([\s\S]*?)(?=\n## Les actualit|$)/);
    if (m) body = m[1].trim();
  }
  // La page d'accueil a été retravaillée à la main (introduction, chiffres clés) : on ne l'écrase pas
  if (finalSlug === 'accueil' && fs.existsSync(path.join(CONTENT, 'pages', 'accueil.md'))) { nPages++; continue; }
  // Les images restent à leur place dans le texte, comme sur le site d'origine
  const sommaire = ['liens-utiles'].includes(finalSlug) ? true : undefined; // sommaire latéral
  write(path.join(CONTENT, 'pages'), finalSlug, { titre, sommaire, ancienneUrl: oldPath(it) }, body);
  nPages++;
}

// ---------- 3 bis. Actualités récentes écrites dans l'ancienne page d'accueil ----------
// Depuis 2018, l'association publiait ses actualités directement dans la page d'accueil (aucun article).
// On découpe cette page en actualités. `date` : date tirée du texte quand elle existe ; sinon
// `dateIncertaine: true` (la date sert seulement au tri, elle n'est pas affichée).
const DATE_EXPORT = path.basename(xmlPath).match(/(\d{4}-\d{2}-\d{2})/)?.[1] ?? new Date().toISOString().slice(0, 10);
const ACTUS_ACCUEIL = [
  // rubrique: 'activites' → rubrique Activités (src/content/activites), dans l'ordre `ordre`
  {
    debut: 'Le 10 décembre', rubrique: 'activites', ordre: 1, slug: 'spectacle-un-terrier-anne-leterrier',
    titre: 'Le 10 décembre, vous êtes invité au théâtre : « Un terrier », solo à voix nue d’Anne Leterrier',
    resume: "Un seul-en-scène d'Anne Leterrier sur sa naissance sous X et la recherche de ses origines, suivi d'un moment d'échange. Soirée réservée aux adhérents.",
    suite: '\n\n[Voir la date, l’horaire et le lieu dans l’agenda →](/agenda/2026-12-10-spectacle-anne-le-terrier/)',
  },
  {
    debut: 'La Fédération Enfance', slug: 'enquete-nationale-parcours-adoption-sante-scolarite-2026-2028',
    titre: 'Enquête nationale EFA « Parcours Adoption, Santé, Scolarité 2026-2028 »', date: '2026-09-14', categories: ['Fédération EFA'],
    resume: "Du 14 septembre 2026 au 31 janvier 2027, la fédération EFA interroge les familles adoptives sur la santé, la scolarité et les origines des personnes adoptées et de leur fratrie.",
  },
  {
    debut: 'Réunions de témoignages', rubrique: 'activites', ordre: 2, slug: 'reunions-de-temoignages-postulants', titre: 'Réunions de témoignages destinées aux postulants',
    resume: "Écouter de tout nouveaux parents raconter leur chemin vers l'adoption, échanger entre postulants et avec l'équipe EFA 75.",
  },
  {
    debut: 'Les groupes de paroles', rubrique: 'activites', ordre: 3, slug: 'groupes-de-parole', titre: "Les groupes de parole : c'est le moment de vous inscrire",
    resume: 'Des groupes de 12 parents animés par des psychologues, pour les postulants et pour les parents, du petit enfant au jeune adulte.',
  },
  {
    debut: "Les parcours vers l'adoption", rubrique: 'activites', ordre: 4, slug: 'parcours-vers-l-adoption', titre: "Les parcours vers l'adoption",
    resume: "Deux formations en visio pour les candidats : se préparer à l'adoption, puis affiner son projet après l'agrément.",
  },
  {
    debut: "Les actualités de l'adoption",
    sousParties: [
      { debut: 'Création de la Base de Données', slug: 'creation-bdna-modernisation-agrement', titre: "Création de la Base de données nationale des agréments (BDNA) et modernisation de l'agrément", date: '2025-12-17', categories: ['Adoption en France'] },
      { debut: 'Autorisations d’absence', slug: 'autorisations-absence-travail-agrement', titre: "Autorisations d'absence au travail pour l'agrément", date: '2026-01-01', categories: ['Adoption en France'] },
      { debut: "Les chiffres de l'adoption internationale en 2024", slug: 'chiffres-adoption-internationale-2024', titre: "Les chiffres de l'adoption internationale en 2024", categories: ['Adoption internationale'] },
      { debut: "L'adoption à Paris en 2024", slug: 'adoption-a-paris-en-2024', titre: "L'adoption à Paris en 2024", categories: ['Adoption en France'] },
      { debut: "La situation des pupilles d'état en 2023", slug: 'situation-pupilles-etat-2023', titre: "La situation des pupilles de l'État en 2023", categories: ['Adoption en France'] },
    ],
  },
  { debut: "L'agence Française", slug: 'agence-francaise-adoption-formations', titre: "L'Agence française de l'adoption (AFA) vous accompagne", categories: ['Adoption en France'] },
  { debut: 'Bonne navigation', ignorer: true },
];

function decouperParTitres(texte, parties) {
  // Repère chaque titre (en début de ligne ou de paragraphe, avec ou sans #, ** , :) et découpe le texte
  const pos = parties.map((p) => {
    const re = new RegExp(`(^|\\n|\\*\\*[ \\t]*)(#{1,6}[ \\t]*)?(\\*{0,3})${escRe(p.debut)}`);
    const m = re.exec(texte);
    if (!m) report.avertissements.push(`Actualité de l'accueil introuvable : « ${p.debut} »`);
    return m ? m.index + (m[1] === '\n' ? 1 : 0) : -1;
  });
  return parties
    .map((p, i) => {
      if (pos[i] < 0) return null;
      const suivant = pos.slice(i + 1).find((x) => x > pos[i]) ?? texte.length;
      let corps = texte.slice(pos[i], suivant);
      // Retire le titre au début du morceau, en gardant une éventuelle image collée au titre
      if (corps.startsWith('#')) {
        const ligne = corps.match(/^[^\n]*/)[0];
        corps = (ligne.match(/<img [^>]*>/g) ?? []).join('\n') + corps.slice(ligne.length);
      } else if (corps.startsWith('**')) {
        corps = corps.replace(/^\*\*[^*]+\*\*[\s:]*/, ''); // titre en gras en début de paragraphe
      } else {
        corps = corps.replace(/^[^\n]*/, ''); // titre en texte simple sur sa propre ligne
      }
      corps = corps.replace(/(\n\s*(\* \* \*|---)\s*)+$/, ''); // séparateur horizontal final
      return { ...p, corps: corps.trim() };
    })
    .filter(Boolean);
}

function actusDeLAccueil() {
  const debutActus = accueilComplet.search(/\n## Les actualit/);
  if (debutActus < 0) return [];
  const section = accueilComplet.slice(debutActus).replace(/^\n## Les actualit[^\n]*\n/, '\n');
  const resultat = [];
  for (const bloc of decouperParTitres(section, ACTUS_ACCUEIL)) {
    if (bloc.ignorer) continue;
    if (bloc.sousParties) resultat.push(...decouperParTitres('\n' + bloc.corps, bloc.sousParties));
    else resultat.push(bloc);
  }
  return resultat;
}

// ---------- 4. Actualités ----------
let nPosts = 0;
let nActivites = 0;
for (const a of actusDeLAccueil()) {
  const image = a.corps.match(/<img src="(\/medias\/[^"]+)"/)?.[1];
  if (a.rubrique === 'activites') {
    write(path.join(CONTENT, 'activites'), a.slug, { titre: a.titre, ordre: a.ordre, resume: a.resume, image }, a.corps + (a.suite ?? ''));
    nActivites++;
    continue;
  }
  write(
    path.join(CONTENT, 'actualites'),
    a.slug,
    {
      titre: a.titre,
      date: a.date ?? DATE_EXPORT,
      dateIncertaine: a.date ? undefined : true,
      categories: a.categories,
      image,
      resume: a.resume,
    },
    a.corps,
  );
  nPosts++;
}
for (const it of published.filter((i) => type(i) === 'post')) {
  const m = metaOf(it);
  const img = attachments.get(Number(m._thumbnail_id));
  const content = s(it['content:encoded']);
  write(
    path.join(CONTENT, 'actualites'),
    postSlug(it),
    {
      titre: s(it.title),
      date: s(it['wp:post_date']).slice(0, 10),
      categories: cats(it, 'category').filter((c) => c !== 'Non classé'),
      image: img ? rewriteHtml(img) : undefined,
      resume: s(it['excerpt:encoded']) || undefined,
    },
    toMd(content, s(it.title)),
  );
  nPosts++;
}

// ---------- 5. Événements ----------
let nEvents = 0;
const lieuxUtilises = new Set();
const FORM_RE = /https?:\/\/(?:forms\.gle|docs\.google\.com\/forms)\/[^\s"'<>]+/i;
const HA_RE = /https?:\/\/(?:www\.)?helloasso\.com\/[^\s"'<>]+/i;
for (const it of published.filter((i) => type(i) === 'event')) {
  const m = metaOf(it);
  const content = s(it['content:encoded']);
  const ha = content.match(HA_RE)?.[0];
  const gf = content.match(FORM_RE)?.[0];
  const allDay = m._event_all_day === '1';
  const hm = (t) => (t ? t.slice(0, 5) : undefined);
  const img = attachments.get(Number(m._thumbnail_id));
  const lieu = locIdToSlug[m._location_id];
  if (m._location_id && m._location_id !== '0' && !lieu) report.avertissements.push(`Lieu ${m._location_id} introuvable pour : ${s(it.title)}`);
  write(
    path.join(CONTENT, 'evenements'),
    eventSlug(it),
    {
      titre: s(it.title),
      date: m._event_start_date,
      dateFin: m._event_end_date && m._event_end_date !== m._event_start_date ? m._event_end_date : undefined,
      heureDebut: allDay ? undefined : hm(m._event_start_time),
      heureFin: allDay || m._event_end_time === m._event_start_time ? undefined : hm(m._event_end_time),
      lieu,
      categorie: cats(it, 'event-categories')[0],
      inscription: ha ? 'payante' : gf ? 'gratuite' : 'aucune',
      lienInscription: ha ?? gf,
      image: img ? rewriteHtml(img) : undefined,
    },
    toMd(content, s(it.title)),
  );
  if (lieu) lieuxUtilises.add(lieu);
  nEvents++;
}
// On ne garde que les lieux réellement utilisés (le plugin contenait des lieux de démonstration)
for (const k of Object.keys(lieux)) if (!lieuxUtilises.has(k)) delete lieux[k];
// Format liste, éditable dans /admin (Réglages > Lieux)
const lieuxListe = Object.entries(lieux).map(([id, l]) => ({ id, ...l }));
fs.writeFileSync(path.join(DATA, 'lieux.json'), JSON.stringify({ lieux: lieuxListe }, null, 2) + '\n', 'utf8');

// ---------- 6. Redirections Netlify ----------
const redirects = [
  '# Généré par scripts/migrate-wp.mjs — anciennes URL WordPress vers le nouveau site',
  ...[...oldLinkToNew].filter(([o, n]) => o !== n && o !== '/').map(([o, n]) => `${o}  ${n}  301`),
  '/evenements/*  /agenda/  301',
  '/rencontres/*  /agenda/  301',
  '/a-votre-service/  /association/  301',
  '/page-d-exemple/  /adoption/  301',
  '/contactez-nous/  /contact/  301',
  '/lequipe/  /association/  301',
  '/federation-efa-alerte-poliomyelite/  /actualites/  301',
  '/category/*  /actualites/  301',
  '/wp-content/uploads/*  /medias/:splat  301',
];
fs.mkdirSync(path.join(ROOT, 'public'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'public', '_redirects'), [...new Set(redirects)].join('\n') + '\n', 'utf8');

fs.writeFileSync(LISTE_GENERES, JSON.stringify(generes, null, 1) + '\n', 'utf8');

// ---------- 7. Rapport ----------
const list = (set) => [...set].sort().map((x) => `- ${x}`).join('\n') || '_aucun_';
fs.writeFileSync(
  path.join(ROOT, 'migration-report.md'),
  `# Rapport de migration

Source : \`${path.basename(xmlPath)}\` — ${new Date().toISOString().slice(0, 10)}

| Contenu | Nombre |
|---|---|
| Pages | ${nPages} |
| Actualités | ${nPosts} |
| Événements | ${nEvents} |
| Lieux | ${Object.keys(lieux).length} |
| Médias copiés | ${report.mediasCopies.size} |
| Médias manquants | ${report.mediasManquants.size} |

## Avertissements
${report.avertissements.map((a) => `- ${a}`).join('\n') || '_aucun_'}

## Médias manquants
${fs.existsSync(UPLOADS_SRC) ? '' : "> Le dossier `_source/uploads/` n'existe pas : copiez-y le contenu de `wp-content/uploads` (FTP de l'hébergeur) puis relancez `npm run migrate`.\n"}
${list(report.mediasManquants)}

## Liens internes non résolus (laissés en chemin relatif)
${list(report.liensInternes)}
`,
  'utf8',
);

console.log(`Pages: ${nPages} | Activités: ${nActivites} | Actualités: ${nPosts} | Événements: ${nEvents} | Lieux: ${Object.keys(lieux).length}`);
console.log(`Médias copiés: ${report.mediasCopies.size} | manquants: ${report.mediasManquants.size} | liens non résolus: ${report.liensInternes.size}`);
console.log('Rapport : migration-report.md');
