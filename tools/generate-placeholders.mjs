// يولّد صوراً مؤقتة جميلة لكل قسم في مكتبة الصور.
// التشغيل: npm run placeholders
// ملاحظة: يتجاهل أي قسم فيه صور بالفعل، إلا إذا أضفت --force (يستبدل 01..12 في كل الأقسام)
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const settings = JSON.parse(fs.readFileSync(path.join(root, 'src/config/settings.json'), 'utf8'));
const force = process.argv.includes('--force');
const PER_CATEGORY = 12;

// ألوان الهوية (نفس src/styles/tokens.css)
const C = {
  paper: '#FAF3EE',
  plum: '#7E5A8E',
  plumDark: '#5E3F6E',
  plumSoft: '#B99CC4',
  lilac: '#E9DCEC',
  mint: '#D3E6E1',
  blush: '#F3E3E6',
  beige: '#E9D3BF',
  pin: '#D8B393',
  ink: '#3B2A47',
};

// أزواج ألوان (خلفية، لون الرسم، لون النص)
const palettes = [
  [C.plum, C.beige, C.paper],
  [C.lilac, C.plum, C.ink],
  [C.paper, C.plumSoft, C.plumDark],
  [C.mint, C.plumDark, C.ink],
  [C.plumDark, C.plumSoft, C.paper],
  [C.blush, C.plum, C.ink],
  [C.beige, C.plumDark, C.ink],
  [C.plumSoft, C.paper, C.ink],
];

const texts = {
  goals: [
    'هدفي', 'خطوة خطوة', 'بوصل', 'أقدر', 'ابدأ اليوم', 'حلمي',
    'بإذن الله', 'خطتي', 'أنجزت', 'التزام', 'نسخة أفضل', 'قريباً',
  ],
  '2027': [
    '2027', 'سنتي', 'بداية جديدة', '2027', 'عام الإنجاز', 'هذي سنتي',
    '2027', 'أحلام 2027', 'جاهزة', '2027', 'سنة حلوة', 'يا هلا 2027',
  ],
  quotes: [
    'ابدأ الآن', 'خطوة كل يوم', 'أنت قادر', 'حلمك يستحق', 'لا تستسلم', 'اصنع فرصتك',
    'ثق بنفسك', 'القادم أجمل', 'استمر', 'كن أنت', 'التعب يزول', 'اجعلها تحدث',
  ],
  duaa: [
    'رب زدني علما', 'إن مع العسر يسرا', 'الحمد لله', 'سبحان الله وبحمده', 'توكلت على الله', 'الله أكبر',
    'أستغفر الله', 'لا حول ولا قوة إلا بالله', 'حسبي الله', 'فاذكروني أذكركم', 'سبحان الله', 'ما شاء الله',
  ],
  reactions: [
    'يا سلام', 'تمام', 'ولا يهمك', 'أبشر', 'هيا بنا', 'واو',
    'كفو', 'على راسي', 'خلاص قررت', 'يلا', 'رهيب', 'صح لسانك',
  ],
};

// رسومات بسيطة لكل قسم (داخل مساحة 200×200 تقريباً)
const motifs = {
  study: (c) => `
    <rect x="30" y="50" width="140" height="100" rx="6" fill="none" stroke="${c}" stroke-width="8"/>
    <line x1="100" y1="50" x2="100" y2="150" stroke="${c}" stroke-width="8"/>
    <path d="M60 175 L100 160 L140 175" fill="none" stroke="${c}" stroke-width="8" stroke-linecap="round"/>`,
  travel: (c) => `
    <path d="M20 105 L180 40 L125 170 L98 118 Z" fill="${c}" opacity=".9"/>
    <path d="M98 118 L180 40" stroke="${c}" stroke-width="6" opacity=".5"/>
    <path d="M20 170 q30 -25 60 -10" fill="none" stroke="${c}" stroke-width="5" stroke-dasharray="10 10" stroke-linecap="round"/>`,
  sports: (c) => `
    <circle cx="100" cy="100" r="70" fill="none" stroke="${c}" stroke-width="9"/>
    <path d="M100 30 C70 70 70 130 100 170 M100 30 C130 70 130 130 100 170 M30 100 H170" fill="none" stroke="${c}" stroke-width="7"/>`,
  hobbies: (c) => `
    <path d="M100 30 C150 30 180 65 180 100 C180 125 160 130 145 125 C125 118 115 140 125 155 C135 172 115 175 100 175 C55 175 25 140 25 100 C25 60 55 30 100 30 Z" fill="none" stroke="${c}" stroke-width="8"/>
    <circle cx="70" cy="80" r="12" fill="${c}"/><circle cx="110" cy="62" r="12" fill="${c}"/><circle cx="60" cy="125" r="12" fill="${c}"/>`,
  quotes: (c) => `
    <text x="100" y="150" font-family="Georgia, serif" font-size="200" fill="${c}" text-anchor="middle" opacity=".9">"</text>`,
  duaa: (c) => `
    <mask id="moon"><rect x="0" y="0" width="200" height="200" fill="#fff"/><circle cx="125" cy="88" r="62" fill="#000"/></mask>
    <circle cx="95" cy="105" r="70" fill="${c}" mask="url(#moon)"/>
    <path d="M150 70 l6 16 17 1 -13 11 4 17 -14 -9 -14 9 4 -17 -13 -11 17 -1 Z" fill="${c}"/>`,
  backgrounds: (c) => `
    <circle cx="60" cy="60" r="45" fill="${c}" opacity=".55"/>
    <circle cx="140" cy="130" r="60" fill="${c}" opacity=".35"/>
    <rect x="40" y="140" width="60" height="40" rx="20" fill="${c}" opacity=".6"/>`,
  goals: (c) => `
    <circle cx="100" cy="100" r="72" fill="none" stroke="${c}" stroke-width="8"/>
    <circle cx="100" cy="100" r="46" fill="none" stroke="${c}" stroke-width="8"/>
    <circle cx="100" cy="100" r="16" fill="${c}"/>
    <path d="M100 100 L168 32 M150 30 L170 30 L170 50" fill="none" stroke="${c}" stroke-width="7" stroke-linecap="round"/>`,
  '2027': (c) => `
    <path d="M100 25 l14 38 40 3 -31 25 10 39 -33 -22 -33 22 10 -39 -31 -25 40 -3 Z" fill="${c}" opacity=".9"/>
    <circle cx="40" cy="150" r="8" fill="${c}"/><circle cx="165" cy="160" r="6" fill="${c}"/><circle cx="150" cy="40" r="5" fill="${c}"/>`,
  lifestyle: (c) => `
    <path d="M45 75 H145 V125 C145 155 120 175 95 175 C70 175 45 155 45 125 Z" fill="none" stroke="${c}" stroke-width="8"/>
    <path d="M145 90 C175 90 175 130 145 130" fill="none" stroke="${c}" stroke-width="8"/>
    <path d="M75 30 q10 15 0 30 M100 25 q10 15 0 30 M125 30 q10 15 0 30" fill="none" stroke="${c}" stroke-width="6" stroke-linecap="round"/>`,
  random: (c) => `
    <rect x="30" y="35" width="60" height="60" rx="10" fill="${c}" opacity=".75" transform="rotate(-12 60 65)"/>
    <circle cx="140" cy="70" r="32" fill="none" stroke="${c}" stroke-width="8"/>
    <path d="M60 165 L95 115 L130 165 Z" fill="${c}" opacity=".6"/>
    <path d="M150 130 l6 16 17 1 -13 11 4 17 -14 -9 -14 9 4 -17 -13 -11 17 -1 Z" fill="${c}"/>`,
  reactions: (c) => `
    <circle cx="100" cy="100" r="72" fill="none" stroke="${c}" stroke-width="9"/>
    <circle cx="75" cy="85" r="9" fill="${c}"/><circle cx="125" cy="85" r="9" fill="${c}"/>
    <path d="M65 120 Q100 155 135 120" fill="none" stroke="${c}" stroke-width="9" stroke-linecap="round"/>`,
};

// مولّد أرقام شبه عشوائية ثابت (حتى تكون النتيجة نفسها في كل مرة)
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

function svgFor(cat, index) {
  const r = rng((cat.code.charCodeAt(0) * 131 + cat.code.charCodeAt(1)) * 97 + index * 7919);
  const W = 600;
  const H = [800, 840, 780, 848, 760, 820][index % 6];
  const [bg, fg, txt] = palettes[(index + cat.code.charCodeAt(0)) % palettes.length];
  const motif = motifs[cat.folder] || motifs.backgrounds;
  const rot = Math.round((r() - 0.5) * 30);
  const scale = 1.2 + r() * 0.6;
  const blobX = Math.round(r() * W);
  const blobY = Math.round(r() * H);
  const stripe = Math.round(r() * 3);
  const list = texts[cat.folder];
  const phrase = list ? list[index % list.length] : null;
  const fontSize = phrase ? Math.max(48, Math.min(92, Math.floor(820 / phrase.length))) : 0;

  const pattern = [
    `<g opacity=".12" stroke="${fg}" stroke-width="3">${Array.from({ length: 14 }, (_, i) => `<line x1="${-200 + i * 70}" y1="0" x2="${i * 70 + 200}" y2="${H}"/>`).join('')}</g>`,
    `<g opacity=".14" fill="${fg}">${Array.from({ length: 48 }, (_, i) => `<circle cx="${(i % 8) * 80 + 40}" cy="${Math.floor(i / 8) * 150 + 60}" r="6"/>`).join('')}</g>`,
    `<g opacity=".1" fill="none" stroke="${fg}" stroke-width="4">${Array.from({ length: 6 }, (_, i) => `<circle cx="${blobX}" cy="${blobY}" r="${80 + i * 90}"/>`).join('')}</g>`,
    '',
  ][stripe];

  const motifY = phrase ? H * 0.18 : H * 0.28;
  const label = esc(cat.name);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${bg}"/>
      <stop offset="1" stop-color="${bg}" stop-opacity=".82"/>
    </linearGradient>
    <radialGradient id="glow" cx="${(blobX / W).toFixed(2)}" cy="${(blobY / H).toFixed(2)}" r=".7">
      <stop offset="0" stop-color="${fg}" stop-opacity=".28"/>
      <stop offset="1" stop-color="${fg}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="${C.paper}"/>
  <rect width="${W}" height="${H}" fill="url(#g)"/>
  <rect width="${W}" height="${H}" fill="url(#glow)"/>
  ${pattern}
  <g transform="translate(${W / 2} ${motifY + 100}) rotate(${rot}) scale(${scale.toFixed(2)}) translate(-100 -100)">${motif(fg)}</g>
  ${phrase ? `<text x="${W / 2}" y="${H * 0.68}" font-family="Tahoma, Arial, sans-serif" font-weight="bold" font-size="${fontSize}" fill="${txt}" text-anchor="middle" direction="rtl">${esc(phrase)}</text>` : ''}
  <text x="${W / 2}" y="${H - 48}" font-family="Tahoma, Arial, sans-serif" font-size="30" fill="${txt}" fill-opacity=".55" text-anchor="middle" direction="rtl">${label}</text>
</svg>`;
}

let made = 0;
for (const cat of settings.categories) {
  const dir = path.join(root, 'src/assets/library', cat.folder);
  fs.mkdirSync(dir, { recursive: true });
  // لا نلمس أي قسم فيه صور بالفعل (حتى لا نخلط الصور المؤقتة بصورك الحقيقية)
  const hasImages = fs.readdirSync(dir).some((f) => /\.(jpe?g|png|webp)$/i.test(f));
  if (hasImages && !force) continue;
  for (let i = 1; i <= PER_CATEGORY; i++) {
    const file = path.join(dir, `${String(i).padStart(2, '0')}.jpg`);
    if (fs.existsSync(file) && !force) continue;
    await sharp(Buffer.from(svgFor(cat, i))).jpeg({ quality: 84, mozjpeg: true }).toFile(file);
    made++;
  }
}
console.log(`تم توليد ${made} صورة مؤقتة.`);
