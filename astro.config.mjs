// @ts-check
import { defineConfig } from 'astro/config';
import { satteri } from '@astrojs/markdown-satteri';
import { htmlEmbed } from './src/lib/html-embed.mjs';
import { linkCard } from './src/lib/link-card.mjs';

// https://astro.build/config
export default defineConfig({
  // GitHub Pages (custom domain): https://kazumatakata.com/
  site: 'https://kazumatakata.com',
  markdown: {
    processor: satteri({ mdastPlugins: [linkCard, htmlEmbed] }),
  },
});
