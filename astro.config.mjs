import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// While the portal is being built it lives under www.golf.pl/test/ and the
// root shows an "under construction" page (landing/). To launch, set
// BASE_PATH to "/" (or change the default below) and remove the landing copy
// from the build script in package.json.
const base = process.env.BASE_PATH ?? '/test/';

export default defineConfig({
  site: process.env.SITE_URL ?? 'https://www.golf.pl',
  base,
  outDir: base === '/' ? './dist' : `./dist${base}`,
  trailingSlash: 'always',
  // Panel zatwierdzania treści (src/pages/panel.astro) nie trafia do mapy strony.
  integrations: [sitemap({ filter: (page) => !page.includes('/panel/') })],
});
