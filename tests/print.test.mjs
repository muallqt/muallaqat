import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layoutPieces, designPieces, PAGE } from '../src/lib/print-layout.js';
import { readPrintBoards } from '../src/lib/print-link.js';
import { parseOrderMessage } from '../src/lib/order-message-parse.js';
import { buildOrderMessage, COMPACT_LIST_THRESHOLD } from '../src/lib/message.js';
import { emptyOrder, setMode, addMember, updateActiveDesign } from '../src/lib/order.js';
import { settings, design, knownCodes } from './helpers.mjs';

const many = (size, n) => Array.from({ length: n }, (_, i) => ({ code: `ST-${i + 1}`, size }));

test('ورقة A4: 4 كبيرة أو 8 وسط أو 16 صغيرة', () => {
  assert.deepEqual(layoutPieces(many('large', 4)).map((p) => p.length), [4]);
  assert.deepEqual(layoutPieces(many('medium', 8)).map((p) => p.length), [8]);
  assert.deepEqual(layoutPieces(many('small', 16)).map((p) => p.length), [16]);
  assert.deepEqual(layoutPieces(many('small', 17)).map((p) => p.length), [16, 1]);
});

test('الأحجام المختلطة تشترك في الورقة بدون تداخل وداخل الهوامش', () => {
  const pieces = [...many('small', 2), ...many('large', 2), ...many('medium', 3)];
  const pages = layoutPieces(pieces);
  assert.equal(pages.length, 1); // 2 كبيرة (ربعان) + 3 وسط (ربع ونصف) + 2 صغيرة (نصف ربع) = 4 أرباع بالضبط
  const boxes = pages[0];
  for (const a of boxes) {
    assert.ok(a.x >= PAGE.margin - 0.01 && a.y >= PAGE.margin - 0.01);
    assert.ok(a.x + a.width <= PAGE.width - PAGE.margin + 0.01 && a.y + a.height <= PAGE.height - PAGE.margin + 0.01);
    for (const b of boxes) {
      if (a === b) continue;
      const overlap = a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
      assert.ok(!overlap, 'تداخل بين قطعتين');
    }
  }
  assert.ok(boxes.filter((b) => b.piece.size === 'medium').every((b) => b.rotate));
});

test('قطع التصميم تشمل الصور الخاصة', () => {
  const pieces = designPieces(design('frame-a4', { 'ST-01': 'large' }, { small: 2 }), ['ST-01']);
  assert.equal(pieces.length, 3);
  assert.deepEqual(pieces.filter((p) => p.own).map((p) => p.ownIndex), [1, 2]);
});

test('رسالة الطلب الجماعي المنسوخة تُقرأ بكل لوحاتها كما أُرسلت', () => {
  const items = {};
  for (let i = 1; i <= COMPACT_LIST_THRESHOLD + 2; i++) items[`ST-${String(i).padStart(2, '0')}`] = i % 2 ? 'small' : 'medium';
  const known = new Set([...Object.keys(items), 'TR-02']);
  let order = setMode(updateActiveDesign(emptyOrder(), () => design('frame-a4', items, { small: 2 })), 'group');
  order = { ...order, customerName: 'سارة' };
  order = addMember(order, 'نورة', design('canvas-a3', { 'TR-02': 'large' }, { medium: 1 }));
  order = addMember(order, 'ريم'); // غير جاهزة
  const message = buildOrderMessage(order, settings);
  assert.ok(!message.includes('http'), 'لا رابط في الرسالة');
  const boards = parseOrderMessage(message, settings, known);
  assert.deepEqual(boards.map((b) => b.title), ['لوحتي (سارة)', 'لوحة نورة']);
  assert.deepEqual(boards[0].design, { boardId: 'frame-a4', items, ownPhotos: { small: 2 } });
  assert.deepEqual(boards[1].design, { boardId: 'canvas-a3', items: { 'TR-02': 'large' }, ownPhotos: { medium: 1 } });
  assert.deepEqual(boards.map((b) => b.missing), [0, 0]);
});

test('رسالة الطلب الفردي المنسوخة من واتساب (مع البادئة والأرقام العربية)', () => {
  const order = { ...updateActiveDesign(emptyOrder(), () => design('frame-a3', { 'ST-01': 'large', 'TR-02': 'small' }, { large: 1 })), customerName: 'هند' };
  const copied = '[15/12 1:08 ص] هند: ' + buildOrderMessage(order, settings).replace('ST-01', 'ST-٠١') + '\n- XX-99 (كبير)';
  const [board] = parseOrderMessage(copied, settings, knownCodes);
  assert.equal(board.title, 'هند');
  assert.deepEqual(board.design, { boardId: 'frame-a3', items: { 'ST-01': 'large', 'TR-02': 'small' }, ownPhotos: { large: 1 } });
  assert.equal(parseOrderMessage('مرحبا', settings, knownCodes).length, 0);
});

test('رابط الطباعة التالف لا يكسر الصفحة', () => {
  const params = new URLSearchParams('n=<b>x</b>&d=' + 'x'.repeat(5000) + '&n=ok&d=frame-a4|NOPE-1:large|');
  const boards = readPrintBoards(params, settings, knownCodes);
  assert.equal(boards.length, 1);
  assert.deepEqual(boards[0].design.items, {});
});

test('الفراغ في آخر ورقة يُملأ بصور صغيرة هدية بدون زيادة الأوراق ولا تكرار', async () => {
  const { freeSmallSlots, pickFillers } = await import('../src/lib/print-layout.js');
  const pieces = [...many('large', 9)]; // 9 كبيرة = ورقتان + ربع ← 3 أوراق، والثالثة فيها 12 خانة صغيرة فارغة
  assert.equal(freeSmallSlots(pieces), 12);
  assert.equal(freeSmallSlots(many('small', 16)), 0);
  assert.equal(freeSmallSlots([]), 0);
  const pool = Array.from({ length: 40 }, (_, i) => `QT-${String(i + 1).padStart(2, '0')}`);
  const fillers = pickFillers(pool, new Set(['QT-01', 'QT-02']), 12, 'seed');
  assert.equal(fillers.length, 12);
  assert.ok(fillers.every((f) => f.bonus && f.size === 'small' && f.code !== 'QT-01' && f.code !== 'QT-02'));
  assert.equal(new Set(fillers.map((f) => f.code)).size, 12);
  assert.deepEqual(pickFillers(pool, new Set(), 5, 'seed'), pickFillers(pool, new Set(), 5, 'seed')); // ثابتة لنفس الطلب
  assert.equal(layoutPieces([...pieces, ...fillers]).length, 3);
  assert.equal(layoutPieces([...pieces, ...fillers]).at(-1).length, 1 + 12);
});
