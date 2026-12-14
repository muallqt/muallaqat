// نصوص رسائل واتساب وروابطها.
import { countOwnPhotos } from './design.js';
import { findBoard, fillPercent } from './fill.js';
import { cleanText, formatPercent, formatPrice } from './format.js';
import { parseCode, sortCodes } from './image-code.js';
import { activeMember, cleanPhone, memberBoardTitle, readyMembers, MAX_ADDRESS_LENGTH, MAX_NAME_LENGTH, MAX_NOTES_LENGTH } from './order.js';
import { boardPrice, orderTotals } from './pricing.js';
import { buildPrintUrl } from './print-link.js';

function deliveryNote(totals) {
  return totals.freeDelivery ? 'التوصيل مجاني' : 'بدون التوصيل';
}

/** إذا زادت صور المكتبة في لوحة عن هذا العدد تُكتب الأرقام سطراً واحداً لكل قسم */
export const COMPACT_LIST_THRESHOLD = 12;

function sizeNames(settings) {
  return Object.fromEntries(settings.sizes.map((size) => [size.id, size.name]));
}

function libraryPhotoLines(design, settings) {
  const names = sizeNames(settings);
  const codes = sortCodes(Object.keys(design.items), settings.categories);
  if (!codes.length) return ['الصور المختارة: لا يوجد'];

  const lines = [`الصور المختارة (${codes.length}):`];
  if (codes.length <= COMPACT_LIST_THRESHOLD) {
    for (const code of codes) lines.push(`- ${code} (${names[design.items[code]]})`);
    return lines;
  }
  const byCategory = new Map();
  for (const code of codes) {
    const { categoryCode, number } = parseCode(code);
    if (!byCategory.has(categoryCode)) byCategory.set(categoryCode, []);
    byCategory.get(categoryCode).push(`${String(number).padStart(2, '0')} ${names[design.items[code]]}`);
  }
  for (const [categoryCode, entries] of byCategory) {
    const category = settings.categories.find((c) => c.code === categoryCode);
    lines.push(`- ${category?.name ?? categoryCode} (${categoryCode}): ${entries.join('، ')}`);
  }
  return lines;
}

function ownPhotoLine(design, settings) {
  if (!countOwnPhotos(design)) return null;
  const parts = settings.sizes
    .filter((size) => design.ownPhotos[size.id] > 0)
    .map((size) => `${design.ownPhotos[size.id]} ${size.name}`);
  return `الصور الخاصة: ${parts.join('، ')} (سأرسلها هنا)`;
}

/** وصف لوحة واحدة كسطور: النوع، الصور، الصور الخاصة، الامتلاء */
export function describeDesign(design, settings) {
  const board = findBoard(design.boardId, settings);
  const lines = [`نوع اللوحة: ${board ? board.name : 'لم يُحدد'}`, ...libraryPhotoLines(design, settings)];
  const own = ownPhotoLine(design, settings);
  if (own) lines.push(own);
  const percent = fillPercent(design, settings);
  if (percent !== null) lines.push(`امتلاء اللوحة: ${formatPercent(percent)}`);
  return lines;
}

function customerLines(order) {
  const lines = [];
  const name = cleanText(order.customerName, MAX_NAME_LENGTH);
  const phone = cleanPhone(order.customerPhone);
  const address = cleanText(order.customerAddress, MAX_ADDRESS_LENGTH);
  const notes = cleanText(order.notes, MAX_NOTES_LENGTH, { multiline: true });
  if (name) lines.push(`الاسم: ${name}`);
  if (phone) lines.push(`رقم التواصل: ${phone}`);
  if (address) lines.push(`العنوان: ${address}`);
  if (notes) lines.push(`ملاحظات: ${notes}`);
  return lines;
}

/** رابط أوراق الطباعة الجاهزة في آخر الرسالة (يفتحه المتجر) */
function printLines(order, settings) {
  return ['', 'أوراق الطباعة (للمتجر):', buildPrintUrl(order, settings)];
}

/** رسالة الطلب التي تصل للمتجر */
export function buildOrderMessage(order, settings) {
  const { currency } = settings;
  const totals = orderTotals(order, settings);

  if (order.mode !== 'group') {
    const lines = ['طلب جديد من موقع معلّقات', '', ...describeDesign(activeMember(order).design, settings)];
    if (totals.total) lines.push(`السعر: ${formatPrice(totals.total, currency)} (${deliveryNote(totals)})`);
    return [...lines, ...customerLines(order), ...printLines(order, settings)].join('\n');
  }

  const ready = readyMembers(order, settings);
  const lines = [`طلب جماعي جديد من موقع معلّقات (${ready.length} لوحات)`];
  for (const member of ready) {
    lines.push('', `— ${memberBoardTitle(member, order.customerName)} —`, ...describeDesign(member.design, settings));
    lines.push(`السعر: ${formatPrice(boardPrice(member.design, settings), currency)}`);
  }
  lines.push('', `الإجمالي: ${formatPrice(totals.total, currency)} (${deliveryNote(totals)})`);
  return [...lines, ...customerLines(order), ...printLines(order, settings)].join('\n');
}

/** رسالة دعوة صديق لتصميم لوحته */
export function buildInviteMessage(memberName, link) {
  return `${memberName}، صمّم لوحتك في معلّقات من هذا الرابط، وبعد ما تخلص اضغط «رجّع تصميمي» وأرسله لي:\n${link}`;
}

/** رسالة يرجّع بها الصديق تصميمه لمنظّم الطلب */
export function buildReturnMessage(memberName, link) {
  return `هذا تصميم لوحة ${memberName} من معلّقات، اضغط الرابط لإضافتها للطلب الجماعي:\n${link}`;
}

/** رابط محادثة مع المتجر برسالة جاهزة */
export function whatsappUrl(phoneNumber, text) {
  return `https://wa.me/${String(phoneNumber).replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;
}

/** رابط مشاركة: يفتح واتساب ويختار المستخدم المحادثة بنفسه */
export function whatsappShareUrl(text) {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
