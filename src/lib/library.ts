// يكتشف صور المكتبة تلقائياً من المجلدات: src/assets/library/<folder>/<رقم>.<jpg|jpeg|png|webp>
// لا حاجة لتعديل أي كود عند إضافة صورة جديدة.
import type { ImageMetadata } from 'astro';
import fs from 'node:fs';
import path from 'node:path';
import settings from '../config/settings.json';
import { parseImageNumber, formatCode } from './order.js';

export type LibraryImage = {
  id: string; // مثل ST-07
  num: number;
  file: string;
  src: ImageMetadata;
};

export type LibraryCategory = {
  code: string;
  name: string;
  folder: string;
  images: LibraryImage[];
};

const modules = import.meta.glob<{ default: ImageMetadata }>(
  '../assets/library/*/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG,WEBP,Jpg,Jpeg,Png,Webp}',
  { eager: true },
);

let cached: LibraryCategory[] | null = null;

function warnUnsupportedFiles() {
  // تحذير وقت البناء إذا وُجدت ملفات بصيغ غير مدعومة داخل مجلدات المكتبة
  try {
    const base = path.join(process.cwd(), 'src/assets/library');
    for (const folder of fs.readdirSync(base)) {
      const dir = path.join(base, folder);
      if (!fs.statSync(dir).isDirectory()) continue;
      for (const f of fs.readdirSync(dir)) {
        if (f.startsWith('.')) continue;
        if (!/\.(jpe?g|png|webp)$/i.test(f)) {
          console.warn(`[معلّقات] تحذير: الملف "${folder}/${f}" بصيغة غير مدعومة (المدعوم: jpg, jpeg, png, webp) — تم تجاهله.`);
        }
      }
    }
  } catch {
    /* لا شيء */
  }
}

export function getLibrary(): LibraryCategory[] {
  if (cached) return cached;
  warnUnsupportedFiles();

  const byFolder = new Map<string, { file: string; src: ImageMetadata }[]>();
  for (const [p, mod] of Object.entries(modules)) {
    const parts = p.split('/');
    const file = parts.pop()!;
    const folder = parts.pop()!;
    if (!byFolder.has(folder)) byFolder.set(folder, []);
    byFolder.get(folder)!.push({ file, src: mod.default });
  }

  const known = new Set(settings.categories.map((c) => c.folder));
  for (const folder of byFolder.keys()) {
    if (!known.has(folder)) {
      console.warn(`[معلّقات] تحذير: المجلد "${folder}" غير موجود في قائمة الأقسام في settings.json — لن تظهر صوره.`);
    }
  }

  cached = settings.categories.map((cat) => {
    const seen = new Map<number, string>();
    const images: LibraryImage[] = [];
    for (const { file, src } of byFolder.get(cat.folder) || []) {
      const num = parseImageNumber(file);
      if (num == null) {
        console.warn(`[معلّقات] تحذير: اسم الملف "${cat.folder}/${file}" ليس رقماً (مثال صحيح: 07.jpg) — تم تجاهله.`);
        continue;
      }
      if (seen.has(num)) {
        console.warn(`[معلّقات] تحذير: الرقم ${num} مكرر في "${cat.folder}" (${seen.get(num)} و ${file}) — تم استخدام الأول فقط.`);
        continue;
      }
      seen.set(num, file);
      images.push({ id: formatCode(cat.code, num), num, file, src });
    }
    images.sort((a, b) => a.num - b.num);
    return { code: cat.code, name: cat.name, folder: cat.folder, images };
  });
  return cached;
}

/** صور مشهد الافتتاح: صورة من كل قسم (حتى 7 صور) */
export function getIntroImages(count = 7): LibraryImage[] {
  const lib = getLibrary().filter((c) => c.images.length);
  const out: LibraryImage[] = [];
  let round = 0;
  while (out.length < count && lib.length) {
    let added = false;
    for (const cat of lib) {
      const img = cat.images[(round * 3 + out.length) % cat.images.length];
      if (img && !out.includes(img)) {
        out.push(img);
        added = true;
      }
      if (out.length >= count) break;
    }
    if (!added) break;
    round++;
  }
  return out;
}
