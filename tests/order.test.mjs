import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  emptyOrder, activeMember, addMember, removeMember, setActive, setMode, updateActiveDesign,
  copyActiveDesignToAll, importMemberDesign, sanitizeOrder, readyMembers, orderMembers, memberBoardTitle,
} from '../src/lib/order.js';
import { settings, design, knownCodes } from './helpers.mjs';

const group = () => {
  let order = setMode(emptyOrder(), 'group');
  order = addMember(order, 'نورة');
  order = addMember(order, 'ريم');
  return order;
};

test('الطلب يبدأ بلوحة واحدة', () => {
  const order = emptyOrder();
  assert.equal(order.members.length, 1);
  assert.equal(activeMember(order).name, 'لوحتي');
});

test('إضافة أشخاص: لا أسماء فارغة أو مكررة', () => {
  let order = group();
  assert.deepEqual(order.members.map((m) => m.name), ['لوحتي', 'نورة', 'ريم']);
  assert.equal(addMember(order, '  ').members.length, 3);
  assert.equal(addMember(order, 'نورة').members.length, 3);
  assert.deepEqual(order.members.map((m) => m.id), ['m1', 'm2', 'm3']);
});

test('التعديل يخص اللوحة الحالية فقط', () => {
  let order = setActive(group(), 'm2');
  order = updateActiveDesign(order, (d) => ({ ...d, boardId: 'frame-a4' }));
  assert.equal(order.members[1].design.boardId, 'frame-a4');
  assert.equal(order.members[0].design.boardId, null);
});

test('حذف شخص يبقي لوحة واحدة على الأقل ويصلح اللوحة الحالية', () => {
  let order = setActive(group(), 'm3');
  order = removeMember(order, 'm3');
  assert.equal(order.activeId, 'm1');
  assert.equal(removeMember(emptyOrder(), 'm1').members.length, 1);
});

test('كرّر هذه اللوحة للكل', () => {
  let order = updateActiveDesign(group(), () => design('frame-a3', { 'ST-01': 'large' }));
  order = copyActiveDesignToAll(order);
  assert.ok(order.members.every((m) => m.design.items['ST-01'] === 'large'));
  order.members[1].design.items['ST-02'] = 'small'; // نسخ مستقلة
  assert.equal(order.members[2].design.items['ST-02'], undefined);
});

test('استلام تصميم صديق: يملأ لوحته أو يضيفه', () => {
  let order = importMemberDesign(group(), 'نورة', design('frame-a4', { 'ST-01': 'small' }));
  assert.equal(order.members[1].design.boardId, 'frame-a4');
  order = importMemberDesign(emptyOrder(), 'هند', design('canvas-a3'));
  assert.equal(order.mode, 'group');
  assert.equal(order.members[1].name, 'هند');
});

test('الطلب الفردي يرسل اللوحة الحالية فقط، والجماعي الجاهزة فقط', () => {
  let order = updateActiveDesign(group(), () => design('frame-a4', { 'ST-01': 'small' }));
  assert.equal(orderMembers(setMode(order, 'single')).length, 1);
  assert.equal(readyMembers(order, settings).length, 1);
});

test('تنظيف الطلب المحفوظ', () => {
  const order = sanitizeOrder(
    {
      mode: 'group',
      activeId: 'm9',
      customerName: 'سارة‮',
      members: [
        { id: 'm1', name: 'لوحتي', design: { boardId: 'frame-a4', items: { 'ST-01': 'large', 'XX-01': 'large' }, ownPhotos: { small: '3', large: -1 } } },
        { id: 'm2', name: 'لوحتي', design: {} },
        { id: 'bad', name: 'ريم', design: {} },
      ],
    },
    settings,
    knownCodes,
  );
  assert.equal(order.members.length, 1);
  assert.deepEqual(order.members[0].design.items, { 'ST-01': 'large' });
  assert.deepEqual(order.members[0].design.ownPhotos, { small: 3 });
  assert.equal(order.activeId, 'm1');
  assert.equal(order.customerName, 'سارة');
  assert.equal(sanitizeOrder('garbage', settings, knownCodes).members.length, 1);
});

test('عنوان لوحة كل شخص', () => {
  assert.equal(memberBoardTitle({ name: 'نورة' }, 'سارة'), 'لوحة نورة');
  assert.equal(memberBoardTitle({ name: 'لوحتي' }, 'سارة'), 'لوحتي (سارة)');
  assert.equal(memberBoardTitle({ name: 'لوحتي' }, ''), 'لوحتي');
});

test('رقم التواصل: أرقام فقط، والأرقام العربية تتحول', async () => {
  const { cleanPhone } = await import('../src/lib/order.js');
  assert.equal(cleanPhone('٧٧٧ ١٢٣ ٤٥٦'), '777 123 456');
  assert.equal(cleanPhone('+967<b>77</b>'), '+96777');
  assert.equal(cleanPhone(null), '');
});

test('الاسم والرقم والعنوان مطلوبة بالترتيب', async () => {
  const { findMissingContact } = await import('../src/lib/order.js');
  const full = { ...emptyOrder(), customerName: 'سارة', customerPhone: '777 123 456', customerAddress: 'حدة' };
  assert.equal(findMissingContact(full), null);
  assert.equal(findMissingContact({ ...full, customerName: '  ' }).field, 'name');
  assert.equal(findMissingContact({ ...full, customerPhone: '7771' }).field, 'phone');
  assert.equal(findMissingContact({ ...full, customerPhone: '٧٧٧١٢٣٤٥٦' }), null);
  assert.equal(findMissingContact({ ...full, customerAddress: '' }).field, 'address');
});
