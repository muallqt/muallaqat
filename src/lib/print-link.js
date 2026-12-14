// رابط صفحة الطباعة الذي يُضاف لآخر رسالة الطلب (للمتجر):
//   /print/?n=لوحتي (سارة)&d=frame-a4|ST-07:large|small:2&n=لوحة نورة&d=...
// كل لوحة = اسم (n) + تصميم (d) بنفس الترتيب. كل ما يُقرأ يُنظَّف كبيانات غير موثوقة.
import { cleanText } from './format.js';
import { activeMember, memberBoardTitle, readyMembers, MAX_MEMBERS, MAX_NAME_LENGTH } from './order.js';
import { decodeDesign, encodeDesign } from './share-link.js';

const TITLE_LENGTH = MAX_NAME_LENGTH + 12;

/** رابط صفحة الطباعة للوحات الطلب الجاهزة */
export function buildPrintUrl(order, settings) {
  const members = order.mode === 'group' ? readyMembers(order, settings) : [activeMember(order)];
  const url = new URL('print/', settings.siteUrl.endsWith('/') ? settings.siteUrl : `${settings.siteUrl}/`);
  for (const member of members) {
    const title = order.mode === 'group' ? memberBoardTitle(member, order.customerName) : cleanText(order.customerName, MAX_NAME_LENGTH) || 'الطلب';
    url.searchParams.append('n', title);
    url.searchParams.append('d', encodeDesign(member.design));
  }
  return url.href;
}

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
