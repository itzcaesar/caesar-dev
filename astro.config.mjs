// @ts-check
import { readFileSync } from 'node:fs';
import { defineConfig } from 'astro/config';
import sitemap, { ChangeFreqEnum } from '@astrojs/sitemap';

const github = JSON.parse(readFileSync(new URL('./src/data/github.json', import.meta.url), 'utf8'));
const lastmod = typeof github.syncedAt === 'string' ? new Date(`${github.syncedAt}T00:00:00Z`).toISOString() : undefined;

export default defineConfig({
  site: 'https://caesar.is-a.dev',
  i18n: {
    locales: ['en', 'id'],
    defaultLocale: 'en',
    routing: {
      prefixDefaultLocale: false,
    },
  },
  integrations: [
    sitemap({
      i18n: {
        defaultLocale: 'en',
        locales: { en: 'en', id: 'id' },
      },
      serialize(item) {
        const path = new URL(item.url).pathname;
        const isHome = path === '/' || path === '/id/';
        return {
          ...item,
          lastmod,
          changefreq: isHome ? ChangeFreqEnum.WEEKLY : ChangeFreqEnum.MONTHLY,
          priority: isHome ? 1.0 : 0.7,
        };
      },
    }),
  ],
});
