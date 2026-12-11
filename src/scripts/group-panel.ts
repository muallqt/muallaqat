// الطلب الجماعي: اختيار نوع الطلب، قائمة الأشخاص، روابط الدعوة، و«كرّر هذه اللوحة للكل»
import settings from '../config/settings.json';
import { countPieces } from '../lib/design.js';
import { isDesignReady } from '../lib/fill.js';
import { whatsappShareUrl, buildInviteMessage } from '../lib/message.js';
import {
  activeMember,
  addMember,
  copyActiveDesignToAll,
  findMemberByName,
  memberBoardTitle,
  MAX_MEMBERS,
  removeMember,
  setActive,
  setMode,
} from '../lib/order.js';
import { buildInviteUrl, stripShareParams } from '../lib/share-link.js';
import { cleanText } from '../lib/format.js';
import type { Member, Order } from '../lib/types';
import { cloneTemplate, queryAll, requireElement } from './dom';
import type { OrderStore } from './store';
import { showToast } from './toast';

function memberStatus(member: Member) {
  if (isDesignReady(member.design, settings)) return { text: 'جاهزة ✓', ready: true };
  if (member.design.boardId || countPieces(member.design) > 0) return { text: 'قيد التصميم', ready: false };
  return { text: 'لم تبدأ', ready: false };
}

function inviteLink(order: Order, member: Member) {
  const link = buildInviteUrl(stripShareParams(location.href), {
    memberName: member.name,
    fromName: cleanText(order.customerName, 30),
    boardId: member.design.boardId,
  });
  return whatsappShareUrl(buildInviteMessage(member.name, link));
}

export function setupGroupPanel(store: OrderStore) {
  const modeRadios = queryAll<HTMLInputElement>('input[name="order-mode"]');
  const panel = requireElement('[data-group-panel]');
  const list = requireElement('[data-group-list]');
  const addForm = requireElement<HTMLFormElement>('[data-group-add]');
  const nameInput = requireElement<HTMLInputElement>('#member-name', addForm);
  const organizerInput = requireElement<HTMLInputElement>('[data-organizer-name]');
  const message = requireElement('[data-group-message]');
  const editingChip = requireElement('[data-editing-chip]');
  const editingName = requireElement('[data-editing-name]');

  for (const radio of modeRadios) {
    radio.addEventListener('change', () => {
      if (radio.checked) store.update((order) => setMode(order, radio.value));
    });
  }

  for (const link of queryAll('[data-start-group]')) {
    link.addEventListener('click', () => store.update((order) => setMode(order, 'group')));
  }

  organizerInput.addEventListener('input', () => {
    store.update((order) => ({ ...order, customerName: organizerInput.value.slice(0, 30) }));
  });

  addForm.addEventListener('submit', (event) => {
    event.preventDefault();
    message.textContent = '';
    const order = store.get();
    const name = cleanText(nameInput.value, 30);
    if (!name) message.textContent = 'اكتب اسم الشخص أولاً.';
    else if (findMemberByName(order, name)) message.textContent = `يوجد شخص بالاسم «${name}» في الطلب.`;
    else if (order.members.length >= MAX_MEMBERS) message.textContent = `الحد الأقصى ${MAX_MEMBERS} لوحة في الطلب الواحد.`;
    if (message.textContent) return;
    store.update((current) => addMember(current, name));
    nameInput.value = '';
    showToast(`أُضيفت لوحة ${name}`);
  });

  requireElement('[data-group-copy]').addEventListener('click', () => {
    const source = activeMember(store.get());
    if (store.get().members.length < 2) {
      message.textContent = 'أضف شخصاً واحداً على الأقل أولاً.';
      return;
    }
    if (!window.confirm(`نسخ تصميم «${source.name}» لكل اللوحات؟ سيُستبدل ما اختاره الآخرون.`)) return;
    store.update(copyActiveDesignToAll);
    showToast('تم نسخ التصميم لكل اللوحات');
  });

  function renderMember(order: Order, member: Member, index: number) {
    const item = cloneTemplate<HTMLLIElement>('group-member-template');
    const selectButton = requireElement<HTMLButtonElement>('[data-member-select]', item);
    const status = memberStatus(member);
    requireElement('[data-member-name]', item).textContent = member.name;
    const statusLabel = requireElement('[data-member-status]', item);
    statusLabel.textContent = status.text;
    statusLabel.dataset.ready = String(status.ready);
    selectButton.setAttribute('aria-pressed', String(member.id === order.activeId));
    selectButton.setAttribute('aria-label', `صمّم ${memberBoardTitle(member, order.customerName)} (${status.text})`);
    selectButton.addEventListener('click', () => {
      store.update((current) => setActive(current, member.id));
      document.getElementById('boards')?.scrollIntoView({ behavior: 'smooth' });
    });

    const invite = requireElement<HTMLAnchorElement>('[data-member-invite]', item);
    // اللوحة الأولى لصاحب الطلب نفسه، فلا تحتاج دعوة
    invite.hidden = index === 0;
    invite.href = inviteLink(order, member);
    invite.setAttribute('aria-label', `أرسل رابط التصميم إلى ${member.name} عبر واتساب`);

    const removeButton = requireElement<HTMLButtonElement>('[data-member-remove]', item);
    removeButton.hidden = order.members.length <= 1;
    removeButton.setAttribute('aria-label', `حذف ${memberBoardTitle(member, order.customerName)}`);
    removeButton.addEventListener('click', () => {
      if (countPieces(member.design) > 0 && !window.confirm(`حذف ${memberBoardTitle(member, order.customerName)} وكل صورها؟`)) return;
      store.update((current) => removeMember(current, member.id));
    });
    return item;
  }

  store.subscribe((order) => {
    const isGroup = order.mode === 'group';
    for (const radio of modeRadios) radio.checked = radio.value === order.mode;
    panel.hidden = !isGroup;
    editingChip.hidden = !isGroup;
    editingName.textContent = memberBoardTitle(activeMember(order), order.customerName);
    if (document.activeElement !== organizerInput) organizerInput.value = order.customerName;
    if (!isGroup) return;
    list.replaceChildren(...order.members.map((member, index) => renderMember(order, member, index)));
  });
}
