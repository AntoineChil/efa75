import { getCollection, type CollectionEntry } from 'astro:content';
import { todayIso } from '../site';

const fin = (e: { data: { date: string; dateFin?: string } }) => e.data.dateFin ?? e.data.date;

// Un rendez-vous de l'agenda : soit un événement, soit une date d'activité.
// « source » est le contenu à afficher sur sa page (texte de l'événement ou de l'activité).
export interface RendezVous {
  id: string;
  data: CollectionEntry<'evenements'>['data'];
  source: CollectionEntry<'evenements'> | CollectionEntry<'activites'>;
  activite?: CollectionEntry<'activites'>;
}

// Chaque date saisie dans une activité devient un rendez-vous de l'agenda (même titre, image et texte)
async function datesActivites(): Promise<RendezVous[]> {
  return (await getCollection('activites')).flatMap((a) =>
    a.data.dates.map((d) => ({
      id: `${d.date}-${a.id}`,
      data: { ...d, titre: a.data.titre, image: a.data.image, categorie: 'Activité' },
      source: a,
      activite: a,
    })),
  );
}

export async function evenements() {
  const tous: RendezVous[] = [
    ...(await getCollection('evenements')).map((e) => ({ id: e.id, data: e.data, source: e })),
    ...(await datesActivites()),
  ];
  const auj = todayIso();
  const aVenir = tous.filter((e) => fin(e) >= auj).sort((a, b) => (a.data.date + (a.data.heureDebut ?? '')).localeCompare(b.data.date + (b.data.heureDebut ?? '')));
  const passes = tous.filter((e) => fin(e) < auj).sort((a, b) => b.data.date.localeCompare(a.data.date));
  return { tous, aVenir, passes };
}

export async function activites() {
  return (await getCollection('activites')).sort((a, b) => a.data.ordre - b.data.ordre || a.data.titre.localeCompare(b.data.titre));
}

export async function actualites() {
  // Par année, puis les actualités datées avant celles sans date affichée, puis par date
  const cle = (e: { data: { date: string; dateIncertaine: boolean } }) =>
    e.data.date.slice(0, 4) + (e.data.dateIncertaine ? '0' : '1') + e.data.date;
  return (await getCollection('actualites')).sort((a, b) => cle(b).localeCompare(cle(a)));
}

export const parAnnee = <T extends { data: { date: string } }>(liste: T[]) => {
  const groupes = new Map<string, T[]>();
  for (const e of liste) {
    const a = e.data.date.slice(0, 4);
    if (!groupes.has(a)) groupes.set(a, []);
    groupes.get(a)!.push(e);
  }
  return [...groupes];
};
