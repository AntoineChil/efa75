import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://efa75.org',
  trailingSlash: 'ignore',
  build: { format: 'directory' },
});
