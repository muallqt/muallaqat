// نافذة اختيار حجم الصورة: إضافة صورة، تغيير حجمها، أو إزالتها.
// كل زر حجم يعرض كم سيضيف للوحة، والأحجام التي تتجاوز الحد تظهر باهتة.
import settings from '../config/settings.json';
import { canApplyChange, fillPercent, isOverLimit } from '../lib/fill.js';
import { activeMember, updateActiveDesign } from '../lib/order.js';
import { chooseBoard } from './board-picker';
import { queryAll, requireElement } from './dom';
import type { OrderStore } from './store';
import { showToast } from './toast';

const sizeNames: Record<string, string> = Object.fromEntries(settings.sizes.map((size) => [size.id, size.name]));

export function setupSizeDialog(store: OrderStore) {
  const dialog = requireElement<HTMLDialogElement>('[data-size-dialog]');
  const codeLabel = requireElement('[data-size-dialog-code]', dialog);
  const preview = requireElement<HTMLImageElement>('[data-size-dialog-image]', dialog);
  const boardChooser = requireElement('[data-size-dialog-boards]', dialog);
  const sizeGroup = requireElement('[data-size-dialog-sizes]', dialog);
  const message = requireElement('[data-size-dialog-message]', dialog);
  const removeButton = requireElement<HTMLButtonElement>('[data-size-dialog-remove]', dialog);
  const sizeButtons = queryAll<HTMLButtonElement>('[data-pick-size]', dialog);
  let currentCode: string | null = null;

  function render() {
    if (!currentCode) return;
    const design = activeMember(store.get()).design;
    const hasBoard = design.boardId !== null;
    const selectedSize = design.items[currentCode];
    boardChooser.hidden = hasBoard;
    sizeGroup.hidden = !hasBoard;
    removeButton.hidden = !selectedSize;
    if (!hasBoard) return;

    const currentPercent = fillPercent(design, settings) ?? 0;
    for (const button of sizeButtons) {
      const sizeId = button.dataset.pickSize!;
      const isSelected = selectedSize === sizeId;
      const next = { ...design, items: { ...design.items, [currentCode]: sizeId } };
      const fits = isSelected || canApplyChange(design, next, settings);
      const change = Math.round(((fillPercent(next, settings) ?? 0) - currentPercent) * 100) / 100;
      button.setAttribute('aria-pressed', String(isSelected));
      button.setAttribute('aria-disabled', String(!fits));
      button.querySelector('[data-size-percent]')!.textContent = isSelected ? '✓' : `${change >= 0 ? '+' : '−'}${Math.abs(change)}%`;
    }
    message.textContent = isOverLimit(currentPercent, settings) ? 'لوحتك متجاوزة للمساحة، اختر حجماً أصغر أو أزل بعض الصور.' : '';
  }

  function open(code: string, card: HTMLElement) {
    currentCode = code;
    codeLabel.textContent = code;
    const cardImage = card.querySelector('img');
    preview.classList.remove('is-loaded');
    preview.onload = preview.onerror = () => preview.classList.add('is-loaded');
    preview.src = cardImage?.currentSrc || cardImage?.src || '';
    message.textContent = '';
    render();
    dialog.showModal();
  }

  function pickSize(sizeId: string) {
    if (!currentCode) return;
    const code = currentCode;
    const previousSize = activeMember(store.get()).design.items[code];
    if (previousSize === sizeId) {
      dialog.close();
      return;
    }
    const applied = store.update(
      (order) => updateActiveDesign(order, (design) => ({ ...design, items: { ...design.items, [code]: sizeId } })),
      { respectLimit: true },
    );
    if (!applied) {
      message.textContent = 'لوحتك امتلأت! جرّب حجماً أصغر، أو صغّر بعض الصور المختارة لتفسح مكاناً.';
      return;
    }
    showToast(previousSize ? `تم تغيير ${code} إلى ${sizeNames[sizeId]}` : `تمت إضافة ${code} (${sizeNames[sizeId]})`);
    dialog.close();
  }

  function remove() {
    if (!currentCode) return;
    const code = currentCode;
    store.update((order) =>
      updateActiveDesign(order, (design) => {
        delete design.items[code];
        return design;
      }),
    );
    showToast(`تمت إزالة ${code}`);
    dialog.close();
  }

  for (const card of queryAll<HTMLButtonElement>('[data-image-code]')) {
    card.addEventListener('click', () => open(card.dataset.imageCode!, card));
  }
  for (const button of sizeButtons) button.addEventListener('click', () => pickSize(button.dataset.pickSize!));
  for (const button of queryAll<HTMLButtonElement>('[data-pick-board]', dialog)) {
    button.addEventListener('click', () => {
      chooseBoard(store, button.dataset.pickBoard!);
      sizeButtons[0]?.focus();
    });
  }
  removeButton.addEventListener('click', remove);

  dialog.addEventListener('close', () => {
    if (dialog.open) return; // أُعيد فتحها لصورة أخرى قبل وصول الحدث
    const card = document.querySelector<HTMLElement>(`[data-image-code="${currentCode}"]`);
    currentCode = null;
    card?.focus({ preventScroll: true });
  });

  store.subscribe(() => {
    if (dialog.open) render();
  });
}
