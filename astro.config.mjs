import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

const PAGE_LASTMOD = {
  'https://rattle-lang.org/': '2026-12-19',
  'https://rattle-lang.org/compare/': '2026-12-19',
  'https://rattle-lang.org/ecosystem/': '2026-12-19',
  'https://rattle-lang.org/glossary/': '2026-12-19',
  'https://rattle-lang.org/guide/': '2026-12-19',
  'https://rattle-lang.org/threat-model/': '2026-12-19',
  'https://rattle-lang.org/walkthroughs/': '2026-12-19',
  'https://rattle-lang.org/about/': '2026-12-18',
};

export default defineConfig({
  site: 'https://rattle-lang.org',
  output: 'static',
  trailingSlash: 'always',
  integrations: [
    sitemap({
      serialize(item) {
        item.lastmod = PAGE_LASTMOD[item.url] ?? '2026-12-19';
        return item;
      },
    }),
  ],
});
