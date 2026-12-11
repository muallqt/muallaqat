import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatPrice, formatPercent, cleanText, fillTemplate } from '../src/lib/format.js';

test('تنسيق الأرقام', () => {
  assert.equal(formatPrice(24700, 'ريال'), '24,700 ريال');
  assert.equal(formatPercent(92.6), '93%');
});

test('تنظيف النصوص', () => {
  assert.equal(cleanText('  نورة \n  علي ', 30), 'نورة علي');
  assert.equal(cleanText('سطر1\r\nسطر2', 30, { multiline: true }), 'سطر1\nسطر2');
  assert.equal(cleanText('‮abc\u0000', 30), 'abc');
  assert.equal(cleanText(42, 30), '');
  assert.equal(cleanText('abcdef', 3), 'abc');
});

test('القوالب', () => {
  assert.equal(fillTemplate('خصم {discountPercent}% من {minBoards}', { discountPercent: 5, minBoards: 3 }), 'خصم 5% من 3');
  assert.equal(fillTemplate('{unknown}', {}), '{unknown}');
});
