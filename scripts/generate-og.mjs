// يولّد صورة المشاركة (og.jpg) والأيقونات من صور المكتبة الحالية.
// التشغيل: npm run og   (أعد تشغيله بعد تغيير صور المكتبة إن أردت تحديث صورة المشاركة)
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const settings = JSON.parse(fs.readFileSync(path.join(root, 'src/config/settings.json'), 'utf8'));
const pub = path.join(root, 'public');
fs.mkdirSync(pub, { recursive: true });

// اختر صورة من كل قسم
const picks = [];
for (const cat of settings.categories) {
  const dir = path.join(root, 'src/assets/library', cat.folder);
  if (!fs.existsSync(dir)) continue;
  const files = fs.readdirSync(dir).filter((f) => /^\d+\.(jpe?g|png|webp)$/i.test(f)).sort();
  if (files.length) picks.push(path.join(dir, files[(picks.length * 2) % files.length]));
  if (picks.length >= 7) break;
}

const W = 1200;
const H = 630;
// الإطار
const FW = 360;
const FH = Math.round(FW * (29.7 / 21));
const FX = 110;
const FY = (H - FH) / 2 + 20;
const B = 18;

const spots = [
  { l: 5, t: 5, w: 42, r: -6 },
  { l: 52, t: 3, w: 41, r: 5 },
  { l: 9, t: 35, w: 35, r: 4 },
  { l: 47, t: 31, w: 46, r: -3 },
  { l: 3, t: 63, w: 40, r: -5 },
  { l: 43, t: 64, w: 30, r: 7 },
  { l: 69, t: 60, w: 27, r: -8 },
];

const matW = FW - 2 * B;
const matH = FH - 2 * B;
const pieces = [];
for (let i = 0; i < picks.length; i++) {
  const s = spots[i];
  const w = Math.round((s.w / 100) * matW);
  const h = Math.round(w * (4 / 3));
  const photo = await sharp(picks[i]).resize(w - 8, h - 8, { fit: 'cover' }).toBuffer();
  const card = await sharp({ create: { width: w, height: h, channels: 4, background: '#FFFDF8' } })
    .composite([{ input: photo, left: 4, top: 4 }])
    .png()
    .toBuffer();
  const rotated = await sharp(card).rotate(s.r, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  const meta = await sharp(rotated).metadata();
  const left = Math.round((s.l / 100) * matW) - Math.round((meta.width - w) / 2);
  const top = Math.round((s.t / 100) * matH) - Math.round((meta.height - h) / 2);
  pieces.push({ input: rotated, left: Math.max(0, left), top: Math.max(0, top) });
}
const mat = await sharp({ create: { width: matW, height: matH, channels: 4, background: '#FFFDF8' } })
  .composite(pieces.map((p) => ({ ...p, left: Math.min(p.left, matW - 10), top: Math.min(p.top, matH - 10) })))
  .png()
  .toBuffer();
// قص أي جزء يخرج عن الإطار
const matClipped = await sharp(mat).extract({ left: 0, top: 0, width: matW, height: matH }).toBuffer();

const bg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs>
    <pattern id="dots" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.2" fill="#14213D" fill-opacity=".06"/></pattern>
    <filter id="sh" x="-20%" y="-20%" width="140%" height="160%"><feDropShadow dx="0" dy="18" stdDeviation="16" flood-color="#14213D" flood-opacity=".35"/></filter>
  </defs>
  <rect width="${W}" height="${H}" fill="#F5F1E8"/>
  <rect width="${W}" height="${H}" fill="url(#dots)"/>
  <circle cx="${FX + FW / 2}" cy="${FY - 52}" r="9" fill="#E3B23C"/>
  <path d="M${FX + FW / 2} ${FY - 50} L${FX + 60} ${FY + 4} M${FX + FW / 2} ${FY - 50} L${FX + FW - 60} ${FY + 4}" stroke="#C79A6B" stroke-width="3" fill="none"/>
  <rect x="${FX}" y="${FY}" width="${FW}" height="${FH}" rx="6" fill="#14213D" filter="url(#sh)"/>
  <rect x="${FX + 3}" y="${FY + 3}" width="${FW - 6}" height="${FH - 6}" rx="4" fill="none" stroke="#E3B23C" stroke-opacity=".6" stroke-width="2"/>
  <text x="${W - 110}" y="290" font-family="Tahoma, Arial, sans-serif" font-weight="bold" font-size="120" fill="#14213D" text-anchor="start" direction="rtl">معلّقات</text>
  <rect x="${W - 110 - 90}" y="320" width="90" height="6" rx="3" fill="#E3B23C"/>
  <text x="${W - 110}" y="390" font-family="Tahoma, Arial, sans-serif" font-size="32" fill="#24365E" text-anchor="start" direction="rtl">قديماً عُلّقت أغلى القصائد…</text>
  <text x="${W - 110}" y="440" font-family="Tahoma, Arial, sans-serif" font-size="32" fill="#24365E" text-anchor="start" direction="rtl">واليوم نعلّق أغلى لحظاتك.</text>
  <text x="${W - 110}" y="520" font-family="Tahoma, Arial, sans-serif" font-size="24" fill="#4A5470" text-anchor="start" direction="rtl">لوحات Vision Board — صنعاء</text>
</svg>`;

await sharp(Buffer.from(bg))
  .composite([{ input: matClipped, left: FX + B, top: Math.round(FY + B) }])
  .jpeg({ quality: 86, mozjpeg: true })
  .toFile(path.join(pub, 'og.jpg'));

// الأيقونات
const icon = (size) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 32 32">
  <rect width="32" height="32" rx="7" fill="#F5F1E8"/>
  <circle cx="16" cy="4" r="2.2" fill="#E3B23C"/>
  <path d="M16 4.5 L8 11.5 M16 4.5 L24 11.5" stroke="#C79A6B" stroke-width="1.3" fill="none"/>
  <rect x="5.5" y="10.5" width="21" height="19" rx="2" fill="#14213D"/>
  <rect x="8.5" y="13.5" width="15" height="13" fill="#F5F1E8"/>
  <rect x="10" y="15.5" width="6" height="8" fill="#8DA9C4" transform="rotate(-7 13 19.5)"/>
  <rect x="16" y="16" width="6" height="8" fill="#E3B23C" transform="rotate(6 19 20)"/>
</svg>`;
fs.writeFileSync(path.join(pub, 'favicon.svg'), icon(32));
await sharp(Buffer.from(icon(32))).resize(32, 32).png().toFile(path.join(pub, 'favicon-32.png'));
await sharp(Buffer.from(icon(180))).resize(180, 180).png().toFile(path.join(pub, 'apple-touch-icon.png'));
console.log('تم توليد og.jpg والأيقونات في مجلد public.');
