// الصور الخاصة: نافذة يفتحها زر «صوري الخاصة» بجانب المكتبة، لتحديد عدد الصور لكل حجم (تُحسب في مؤشر الامتلاء)
import settings from '../config/settings.json';
import { countOwnPhotos, MAX_OWN_PHOTOS_PER_SIZE } from '../lib/design.js';
import { activeMember, updateActiveDesign } from '../lib/order.js';
import { queryAll, requireElement } from './dom';
import type { OrderStore } from './store';

export function setupOwnPhotos(store: OrderStore) {
  const dialog = requireElement<HTMLDialogElement>('[data-own-dialog]');
  const message = requireElement('[data-own-message]');
  const badges = queryAll('[data-own-badge]');

  for (const button of queryAll('[data-open-own]')) {
    button.addEventListener('click', () => {
      message.textContent = '';
      dialog.showModal();
    });
  }

  function changeCount(sizeId: string, delta: number) {
    message.textContent = '';
    const design = activeMember(store.get()).design;
    if (!design.boardId && delta > 0) {
      message.textContent = 'اختر نوع اللوحة أولاً حتى نحسب المساحة.';
      return;
    }
    const applied = store.update(
      (order) =>
        updateActiveDesign(order, (draft) => {
          const count = Math.max(0, Math.min(MAX_OWN_PHOTOS_PER_SIZE, (draft.ownPhotos[sizeId] ?? 0) + delta));
          if (count === 0) delete draft.ownPhotos[sizeId];
          else draft.ownPhotos[sizeId] = count;
          return draft;
        }),
      { respectLimit: true },
    );
    if (!applied && delta > 0) {
      message.textContent = 'لا توجد مساحة كافية لصورة بهذا الحجم. جرّب حجماً أصغر أو صغّر بعض الصور.';
    }
  }

  for (const button of queryAll<HTMLButtonElement>('[data-own-change]')) {
    button.addEventListener('click', () => changeCount(button.dataset.size!, Number(button.dataset.ownChange)));
  }

  store.subscribe((order) => {
    const member = activeMember(order);
    const total = countOwnPhotos(member.design);
    for (const badge of badges) {
      badge.textContent = String(total);
      badge.hidden = total === 0;
    }
    for (const size of settings.sizes) {
      requireElement(`[data-own-count="${size.id}"]`).textContent = String(member.design.ownPhotos[size.id] ?? 0);
    }
  });
}
