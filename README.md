# efa75.org – site statique (Astro)

Refonte du site WordPress d'EFA 75 (Enfance & Familles d'Adoption de Paris).

- **Astro** génère un site 100 % statique dans `dist/`
- **Sveltia CMS** (`/admin`) permet aux bénévoles d'éditer agenda, actualités, pages et réglages ; il enregistre directement dans le dépôt GitHub
- **Netlify** reconstruit et publie le site à chaque modification
- Adhésions et événements payants : **HelloAsso** · inscriptions gratuites : **Google Forms**

## Commandes

| Commande | Rôle |
|---|---|
| `npm install` | installe les dépendances |
| `npm run dev` | site local sur http://localhost:4321 |
| `npm run build` | génère le site dans `dist/` |
| `npm run check` | vérifie les contenus et les types |
| `npm run migrate` | (ré)importe l'export WordPress — voir plus bas |

## Où sont les contenus ?

| Contenu | Emplacement |
|---|---|
| Événements | `src/content/evenements/AAAA-MM-JJ-titre.md` |
| Actualités | `src/content/actualites/*.md` |
| Pages | `src/content/pages/*.md` (`accueil.md` = texte de présentation de l'accueil) |
| Coordonnées, liens HelloAsso | `src/data/reglages.json` |
| Lieux des rencontres | `src/data/lieux.json` |
| Menu | `src/site.ts` (`nav`) |
| Médias | `public/medias/` |
| Anciennes URL → nouvelles | `public/_redirects` |

## Migration WordPress

`scripts/migrate-wp.mjs` lit l'export `*.wordpress.*.xml` à la racine et génère pages, actualités, événements, lieux et redirections.
Il ne supprime que les fichiers qu'il a lui-même créés (liste dans `scripts/.fichiers-migres.json`), mais **écrase ces fichiers** : ne le relancez plus une fois que des bénévoles ont modifié les contenus migrés.

Les images et PDF ne sont pas dans l'export XML : copiez le dossier `wp-content/uploads` de l'ancien hébergement dans `_source/uploads/`, puis lancez `npm run migrate`. Le rapport `migration-report.md` liste les médias encore manquants.

## Mise en ligne (une seule fois)

1. Créer un dépôt GitHub (privé ou public) et y pousser ce dossier.
2. Remplacer `COMPTE-GITHUB/efa75` par le nom du dépôt dans `public/admin/config.yml`.
3. Netlify : *Add new site > Import from GitHub*, choisir le dépôt (les réglages de build sont lus dans `netlify.toml`).
4. Connexion au CMS : sur https://github.com/settings/applications/new, créer une OAuth App avec l'URL de rappel `https://api.netlify.com/auth/done` ; puis dans Netlify, *Project configuration > Security > OAuth > Install Provider > GitHub*, saisir le Client ID et le Client Secret. Ne pas définir `base_url` dans `public/admin/config.yml`.
5. Inviter chaque bénévole comme collaborateur du dépôt GitHub.
6. Reconstruction quotidienne (archives automatiques des événements passés) : créer un *Build hook* Netlify et l'enregistrer comme secret GitHub `NETLIFY_BUILD_HOOK` (voir `.github/workflows/reconstruction-quotidienne.yml`).
7. Vérifier le site sur l'adresse `*.netlify.app`, puis chez Gandi faire pointer le domaine `efa75.org` vers Netlify (*Domain management* dans Netlify indique les enregistrements DNS).
8. Compléter `src/content/pages/mentions-legales.md`.

Test du CMS en local : `npm run dev`, puis ouvrir http://localhost:4321/admin/ dans Chrome ou Edge et choisir **Travailler avec le dépôt local** (sélectionner ce dossier).
