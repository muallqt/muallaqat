// رموز صور المكتبة: الرمز = رمز القسم + رقم الصورة من اسم الملف، مثل ST-07.

const SUPPORTED_FILE = /^(\d+)\.(jpe?g|png|webp)$/i;

/** "07.jpg" ← 7 ، والاسم غير الرقمي أو الصيغة غير المدعومة ← null */
export function parseImageNumber(fileName) {
  const baseName = String(fileName).split(/[\\/]/).pop() ?? '';
  const match = baseName.match(SUPPORTED_FILE);
  if (!match) return null;
  const number = parseInt(match[1], 10);
  return number > 0 ? number : null;
}

export function isSupportedImageFile(fileName) {
  return /\.(jpe?g|png|webp)$/i.test(fileName);
}

/** ("ST", 7) ← "ST-07" */
export function formatCode(categoryCode, number) {
  return `${categoryCode}-${String(number).padStart(2, '0')}`;
}

/** "ST-07" ← { categoryCode: "ST", number: 7 } */
export function parseCode(code) {
  const match = String(code).match(/^([A-Z]+)-(\d+)$/);
  return match ? { categoryCode: match[1], number: parseInt(match[2], 10) } : null;
}

/** ترتيب الرموز حسب ترتيب الأقسام في الإعدادات ثم حسب الرقم */
export function sortCodes(codes, categories) {
  const position = Object.fromEntries(categories.map((category, index) => [category.code, index]));
  return [...codes].sort((a, b) => {
    const first = parseCode(a);
    const second = parseCode(b);
    if (!first || !second) return String(a).localeCompare(String(b));
    const byCategory = (position[first.categoryCode] ?? 999) - (position[second.categoryCode] ?? 999);
    return byCategory || first.number - second.number;
  });
}
