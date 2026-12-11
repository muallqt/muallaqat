// الأسعار والتوصيل المجاني.
import { findBoard } from './fill.js';
import { activeMember, readyMembers } from './order.js';

export function boardPrice(design, settings) {
  return findBoard(design.boardId, settings)?.price ?? 0;
}

/** هل يستحق هذا العدد من اللوحات التوصيل المجاني؟ */
export function hasFreeDelivery(boardCount, settings) {
  const min = settings.freeDeliveryMinBoards;
  return min > 0 && boardCount >= min;
}

/**
 * مجموع الطلب.
 * - الطلب الفردي: سعر اللوحة الحالية (يظهر بمجرد اختيار نوعها).
 * - الطلب الجماعي: مجموع اللوحات الجاهزة فقط.
 * التوصيل مجاني إذا وصل عدد اللوحات للحد في الإعدادات، وإلا تُحدد رسومه في واتساب.
 */
export function orderTotals(order, settings) {
  const designs = order.mode === 'group' ? readyMembers(order, settings).map((member) => member.design) : [activeMember(order).design];
  const priced = designs.filter((design) => boardPrice(design, settings) > 0);
  const total = priced.reduce((sum, design) => sum + boardPrice(design, settings), 0);
  return { boardCount: priced.length, total, freeDelivery: hasFreeDelivery(priced.length, settings) };
}
