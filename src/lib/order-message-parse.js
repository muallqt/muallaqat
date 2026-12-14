// قراءة رسالة الطلب (المنسوخة من واتساب) وتحويلها للوحات، لصفحة الطباعة.
// تفهم الصيغة التي يكتبها src/lib/message.js:
//   — لوحة نورة —                      ← بداية لوحة في الطلب الجماعي
//   نوع اللوحة: إطار A4
//   - ST-07 (كبير)                      ← صورة بحجمها
//   - دراسة ونجاح (ST): 01 صغير، 03 وسط ← القائمة المختصرة (أكثر من 12 صورة)
//   الصور الخاصة: 2 كبير، 1 صغير (سأرسلها هنا)
//   الاسم: سارة
// النص يُعامل كبيانات غير موثوقة: كل لوحة تمر على sanitizeDesign.
import { sanitizeDesign } from './design.js';
import { cleanText } from './format.js';
import { formatCode } from './image-code.js';

const ARABIC_DIGITS = /[٠-٩]/g;
const BIDI_MARKS = /[‎‏‪-‮⁦-⁩]/g;

function normalizeLine(line) {
  return line
    .replace(BIDI_MARKS, '')
    .replace(ARABIC_DIGITS, (digit) => String(digit.charCodeAt(0) - 0x660))
    .replace(/^\[[^\]]*\]\s*[^:]{1,40}:\s*/, '') // بادئة النسخ من واتساب: "[15/12 1:08 ص] سارة: "
    .trim();
}

/** "2 كبير، 1 صغير" ← { large: 2, small: 1 } */
function parseCounts(text, sizeIdByName) {
  const counts = {};
  for (const part of text.split(/[،,]/)) {
    const match = part.trim().match(/^(\d+)\s+(.+)$/);
    const sizeId = match && sizeIdByName[match[2].trim()];
    if (sizeId) counts[sizeId] = (counts[sizeId] ?? 0) + Number(match[1]);
  }
  return counts;
}

/**
 * @returns {{ title: string, design: import('./types').Design, missing: number }[]}
 *   missing = عدد الصور المذكورة في الرسالة ولم نجدها في المكتبة (رمز خطأ أو صورة حُذفت)
 */
export function parseOrderMessage(text, settings, knownImageCodes) {
  if (typeof text !== 'string' || !text.trim()) return [];
  const sizeIdByName = Object.fromEntries(settings.sizes.map((size) => [size.name, size.id]));
  const boardIdByName = Object.fromEntries(settings.boards.map((board) => [board.name, board.id]));

  const boards = [];
  let current = null;
  let customerName = '';
  const startBoard = (title) => {
    current = { title, expected: 0, design: { boardId: null, items: {}, ownPhotos: {} } };
    boards.push(current);
  };

  for (const rawLine of text.slice(0, 20000).split(/\r?\n/)) {
    const line = normalizeLine(rawLine);
    if (!line) continue;

    const title = line.match(/^—\s*(.+?)\s*—$/);
    if (title) {
      startBoard(cleanText(title[1], 50));
      continue;
    }

    const boardType = line.match(/^نوع اللوحة:\s*(.+)$/);
    if (boardType) {
      // الطلب الفردي ليس فيه عنوان؛ ولوحة ثانية بدون عنوان تبدأ لوحة جديدة
      if (!current || current.design.boardId) startBoard('');
      current.design.boardId = boardIdByName[boardType[1].trim()] ?? null;
      continue;
    }

    const name = line.match(/^الاسم:\s*(.+)$/);
    if (name) {
      customerName = cleanText(name[1], 30);
      continue;
    }

    if (!current) continue;

    const expected = line.match(/^الصور المختارة \((\d+)\):/);
    if (expected) {
      current.expected = Number(expected[1]);
      continue;
    }

    const single = line.match(/^-\s*([A-Za-z]{2,4})-(\d+)\s*\((.+?)\)\s*$/);
    if (single) {
      const sizeId = sizeIdByName[single[3].trim()];
      if (sizeId) current.design.items[formatCode(single[1].toUpperCase(), Number(single[2]))] = sizeId;
      continue;
    }

    const compact = line.match(/^-\s*.*\(([A-Za-z]{2,4})\):\s*(.+)$/);
    if (compact) {
      const categoryCode = compact[1].toUpperCase();
      for (const part of compact[2].split(/[،,]/)) {
        const entry = part.trim().match(/^(\d+)\s+(.+)$/);
        const sizeId = entry && sizeIdByName[entry[2].trim()];
        if (sizeId) current.design.items[formatCode(categoryCode, Number(entry[1]))] = sizeId;
      }
      continue;
    }

    const own = line.match(/^الصور الخاصة:\s*([^(]+)/);
    if (own) {
      current.design.ownPhotos = parseCounts(own[1], sizeIdByName);
    }
  }

  return boards
    .map((board, index) => {
      const design = sanitizeDesign(board.design, settings, knownImageCodes);
      return {
        title: board.title || (boards.length === 1 && customerName) || `لوحة ${index + 1}`,
        design,
        missing: Math.max(0, board.expected - Object.keys(design.items).length),
      };
    })
    .filter((board) => Object.keys(board.design.items).length || Object.keys(board.design.ownPhotos).length);
}
