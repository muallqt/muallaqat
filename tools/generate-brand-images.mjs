// يولّد أيقونات الموقع وصورة المشاركة (og.jpg) من الشعار وصور المكتبة الحالية.
// التشغيل: npm run brand
// (أعد تشغيله بعد تغيير الشعار، أو إن أردت أن تظهر صورك الحقيقية في صورة المشاركة)
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const settings = JSON.parse(fs.readFileSync(path.join(root, 'src/config/settings.json'), 'utf8'));
const publicDir = path.join(root, 'public');
const logoMark = path.join(root, 'src/assets/brand/logo-mark.png');
const logoFull = path.join(root, 'src/assets/brand/logo-full.png');

const PLUM = '#7E5A8E';
const CREAM = '#FAF3EE';

/** الرمز داخل دائرة بنفسجية (مثل صورة حساب الإنستقرام) */
async function iconPng(size, outputName) {
  const markSize = Math.round(size * 0.62);
  const mark = await sharp(logoMark).resize(markSize, markSize, { fit: 'inside' }).toBuffer();
  const meta = await sharp(mark).metadata();
  const circle = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}" fill="${PLUM}"/></svg>`);
  await sharp(circle)
    .composite([{ input: mark, left: Math.round((size - meta.width) / 2), top: Math.round((size - meta.height) / 2) }])
    .png()
    .toFile(path.join(publicDir, outputName));
}

/** صورة من كل قسم لتعليقها في إطار صورة المشاركة */
function pickLibraryPhotos(count) {
  const picks = [];
  for (const category of settings.categories) {
    const dir = path.join(root, 'src/assets/library', category.folder);
    if (!fs.existsSync(dir)) continue;
    const files = fs.readdirSync(dir).filter((file) => /^\d+\.(jpe?g|png|webp)$/i.test(file)).sort();
    if (files.length) picks.push(path.join(dir, files[(picks.length * 2) % files.length]));
    if (picks.length === count) break;
  }
  return picks;
}

async function pinnedPhoto(file, width, tilt) {
  const height = Math.round(width * (4 / 3));
  const photo = await sharp(file).resize(width - 8, height - 8, { fit: 'cover' }).toBuffer();
  const svg = (body) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height + 10}">${body}</svg>`);
  const paper = svg(`<rect y="10" width="${width}" height="${height}" fill="#FFFCFA"/>`);
  const pin = svg(`<circle cx="${width / 2}" cy="12" r="8" fill="#D8B393" stroke="#B48B6C" stroke-width="1.5"/>`);
  const card = await sharp(paper)
    .composite([
      { input: photo, left: 4, top: 14 },
      { input: pin, left: 0, top: 0 },
    ])
    .png()
    .toBuffer();
  return sharp(card).rotate(tilt, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
}

async function shareImage() {
  const W = 1200;
  const H = 630;
  const frame = { x: 110, y: 70, width: 350, height: Math.round(350 * (29.7 / 21)) };
  const spots = [
    { l: 5, t: 5, w: 42, r: -6 },
    { l: 52, t: 3, w: 41, r: 5 },
    { l: 9, t: 35, w: 35, r: 4 },
    { l: 47, t: 31, w: 46, r: -3 },
    { l: 3, t: 63, w: 40, r: -5 },
    { l: 43, t: 64, w: 30, r: 7 },
    { l: 69, t: 60, w: 27, r: -8 },
  ];
  const matWidth = frame.width - 28;
  const matHeight = frame.height - 28;
  const photos = pickLibraryPhotos(spots.length);
  const layers = [];
  for (let i = 0; i < photos.length; i++) {
    const spot = spots[i];
    const input = await pinnedPhoto(photos[i], Math.round((spot.w / 100) * matWidth), spot.r);
    layers.push({ input, left: Math.round((spot.l / 100) * matWidth), top: Math.round((spot.t / 100) * matHeight) });
  }
  const mat = await sharp({ create: { width: matWidth, height: matHeight, channels: 4, background: '#F2E6DF' } })
    .composite(layers.map((layer) => ({ ...layer, left: Math.min(layer.left, matWidth - 20), top: Math.min(layer.top, matHeight - 20) })))
    .png()
    .toBuffer();

  const background = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F3E3E6"/><stop offset="1" stop-color="#E9DCEC"/></linearGradient>
      <filter id="shadow"><feDropShadow dx="0" dy="18" stdDeviation="16" flood-color="#3B2A47" flood-opacity=".3"/></filter>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#bg)"/>
    <path d="M${frame.x - 60} ${H} V${frame.y + 120} a${frame.width / 2 + 60} ${frame.width / 2 + 60} 0 0 1 ${frame.width + 120} 0 V${H} Z" fill="#FFFCFA" fill-opacity=".55"/>
    <rect x="${frame.x}" y="${frame.y}" width="${frame.width}" height="${frame.height}" rx="6" fill="#FFFCFA" filter="url(#shadow)"/>
    <circle cx="${W - 230}" cy="455" r="135" fill="${PLUM}"/>
  </svg>`);

  const logo = await sharp(logoFull).resize(170, 170, { fit: 'inside' }).toBuffer();
  const logoMeta = await sharp(logo).metadata();
  const text = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <text x="${W - 110}" y="190" font-family="Tahoma, Arial, sans-serif" font-weight="bold" font-size="110" fill="${PLUM}" text-anchor="start" direction="rtl">معلّقات</text>
    <text x="${W - 110}" y="255" font-family="Tahoma, Arial, sans-serif" font-size="30" fill="#5E3F6E" text-anchor="start" direction="rtl">قديماً عُلّقت أغلى القصائد…</text>
    <text x="${W - 110}" y="300" font-family="Tahoma, Arial, sans-serif" font-size="30" fill="#5E3F6E" text-anchor="start" direction="rtl">واليوم نعلّق أغلى لحظاتك.</text>
  </svg>`);

  await sharp(background)
    .composite([
      { input: mat, left: frame.x + 14, top: frame.y + 14 },
      { input: text, left: 0, top: 0 },
      { input: logo, left: Math.round(W - 230 - logoMeta.width / 2), top: Math.round(455 - logoMeta.height / 2) },
    ])
    .flatten({ background: CREAM })
    .jpeg({ quality: 86, mozjpeg: true })
    .toFile(path.join(publicDir, 'og.jpg'));
}

fs.mkdirSync(publicDir, { recursive: true });
await iconPng(32, 'favicon-32.png');
await iconPng(192, 'icon-192.png');
await iconPng(180, 'apple-touch-icon.png');
await shareImage();
console.log('تم توليد الأيقونات وصورة المشاركة في مجلد public.');
