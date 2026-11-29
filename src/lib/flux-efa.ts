// Actualités de la fédération EFA, lues dans le flux RSS de adoptionefa.org au moment du build.
// Si le site de la fédération ne répond pas, on renvoie une liste vide : la section est masquée
// et le build ne tombe pas en erreur. Les articles sont mis à jour à chaque reconstruction du site.
import { XMLParser } from 'fast-xml-parser';

export const FLUX_EFA = 'https://www.adoptionefa.org/cat/actualites-de-ladoption/feed/';
export const PAGE_EFA = 'https://www.adoptionefa.org/cat/actualites-de-ladoption/';

export interface ArticleEfa {
  titre: string;
  lien: string;
  date: string; // AAAA-MM-JJ
  extrait: string;
}

const entites: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', laquo: '«', raquo: '»', hellip: '…', ndash: '–', mdash: '—' };
const decoder = (t: string) =>
  t
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => entites[n.toLowerCase()] ?? m);

const texte = (html: string) =>
  decoder(String(html ?? '').replace(/<[^>]+>/g, ' '))
    .replace(/\s*\[…\]\s*$/, '…')
    .replace(/\s+/g, ' ')
    .trim();

let cache: Promise<ArticleEfa[]> | undefined;

export function articlesEfa(nombre = 6): Promise<ArticleEfa[]> {
  cache ??= (async () => {
    try {
      const rep = await fetch(FLUX_EFA, { signal: AbortSignal.timeout(10000), headers: { 'user-agent': 'Mozilla/5.0 (site EFA 75)' } });
      if (!rep.ok) throw new Error(`HTTP ${rep.status}`);
      const items = new XMLParser().parse(await rep.text())?.rss?.channel?.item ?? [];
      return (Array.isArray(items) ? items : [items]).map((i: Record<string, string>) => {
        const extrait = texte(i.description);
        return {
          titre: texte(i.title),
          lien: String(i.link),
          date: new Date(i.pubDate).toISOString().slice(0, 10),
          extrait: extrait.length > 180 ? extrait.slice(0, 180).replace(/\s\S*$/, '') + '…' : extrait,
        };
      });
    } catch (e) {
      console.warn(`[flux EFA] actualités de la fédération indisponibles : ${(e as Error).message}`);
      return [];
    }
  })();
  return cache.then((l) => l.slice(0, nombre));
}
