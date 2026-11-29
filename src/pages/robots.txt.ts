// robots.txt : tout est interdit aux moteurs de recherche pour la version de démonstration (APERCU=1)
export function GET() {
  const apercu = process.env.APERCU === '1';
  const contenu = apercu
    ? 'User-agent: *\nDisallow: /\n'
    : 'User-agent: *\nDisallow: /admin/\n\nSitemap: https://efa75.org/sitemap.xml\n';
  return new Response(contenu, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
