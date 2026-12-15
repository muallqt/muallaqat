// نافذة ملخص الطلب ورابط الإرسال عبر واتساب.
// ثلاث حالات: طلب فردي، طلب جماعي، أو صديق يرجّع تصميمه للمنظّم.
import settings from '../config/settings.json';
import { countLibraryPhotos, countOwnPhotos, countPieces } from '../lib/design.js';
import { findBoard, fillPercent, isDesignReady, isOverLimit } from '../lib/fill.js';
import { formatPercent, formatPrice } from '../lib/format.js';
import { sortCodes } from '../lib/image-code.js';
import { buildOrderMessage, buildReturnMessage, instagramChatUrl, whatsappShareUrl, whatsappUrl } from '../lib/message.js';
import {
  activeMember,
  cleanPhone,
  findMissingContact,
  MAX_ADDRESS_LENGTH,
  MAX_NAME_LENGTH,
  MAX_NOTES_LENGTH,
  memberBoardTitle,
  readyMembers,
  updateActiveDesign,
} from '../lib/order.js';
import { orderTotals } from '../lib/pricing.js';
import { buildReturnUrl, stripShareParams } from '../lib/share-link.js';
import type { Invite, Member, Order } from '../lib/types';
import { cloneTemplate, queryAll, requireElement, setBoundText } from './dom';
import { activeBoardTitle } from './order-panel';
import type { OrderStore } from './store';
import { showToast } from './toast';

/** سبب منع الإرسال، أو نص فارغ إذا كان الطلب جاهزاً */
/** سبب يخص اللوحة نفسها، أو نص فارغ */
function findDesignProblem(order: Order, invite: Invite | null): string {
  const { design } = activeMember(order);
  if (order.mode === 'group' && !invite) {
    return readyMembers(order, settings).length ? '' : 'لا توجد لوحة جاهزة بعد: كل لوحة تحتاج نوعاً وصورة واحدة على الأقل.';
  }
  if (!design.boardId) return 'اختر نوع اللوحة أولاً.';
  if (countPieces(design) === 0) return 'اختر صورة واحدة على الأقل من المكتبة أو أضف صورك الخاصة.';
  if (isOverLimit(fillPercent(design, settings), settings)) return 'الصور أكبر من مساحة اللوحة، صغّر بعضها أو أزل واحدة قبل الإرسال.';
  return '';
}

/** سبب منع الإرسال، أو نص فارغ إذا كان الطلب جاهزاً. الاسم والرقم والعنوان مطلوبة إلا لصديق يرجّع تصميمه */
function findOrderProblem(order: Order, invite: Invite | null): string {
  return findDesignProblem(order, invite) || (invite ? '' : (findMissingContact(order)?.message ?? ''));
}

function sendUrl(order: Order, invite: Invite | null) {
  if (invite) {
    const link = buildReturnUrl(stripShareParams(location.href), { memberName: invite.memberName, design: activeMember(order).design });
    return whatsappShareUrl(buildReturnMessage(invite.memberName, link));
  }
  return whatsappUrl(settings.whatsappNumber, buildOrderMessage(order, settings));
}

function describeGroupBoard(member: Member) {
  const board = findBoard(member.design.boardId, settings);
  if (!isDesignReady(member.design, settings)) return 'لم تكتمل — لن تُرسل';
  return `${board?.name} · ${countPieces(member.design)} صور · ${formatPercent(fillPercent(member.design, settings) ?? 0)}`;
}

function deliveryNote(order: Order) {
  const min = settings.freeDeliveryMinBoards;
  if (orderTotals(order, settings).freeDelivery) return `التوصيل مجاني 🎉 لأن طلبك ${min} لوحات أو أكثر.`;
  return `التوصيل داخل صنعاء، ورسومه تُحدد في واتساب حسب الحي. التوصيل مجاني عند طلب ${min} لوحات أو أكثر.`;
}

/** نسخ نص للحافظة (يجب أن يحدث مباشرة عند الضغط حتى يعمل على الجوال) */
function copyText(text: string) {
  navigator.clipboard?.writeText(text).catch(() => {});
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.cssText = 'position:fixed;top:0;left:0;opacity:0;';
  document.body.append(area);
  area.select();
  area.setSelectionRange(0, text.length);
  let copied = false;
  try {
    copied = document.execCommand('copy');
  } catch {
    copied = false;
  }
  area.remove();
  return copied || Boolean(navigator.clipboard);
}

export function setupOrderDialog(store: OrderStore, invite: Invite | null) {
  const dialog = requireElement<HTMLDialogElement>('[data-order-dialog]');
  const itemsList = requireElement('[data-order-items]', dialog);
  const ownSummary = requireElement('[data-own-summary]', dialog);
  const groupBoards = requireElement('[data-group-boards]', dialog);
  const nameInput = requireElement<HTMLInputElement>('#customer-name', dialog);
  const phoneInput = requireElement<HTMLInputElement>('#customer-phone', dialog);
  const addressInput = requireElement<HTMLInputElement>('#customer-address', dialog);
  const notesInput = requireElement<HTMLTextAreaElement>('#order-notes', dialog);
  const errorMessage = requireElement('[data-order-error]', dialog);
  const contactInputs = { name: nameInput, phone: phoneInput, address: addressInput };
  const sendLink = requireElement<HTMLAnchorElement>('[data-send-link]', dialog);
  const instagramButton = requireElement<HTMLButtonElement>('[data-send-instagram]', dialog);
  const instagramUrl = instagramChatUrl(settings.instagramUsername);

  for (const element of queryAll('[data-invite-hidden]', dialog)) element.hidden = Boolean(invite);
  instagramButton.hidden = Boolean(invite) || !instagramUrl;
  setBoundText('send-label', invite ? 'رجّع تصميمي عبر واتساب' : 'أرسل الطلب عبر واتساب', dialog);
  setBoundText(
    'send-hint',
    invite
      ? `سيفتح واتساب، اختر محادثة ${invite.fromName || 'منظّم الطلب'} وأرسل الرسالة.`
      : instagramUrl
        ? 'واتساب: يفتح برسالة جاهزة، فقط اضغط «إرسال». انستغرام: ننسخ طلبك، الصقه في المحادثة واضغط «إرسال».'
        : 'سيفتح واتساب برسالة جاهزة فيها كل التفاصيل، فقط اضغط «إرسال».',
    dialog,
  );

  function renderItem(code: string, sizeId: string) {
    const item = cloneTemplate<HTMLLIElement>('order-item-template');
    requireElement('[data-item-code]', item).textContent = code;

    const select = requireElement<HTMLSelectElement>('[data-item-size]', item);
    select.setAttribute('aria-label', `حجم الصورة ${code}`);
    for (const size of settings.sizes) select.add(new Option(`${size.name} (${size.paper})`, size.id, false, size.id === sizeId));
    select.addEventListener('change', () => {
      const applied = store.update(
        (order) => updateActiveDesign(order, (design) => ({ ...design, items: { ...design.items, [code]: select.value } })),
        { respectLimit: true },
      );
      if (!applied) {
        select.value = sizeId;
        showToast('المساحة لا تكفي لهذا الحجم، جرّب تصغير صورة أخرى أولاً', { warning: true });
      }
    });

    const removeButton = requireElement<HTMLButtonElement>('[data-item-remove]', item);
    removeButton.setAttribute('aria-label', `إزالة ${code}`);
    removeButton.addEventListener('click', () => {
      store.update((order) =>
        updateActiveDesign(order, (design) => {
          delete design.items[code];
          return design;
        }),
      );
      showToast(`تمت إزالة ${code}`);
    });
    return item;
  }

  function renderGroup(order: Order) {
    const boards = order.members.map((member) => {
      const item = cloneTemplate<HTMLLIElement>('group-board-template');
      item.dataset.ready = String(isDesignReady(member.design, settings));
      requireElement('[data-board-name]', item).textContent = memberBoardTitle(member, order.customerName);
      requireElement('[data-board-details]', item).textContent = describeGroupBoard(member);
      return item;
    });
    groupBoards.replaceChildren(...boards);

    const totals = orderTotals(order, settings);
    setBoundText('group-delivery', totals.freeDelivery ? 'مجاني' : 'حسب الحي', dialog);
  }

  function render(order: Order) {
    const { design } = activeMember(order);
    setBoundText(
      'dialog-title',
      invite ? 'ملخص تصميمك' : order.mode === 'group' ? 'ملخص الطلب الجماعي' : 'ملخص طلبك',
      dialog,
    );
    setBoundText('active-heading', activeBoardTitle(order, invite), dialog);
    setBoundText('library-count', String(countLibraryPhotos(design)), dialog);
    if (order.mode === 'group' && !invite) renderGroup(order);
    setBoundText('delivery-note', deliveryNote(order), dialog);

    const codes = sortCodes(Object.keys(design.items), settings.categories);
    if (codes.length) {
      itemsList.replaceChildren(...codes.map((code) => renderItem(code, design.items[code])));
    } else {
      const empty = document.createElement('li');
      empty.className = 'order-items__empty';
      empty.textContent = 'لم تختر صوراً من المكتبة بعد.';
      itemsList.replaceChildren(empty);
    }

    const ownParts = settings.sizes.filter((size) => design.ownPhotos[size.id] > 0).map((size) => `${design.ownPhotos[size.id]} ${size.name}`);
    ownSummary.hidden = countOwnPhotos(design) === 0;
    ownSummary.textContent = `الصور الخاصة: ${ownParts.join('، ')} — ترسلها في واتساب.`;

    const problem = findOrderProblem(order, invite);
    errorMessage.textContent = problem;
    sendLink.setAttribute('aria-disabled', String(Boolean(problem)));
    sendLink.href = problem ? '#' : sendUrl(order, invite);
  }

  /** يمنع الإرسال إذا كان الطلب ناقصاً، ويضع المؤشر في أول خانة ناقصة */
  function blockIfNotReady() {
    const problem = findOrderProblem(store.get(), invite);
    if (!problem) return false;
    errorMessage.textContent = problem;
    const missing = invite || findDesignProblem(store.get(), invite) ? null : findMissingContact(store.get());
    if (missing) contactInputs[missing.field].focus();
    return true;
  }

  sendLink.addEventListener('click', (event) => {
    if (blockIfNotReady()) event.preventDefault();
  });

  // انستغرام لا يقبل رسالة جاهزة في الرابط: ننسخ الطلب ثم نفتح المحادثة ليلصقه العميل
  instagramButton.addEventListener('click', () => {
    if (blockIfNotReady()) return;
    const message = buildOrderMessage(store.get(), settings);
    const copied = copyText(message);
    window.open(instagramUrl, '_blank', 'noopener');
    showToast(copied ? 'نسخنا طلبك ✓ الصقه في محادثة انستغرام واضغط «إرسال»' : 'افتح المحادثة والصق طلبك فيها', { duration: 7000 });
  });

  phoneInput.addEventListener('input', () => {
    store.update((order) => ({ ...order, customerPhone: cleanPhone(phoneInput.value) }));
  });
  addressInput.addEventListener('input', () => {
    store.update((order) => ({ ...order, customerAddress: addressInput.value.slice(0, MAX_ADDRESS_LENGTH) }));
  });
  nameInput.addEventListener('input', () => {
    store.update((order) => ({ ...order, customerName: nameInput.value.slice(0, MAX_NAME_LENGTH) }));
  });
  notesInput.addEventListener('input', () => {
    store.update((order) => ({ ...order, notes: notesInput.value.slice(0, MAX_NOTES_LENGTH) }));
  });
  requireElement('[data-order-form]', dialog).addEventListener('submit', (event) => event.preventDefault());

  store.subscribe((order) => {
    if (dialog.open) render(order);
  });

  return {
    open() {
      const order = store.get();
      nameInput.value = order.customerName;
      phoneInput.value = order.customerPhone;
      addressInput.value = order.customerAddress;
      notesInput.value = order.notes;
      render(order);
      dialog.showModal();
    },
    close() {
      if (dialog.open) dialog.close();
    },
  };
}
