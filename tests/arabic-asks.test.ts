import test from 'node:test';
import assert from 'node:assert/strict';
import { checkMessage, normalizeArabic } from '../src/lib/message-check.ts';

// The shapes that ask for money and for confirmation, written the way the
// messages people receive write them. The marks are the point: «أكّد» with a
// shadda and «أدِّ» with a kasra must not be the reason a rule misses the word.

test('Arabic: «أكّد معلوماتك» is a credential ask, marks and all', () => {
  const report = checkMessage('بنك المغرب: تم تعليق حسابك. أكّد معلوماتك خلال 24 ساعة عبر الرابط.', 'ar');
  assert.ok(report.signals.some((s) => s.code === 'MSG_CREDENTIAL_ASK'), 'the shadda must not hide the ask');
  assert.equal(report.verdict, 'dangerous');
});

test('Arabic: «أدِّ مبلغ» is a payment ask, marks and all', () => {
  const report = checkMessage('بنك المغرب: حسابك متأخر. أدِّ مبلغ 200 درهم لتجنب الإغلاق.', 'ar', { sender: '0661234567' });
  assert.ok(report.signals.some((s) => s.code === 'MSG_PAYMENT_ASK'), 'the kasra must not hide the ask');
  assert.ok(report.signals.some((s) => s.code === 'MSG_SENDER_MISMATCH' && s.severity === 'high'));
  assert.equal(report.verdict, 'dangerous');
});

test('Arabic: a bank claimed from a mobile number that asks for money is a finding, not a low note', () => {
  const report = checkMessage('بنك المغرب: حسابك متأخر. أدِّ مبلغ 200 درهم لتجنب الإغلاق.', 'ar', { sender: '0661234567' });
  const mismatch = report.signals.find((s) => s.code === 'MSG_SENDER_MISMATCH');
  assert.ok(mismatch, 'the sender must be recorded');
  assert.equal(mismatch?.severity, 'high', 'an institution and a mobile number plus an ask is high, not info');
  assert.notEqual(report.verdict, 'clean');
});

test('Arabic: an ordinary debit notice that names an amount stays clean', () => {
  const report = checkMessage('تم خصم 200 درهم من حسابك. الرصيد المتبقي 1450 درهم.', 'ar');
  assert.equal(report.verdict, 'clean');
  assert.ok(!report.signals.some((s) => s.code === 'MSG_PAYMENT_ASK'), 'naming an amount is not asking for one');
  assert.ok(!report.signals.some((s) => s.code === 'MSG_CREDENTIAL_ASK'));
});

test('Arabic: a genuine notice with no ask stays clean, even from a published number', () => {
  const report = checkMessage('بنك المغرب: تم تنفيذ التحويل الذي طلبته. شكراً لثقتك.', 'ar', { sender: '0522123456' });
  assert.equal(report.verdict, 'clean');
  assert.ok(!report.signals.some((s) => s.code === 'MSG_PAYMENT_ASK'));
});

test('Arabic: «أد» inside another word is not a payment ask', () => {
  const report = checkMessage('أد بعض الملاحظات على الطلب إن أمكن.', 'ar');
  assert.ok(!report.signals.some((s) => s.code === 'MSG_PAYMENT_ASK'));
});

test('normalizeArabic drops the marks that carry pronunciation only', () => {
  assert.equal(normalizeArabic('أكّد'), 'أكد');
  assert.equal(normalizeArabic('أدِّ'), 'أد');
});
