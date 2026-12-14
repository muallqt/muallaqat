// روابط الطباعة القديمة (كانت تُضاف لآخر رسالة الطلب قبل أن تصبح الطباعة بلصق الرسالة):
//   /print/?n=لوحتي (سارة)&d=frame-a4|ST-07:large|small:2&n=لوحة نورة&d=...
// كل لوحة = اسم (n) + تصميم (d) بنفس الترتيب. كل ما يُقرأ يُنظَّف كبيانات غير موثوقة.
import { cleanText } from './format.js';
import { MAX_MEMBERS, MAX_NAME_LENGTH } from './order.js';
import { decodeDesign } from './share-link.js';

const TITLE_LENGTH = MAX_NAME_LENGTH + 12;

/** قراءة لوحات الطباعة من الرابط ← [{ title, design }] (اللوحات التالفة تُتجاهل) */
export function readPrintBoards(searchParams, settings, knownImageCodes) {
  const titles = searchParams.getAll('n');
  const designs = searchParams.getAll('d');
  const boards = [];
  for (let i = 0; i < Math.min(designs.length, MAX_MEMBERS); i++) {
    const design = decodeDesign(designs[i], settings, knownImageCodes);
    if (!design) continue;
    boards.push({ title: cleanText(titles[i], TITLE_LENGTH) || `لوحة ${i + 1}`, design });
  }
  return boards;
}
