// Construit la version de démonstration (non indexée, avec bandeau) dans dist/
// Usage : npm run build:apercu   (fonctionne sous Windows, macOS et Linux)
import { build } from 'astro';
import fs from 'node:fs';

process.env.APERCU = '1';
await build({});
// L'administration ne fonctionne qu'avec le dépôt GitHub : on ne l'inclut pas dans la démonstration
fs.rmSync(new URL('../dist/admin', import.meta.url), { recursive: true, force: true });
console.log('\nVersion de démonstration prête dans le dossier dist/ (sans /admin)');
