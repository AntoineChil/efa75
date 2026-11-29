// Plan du site pour les moteurs de recherche (/sitemap.xml), généré à chaque build
import type { APIContext } from 'astro';
import { getCollection } from 'astro:content';
import { evenements } from '../lib/contenu';

export async function GET({ site }: APIContext) {
  const chemins = [
    '/',
    '/agenda/',
    '/agenda/archives/',
    '/actualites/',
    '/activites/',
    ...(await getCollection('pages')).filter((p) => p.id !== 'accueil').map((p) => `/${p.id}/`),
    ...(await getCollection('activites')).map((a) => `/activites/${a.id}/`),
    ...(await getCollection('actualites')).map((a) => `/actualites/${a.id}/`),
    ...(await evenements()).tous.map((e) => `/agenda/${e.id}/`),
  ];
  const urls = chemins.map((c) => `  <url><loc>${new URL(c, site)}</loc></url>`).join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
}
