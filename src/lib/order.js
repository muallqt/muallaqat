// الطلب كاملاً: لوحة واحدة، أو طلب جماعي فيه لوحة لكل شخص.
// كل الدوال هنا ترجع نسخة جديدة ولا تعدّل الطلب الأصلي.
//
// {
//   mode: "single" | "group",
//   members: [{ id: "m1", name: "لوحتي", design }],   ← في الطلب الفردي يوجد عضو واحد
//   activeId: "m1",                                    ← اللوحة التي يعدّلها العميل الآن
//   customerName: "", customerPhone: "", customerAddress: "", notes: ""
// }
import { emptyDesign, copyDesign, sanitizeDesign } from './design.js';
import { cleanText } from './format.js';
import { isDesignReady } from './fill.js';

export const MAX_MEMBERS = 30;
export const MAX_NAME_LENGTH = 30;
export const MAX_NOTES_LENGTH = 500;
export const MAX_PHONE_LENGTH = 20;
export const MAX_ADDRESS_LENGTH = 150;
export const OWN_BOARD_NAME = 'لوحتي';

/** رقم التواصل: أرقام ومسافات و + فقط */
export function cleanPhone(value) {
  return String(value ?? '').replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x660)).replace(/[^\d+ ]/g, '').replace(/\s+/g, ' ').trim().slice(0, MAX_PHONE_LENGTH);
}

/** أقل عدد أرقام مقبول لرقم التواصل (رقم يمني محلي = 9 أرقام) */
export const MIN_PHONE_DIGITS = 9;

/**
 * أول خانة ناقصة من بيانات العميل المطلوبة للإرسال، أو null إذا اكتملت.
 * @returns {{ field: 'name' | 'phone' | 'address', message: string } | null}
 */
export function findMissingContact(order) {
  if (!cleanText(order.customerName, MAX_NAME_LENGTH)) return { field: 'name', message: 'اكتب اسمك لإرسال الطلب.' };
  if (cleanPhone(order.customerPhone).replace(/D/g, '').length < MIN_PHONE_DIGITS) {
    return { field: 'phone', message: 'اكتب رقم تواصل صحيح (9 أرقام على الأقل) لإرسال الطلب.' };
  }
  if (!cleanText(order.customerAddress, MAX_ADDRESS_LENGTH)) return { field: 'address', message: 'اكتب عنوانك لإرسال الطلب.' };
  return null;
}

/** @returns {import('./types').Order} */
export function emptyOrder() {
  return {
    mode: 'single',
    members: [{ id: 'm1', name: OWN_BOARD_NAME, design: emptyDesign() }],
    activeId: 'm1',
    customerName: '',
    customerPhone: '',
    customerAddress: '',
    notes: '',
  };
}

/** @param {import('./types').Order} order @returns {import('./types').Member} */
export function activeMember(order) {
  return order.members.find((member) => member.id === order.activeId) ?? order.members[0];
}

/** اللوحات التي تدخل في الطلب: في الطلب الفردي اللوحة الحالية فقط */
export function orderMembers(order) {
  return order.mode === 'group' ? order.members : [activeMember(order)];
}

export function readyMembers(order, settings) {
  return orderMembers(order).filter((member) => isDesignReady(member.design, settings));
}

/**
 * @param {import('./types').Order} order
 * @param {(design: import('./types').Design) => import('./types').Design} change
 * @returns {import('./types').Order}
 */
export function updateActiveDesign(order, change) {
  const active = activeMember(order);
  return {
    ...order,
    members: order.members.map((member) =>
      member.id === active.id ? { ...member, design: change(copyDesign(member.design)) } : member,
    ),
  };
}

/** عنوان لوحة شخص في الطلب: «لوحة نورة»، ولوحة صاحب الطلب «لوحتي (سارة)» */
export function memberBoardTitle(member, customerName = '') {
  if (member.name !== OWN_BOARD_NAME) return `لوحة ${member.name}`;
  const owner = cleanText(customerName, MAX_NAME_LENGTH);
  return owner ? `${OWN_BOARD_NAME} (${owner})` : OWN_BOARD_NAME;
}

export function setMode(order, mode) {
  return { ...order, mode: mode === 'group' ? 'group' : 'single' };
}

export function setActive(order, memberId) {
  return order.members.some((member) => member.id === memberId) ? { ...order, activeId: memberId } : order;
}

export function findMemberByName(order, name) {
  return order.members.find((member) => member.name === name) ?? null;
}

function nextMemberId(order) {
  const highest = Math.max(0, ...order.members.map((member) => parseInt(member.id.slice(1), 10) || 0));
  return `m${highest + 1}`;
}

/** إضافة شخص للطلب الجماعي. ترجع الطلب كما هو إذا كان الاسم فارغاً أو مكرراً أو وصلنا للحد. */
export function addMember(order, rawName, design = emptyDesign()) {
  const name = cleanText(rawName, MAX_NAME_LENGTH);
  if (!name || findMemberByName(order, name) || order.members.length >= MAX_MEMBERS) return order;
  return { ...order, members: [...order.members, { id: nextMemberId(order), name, design: copyDesign(design) }] };
}

/** حذف شخص (تبقى لوحة واحدة على الأقل دائماً) */
export function removeMember(order, memberId) {
  if (order.members.length <= 1) return order;
  const members = order.members.filter((member) => member.id !== memberId);
  const activeId = members.some((member) => member.id === order.activeId) ? order.activeId : members[0].id;
  return { ...order, members, activeId };
}

/** «كرّر هذه اللوحة للكل»: نسخ تصميم اللوحة الحالية لكل الأشخاص */
export function copyActiveDesignToAll(order) {
  const source = activeMember(order).design;
  return { ...order, members: order.members.map((member) => ({ ...member, design: copyDesign(source) })) };
}

/** إضافة تصميم أرسله صديق: يوضع في لوحته إن وُجد اسمه، وإلا يُضاف كشخص جديد */
export function importMemberDesign(order, rawName, design) {
  const name = cleanText(rawName, MAX_NAME_LENGTH);
  if (!name) return order;
  const grouped = setMode(order, 'group');
  const existing = findMemberByName(grouped, name);
  if (!existing) return addMember(grouped, name, design);
  return {
    ...grouped,
    members: grouped.members.map((member) => (member.id === existing.id ? { ...member, design: copyDesign(design) } : member)),
  };
}

/**
 * تنظيف طلب محفوظ (قد يكون قديماً أو معدّلاً يدوياً)
 * @returns {import('./types').Order}
 */
export function sanitizeOrder(raw, settings, knownImageCodes) {
  const order = emptyOrder();
  if (!raw || typeof raw !== 'object') return order;

  const members = [];
  const usedNames = new Set();
  for (const member of Array.isArray(raw.members) ? raw.members.slice(0, MAX_MEMBERS) : []) {
    const name = cleanText(member?.name, MAX_NAME_LENGTH);
    const id = typeof member?.id === 'string' && /^m\d+$/.test(member.id) ? member.id : null;
    if (!name || !id || usedNames.has(name) || members.some((m) => m.id === id)) continue;
    usedNames.add(name);
    members.push({ id, name, design: sanitizeDesign(member.design, settings, knownImageCodes) });
  }
  if (members.length) order.members = members;

  order.mode = raw.mode === 'group' ? 'group' : 'single';
  order.activeId = order.members.some((m) => m.id === raw.activeId) ? raw.activeId : order.members[0].id;
  order.customerName = cleanText(raw.customerName, MAX_NAME_LENGTH);
  order.customerPhone = cleanPhone(raw.customerPhone);
  order.customerAddress = cleanText(raw.customerAddress, MAX_ADDRESS_LENGTH);
  order.notes = cleanText(raw.notes, MAX_NOTES_LENGTH, { multiline: true });
  return order;
}
