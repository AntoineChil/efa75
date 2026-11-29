// Bouton « Image à côté du texte » de l'éditeur de texte (Sveltia CMS).
// L'image est placée à gauche ou à droite et le texte qui suit l'entoure (habillage).
// Format enregistré dans les fichiers Markdown (mis en forme par src/styles/global.css) :
//
//   <img src="/medias/uploads/photo.webp" alt="Description" class="habillage habillage-droite habillage-moyenne" loading="lazy" />
//
// Sur téléphone, l'image repasse au-dessus du texte, en pleine largeur.

(function () {
  const POSITIONS = { droite: 'À droite du texte', gauche: 'À gauche du texte' };
  const TAILLES = {
    petite: { label: 'Petite (un tiers de la largeur)', largeur: '30%' },
    moyenne: { label: 'Moyenne (40 % de la largeur)', largeur: '40%' },
    grande: { label: 'Grande (la moitié de la largeur)', largeur: '50%' },
  };

  const echapper = (t) =>
    String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const desechapper = (t) =>
    String(t ?? '').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

  CMS.registerEditorComponent({
    id: 'image-habillage',
    label: 'Image à côté du texte',
    icon: 'image',
    trigger: 'button',
    fields: [
      { name: 'src', label: 'Image', widget: 'image' },
      {
        name: 'alt',
        label: "Description de l'image (lue par les malvoyants, facultative)",
        widget: 'string',
        required: false,
      },
      {
        name: 'position',
        label: 'Position',
        widget: 'select',
        default: 'droite',
        options: Object.entries(POSITIONS).map(([value, label]) => ({ label, value })),
      },
      {
        name: 'taille',
        label: 'Taille',
        widget: 'select',
        default: 'moyenne',
        options: Object.entries(TAILLES).map(([value, t]) => ({ label: t.label, value })),
      },
    ],
    pattern:
      /^<img src="(?<src>[^"]*)" alt="(?<alt>[^"]*)" class="habillage habillage-(?<position>gauche|droite) habillage-(?<taille>petite|moyenne|grande)"[^>]*\/?>$/m,
    fromBlock: (m) => ({
      src: desechapper(m.groups?.src ?? ''),
      alt: desechapper(m.groups?.alt ?? ''),
      position: m.groups?.position ?? 'droite',
      taille: m.groups?.taille ?? 'moyenne',
    }),
    toBlock: ({ src = '', alt = '', position = 'droite', taille = 'moyenne' }) => {
      const p = POSITIONS[position] ? position : 'droite';
      const t = TAILLES[taille] ? taille : 'moyenne';
      return `<img src="${echapper(src)}" alt="${echapper(String(alt).trim())}" class="habillage habillage-${p} habillage-${t}" loading="lazy" />`;
    },
    toPreview: ({ src = '', alt = '', position = 'droite', taille = 'moyenne' }) => {
      const t = TAILLES[taille] ?? TAILLES.moyenne;
      const cote = position === 'gauche' ? 'left' : 'right';
      const marge = cote === 'left' ? '0.3rem 1.5rem 1rem 0' : '0.3rem 0 1rem 1.5rem';
      return `<img src="${echapper(src)}" alt="${echapper(alt)}" style="float:${cote};width:${t.largeur};height:auto;margin:${marge};border-radius:6px" />`;
    },
  });
})();
