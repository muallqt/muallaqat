// أدوات مشتركة للاختبارات
import fs from 'node:fs';

export const settings = JSON.parse(fs.readFileSync(new URL('../src/config/settings.json', import.meta.url), 'utf8'));

/** تصميم مختصر للاختبار */
export function design(boardId, items = {}, ownPhotos = {}) {
  return { boardId, items, ownPhotos };
}

export const knownCodes = new Set(['ST-01', 'ST-02', 'ST-03', 'ST-07', 'TR-02', 'TR-12', 'RX-01']);
