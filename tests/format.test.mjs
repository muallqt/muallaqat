import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatPrice, formatPercent, cleanText, fillTemplate } from '../src/lib/format.js';

test('تنسيق الأرقام', () => {
  assert.equal(formatPrice(24700, 'ريال'), '24,700 ريال');
  assert.equal(formatPercent(92), '92%');
  assert.equal(formatPercent(4.5), '4.5%');
  assert.equal(formatPercent(1.25), '1.25%');
  assert.equal(formatPercent(7.000000001), '7%');
});

test('تنظيف النصوص', () => {
  assert.equal(cleanText('  نورة \n  علي ', 30), 'نورة علي');
  assert.equal(cleanText('سطر1\r\nسطر2', 30, { multiline: true }), 'سطر1\nسطر2');
  assert.equal(cleanText('‮abc\u0000', 30), 'abc');
  assert.equal(cleanText(42, 30), '');
  assert.equal(cleanText('abcdef', 3), 'abc');
});

test('القوالب', () => {
  assert.equal(fillTemplate('توصيل مجاني من {minBoards} لوحات', { minBoards: 3 }), 'توصيل مجاني من 3 لوحات');
  assert.equal(fillTemplate('{unknown}', {}), '{unknown}');
});
