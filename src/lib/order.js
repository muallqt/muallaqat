// منطق الطلب: حساب امتلاء اللوحة وبناء رسالة واتساب.
// دوال "نقية" بدون أي وصول للصفحة، حتى يسهل اختبارها (انظر tests/order.test.mjs).

/**
 * @typedef {{ id: string, name: string, price: number, widthCm: number, heightCm: number }} Board
 * @typedef {{ id: string, name: string, widthCm: number, heightCm: number }} Size
 * @typedef {{ code: string, name: string, folder: string }} Category
 * @typedef {{ boards: Board[], sizes: Size[], categories: Category[], maxFillPercent: number, currency: string, whatsappNumber: string }} Settings
 * @typedef {{ board: string | null, items: Record<string, string>, own: Record<string, number> }} OrderState
 */

/** حالة طلب فارغة */
export function emptyState() {
  return { board: null, items: {}, own: {}, name: '', notes: '' };
}

/** رقم الصورة من اسم الملف: "07.jpg" ← 7 ، وغير الرقمي ← null */
export function parseImageNumber(filename) {
  const base = String(filename).split(/[\\/]/).pop() || '';
  const m = base.match(/^(\d+)\.(jpe?g|png|webp)$/i);
  if (!m) return null;
  const n = parseInt(m[1], 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** رمز الصورة الظاهر: ("ST", 7) ← "ST-07" */
export function formatCode(code, num) {
  return `${code}-${String(num).padStart(2, '0')}`;
}

/** تحليل رمز صورة: "ST-07" ← { code: "ST", num: 7 } */
export function parseCode(id) {
  const m = String(id).match(/^([A-Za-z]+)-(\d+)$/);
  return m ? { code: m[1].toUpperCase(), num: parseInt(m[2], 10) } : null;
}

const area = (o) => (o ? o.widthCm * o.heightCm : 0);

/** مجموع عدد القطع (صور المكتبة + الصور الخاصة) */
export function countPieces(state) {
  const lib = Object.keys(state.items || {}).length;
  const own = Object.values(state.own || {}).reduce((s, n) => s + (Number(n) || 0), 0);
  return lib + own;
}

/** عدد الصور الخاصة */
export function countOwn(state) {
  return Object.values(state.own || {}).reduce((s, n) => s + (Number(n) || 0), 0);
}

/**
 * نسبة امتلاء اللوحة (رقم عشري، 100 = مساحة اللوحة بالكامل).
 * النسبة = مجموع مساحات القطع ÷ مساحة اللوحة × 100
 * ترجع null إذا لم يُختر نوع اللوحة.
 */
export function computeFill(state, settings) {
  const board = settings.boards.find((b) => b.id === state.board);
  if (!board) return null;
  const sizeById = Object.fromEntries(settings.sizes.map((s) => [s.id, s]));
  let total = 0;
  for (const sizeId of Object.values(state.items || {})) total += area(sizeById[sizeId]);
  for (const [sizeId, n] of Object.entries(state.own || {})) total += area(sizeById[sizeId]) * (Number(n) || 0);
  return (total / area(board)) * 100;
}

const EPS = 1e-9;

/** هل النسبة تجاوزت الحد الأقصى؟ */
export function isOver(percent, settings) {
  return percent != null && percent > settings.maxFillPercent + EPS;
}

/**
 * هل يمكن تطبيق التغيير بدون تجاوز الحد؟
 * التغيير لا يُمنع إذا كان يقلّل المساحة (مثلاً تصغير صورة حتى لو كانت اللوحة متجاوزة أصلاً).
 */
export function canApply(state, nextState, settings) {
  const next = computeFill(nextState, settings);
  if (next == null) return true;
  if (!isOver(next, settings)) return true;
  const prev = computeFill(state, settings);
  return prev != null && next < prev - EPS;
}

/** حالة المؤشر ورسالته الودودة */
export function fillStatus(percent, settings) {
  if (percent == null) return { level: 'noboard', message: 'اختر نوع اللوحة أولاً حتى نحسب المساحة' };
  if (percent <= EPS) return { level: 'empty', message: 'اختر صورك لتبدأ لوحتك' };
  if (isOver(percent, settings))
    return { level: 'over', message: 'المساحة لا تكفي! جرّب تصغير بعض الصور أو إزالة واحدة' };
  if (percent < 60) return { level: 'start', message: 'لوحتك بدأت تتشكل' };
  if (percent < 90) return { level: 'near', message: 'قربت تكتمل' };
  return { level: 'full', message: 'لوحتك مكتملة ✓' };
}

/** تنسيق رقم بالأرقام المعتادة مع فاصل الآلاف: 8000 ← "8,000" */
export function formatNumber(n) {
  return Math.round(Number(n) || 0).toLocaleString('en-US');
}

/** ترتيب رموز الصور حسب ترتيب الأقسام في الإعدادات ثم حسب الرقم */
export function sortCodes(ids, settings) {
  const order = Object.fromEntries(settings.categories.map((c, i) => [c.code, i]));
  return [...ids].sort((a, b) => {
    const pa = parseCode(a);
    const pb = parseCode(b);
    if (!pa || !pb) return String(a).localeCompare(String(b));
    const ca = order[pa.code] ?? 999;
    const cb = order[pb.code] ?? 999;
    return ca - cb || pa.num - pb.num;
  });
}

/** إذا زاد عدد صور المكتبة عن هذا الرقم تُجمع الأرقام في سطر واحد لكل قسم */
export const COMPACT_THRESHOLD = 12;

/** نص رسالة واتساب */
export function buildMessage(state, settings) {
  const board = settings.boards.find((b) => b.id === state.board);
  const sizeName = Object.fromEntries(settings.sizes.map((s) => [s.id, s.name]));
  const ids = sortCodes(Object.keys(state.items || {}), settings);
  const lines = ['طلب جديد من موقع معلّقات', ''];

  lines.push(`نوع اللوحة: ${board ? board.name : 'لم يُحدد'}`);

  if (ids.length) {
    lines.push(`الصور المختارة (${ids.length}):`);
    if (ids.length <= COMPACT_THRESHOLD) {
      for (const id of ids) lines.push(`- ${id} (${sizeName[state.items[id]] || ''})`);
    } else {
      const groups = new Map();
      for (const id of ids) {
        const p = parseCode(id);
        const key = p ? p.code : '?';
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(`${p ? String(p.num).padStart(2, '0') : id} ${sizeName[state.items[id]] || ''}`);
      }
      for (const [code, list] of groups) {
        const cat = settings.categories.find((c) => c.code === code);
        lines.push(`- ${cat ? cat.name : code} (${code}): ${list.join('، ')}`);
      }
    }
  } else {
    lines.push('الصور المختارة: لا يوجد');
  }

  const ownParts = settings.sizes
    .filter((s) => Number(state.own?.[s.id]) > 0)
    .map((s) => `${state.own[s.id]} ${s.name}`);
  if (ownParts.length) lines.push(`الصور الخاصة: ${ownParts.join('، ')} (سأرسلها هنا)`);

  const fill = computeFill(state, settings);
  if (fill != null) lines.push(`امتلاء اللوحة: ${Math.round(fill)}%`);
  if (board) lines.push(`السعر: ${formatNumber(board.price)} ${settings.currency} (بدون التوصيل)`);

  const name = String(state.name || '').trim();
  const notes = String(state.notes || '').trim();
  if (name) lines.push(`الاسم: ${name}`);
  if (notes) lines.push(`ملاحظات: ${notes}`);

  return lines.join('\n');
}

/** رابط واتساب جاهز */
export function buildWhatsAppUrl(number, text) {
  const digits = String(number).replace(/\D/g, '');
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

/**
 * تنظيف حالة محفوظة قديمة: حذف الصور التي لم تعد موجودة، والأحجام أو اللوحات غير المعروفة.
 * @param {any} raw
 * @param {Settings} settings
 * @param {Set<string>} knownIds
 */
export function sanitizeState(raw, settings, knownIds) {
  const s = emptyState();
  if (!raw || typeof raw !== 'object') return s;
  const sizeIds = new Set(settings.sizes.map((x) => x.id));
  if (settings.boards.some((b) => b.id === raw.board)) s.board = raw.board;
  if (raw.items && typeof raw.items === 'object') {
    for (const [id, size] of Object.entries(raw.items)) {
      if (knownIds.has(id) && sizeIds.has(size)) s.items[id] = size;
    }
  }
  if (raw.own && typeof raw.own === 'object') {
    for (const [size, n] of Object.entries(raw.own)) {
      const v = Math.max(0, Math.min(99, Math.floor(Number(n) || 0)));
      if (sizeIds.has(size) && v > 0) s.own[size] = v;
    }
  }
  if (typeof raw.name === 'string') s.name = raw.name.slice(0, 80);
  if (typeof raw.notes === 'string') s.notes = raw.notes.slice(0, 500);
  return s;
}
