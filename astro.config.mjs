// @ts-check
import { defineConfig } from 'astro/config';
import settings from './src/config/settings.json' with { type: 'json' };

// رابط الموقع من الإعدادات، مثل https://muallaqat.shahdaziz44.workers.dev
// إذا كان للرابط مسار (مثل /muallaqat) يُبنى الموقع داخله، وإلا ففي الجذر (/).
const siteUrl = new URL(settings.siteUrl);

export default defineConfig({
  site: siteUrl.origin,
  base: siteUrl.pathname,
  output: 'static',
  build: { inlineStylesheets: 'auto' },
});
