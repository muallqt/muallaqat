// "التصميم" = لوحة واحدة: نوعها + صور المكتبة المختارة بأحجامها + عدد الصور الخاصة لكل حجم.
// { boardId: "frame-a4" | null, items: { "ST-07": "large" }, ownPhotos: { "small": 2 } }

export const MAX_OWN_PHOTOS_PER_SIZE = 99;

/** @returns {import('./types').Design} */
export function emptyDesign() {
  return { boardId: null, items: {}, ownPhotos: {} };
}

/** @param {import('./types').Design} design @returns {import('./types').Design} */
export function copyDesign(design) {
  return { boardId: design.boardId, items: { ...design.items }, ownPhotos: { ...design.ownPhotos } };
}

export function countLibraryPhotos(design) {
  return Object.keys(design.items).length;
}

export function countOwnPhotos(design) {
  return Object.values(design.ownPhotos).reduce((sum, count) => sum + count, 0);
}

export function countPieces(design) {
  return countLibraryPhotos(design) + countOwnPhotos(design);
}

/**
 * تنظيف تصميم جاء من التخزين أو من رابط (بيانات غير موثوقة):
 * يحذف الصور غير الموجودة، والأحجام أو اللوحات غير المعروفة، والأعداد غير الصحيحة.
 * @returns {import('./types').Design}
 */
export function sanitizeDesign(raw, settings, knownImageCodes) {
  const design = emptyDesign();
  if (!raw || typeof raw !== 'object') return design;

  const sizeIds = new Set(settings.sizes.map((size) => size.id));
  if (settings.boards.some((board) => board.id === raw.boardId)) design.boardId = raw.boardId;

  if (raw.items && typeof raw.items === 'object') {
    for (const [code, sizeId] of Object.entries(raw.items)) {
      if (knownImageCodes.has(code) && sizeIds.has(sizeId)) design.items[code] = sizeId;
    }
  }
  if (raw.ownPhotos && typeof raw.ownPhotos === 'object') {
    for (const [sizeId, value] of Object.entries(raw.ownPhotos)) {
      const count = Math.min(MAX_OWN_PHOTOS_PER_SIZE, Math.floor(Number(value) || 0));
      if (sizeIds.has(sizeId) && count > 0) design.ownPhotos[sizeId] = count;
    }
  }
  return design;
}
