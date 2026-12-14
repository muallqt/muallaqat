import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layoutPieces, designPieces, PAGE } from '../src/lib/print-layout.js';
import { buildPrintUrl, readPrintBoards } from '../src/lib/print-link.js';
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

test('رابط الطباعة يحمل كل لوحات الطلب الجماعي الجاهزة ويُقرأ كما هو', () => {
  let order = setMode(updateActiveDesign(emptyOrder(), () => design('frame-a4', { 'ST-01': 'small' })), 'group');
  order = { ...order, customerName: 'سارة' };
  order = addMember(order, 'نورة', design('canvas-a3', { 'TR-02': 'large' }, { medium: 1 }));
  order = addMember(order, 'ريم'); // غير جاهزة
  const url = new URL(buildPrintUrl(order, settings));
  assert.equal(url.pathname, '/print/');
  const boards = readPrintBoards(url.searchParams, settings, knownCodes);
  assert.deepEqual(boards.map((b) => b.title), ['لوحتي (سارة)', 'لوحة نورة']);
  assert.deepEqual(boards[1].design, { boardId: 'canvas-a3', items: { 'TR-02': 'large' }, ownPhotos: { medium: 1 } });
});

test('رابط الطباعة التالف لا يكسر الصفحة', () => {
  const params = new URLSearchParams('n=<b>x</b>&d=' + 'x'.repeat(5000) + '&n=ok&d=frame-a4|NOPE-1:large|');
  const boards = readPrintBoards(params, settings, knownCodes);
  assert.equal(boards.length, 1);
  assert.deepEqual(boards[0].design.items, {});
});
