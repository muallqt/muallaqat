// إظهار حالة الاختيار على بطاقات الصور (✓ والحجم) وعدد المختار في كل تبويب
import settings from '../config/settings.json';
import { parseCode } from '../lib/image-code.js';
import { activeMember } from '../lib/order.js';
import { queryAll } from './dom';
import type { OrderStore } from './store';

const sizeNames: Record<string, string> = Object.fromEntries(settings.sizes.map((size) => [size.id, size.name]));

export function setupPhotoCards(store: OrderStore) {
  const cards = queryAll<HTMLButtonElement>('[data-image-code]');
  const counters = queryAll('[data-category-count]');

  store.subscribe((order) => {
    const { items } = activeMember(order).design;

    for (const card of cards) {
      const code = card.dataset.imageCode!;
      const sizeId = items[code];
      card.setAttribute('aria-pressed', String(Boolean(sizeId)));
      card.querySelector('[data-chosen-size]')!.textContent = sizeId ? sizeNames[sizeId] : '';
      card.setAttribute(
        'aria-label',
        sizeId ? `صورة ${code}، مختارة بحجم ${sizeNames[sizeId]}. اضغط للتعديل أو الإزالة` : `صورة ${code}، اضغط لاختيار الحجم`,
      );
    }

    const countByCategory: Record<string, number> = {};
    for (const code of Object.keys(items)) {
      const category = parseCode(code)?.categoryCode ?? '';
      countByCategory[category] = (countByCategory[category] ?? 0) + 1;
    }
    for (const counter of counters) {
      const count = countByCategory[counter.dataset.categoryCount!] ?? 0;
      counter.textContent = String(count);
      counter.hidden = count === 0;
    }
  });
}
