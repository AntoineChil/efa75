// Bouton « Encadré » de l'éditeur de texte (Sveltia CMS).
// Les bénévoles choisissent un style prédéfini aux couleurs du site : aucune couleur libre.
// Format enregistré dans les fichiers Markdown (mis en forme par src/styles/global.css) :
//
//   <div class="encadre encadre-info">
//
//   <p class="encadre-titre">Titre facultatif</p>
//
//   Texte de l'encadré (gras, liens, listes…)
//
//   </div>

(function () {
  // Mêmes couleurs que le site (src/styles/global.css), répétées ici pour l'aperçu de l'éditeur
  const STYLES = {
    info: { label: 'Information (bleu)', fond: '#eef2ff', bord: '#204bfc', titre: '#14266e' },
    important: { label: 'Important (jaune)', fond: '#fff4d6', bord: '#ffbb13', titre: '#7a5200' },
    attention: { label: 'Attention (rouge)', fond: '#fdecea', bord: '#c62828', titre: '#8e1b1b' },
  };

  const echapper = (t) =>
    String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const desechapper = (t) =>
    String(t ?? '').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

  CMS.registerEditorComponent({
    id: 'encadre',
    label: 'Encadré',
    icon: 'info',
    trigger: 'button', // bouton directement dans la barre d'outils
    fields: [
      {
        name: 'style',
        label: "Style de l'encadré",
        widget: 'select',
        default: 'info',
        options: Object.entries(STYLES).map(([value, s]) => ({ label: s.label, value })),
      },
      { name: 'titre', label: 'Titre (facultatif)', widget: 'string', required: false },
      { name: 'contenu', label: 'Texte', widget: 'markdown', buttons: ['bold', 'italic', 'link', 'bulleted-list', 'numbered-list'] },
    ],
    pattern:
      /^<div class="encadre encadre-(?<style>info|important|attention)">\s*(?:<p class="encadre-titre">(?<titre>[^<]*)<\/p>\s*)?(?<contenu>[\s\S]*?)\s*<\/div>$/m,
    fromBlock: (m) => ({
      style: m.groups?.style ?? 'info',
      titre: desechapper(m.groups?.titre ?? ''),
      contenu: m.groups?.contenu ?? '',
    }),
    toBlock: ({ style = 'info', titre = '', contenu = '' }) => {
      const s = STYLES[style] ? style : 'info';
      const t = String(titre).trim();
      return [
        `<div class="encadre encadre-${s}">`,
        t ? `<p class="encadre-titre">${echapper(t)}</p>` : null,
        String(contenu).trim(),
        '</div>',
      ]
        .filter((x) => x !== null)
        .join('\n\n');
    },
    toPreview: ({ style = 'info', titre = '', contenu = '' }) => {
      const s = STYLES[style] ?? STYLES.info;
      const t = String(titre).trim();
      return (
        `<div style="background:${s.fond};border-left:5px solid ${s.bord};border-radius:10px;padding:0.9rem 1.2rem;margin:1rem 0">\n\n` +
        (t ? `<p style="margin:0 0 0.4rem;font-weight:700;color:${s.titre}">${echapper(t)}</p>\n\n` : '') +
        `${String(contenu).trim() || '<em>Texte de l’encadré…</em>'}\n\n</div>`
      );
    },
  });
})();
