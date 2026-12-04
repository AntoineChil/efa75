// Texte court saisi dans /admin : on échappe le HTML puis on autorise seulement **gras** et [lien](adresse)
const echapper = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function texteEnrichi(s: string | undefined): string {
  if (!s) return '';
  return echapper(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\(((?:https?:\/\/|\/|#|mailto:)[^\s)]*)\)/g, (_, txt, url) => {
      const externe = /^https?:\/\//.test(url);
      return `<a href="${url}"${externe ? ' target="_blank" rel="noopener"' : ''}>${txt}</a>`;
    });
}
