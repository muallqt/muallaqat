// مؤشر امتلاء اللوحة.
// كل حجم صورة يملأ نسبة ثابتة من اللوحة حسب مقاس ورقتها (fillPercentByPaper في الإعدادات).
import { countPieces } from './design.js';

const EPSILON = 1e-9;

export function findBoard(boardId, settings) {
  return settings.boards.find((board) => board.id === boardId) ?? null;
}

/** النسبة التي تملؤها صورة واحدة بهذا الحجم على هذه اللوحة */
export function piecePercent(board, sizeId, settings) {
  return settings.fillPercentByPaper[board.paper]?.[sizeId] ?? 0;
}

/** نسبة امتلاء اللوحة (100 = ممتلئة). null إذا لم يُختر نوع اللوحة. */
export function fillPercent(design, settings) {
  const board = findBoard(design.boardId, settings);
  if (!board) return null;
  let total = 0;
  for (const sizeId of Object.values(design.items)) total += piecePercent(board, sizeId, settings);
  for (const [sizeId, count] of Object.entries(design.ownPhotos)) total += piecePercent(board, sizeId, settings) * count;
  return total;
}

export function isOverLimit(percent, settings) {
  return percent !== null && percent > settings.maxFillPercent + EPSILON;
}

/**
 * هل يُسمح بالتغيير؟ يُمنع فقط إذا جعل اللوحة تتجاوز الحد الأقصى.
 * أي تغيير يقلّل المساحة مسموح دائماً (حتى يستطيع العميل إصلاح لوحة متجاوزة).
 */
export function canApplyChange(currentDesign, nextDesign, settings) {
  const next = fillPercent(nextDesign, settings);
  if (!isOverLimit(next, settings)) return true;
  const current = fillPercent(currentDesign, settings);
  return current !== null && next < current - EPSILON;
}

/** مستوى المؤشر ورسالته الودودة */
export function fillStatus(percent, settings) {
  if (percent === null) return { level: 'no-board', message: 'اختر نوع اللوحة أولاً حتى نحسب المساحة' };
  if (percent <= EPSILON) return { level: 'empty', message: 'اختر صورك لتبدأ لوحتك' };
  if (isOverLimit(percent, settings)) {
    return { level: 'over', message: 'المساحة لا تكفي! جرّب تصغير بعض الصور أو إزالة واحدة' };
  }
  if (percent < 60) return { level: 'started', message: 'لوحتك بدأت تتشكل' };
  if (percent < 90) return { level: 'almost', message: 'قربت تكتمل' };
  return { level: 'complete', message: 'لوحتك مكتملة ✓' };
}

/** التصميم جاهز للطلب: له نوع لوحة، وفيه صورة واحدة على الأقل، ولا يتجاوز الحد */
export function isDesignReady(design, settings) {
  const percent = fillPercent(design, settings);
  return percent !== null && countPieces(design) > 0 && !isOverLimit(percent, settings);
}
