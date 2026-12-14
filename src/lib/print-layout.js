// ترتيب الستيكرات على أوراق A4 للطباعة.
// الورقة تُقسم أرباعاً: الربع = صورة كبيرة، أو نصفان. النصف = صورة وسط (بالعرض)، أو صورتان صغيرتان.
// لذلك تتسع الورقة لـ 4 كبيرة أو 8 وسط أو 16 صغيرة، ويمكن خلطها بدون فراغات.
// كل القياسات بالمليمتر.

export const PAGE = { width: 210, height: 297, margin: 5, gap: 3 };

const usableWidth = PAGE.width - 2 * PAGE.margin;
const usableHeight = PAGE.height - 2 * PAGE.margin;
const QUARTER = { width: (usableWidth - PAGE.gap) / 2, height: (usableHeight - PAGE.gap) / 2 };
const HALF = { width: QUARTER.width, height: (QUARTER.height - PAGE.gap) / 2 };
const SMALL = { width: (HALF.width - PAGE.gap) / 2, height: HALF.height };

/** ترتيب الأحجام من الأكبر: كل حجم يأخذ ربعاً أو نصفاً أو ربع-نصف */
const SLOT_BY_SIZE = { large: 'quarter', medium: 'half', small: 'small' };

/**
 * @param {{ size: string }[]} pieces  كل قطعة: صورة من المكتبة أو صورة خاصة، مع حجمها (large | medium | small)
 * @returns {{ x: number, y: number, width: number, height: number, rotate: boolean, piece: object }[][]} صفحات، في كل صفحة أماكن القطع
 */
export function layoutPieces(pieces) {
  const order = { quarter: 0, half: 1, small: 2 };
  const sorted = pieces
    .filter((piece) => SLOT_BY_SIZE[piece.size])
    .map((piece, index) => ({ piece, index }))
    .sort((a, b) => order[SLOT_BY_SIZE[a.piece.size]] - order[SLOT_BY_SIZE[b.piece.size]] || a.index - b.index)
    .map(({ piece }) => piece);

  const pages = [];
  let quartersUsed = 4; // يبدأ بصفحة جديدة عند أول قطعة
  const freeHalves = [];
  const freeSmalls = [];

  function newQuarter() {
    if (quartersUsed === 4) {
      pages.push([]);
      quartersUsed = 0;
    }
    const index = quartersUsed++;
    const row = Math.floor(index / 2);
    const column = index % 2; // 0 = يمين الورقة (الترتيب من اليمين لليسار)
    return {
      page: pages.length - 1,
      x: PAGE.margin + (1 - column) * (QUARTER.width + PAGE.gap),
      y: PAGE.margin + row * (QUARTER.height + PAGE.gap),
    };
  }

  function splitQuarter(quarter) {
    freeHalves.push({ ...quarter, y: quarter.y + HALF.height + PAGE.gap });
    return quarter; // النصف العلوي
  }

  function takeHalf() {
    return freeHalves.length ? freeHalves.shift() : splitQuarter(newQuarter());
  }

  function splitHalf(half) {
    freeSmalls.push({ ...half, x: half.x }); // الأيسر
    return { ...half, x: half.x + SMALL.width + PAGE.gap }; // الأيمن أولاً
  }

  for (const piece of sorted) {
    const slot = SLOT_BY_SIZE[piece.size];
    let place;
    if (slot === 'quarter') {
      const q = newQuarter();
      place = { ...q, width: QUARTER.width, height: QUARTER.height, rotate: false };
    } else if (slot === 'half') {
      const h = takeHalf();
      place = { ...h, width: HALF.width, height: HALF.height, rotate: true };
    } else {
      const s = freeSmalls.length ? freeSmalls.shift() : splitHalf(takeHalf());
      place = { ...s, width: SMALL.width, height: SMALL.height, rotate: false };
    }
    pages[place.page].push({ x: place.x, y: place.y, width: place.width, height: place.height, rotate: place.rotate, piece });
  }
  return pages;
}

/** قطع التصميم: صور المكتبة مرتبة برموزها، ثم الصور الخاصة */
export function designPieces(design, sortedCodes) {
  const pieces = sortedCodes.map((code) => ({ code, size: design.items[code] }));
  for (const [size, count] of Object.entries(design.ownPhotos)) {
    for (let i = 1; i <= count; i++) pieces.push({ own: true, size, ownIndex: i });
  }
  return pieces;
}

export const PRINT_SIZES_MM = { large: QUARTER, medium: { width: HALF.height, height: HALF.width }, small: SMALL };

/** مساحة كل حجم بوحدة «الصغيرة»: الورقة = 16 صغيرة */
const UNITS = { large: 4, medium: 2, small: 1 };
export const UNITS_PER_PAGE = 16;

/** كم صورة صغيرة تتسع في الفراغ المتبقي من آخر ورقة (بدون زيادة عدد الأوراق) */
export function freeSmallSlots(pieces) {
  const used = pieces.reduce((sum, piece) => sum + (UNITS[piece.size] ?? 0), 0);
  if (!used) return 0;
  return Math.ceil(used / UNITS_PER_PAGE) * UNITS_PER_PAGE - used;
}

/** مولّد أرقام ثابت من نص (نفس الطلب ← نفس الصور الإضافية كل مرة) */
function seededRandom(text) {
  let seed = 2166136261;
  for (const char of String(text)) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619) >>> 0;
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

/**
 * صور إضافية صغيرة تملأ الفراغ: من الأقسام المحددة، بدون تكرار صور اللوحة.
 * @param {string[]} pool رموز الصور المسموحة
 * @param {Set<string>} exclude رموز موجودة في اللوحة
 */
export function pickFillers(pool, exclude, count, seedText) {
  const candidates = pool.filter((code) => !exclude.has(code)).sort();
  const random = seededRandom(seedText);
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }
  return candidates.slice(0, count).map((code) => ({ code, size: 'small', bonus: true }));
}
