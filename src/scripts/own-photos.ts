// الصور الخاصة: تحديد عدد الصور لكل حجم (تُحسب في مؤشر الامتلاء)
import settings from '../config/settings.json';
import { countOwnPhotos, MAX_OWN_PHOTOS_PER_SIZE } from '../lib/design.js';
import { activeMember, updateActiveDesign } from '../lib/order.js';
import { queryAll, requireElement } from './dom';
import type { OrderStore } from './store';

export function setupOwnPhotos(store: OrderStore) {
  const toggle = requireElement<HTMLInputElement>('[data-own-toggle]');
  const sizesPanel = requireElement('[data-own-sizes]');
  const message = requireElement('[data-own-message]');
  // يبقى القسم مفتوحاً إذا فتحه العميل حتى قبل أن يضيف صوراً (لكل لوحة على حدة)
  let openedForMemberId: string | null = null;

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

  toggle.addEventListener('change', () => {
    message.textContent = '';
    const member = activeMember(store.get());
    openedForMemberId = toggle.checked ? member.id : null;
    if (!toggle.checked && countOwnPhotos(member.design) > 0) {
      store.update((order) => updateActiveDesign(order, (design) => ({ ...design, ownPhotos: {} })));
    } else {
      store.refresh();
    }
  });

  for (const button of queryAll<HTMLButtonElement>('[data-own-change]')) {
    button.addEventListener('click', () => changeCount(button.dataset.size!, Number(button.dataset.ownChange)));
  }

  store.subscribe((order) => {
    const member = activeMember(order);
    const isOpen = countOwnPhotos(member.design) > 0 || openedForMemberId === member.id;
    toggle.checked = isOpen;
    sizesPanel.hidden = !isOpen;
    for (const size of settings.sizes) {
      requireElement(`[data-own-count="${size.id}"]`).textContent = String(member.design.ownPhotos[size.id] ?? 0);
    }
  });
}
