import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseImageNumber, formatCode, parseCode, sortCodes } from '../src/lib/image-code.js';
import { settings } from './helpers.mjs';

test('رقم الصورة يؤخذ من اسم الملف', () => {
  assert.equal(parseImageNumber('07.jpg'), 7);
  assert.equal(parseImageNumber('12.JPEG'), 12);
  assert.equal(parseImageNumber('folder/003.webp'), 3);
  assert.equal(parseImageNumber('5.png'), 5);
});

test('الأسماء غير الرقمية والصيغ غير المدعومة تُتجاهل', () => {
  for (const name of ['photo.jpg', '07 copy.jpg', '00.jpg', '07.gif', '']) assert.equal(parseImageNumber(name), null);
});

test('رمز الصورة', () => {
  assert.equal(formatCode('ST', 7), 'ST-07');
  assert.equal(formatCode('TR', 112), 'TR-112');
  assert.deepEqual(parseCode('ST-07'), { categoryCode: 'ST', number: 7 });
  assert.equal(parseCode('st-07'), null);
});

test('الترتيب حسب القسم ثم الرقم', () => {
  assert.deepEqual(sortCodes(['TR-02', 'ST-10', 'ST-02', 'RX-01'], settings.categories), ['ST-02', 'ST-10', 'TR-02', 'RX-01']);
});
