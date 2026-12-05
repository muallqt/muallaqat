// اختبارات بسيطة لمنطق الطلب. التشغيل: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  parseImageNumber, formatCode, parseCode, computeFill, fillStatus, canApply, isOver,
  buildMessage, buildWhatsAppUrl, sanitizeState, countPieces, sortCodes, COMPACT_THRESHOLD,
} from '../src/lib/order.js';

const settings = JSON.parse(fs.readFileSync(new URL('../src/config/settings.json', import.meta.url), 'utf8'));
const cfg = { ...settings, maxFillPercent: 130 };

test('رقم الصورة من اسم الملف', () => {
  assert.equal(parseImageNumber('07.jpg'), 7);
  assert.equal(parseImageNumber('12.JPEG'), 12);
  assert.equal(parseImageNumber('/x/y/003.webp'), 3);
  assert.equal(parseImageNumber('5.png'), 5);
  assert.equal(parseImageNumber('photo.jpg'), null);
  assert.equal(parseImageNumber('07 copy.jpg'), null);
  assert.equal(parseImageNumber('00.jpg'), null);
  assert.equal(parseImageNumber('07.gif'), null);
});

test('رمز الصورة', () => {
  assert.equal(formatCode('ST', 7), 'ST-07');
  assert.equal(formatCode('TR', 112), 'TR-112');
  assert.deepEqual(parseCode('ST-07'), { code: 'ST', num: 7 });
  assert.equal(parseCode('bad'), null);
});

test('بدون نوع لوحة لا توجد نسبة', () => {
  assert.equal(computeFill({ board: null, items: { 'ST-01': 'large' }, own: {} }, cfg), null);
  assert.equal(fillStatus(null, cfg).level, 'noboard');
});

test('حساب نسبة الامتلاء', () => {
  // A4 = 21×29.7 = 623.7 ، كبير = 10.5×14.8 = 155.4
  const s = { board: 'frame-a4', items: { 'ST-01': 'large' }, own: {} };
  assert.ok(Math.abs(computeFill(s, cfg) - (155.4 / 623.7) * 100) < 1e-9);
  // الصور الخاصة تُحسب أيضاً
  const s2 = { board: 'frame-a5', items: {}, own: { large: 2 } };
  assert.ok(Math.abs(computeFill(s2, cfg) - (2 * 155.4 / 310.8) * 100) < 1e-9); // = 100%
  assert.equal(countPieces({ items: { a: 'large', b: 'small' }, own: { large: 2, small: 1 } }), 5);
});

test('رسائل المؤشر', () => {
  assert.equal(fillStatus(0, cfg).level, 'empty');
  assert.equal(fillStatus(30, cfg).level, 'start');
  assert.equal(fillStatus(75, cfg).level, 'near');
  assert.equal(fillStatus(95, cfg).level, 'full');
  assert.equal(fillStatus(130, cfg).level, 'full');
  assert.equal(fillStatus(131, cfg).level, 'over');
  assert.ok(isOver(130.5, cfg));
  assert.ok(!isOver(130, cfg));
});

test('منع الإضافة عند تجاوز الحد', () => {
  // A5: كل صورة كبيرة = 50% ، الحد 130% ⇒ صورتان كبيرتان (100%) ثم الثالثة تُمنع
  const base = { board: 'frame-a5', items: { 'ST-01': 'large', 'ST-02': 'large' }, own: {} };
  const add = { ...base, items: { ...base.items, 'ST-03': 'large' } };
  assert.equal(canApply(base, add, cfg), false);
  const addSmall = { ...base, items: { ...base.items, 'ST-03': 'small' } }; // +12.4%
  assert.equal(canApply(base, addSmall, cfg), true);
  // تقليل المساحة مسموح حتى لو بقيت متجاوزة
  const over = { board: 'frame-a5', items: { a: 'large', b: 'large', c: 'large' }, own: {} };
  const shrink = { ...over, items: { ...over.items, c: 'medium' } };
  assert.equal(canApply(over, shrink, cfg), true);
  // الحد قابل للتعديل
  assert.equal(canApply(base, add, { ...cfg, maxFillPercent: 150 }), true);
});

test('ترتيب الرموز حسب القسم ثم الرقم', () => {
  assert.deepEqual(sortCodes(['TR-02', 'ST-10', 'ST-02', 'RX-01'], cfg), ['ST-02', 'ST-10', 'TR-02', 'RX-01']);
});

test('بناء رسالة واتساب', () => {
  const state = {
    board: 'frame-a4',
    items: { 'TR-12': 'small', 'ST-07': 'large' },
    own: { large: 2, small: 1 },
    name: 'سارة',
    notes: 'بدون استعجال',
  };
  const msg = buildMessage(state, cfg);
  assert.match(msg, /^طلب جديد من موقع معلّقات/);
  assert.match(msg, /نوع اللوحة: إطار A4/);
  assert.match(msg, /- ST-07 \(كبير\)\n- TR-12 \(صغير\)/);
  assert.match(msg, /الصور الخاصة: 2 كبير، 1 صغير \(سأرسلها هنا\)/);
  assert.match(msg, /امتلاء اللوحة: \d+%/);
  assert.match(msg, /السعر: 8,000 ريال \(بدون التوصيل\)/);
  assert.match(msg, /الاسم: سارة/);
  assert.match(msg, /ملاحظات: بدون استعجال/);
});

test('الرسالة الطويلة تُجمع حسب القسم', () => {
  const items = {};
  for (let i = 1; i <= COMPACT_THRESHOLD + 3; i++) items[formatCode(i % 2 ? 'ST' : 'TR', i)] = 'small';
  const msg = buildMessage({ board: 'canvas-a4', items, own: {} }, cfg);
  const lines = msg.split('\n').filter((l) => l.startsWith('- '));
  assert.equal(lines.length, 2);
  assert.match(lines[0], /^- دراسة ونجاح \(ST\): 01 صغير، 03 صغير/);
});

test('بدون اسم أو ملاحظات لا تظهر سطورها', () => {
  const msg = buildMessage({ board: 'frame-a5', items: { 'ST-01': 'small' }, own: {} }, cfg);
  assert.ok(!msg.includes('الاسم:'));
  assert.ok(!msg.includes('ملاحظات:'));
  assert.ok(!msg.includes('الصور الخاصة'));
});

test('رابط واتساب', () => {
  const url = buildWhatsAppUrl('+967 700-000-000', 'مرحبا\nطلب');
  assert.equal(url, 'https://wa.me/967700000000?text=' + encodeURIComponent('مرحبا\nطلب'));
});

test('تنظيف الحالة المحفوظة', () => {
  const known = new Set(['ST-01', 'ST-02']);
  const s = sanitizeState(
    { board: 'frame-a4', items: { 'ST-01': 'large', 'ST-99': 'small', 'ST-02': 'huge' }, own: { small: '3', large: -2, xl: 4 }, name: 5 },
    cfg,
    known,
  );
  assert.deepEqual(s.items, { 'ST-01': 'large' });
  assert.deepEqual(s.own, { small: 3 });
  assert.equal(s.board, 'frame-a4');
  assert.equal(s.name, '');
  assert.deepEqual(sanitizeState(null, cfg, known).items, {});
  assert.equal(sanitizeState({ board: 'nope' }, cfg, known).board, null);
});

test('رابط واتساب ينتج من الرسالة كاملة', () => {
  const msg = buildMessage({ board: 'frame-a4', items: { 'ST-07': 'large' }, own: {} }, cfg);
  const url = buildWhatsAppUrl(cfg.whatsappNumber, msg);
  assert.equal(decodeURIComponent(url.split('?text=')[1]), msg);
});
