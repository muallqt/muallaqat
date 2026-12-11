import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fillPercent, fillStatus, canApplyChange, isOverLimit, isDesignReady } from '../src/lib/fill.js';
import { settings, design } from './helpers.mjs';

test('بدون نوع لوحة لا توجد نسبة', () => {
  assert.equal(fillPercent(design(null, { 'ST-01': 'large' }), settings), null);
  assert.equal(fillStatus(null, settings).level, 'no-board');
});

test('نسب A4: كبير 9، وسط 6، صغير 3', () => {
  const d = design('frame-a4', { 'ST-01': 'large', 'ST-02': 'medium', 'ST-03': 'small' });
  assert.equal(fillPercent(d, settings), 18);
});

test('نسب A5 مضاعفة، والصور الخاصة تُحسب', () => {
  const d = design('canvas-a5', { 'ST-01': 'large' }, { small: 2 });
  assert.equal(fillPercent(d, settings), 18 + 12);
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
  for (let i = 1; i <= 7; i++) items[`ST-0${i}`] = 'large'; // A5: 7 × 18 = 126%
  const full = design('frame-a5', items);
  assert.equal(canApplyChange(full, design('frame-a5', { ...items, 'TR-01': 'large' }), settings), false);
  assert.equal(canApplyChange(full, design('frame-a5', { ...items, 'TR-01': 'small' }), settings), false); // 132%
  const over = design('frame-a5', { ...items, 'TR-01': 'large' });
  assert.equal(canApplyChange(over, design('frame-a5', { ...items, 'TR-01': 'small' }), settings), true);
  assert.equal(canApplyChange(full, design('frame-a5', { ...items, 'TR-01': 'small' }), { ...settings, maxFillPercent: 140 }), true);
});

test('جاهزية التصميم', () => {
  assert.equal(isDesignReady(design(null, { 'ST-01': 'large' }), settings), false);
  assert.equal(isDesignReady(design('frame-a4'), settings), false);
  assert.equal(isDesignReady(design('frame-a4', {}, { small: 1 }), settings), true);
});
