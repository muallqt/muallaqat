// @ts-check
import { defineConfig } from 'astro/config';
import settings from './src/config/settings.json' with { type: 'json' };

// موقع ثابت بالكامل (static) — مناسب لـ Cloudflare Pages
export default defineConfig({
  site: settings.siteUrl,
  output: 'static',
  build: { inlineStylesheets: 'auto' },
  image: {
    // جودة متوازنة بين الوضوح والحجم على شبكات الجوال
    service: { entrypoint: 'astro/assets/services/sharp', config: { limitInputPixels: false } },
  },
});
