import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// SITE_URL and BASE_PATH let the same code build for the GitHub Pages preview
// (https://gsiewiera.github.io/golf.pl/) and for the final domain (https://golf.pl/).
export default defineConfig({
  site: process.env.SITE_URL ?? 'https://golf.pl',
  base: process.env.BASE_PATH ?? '/',
  trailingSlash: 'always',
  integrations: [sitemap()],
});
