import { test } from 'node:test';
import assert from 'node:assert/strict';
import { orderTotals } from '../src/lib/pricing.js';
import { emptyOrder, setMode, addMember, updateActiveDesign } from '../src/lib/order.js';
import { settings, design } from './helpers.mjs';

const ready = (boardId) => design(boardId, { 'ST-01': 'small' });

test('الطلب الفردي: سعر اللوحة', () => {
  const order = updateActiveDesign(emptyOrder(), () => design('frame-a4'));
  assert.equal(orderTotals(order, settings).total, 8000);
});

test('الطلب الجماعي: لا خصم تحت الحد الأدنى', () => {
  let order = setMode(updateActiveDesign(emptyOrder(), () => ready('frame-a4')), 'group');
  order = addMember(order, 'نورة', ready('frame-a5'));
  order = addMember(order, 'ريم'); // غير جاهزة ⇒ لا تُحسب
  const totals = orderTotals(order, settings);
  assert.equal(totals.boardCount, 2);
  assert.equal(totals.subtotal, 13000);
  assert.equal(totals.discount, 0);
});

test('الطلب الجماعي: خصم 5% من 3 لوحات', () => {
  let order = setMode(updateActiveDesign(emptyOrder(), () => ready('frame-a4')), 'group');
  order = addMember(order, 'نورة', ready('frame-a4'));
  order = addMember(order, 'ريم', ready('canvas-a4'));
  const totals = orderTotals(order, settings);
  assert.equal(totals.subtotal, 26000);
  assert.equal(totals.discount, 1300);
  assert.equal(totals.total, 24700);
});
