// اختيار نوع اللوحة (من بطاقات اللوحات أو من نافذة الحجم)
import settings from '../config/settings.json';
import { findBoard, fillPercent, isOverLimit } from '../lib/fill.js';
import { activeMember, updateActiveDesign } from '../lib/order.js';
import { queryAll } from './dom';
import type { OrderStore } from './store';
import { showToast } from './toast';

/** تغيير اللوحة مسموح دائماً؛ إذا صارت الصور أكبر من مساحتها نُنبّه العميل فقط */
export function chooseBoard(store: OrderStore, boardId: string) {
  store.update((order) => updateActiveDesign(order, (design) => ({ ...design, boardId })));
  const percent = fillPercent(activeMember(store.get()).design, settings);
  if (isOverLimit(percent, settings)) {
    showToast('الصور المختارة أكبر من مساحة هذه اللوحة، صغّر بعضها أو أزل واحدة', { warning: true });
  } else {
    showToast(`تم اختيار ${findBoard(boardId, settings)?.name}`);
  }
}

export function setupBoardPicker(store: OrderStore) {
  const radios = queryAll<HTMLInputElement>('input[name="board"]');
  for (const radio of radios) {
    radio.addEventListener('change', () => {
      if (radio.checked) chooseBoard(store, radio.value);
    });
  }
  store.subscribe((order) => {
    const { boardId } = activeMember(order).design;
    for (const radio of radios) radio.checked = radio.value === boardId;
  });
}
