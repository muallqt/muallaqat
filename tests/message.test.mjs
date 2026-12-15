import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildOrderMessage, whatsappUrl, whatsappShareUrl, COMPACT_LIST_THRESHOLD } from '../src/lib/message.js';
import { emptyOrder, setMode, addMember, updateActiveDesign } from '../src/lib/order.js';
import { formatCode } from '../src/lib/image-code.js';
import { settings, design } from './helpers.mjs';

test('رسالة الطلب الفردي', () => {
  let order = updateActiveDesign(emptyOrder(), () => design('frame-a4', { 'TR-12': 'small', 'ST-07': 'large' }, { large: 2, small: 1 }));
  order = { ...order, customerName: 'سارة', customerPhone: '777 123 456', customerAddress: 'حدة، شارع الخمسين', notes: 'بدون استعجال' };
  const message = buildOrderMessage(order, settings);
  assert.match(message, /^طلب جديد من موقع معلّقات/);
  assert.match(message, /نوع اللوحة: إطار A4/);
  assert.match(message, /- ST-07 \(كبير\)\n- TR-12 \(صغير\)/);
  assert.match(message, /الصور الخاصة: 2 كبير، 1 صغير \(سأرسلها هنا\)/);
  assert.match(message, /امتلاء اللوحة: 35%/); // 10 + 2.5 + 20 + 2.5
  assert.match(message, /السعر: 4,000 ريال \(بدون التوصيل\)/);
  assert.match(message, /الاسم: سارة\nرقم التواصل: 777 123 456\nالعنوان: حدة، شارع الخمسين\nملاحظات: بدون استعجال$/);
});

test('السطور الفارغة لا تظهر', () => {
  const message = buildOrderMessage(updateActiveDesign(emptyOrder(), () => design('frame-a3', { 'ST-01': 'small' })), settings);
  for (const label of ['الاسم:', 'رقم التواصل:', 'العنوان:', 'ملاحظات:', 'الصور الخاصة']) assert.ok(!message.includes(label));
});

test('القائمة الطويلة تُجمع سطراً لكل قسم', () => {
  const items = {};
  for (let i = 1; i <= COMPACT_LIST_THRESHOLD + 3; i++) items[formatCode(i % 2 ? 'ST' : 'TR', i)] = 'small';
  const message = buildOrderMessage(updateActiveDesign(emptyOrder(), () => design('canvas-a4', items)), settings);
  const lines = message.split('\n').filter((line) => line.startsWith('- '));
  assert.equal(lines.length, 2);
  assert.match(lines[0], /^- دراسة ونجاح \(ST\): 01 صغير، 03 صغير/);
});

test('رسالة الطلب الجماعي مع التوصيل المجاني', () => {
  let order = setMode(updateActiveDesign(emptyOrder(), () => design('frame-a4', { 'ST-01': 'small' })), 'group');
  order = addMember(order, 'نورة', design('frame-a4', { 'ST-02': 'large' }));
  order = addMember(order, 'ريم', design('canvas-a4', {}, { small: 1 }));
  order = addMember(order, 'هند'); // غير جاهزة
  const message = buildOrderMessage(order, settings);
  assert.match(message, /^طلب جماعي جديد من موقع معلّقات \(3 لوحات\)/);
  assert.match(message, /— لوحتي —[^]*— لوحة نورة —\nنوع اللوحة: إطار A4\nالصور المختارة \(1\):\n- ST-02 \(كبير\)/);
  assert.ok(!message.includes('هند'));
  assert.match(message, /الإجمالي: 11,500 ريال \(التوصيل مجاني\)/);
});

test('روابط واتساب', () => {
  const text = 'مرحبا\nطلب';
  assert.equal(whatsappUrl('+967 789-159-057', text), `https://wa.me/967789159057?text=${encodeURIComponent(text)}`);
  assert.equal(whatsappShareUrl(text), `https://wa.me/?text=${encodeURIComponent(text)}`);
  const url = whatsappUrl(settings.whatsappNumber, text);
  assert.equal(decodeURIComponent(url.split('?text=')[1]), text);
});

test('رابط محادثة انستغرام', async () => {
  const { instagramChatUrl } = await import('../src/lib/message.js');
  assert.equal(instagramChatUrl('muallaqt'), 'https://ig.me/m/muallaqt');
  assert.equal(instagramChatUrl('@muallaqt.ye'), 'https://ig.me/m/muallaqt.ye');
  assert.equal(instagramChatUrl(''), '');
  assert.equal(instagramChatUrl('https://evil.com/x'), '');
});
