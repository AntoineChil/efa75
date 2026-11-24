// Le site est statique : entre deux publications, un événement peut devenir passé.
// Ce script masque dans les listes « à venir » les événements terminés, et applique la limite data-max.
export function masquerPasses() {
  const auj = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Paris' }).format(new Date());
  document.querySelectorAll<HTMLElement>('.liste-a-venir').forEach((liste) => {
    const max = Number(liste.dataset.max) || Infinity;
    let visibles = 0;
    liste.querySelectorAll<HTMLElement>('[data-fin]').forEach((el) => {
      const ok = el.dataset.fin! >= auj && visibles < max;
      el.hidden = !ok;
      if (ok) visibles++;
    });
    if (visibles === 0) {
      liste.hidden = true;
      const vide = liste.parentElement?.querySelector<HTMLElement>('.vide');
      if (vide) vide.hidden = false;
    }
  });
}
