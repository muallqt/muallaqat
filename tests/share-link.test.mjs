import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  encodeDesign, decodeDesign, buildInviteUrl, readInvite, buildReturnUrl, readReturnedDesign, stripShareParams,
} from '../src/lib/share-link.js';
import { settings, design, knownCodes } from './helpers.mjs';

const PAGE = 'https://example.github.io/muallaqat/';

test('ترميز التصميم وفكّه', () => {
  const original = design('frame-a4', { 'ST-07': 'large', 'TR-02': 'small' }, { small: 2 });
  assert.equal(encodeDesign(original), 'frame-a4|ST-07:large,TR-02:small|small:2');
  assert.deepEqual(decodeDesign(encodeDesign(original), settings, knownCodes), original);
});

test('الروابط التالفة أو المعدّلة تُنظَّف', () => {
  assert.equal(decodeDesign('', settings, knownCodes), null);
  assert.equal(decodeDesign('x'.repeat(5000), settings, knownCodes), null);
  assert.deepEqual(
    decodeDesign('hack|ST-07:huge,ZZ-01:large,<script>:small|small:9999', settings, knownCodes),
    design(null, {}, { small: 99 }),
  );
});

test('رابط الدعوة', () => {
  const url = buildInviteUrl(`${PAGE}?old=1#library`, { memberName: 'نورة', fromName: 'سارة', boardId: 'frame-a4' });
  const params = new URL(url).searchParams;
  assert.ok(url.startsWith(PAGE));
  assert.deepEqual(readInvite(params), { memberName: 'نورة', fromName: 'سارة', boardId: 'frame-a4' });
  assert.equal(readInvite(new URLSearchParams('join=%20')), null);
});

test('رابط إرجاع التصميم', () => {
  const original = design('canvas-a3', { 'ST-01': 'medium' });
  const url = buildReturnUrl(PAGE, { memberName: 'نورة', design: original });
  const result = readReturnedDesign(new URL(url).searchParams, settings, knownCodes);
  assert.deepEqual(result, { memberName: 'نورة', design: original });
  assert.equal(stripShareParams(url), PAGE);
});
