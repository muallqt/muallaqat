// الأسعار وخصم الطلب الجماعي.
import { findBoard } from './fill.js';
import { activeMember, readyMembers } from './order.js';

export function boardPrice(design, settings) {
  return findBoard(design.boardId, settings)?.price ?? 0;
}

/**
 * مجموع الطلب.
 * - الطلب الفردي: سعر اللوحة الحالية (يظهر بمجرد اختيار نوعها).
 * - الطلب الجماعي: مجموع اللوحات الجاهزة فقط، مع الخصم إذا وصل عددها للحد الأدنى.
 */
export function orderTotals(order, settings) {
  if (order.mode !== 'group') {
    const subtotal = boardPrice(activeMember(order).design, settings);
    return { boardCount: subtotal ? 1 : 0, subtotal, discountPercent: 0, discount: 0, total: subtotal };
  }

  const ready = readyMembers(order, settings);
  const subtotal = ready.reduce((sum, member) => sum + boardPrice(member.design, settings), 0);
  const { discountPercent, minBoards } = settings.groupOrder;
  const qualifies = discountPercent > 0 && ready.length >= minBoards;
  const discount = qualifies ? Math.round((subtotal * discountPercent) / 100) : 0;
  return {
    boardCount: ready.length,
    subtotal,
    discountPercent: qualifies ? discountPercent : 0,
    discount,
    total: subtotal - discount,
  };
}
