// @ts-check
import { defineConfig } from 'astro/config';
import settings from './src/config/settings.json' with { type: 'json' };

// رابط الموقع من الإعدادات، مثل https://username.github.io/muallaqat
// على GitHub Pages يكون الموقع داخل مجلد (/muallaqat)، ومع دومين خاص يكون في الجذر (/).
const siteUrl = new URL(settings.siteUrl);

export default defineConfig({
  site: siteUrl.origin,
  base: siteUrl.pathname,
  output: 'static',
  build: { inlineStylesheets: 'auto' },
});
