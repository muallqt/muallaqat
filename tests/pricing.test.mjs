import { test } from 'node:test';
import assert from 'node:assert/strict';
import { orderTotals } from '../src/lib/pricing.js';
import { emptyOrder, setMode, addMember, updateActiveDesign } from '../src/lib/order.js';
import { settings, design } from './helpers.mjs';

const ready = (boardId) => design(boardId, { 'ST-01': 'small' });

test('الطلب الفردي: سعر اللوحة، والتوصيل غير مجاني', () => {
  const order = updateActiveDesign(emptyOrder(), () => design('frame-a3'));
  assert.deepEqual(orderTotals(order, settings), { boardCount: 1, total: 4500, freeDelivery: false });
});

test('الطلب الجماعي: لوحتان جاهزتان ⇒ بدون توصيل مجاني', () => {
  let order = setMode(updateActiveDesign(emptyOrder(), () => ready('frame-a4')), 'group');
  order = addMember(order, 'نورة', ready('frame-a3'));
  order = addMember(order, 'ريم'); // غير جاهزة ⇒ لا تُحسب
  assert.deepEqual(orderTotals(order, settings), { boardCount: 2, total: 8500, freeDelivery: false });
});

test('الطلب الجماعي: 3 لوحات ⇒ توصيل مجاني، بدون أي خصم', () => {
  let order = setMode(updateActiveDesign(emptyOrder(), () => ready('frame-a4')), 'group');
  order = addMember(order, 'نورة', ready('frame-a4'));
  order = addMember(order, 'ريم', ready('canvas-a3'));
  assert.deepEqual(orderTotals(order, settings), { boardCount: 3, total: 12000, freeDelivery: true });
});

test('التوصيل المجاني يمكن إلغاؤه بوضع 0', () => {
  let order = setMode(updateActiveDesign(emptyOrder(), () => ready('frame-a4')), 'group');
  order = addMember(order, 'نورة', ready('frame-a4'));
  order = addMember(order, 'ريم', ready('frame-a4'));
  assert.equal(orderTotals(order, { ...settings, freeDeliveryMinBoards: 0 }).freeDelivery, false);
});
