// روابط الطلب الجماعي (بدون أي خادم — كل المعلومات داخل الرابط نفسه):
// 1. رابط الدعوة:  ?join=نورة&from=سارة&board=frame-a4
// 2. رابط الإرجاع: ?design-for=نورة&design=frame-a4|ST-07:large,TR-02:small|small:2
// كل ما يُقرأ من الرابط يُعامل كبيانات غير موثوقة ويُنظَّف قبل استخدامه.
import { sanitizeDesign } from './design.js';
import { cleanText } from './format.js';
import { MAX_NAME_LENGTH } from './order.js';

const PARAM = {
  inviteName: 'join',
  inviteFrom: 'from',
  inviteBoard: 'board',
  returnName: 'design-for',
  returnDesign: 'design',
};
const MAX_DESIGN_LENGTH = 4000;

/** تصميم ← نص قصير مقروء: "frame-a4|ST-07:large,TR-02:small|small:2" */
export function encodeDesign(design) {
  const items = Object.entries(design.items).map(([code, sizeId]) => `${code}:${sizeId}`).join(',');
  const own = Object.entries(design.ownPhotos).map(([sizeId, count]) => `${sizeId}:${count}`).join(',');
  return [design.boardId ?? '', items, own].join('|');
}

function parsePairs(text) {
  const pairs = {};
  for (const part of text ? text.split(',') : []) {
    const [key, value] = part.split(':');
    if (key && value) pairs[key] = value;
  }
  return pairs;
}

/** النص ← تصميم نظيف، أو null إذا كان الرابط تالفاً */
export function decodeDesign(text, settings, knownImageCodes) {
  if (typeof text !== 'string' || !text || text.length > MAX_DESIGN_LENGTH) return null;
  const [boardId = '', items = '', own = ''] = text.split('|');
  return sanitizeDesign(
    { boardId: boardId || null, items: parsePairs(items), ownPhotos: parsePairs(own) },
    settings,
    knownImageCodes,
  );
}

function withParams(pageUrl, params) {
  const url = new URL(pageUrl);
  url.search = '';
  url.hash = '';
  for (const [key, value] of Object.entries(params)) if (value) url.searchParams.set(key, value);
  return url.href;
}

export function buildInviteUrl(pageUrl, { memberName, fromName, boardId }) {
  return withParams(pageUrl, {
    [PARAM.inviteName]: memberName,
    [PARAM.inviteFrom]: fromName,
    [PARAM.inviteBoard]: boardId,
  });
}

/** قراءة الدعوة من عنوان الصفحة ← { memberName, fromName, boardId } أو null */
export function readInvite(searchParams) {
  const memberName = cleanText(searchParams.get(PARAM.inviteName), MAX_NAME_LENGTH);
  if (!memberName) return null;
  return {
    memberName,
    fromName: cleanText(searchParams.get(PARAM.inviteFrom), MAX_NAME_LENGTH),
    boardId: cleanText(searchParams.get(PARAM.inviteBoard), 40) || null,
  };
}

export function buildReturnUrl(pageUrl, { memberName, design }) {
  return withParams(pageUrl, { [PARAM.returnName]: memberName, [PARAM.returnDesign]: encodeDesign(design) });
}

/** قراءة تصميم مُرجَع ← { memberName, design } أو null */
export function readReturnedDesign(searchParams, settings, knownImageCodes) {
  const memberName = cleanText(searchParams.get(PARAM.returnName), MAX_NAME_LENGTH);
  const design = decodeDesign(searchParams.get(PARAM.returnDesign), settings, knownImageCodes);
  return memberName && design ? { memberName, design } : null;
}

/** عنوان الصفحة بدون بيانات الدعوة أو الإرجاع */
export function stripShareParams(pageUrl) {
  const url = new URL(pageUrl);
  for (const key of Object.values(PARAM)) url.searchParams.delete(key);
  return url.href;
}
