// أزرار عامة في الصفحة: فتح الملخص، «ابدأ من جديد»، وإغلاق النوافذ
import { countPieces } from '../lib/design.js';
import { emptyOrder } from '../lib/order.js';
import { queryAll } from './dom';
import type { OrderStore } from './store';
import { showToast } from './toast';

type OrderDialogControls = { open(): void; close(): void };

export function setupPageActions(store: OrderStore, orderDialog: OrderDialogControls) {
  for (const button of queryAll('[data-action="open-order"]')) {
    button.addEventListener('click', () => orderDialog.open());
  }

  for (const button of queryAll('[data-action="reset"]')) {
    button.addEventListener('click', () => {
      const order = store.get();
      const hasChoices = order.mode === 'group' || order.members.some((m) => m.design.boardId || countPieces(m.design) > 0);
      if (!hasChoices || !window.confirm('هل تريد مسح كل اختياراتك والبدء من جديد؟')) return;
      store.update(() => emptyOrder());
      orderDialog.close();
      showToast('بدأنا من جديد');
    });
  }

  for (const dialog of queryAll<HTMLDialogElement>('dialog')) {
    // الضغط خارج محتوى النافذة يغلقها
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) dialog.close();
    });
    for (const closeButton of queryAll('[data-close-dialog]', dialog)) {
      closeButton.addEventListener('click', () => dialog.close());
    }
  }
}
