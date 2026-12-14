// تنسيق الأرقام والنصوص.

/** 8000 ← "8,000" (أرقام معتادة 0-9 لسهولة القراءة في واتساب) */
export function formatNumber(value) {
  return Math.round(Number(value) || 0).toLocaleString('en-US');
}

/** 8000 ← "8,000 ريال" */
export function formatPrice(amount, currency) {
  return `${formatNumber(amount)} ${currency}`;
}

/** 92 ← "92%"، و 4.5 ← "4.5%" (رقمان عشريان كحد أقصى، مثل 1.25%) */
export function formatPercent(value) {
  return `${Math.round((Number(value) || 0) * 100) / 100}%`;
}

const CONTROL_CHARS = /[\u0000-\u0008\u000B-\u001F\u007F‎‏‪-‮⁦-⁩]/g;

/**
 * تنظيف نص أدخله المستخدم أو جاء من رابط: حذف رموز التحكم، وقص الطول.
 * الأسطر الجديدة مسموحة فقط في النصوص متعددة الأسطر (مثل الملاحظات).
 */
export function cleanText(value, maxLength, { multiline = false } = {}) {
  let text = typeof value === 'string' ? value : '';
  text = text.replace(CONTROL_CHARS, '');
  text = multiline ? text.replace(/\r\n?/g, '\n') : text.replace(/\s+/g, ' ');
  return text.trim().slice(0, maxLength);
}

/** "خصم {discountPercent}%" + {discountPercent: 5} ← "خصم 5%" */
export function fillTemplate(template, values) {
  return template.replace(/\{(\w+)\}/g, (match, key) => (key in values ? String(values[key]) : match));
}
