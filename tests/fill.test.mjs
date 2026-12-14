import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fillPercent, fillStatus, canApplyChange, isOverLimit, isDesignReady } from '../src/lib/fill.js';
import { settings, design } from './helpers.mjs';

test('بدون نوع لوحة لا توجد نسبة', () => {
  assert.equal(fillPercent(design(null, { 'ST-01': 'large' }), settings), null);
  assert.equal(fillStatus(null, settings).level, 'no-board');
});

test('نسب A4: كبير 10، وسط 5، صغير 2.5', () => {
  const d = design('frame-a4', { 'ST-01': 'large', 'ST-02': 'medium', 'ST-03': 'small' });
  assert.equal(fillPercent(d, settings), 17.5);
});

test('نسب A3: كبير 6، وسط 3، صغير 1.5، والصور الخاصة تُحسب', () => {
  const d = design('canvas-a3', { 'ST-01': 'large' }, { small: 2 });
  assert.equal(fillPercent(d, settings), 6 + 3);
});

test('رسائل المؤشر', () => {
  assert.equal(fillStatus(0, settings).level, 'empty');
  assert.equal(fillStatus(30, settings).level, 'started');
  assert.equal(fillStatus(75, settings).level, 'almost');
  assert.equal(fillStatus(95, settings).level, 'complete');
  assert.equal(fillStatus(130, settings).level, 'complete');
  assert.equal(fillStatus(131, settings).level, 'over');
  assert.ok(isOverLimit(130.5, settings));
});

test('منع الإضافة التي تتجاوز الحد، والسماح بالتقليل دائماً', () => {
  const items = {};
  for (let i = 1; i <= 13; i++) items[`ST-${String(i).padStart(2, '0')}`] = 'large'; // A4: 13 × 10 = 130%
  const full = design('frame-a4', items);
  assert.equal(canApplyChange(full, design('frame-a4', { ...items, 'TR-01': 'large' }), settings), false);
  assert.equal(canApplyChange(full, design('frame-a4', { ...items, 'TR-01': 'small' }), settings), false); // 132.5%
  const over = design('frame-a4', { ...items, 'TR-01': 'large' });
  assert.equal(canApplyChange(over, design('frame-a4', { ...items, 'TR-01': 'small' }), settings), true);
  assert.equal(canApplyChange(full, design('frame-a4', { ...items, 'TR-01': 'small' }), { ...settings, maxFillPercent: 140 }), true);
});

test('جاهزية التصميم', () => {
  assert.equal(isDesignReady(design(null, { 'ST-01': 'large' }), settings), false);
  assert.equal(isDesignReady(design('frame-a4'), settings), false);
  assert.equal(isDesignReady(design('frame-a4', {}, { small: 1 }), settings), true);
});
