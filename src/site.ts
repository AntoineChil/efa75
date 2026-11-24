// Réglages généraux du site : à modifier ici (ou via /admin > Réglages)
import reglages from './data/reglages.json';
import lieux from './data/lieux.json';

export const site = reglages;

export type Lieu = { id: string; nom: string; adresse?: string; codePostal?: string; ville?: string; lat?: number; lng?: number };
export const getLieu = (id?: string): Lieu | undefined => (id ? (lieux.lieux as Lieu[]).find((l) => l.id === id) : undefined);

export const nav = [
  {
    label: "L'association",
    items: [
      { label: 'Qui sommes-nous ?', href: '/association/' },
      { label: 'Adhérer', href: '/adherer/' },
    ],
  },
  {
    label: "L'adoption",
    items: [
      { label: "S'informer sur l'adoption", href: '/adoption/' },
      { label: 'Bibliographie', href: '/bibliographie/' },
    ],
  },
  { label: 'Liens utiles', href: '/liens-utiles/' },
  { label: 'Activités', href: '/activites/' },
  { label: 'Agenda', href: '/agenda/' },
  { label: 'Actualités', href: '/actualites/' },
  { label: 'Contact', href: '/contact/' },
];

// ---------- Dates ----------
const tz = 'Europe/Paris';
const d = (iso: string) => new Date(iso + 'T12:00:00');
export const todayIso = () => new Intl.DateTimeFormat('sv-SE', { timeZone: tz }).format(new Date());
export const fmtDate = (iso: string) =>
  new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: tz }).format(d(iso));
export const fmtDateCourte = (iso: string) =>
  new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: tz }).format(d(iso));
export const jour = (iso: string) => String(d(iso).getDate());
export const mois = (iso: string) =>
  new Intl.DateTimeFormat('fr-FR', { month: 'short', timeZone: tz }).format(d(iso)).replace('.', '');
export const fmtHeure = (h?: string) => (h ? h.replace(':', ' h ').replace(/ h 00$/, ' h') : '');
