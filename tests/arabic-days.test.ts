import test from 'node:test';
import assert from 'node:assert/strict';
import { arabicDaysAgo, renderReasons } from '../src/lib/reasons.ts';

// Arabic counts in fours: one, two, 3-10, then the accusative singular again.
// «منذ 27 أيام» is the machine talking; a person says «منذ 27 يومًا».

test('Arabic days: the unit follows the number', () => {
  assert.equal(arabicDaysAgo(1), 'منذ يوم واحد');
  assert.equal(arabicDaysAgo(2), 'منذ يومين');
  assert.equal(arabicDaysAgo(3), 'منذ 3 أيام');
  assert.equal(arabicDaysAgo(10), 'منذ 10 أيام');
  assert.equal(arabicDaysAgo(11), 'منذ 11 يومًا');
  assert.equal(arabicDaysAgo(27), 'منذ 27 يومًا');
});

test('Arabic days: a domain age sentence carries the right form', () => {
  const line = renderReasons([{ code: 'DOMAIN_AGE_NEW', severity: 'info', params: { days: 27 } }], 'Arabic')[0] ?? '';
  assert.ok(line.includes('منذ 27 يومًا'), line);
  assert.ok(!line.includes('أيام'), line);
});

test('Arabic: the clean sentence puts the words in order', () => {
  const line = renderReasons([{ code: 'NO_SIGNALS', severity: 'info' }], 'Arabic')[0] ?? '';
  assert.equal(line, 'لم يجد الفحص أي مشكلة.');
});
