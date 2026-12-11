// يستخرج الشعار من صورته الأصلية (خلفية بنفسجية) إلى صور بخلفية شفافة.
// المصدر: tools/brand/logo-source.jpg
// الناتج: src/assets/brand/logo-full.png (الرمز + الاسم) و logo-mark.png (الرمز فقط)
// التشغيل: node tools/extract-logo.mjs
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = path.join(root, 'tools/brand/logo-source.jpg');
const outDir = path.join(root, 'src/assets/brand');
fs.mkdirSync(outDir, { recursive: true });

const BACKGROUND = [132, 92, 145]; // بنفسجي الخلفية في الصورة الأصلية
const CREAM = [240, 216, 196]; // لون الشعار الكريمي
const MIN_ALPHA = 0.2; // أقل من هذا يُعتبر خلفية (يزيل الظلال)
// منطقة الشعار داخل الصورة الأصلية — ما خارجها يُحذف (مثل الخط الدائري الزخرفي)
const LOGO_AREA = { left: 290, top: 260, right: 985, bottom: 915 };

const { data, info } = await sharp(source).raw().toBuffer({ resolveWithObject: true });
const { width, height, channels } = info;
const out = Buffer.alloc(width * height * 4);

const span = Math.hypot(...CREAM.map((c, i) => c - BACKGROUND[i]));
for (let p = 0; p < width * height; p++) {
  const px = [data[p * channels], data[p * channels + 1], data[p * channels + 2]];
  // مدى قرب البكسل من لون الشعار مقارنة بالخلفية (إسقاط على الخط بين اللونين)
  const dot = px.reduce((s, c, i) => s + (c - BACKGROUND[i]) * (CREAM[i] - BACKGROUND[i]), 0);
  const x = p % width;
  const y = Math.floor(p / width);
  const inside = x >= LOGO_AREA.left && x <= LOGO_AREA.right && y >= LOGO_AREA.top && y <= LOGO_AREA.bottom;
  let alpha = inside ? Math.max(0, Math.min(1, dot / (span * span))) : 0;
  if (alpha < MIN_ALPHA) alpha = 0;
  else alpha = Math.min(1, (alpha - MIN_ALPHA) / (0.75 - MIN_ALPHA));
  for (let i = 0; i < 3; i++) {
    const unmixed = alpha > 0 ? (px[i] - BACKGROUND[i] * (1 - alpha)) / alpha : 0;
    out[p * 4 + i] = Math.max(0, Math.min(255, Math.round(unmixed)));
  }
  out[p * 4 + 3] = Math.round(alpha * 255);
}

// إيجاد الفراغ الأفقي بين الرمز والاسم
const rowHasInk = (y) => {
  for (let x = 0; x < width; x++) if (out[(y * width + x) * 4 + 3] > 40) return true;
  return false;
};
let top = 0;
while (top < height && !rowHasInk(top)) top++;
let gapStart = top;
while (gapStart < height && rowHasInk(gapStart)) gapStart++;
// تجاوز الفراغات الصغيرة داخل الرمز (مثل النجمة) — نبحث عن فراغ لا يقل عن 25 بكسل
for (;;) {
  let gapEnd = gapStart;
  while (gapEnd < height && !rowHasInk(gapEnd)) gapEnd++;
  if (gapEnd - gapStart >= 25 || gapEnd >= height) break;
  gapStart = gapEnd;
  while (gapStart < height && rowHasInk(gapStart)) gapStart++;
}

const image = () => sharp(out, { raw: { width, height, channels: 4 } });
await image().png().toBuffer().then((b) => sharp(b).trim().png().toFile(path.join(outDir, 'logo-full.png')));
const markBuffer = await image().extract({ left: 0, top: 0, width, height: gapStart }).png().toBuffer();
await sharp(markBuffer).trim().png().toFile(path.join(outDir, 'logo-mark.png'));
console.log('تم استخراج الشعار إلى src/assets/brand/');
