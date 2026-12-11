// روابط الطلب الجماعي عند فتح الصفحة:
// - رابط دعوة (?join=…): الصديق يصمم لوحته في مساحة منفصلة، ثم يرجّعها للمنظّم.
// - رابط تصميم مُرجَع (?design-for=…): يُضاف التصميم لطلب المنظّم الجماعي.
import settings from '../config/settings.json';
import { findBoard } from '../lib/fill.js';
import { importMemberDesign, updateActiveDesign } from '../lib/order.js';
import { readInvite, readReturnedDesign, stripShareParams } from '../lib/share-link.js';
import type { Invite } from '../lib/types';
import { requireElement } from './dom';
import type { OrderStore } from './store';
import { showToast } from './toast';

const currentParams = () => new URLSearchParams(location.search);

export function readPageInvite(): Invite | null {
  return readInvite(currentParams());
}

/** مفتاح حفظ منفصل لكل دعوة، حتى لا يختلط تصميم الصديق بطلبه الشخصي */
export function inviteStorageKey(invite: Invite) {
  return `muallaqat:invite:v1:${invite.fromName}:${invite.memberName}`;
}

export function importReturnedDesign(store: OrderStore, knownImageCodes: Set<string>) {
  const params = currentParams();
  if (!params.has('design-for')) return;
  history.replaceState(null, '', stripShareParams(location.href));

  const returned = readReturnedDesign(params, settings, knownImageCodes);
  if (!returned) {
    showToast('رابط التصميم غير صالح أو ناقص', { warning: true });
    return;
  }
  store.update((order) => importMemberDesign(order, returned.memberName, returned.design));
  showToast(`وصلت لوحة ${returned.memberName} ✓`);
  document.getElementById('order-mode')?.scrollIntoView({ behavior: 'smooth' });
}

export function setupInviteMode(store: OrderStore, invite: Invite) {
  const banner = requireElement('[data-invite-banner]');
  banner.hidden = false;
  requireElement('[data-mode-chooser]').hidden = true;
  requireElement('[data-group-promo]').hidden = true;
  requireElement('[data-invite-title]').textContent = `أهلاً ${invite.memberName}!`;
  requireElement('[data-invite-text]').textContent =
    `${invite.fromName ? `وصلتك دعوة من ${invite.fromName}` : 'وصلتك دعوة'} لتصميم لوحتك ضمن طلب جماعي. ` +
    'اختر نوع اللوحة وصورك، ثم اضغط «رجّع تصميمي» وأرسله في واتساب.';

  requireElement('[data-invite-exit]').addEventListener('click', () => {
    location.assign(stripShareParams(location.href));
  });

  // نوع اللوحة الذي اختاره المنظّم مسبقاً (إن وُجد)
  const presetBoard = invite.boardId ? findBoard(invite.boardId, settings) : null;
  if (presetBoard) {
    store.update((order) =>
      order.members[0].design.boardId ? order : updateActiveDesign(order, (design) => ({ ...design, boardId: presetBoard.id })),
    );
  }
}
