import { defineConfig } from 'astro/config';

const base = process.env.SITE_BASE ?? '/';

export default defineConfig({
  base,
  server: { port: 4321 },
});
