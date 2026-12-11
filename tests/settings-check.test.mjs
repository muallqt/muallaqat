import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findSettingsProblems } from '../src/lib/settings-check.js';
import { settings } from './helpers.mjs';

test('ملف الإعدادات الحالي سليم', () => {
  assert.deepEqual(findSettingsProblems(settings), []);
});

test('اكتشاف الأخطاء الشائعة', () => {
  const broken = structuredClone(settings);
  broken.whatsappNumber = '+967 789';
  broken.boards[0].price = '3,000';
  delete broken.fillPercentByPaper.A3;
  broken.freeDeliveryMinBoards = '3';
  broken.categories.push({ code: 'ST', name: 'مكرر', folder: 'Study Two' });
  const problems = findSettingsProblems(broken);
  assert.ok(problems.some((p) => p.includes('whatsappNumber')));
  assert.ok(problems.some((p) => p.includes('إطار A4')));
  assert.ok(problems.some((p) => p.includes('"A3"')));
  assert.ok(problems.some((p) => p.includes('freeDeliveryMinBoards')));
  assert.ok(problems.some((p) => p.includes('مكرر')));
  assert.ok(problems.some((p) => p.includes('Study Two')));
});
