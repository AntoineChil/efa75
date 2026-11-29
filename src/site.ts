// Réglages généraux du site : à modifier ici (ou via /admin > Réglages)
import reglages from './data/reglages.json';
import lieux from './data/lieux.json';

export const site = reglages;

export type Lieu = { id: string; nom: string; adresse?: string; codePostal?: string; ville?: string; lat?: number; lng?: number };
export const getLieu = (id?: string): Lieu | undefined => (id ? (lieux.lieux as Lieu[]).find((l) => l.id === id) : undefined);

export const nav = [
  // Un clic sur une rubrique ouvre sa page ; le sous-menu s'affiche au survol (ordinateur) ou en dessous (mobile)
  {
    label: "L'association",
    href: '/association/',
    items: [
      { label: 'Qui sommes-nous ?', href: '/association/' },
      { label: 'Nos activités', href: '/activites/' },
    ],
  },
  {
    label: "L'adoption",
    href: '/adoption/',
    items: [
      { label: 'La démarche', href: '/adoption/' },
      { label: 'Liens utiles', href: '/liens-utiles/' },
      { label: 'Bibliographie', href: '/bibliographie/' },
    ],
  },
  { label: 'Actualités', href: '/actualites/' },
  { label: 'Agenda', href: '/agenda/' },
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
