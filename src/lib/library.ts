// مكتبة الصور: تُكتشف تلقائياً وقت البناء من المجلدات
//   src/assets/library/<folder>/<رقم>.<jpg|jpeg|png|webp>
// لا حاجة لتعديل أي كود عند إضافة صورة أو حذفها.
import type { ImageMetadata } from 'astro';
import fs from 'node:fs';
import path from 'node:path';
import settings from '../config/settings.json';
import { formatCode, isSupportedImageFile, parseImageNumber } from './image-code.js';

export type LibraryImage = { code: string; number: number; file: string; src: ImageMetadata };
export type LibraryCategory = { code: string; name: string; folder: string; images: LibraryImage[] };

const imageModules = import.meta.glob<{ default: ImageMetadata }>(
  '../assets/library/*/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG,WEBP}',
  { eager: true },
);

const LIBRARY_DIR = path.join(process.cwd(), 'src/assets/library');

function warn(message: string) {
  console.warn(`[معلّقات] تحذير: ${message}`);
}

/** تحذيرات تظهر في سجل البناء حتى يكتشف صاحب المتجر الأخطاء بسهولة */
function warnAboutUnexpectedFiles() {
  if (!fs.existsSync(LIBRARY_DIR)) return;
  const knownFolders = new Set(settings.categories.map((category) => category.folder));
  for (const folder of fs.readdirSync(LIBRARY_DIR)) {
    const folderPath = path.join(LIBRARY_DIR, folder);
    if (!fs.statSync(folderPath).isDirectory()) continue;
    if (!knownFolders.has(folder)) warn(`المجلد "${folder}" غير موجود في قائمة الأقسام في settings.json — لن تظهر صوره.`);
    for (const file of fs.readdirSync(folderPath)) {
      if (!file.startsWith('.') && !isSupportedImageFile(file) && file !== 'README.md') {
        warn(`الملف "${folder}/${file}" بصيغة غير مدعومة (المدعوم: jpg, jpeg, png, webp) — تم تجاهله.`);
      }
    }
  }
}

function groupImagesByFolder() {
  const byFolder = new Map<string, { file: string; src: ImageMetadata }[]>();
  for (const [modulePath, module] of Object.entries(imageModules)) {
    const [folder, file] = modulePath.split('/').slice(-2);
    if (!byFolder.has(folder)) byFolder.set(folder, []);
    byFolder.get(folder)!.push({ file, src: module.default });
  }
  return byFolder;
}

function buildCategory(category: (typeof settings.categories)[number], files: { file: string; src: ImageMetadata }[]) {
  const fileByNumber = new Map<number, string>();
  const images: LibraryImage[] = [];
  for (const { file, src } of files) {
    const number = parseImageNumber(file);
    if (number === null) {
      warn(`اسم الملف "${category.folder}/${file}" ليس رقماً (مثال صحيح: 07.jpg) — تم تجاهله.`);
      continue;
    }
    if (fileByNumber.has(number)) {
      warn(`الرقم ${number} مكرر في "${category.folder}" (${fileByNumber.get(number)} و ${file}) — استُخدم الأول فقط.`);
      continue;
    }
    fileByNumber.set(number, file);
    images.push({ code: formatCode(category.code, number), number, file, src });
  }
  images.sort((a, b) => a.number - b.number);
  return { ...category, images };
}

let cachedLibrary: LibraryCategory[] | null = null;

export function getLibrary(): LibraryCategory[] {
  if (cachedLibrary) return cachedLibrary;
  warnAboutUnexpectedFiles();
  const byFolder = groupImagesByFolder();
  cachedLibrary = settings.categories.map((category) => buildCategory(category, byFolder.get(category.folder) ?? []));
  return cachedLibrary;
}

/** صور مشهد الافتتاح: صورة من كل قسم بالتناوب */
export function getIntroImages(count: number): LibraryImage[] {
  const categories = getLibrary().filter((category) => category.images.length);
  const picked: LibraryImage[] = [];
  for (let round = 0; picked.length < count && categories.length; round++) {
    const before = picked.length;
    for (const category of categories) {
      const image = category.images[(round * 3 + picked.length) % category.images.length];
      if (!picked.includes(image)) picked.push(image);
      if (picked.length === count) break;
    }
    if (picked.length === before) break;
  }
  return picked;
}
