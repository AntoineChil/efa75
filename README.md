# efa75.org – site statique (Astro)

Refonte du site WordPress d'EFA 75 (Enfance & Familles d'Adoption de Paris).

- **Astro** génère un site 100 % statique dans `dist/`
- **Sveltia CMS** (`/admin`) permet aux bénévoles d'éditer agenda, actualités, pages et réglages ; il enregistre directement dans le dépôt GitHub
- **GitHub Actions** construit le site et le publie sur **Cloudflare** (Worker statique, gratuit, bande passante illimitée) à chaque modification et chaque nuit : `.github/workflows/publier.yml`. Netlify a été abandonné : son offre gratuite ne permet qu'une vingtaine de publications par mois.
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

1. Dépôt GitHub **public** `efa75/efa75`, dans l'organisation GitHub de l'association (déjà fait).
2. **Cloudflare** : compte gratuit sur https://dash.cloudflare.com. Le site est le Worker statique `efa75`, configuré dans `wrangler.jsonc` (dossier `dist/`, redirections `public/_redirects` sans doublon car Cloudflare les refuse, en-têtes `public/_headers`). Il est publié par GitHub Actions (`.github/workflows/publier.yml`), pas par la connexion Git de Cloudflare, qui n'arrivait pas à lire le dépôt de l'organisation. Dans GitHub (dépôt › *Settings › Secrets and variables › Actions*) :
   - secret `CLOUDFLARE_API_TOKEN` : jeton Cloudflare (*My Profile › API Tokens › Create Token*, modèle *Edit Cloudflare Workers*) ;
   - secret `CLOUDFLARE_ACCOUNT_ID` : identifiant du compte Cloudflare (*Workers & Pages*, colonne de droite) ;
   - variable `APERCU` = `1` tant que le site est en démonstration (bandeau, non indexé) ; la supprimer à la mise en ligne.
3. **Connexion à l'admin** (« Se connecter avec GitHub ») avec [Sveltia CMS Auth](https://github.com/sveltia/sveltia-cms-auth), un petit service gratuit sur Cloudflare :
   - déployer le Worker avec le bouton *Deploy to Cloudflare* de sa page GitHub ;
   - sur https://github.com/settings/applications/new, créer une OAuth App avec l'URL de rappel `https://<nom-du-worker>.<compte>.workers.dev/callback` ;
   - dans le Worker (*Settings › Variables*), définir `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` (chiffré) et `ALLOWED_DOMAINS` (adresses du site, ex. `efa75.<compte>.workers.dev, efa75.org, www.efa75.org`) ;
   - dans `public/admin/config.yml`, ajouter sous `backend:` la ligne `base_url: https://<nom-du-worker>.<compte>.workers.dev`.
4. Inviter chaque bénévole comme collaborateur (rôle *Write*) du dépôt GitHub.
5. Reconstruction quotidienne (événements passés vers les archives, actualités de la fédération) : incluse dans `publier.yml` (chaque nuit à 2 h 15 UTC), rien à configurer.
6. Vérifier le site sur l'adresse `*.workers.dev`, puis dans Cloudflare (projet › *Settings › Domains & Routes*) ajouter `efa75.org` et `www.efa75.org` et suivre les instructions DNS (chez Gandi).
7. Netlify (ancien hébergement) : désactiver les builds automatiques (*Build & deploy › Stop builds*) ou supprimer le projet. Le fichier `netlify.toml` a été retiré du dépôt.
8. Compléter `src/content/pages/mentions-legales.md`.

Test du CMS en local : `npm run dev`, puis ouvrir http://localhost:4321/admin/ dans Chrome ou Edge et choisir **Travailler avec le dépôt local** (sélectionner ce dossier).
