import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// Le CMS peut écrire des dates YAML non guillemetées (lues comme Date) et des champs vides ("")
const sansVide = (v: unknown) => (v === '' || v === null ? undefined : v);
const dateStr = z.preprocess(
  (v) => (v instanceof Date ? v.toISOString().slice(0, 10) : v),
  z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date au format AAAA-MM-JJ'),
);
const optionnel = <T extends z.ZodType>(t: T) => z.preprocess(sansVide, t.optional());
const heure = z.string().regex(/^\d{2}:\d{2}$/, 'Heure au format HH:MM');

const pages = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/pages' }),
  schema: z.object({
    titre: z.string(),
    image: optionnel(z.string()),
    description: optionnel(z.string()),
    // Description pour les moteurs de recherche, non affichée sur la page (sinon : description)
    seo: optionnel(z.string()),
    // Affiche un sommaire latéral avec des liens vers les titres de la page
    sommaire: z.preprocess(sansVide, z.boolean().default(false)),
    ancienneUrl: optionnel(z.string()),
  }),
});

const actualites = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/actualites' }),
  schema: z.object({
    titre: z.string(),
    date: dateStr,
    // Date de publication inconnue (actualités reprises de l'ancienne page d'accueil) : pas affichée
    dateIncertaine: z.preprocess(sansVide, z.boolean().default(false)),
    categories: z.preprocess(sansVide, z.array(z.string()).default([])),
    image: optionnel(z.string()),
    resume: optionnel(z.string()),
  }),
});

const evenements = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/evenements' }),
  schema: z.object({
    titre: z.string(),
    date: dateStr,
    dateFin: optionnel(dateStr),
    heureDebut: optionnel(heure),
    heureFin: optionnel(heure),
    lieu: optionnel(z.string()),
    categorie: optionnel(z.string()),
    // aucune : pas d'inscription | gratuite : Google Form | payante : HelloAsso
    inscription: z.enum(['aucune', 'gratuite', 'payante']).default('aucune'),
    lienInscription: optionnel(z.url()),
    image: optionnel(z.string()),
    // Identifiant de l'activité d'origine (rempli automatiquement, voir scripts/dates-vers-agenda.mjs)
    activite: optionnel(z.string()),
  }),
});

// Activités régulières de l'association (réunions, groupes de parole, formations, sorties…)
const activites = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/activites' }),
  schema: z.object({
    titre: z.string(),
    ordre: z.preprocess(sansVide, z.number().default(99)),
    resume: optionnel(z.string()),
    image: optionnel(z.string()),
    // Dates de l'activité : chacune apparaît automatiquement dans l'agenda (voir lib/contenu.ts)
    dates: z.preprocess(
      sansVide,
      z
        .array(
          z.object({
            date: dateStr,
            dateFin: optionnel(dateStr),
            heureDebut: optionnel(heure),
            heureFin: optionnel(heure),
            lieu: optionnel(z.string()),
            inscription: z.preprocess(sansVide, z.enum(['aucune', 'gratuite', 'payante']).default('aucune')),
            lienInscription: optionnel(z.url()),
          }),
        )
        .default([]),
    ),
  }),
});

// Page d'accueil : tous les textes, images et blocs (modifiables dans /admin > Page d'accueil)
const texte = z.preprocess(sansVide, z.string().default(''));
const affiche = z.preprocess(sansVide, z.boolean().default(true));
const nombre = (n: number) => z.preprocess(sansVide, z.coerce.number().int().min(0).default(n));
const accueil = defineCollection({
  loader: glob({ pattern: 'accueil.md', base: './src/content/accueil' }),
  schema: z.object({
    hero: z.object({
      titre: texte,
      surtitre: texte,
      texte: texte,
      image: optionnel(z.string()),
      imageAlt: texte,
      boutons: z.preprocess(sansVide, z.array(z.object({ texte: z.string(), lien: z.string() })).default([])),
    }),
    presentation: z.object({
      afficher: affiche,
      surtitre: texte,
      titre: texte,
      description: texte,
      chiffres: z.preprocess(sansVide, z.array(z.object({ valeur: z.coerce.string(), libelle: z.string() })).default([])),
      boutonSuite: texte,
      lienSuite: texte,
    }),
    activites: z.object({ afficher: affiche, surtitre: texte, titre: texte, nombre: nombre(4), lienTout: texte }),
    parcours: z.object({
      afficher: affiche,
      surtitre: texte,
      titre: texte,
      cartes: z.preprocess(
        sansVide,
        z.array(z.object({ titre: z.string(), texte: texte, lien: z.string(), bouton: texte })).default([]),
      ),
    }),
    actualites: z.object({ afficher: affiche, surtitre: texte, titre: texte, nombre: nombre(3), lienTout: texte }),
    appel: z.object({ afficher: affiche, titre: texte, texte: texte, boutonAdhesion: texte, boutonReadhesion: texte }),
    seo: optionnel(z.string()),
  }),
});

export const collections = { pages, activites, actualites, evenements, accueil };
