// The seven-slot fingerprint, on plain messages.
//
// The case that decides whether this product works: the same story with a new
// number, a new domain and new digits is the same campaign, and a different
// story from the same bank is not.

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  CAMPAIGN_MIN_FILLED,
  SLOT_NAMES,
  SLOT_WEIGHTS,
  fingerprintOf,
  learnTemplate,
  matchLibrary,
  readSlots,
  sameCampaign,
  shapeSimilarity,
  type TemplateEntry,
} from '../src/lib/template/fingerprint.ts';

const parcelA = 'عزيزي، طردكم محتجز في الجمارك. أدّوا الرسوم 30 درهم على https://maroc-post.top/1 قبل 24 ساعة. اضغط هنا';
const parcelB = 'عزيزي، طردكم محتجز في الجمارك. أدّوا الرسوم 45 درهم على https://livois.xyz/pay قبل 48 ساعة. اضغط هنا';
const bankMessage = 'بنككم: تم إيقاف حسابكم. أكدوا رقم البطاقة على https://secure-bank.xyz فورا';

test('the seven slots come out in a fixed order', () => {
  const shape = readSlots(parcelA);
  assert.deepEqual(SLOT_NAMES, ['claimsToBe', 'wants', 'urgency', 'link', 'amount', 'deadline', 'action']);
  assert.equal(Object.keys(shape.slots).length, 7);
  assert.equal(shape.slots.claimsToBe, 'post');
  assert.equal(shape.slots.wants, 'money');
  assert.equal(shape.slots.link, 'link');
  assert.equal(shape.slots.amount, 'amount');
  assert.equal(shape.slots.deadline, 'deadline');
  assert.equal(shape.slots.action, 'click');
  assert.ok(shape.filled >= 6);
  assert.ok(Math.abs(SLOT_NAMES.reduce((sum, name) => sum + SLOT_WEIGHTS[name], 0) - 1) < 1e-9);
});

test('a new number, a new domain and new digits are the same campaign', () => {
  const a = readSlots(parcelA);
  const b = readSlots(parcelB);
  assert.equal(fingerprintOf(a), fingerprintOf(b));
  assert.equal(shapeSimilarity(a, b), 1);
  assert.equal(sameCampaign(a, b), true);
});

test('the domain is never part of the fingerprint', () => {
  const a = readSlots('طردكم محتجز. أدّوا الرسوم 30 درهم على https://maroc-post.top/x');
  const b = readSlots('طردكم محتجز. أدّوا الرسوم 30 درهم على https://another-shop.com/y');
  assert.equal(fingerprintOf(a), fingerprintOf(b));
});

test('a different story from the same institution is a different campaign', () => {
  const a = readSlots(parcelA);
  const b = readSlots(bankMessage);
  assert.notEqual(fingerprintOf(a), fingerprintOf(b));
  assert.equal(sameCampaign(a, b), false);
});

test('one slot in common is never a campaign', () => {
  const onlyBank = readSlots('بنككم: خبر مهم');
  const bankAsk = readSlots(bankMessage);
  assert.ok(onlyBank.filled < CAMPAIGN_MIN_FILLED);
  assert.equal(sameCampaign(onlyBank, bankAsk), false);
});

test('the same story in French and in Arabic reads the same slots', () => {
  const ar = readSlots('عزيزي، طردكم محتجز في الجمارك. أدّوا الرسوم 30 درهم على https://x.top قبل 24 ساعة. اضغط هنا');
  const fr = readSlots('Votre colis est retenu à la douane. Payez les frais 30 EUR sur https://y.xyz avant 24h. Cliquez ici');
  assert.equal(ar.slots.claimsToBe, fr.slots.claimsToBe);
  assert.equal(ar.slots.link, fr.slots.link);
  assert.equal(ar.slots.amount, fr.slots.amount);
  assert.equal(ar.slots.deadline, fr.slots.deadline);
  assert.equal(ar.slots.action, fr.slots.action);
});

test('a plain family message fills few slots and is never a campaign', () => {
  const shape = readSlots('salam, ghada nji 3andek f 7.5, jab liya khobz');
  assert.ok(shape.filled < CAMPAIGN_MIN_FILLED);
  assert.equal(sameCampaign(shape, readSlots(parcelA)), false);
});

test('the library learns a campaign once and recognises the next sighting', () => {
  let library: TemplateEntry[] = [];
  const first = learnTemplate(parcelA, library, { source: 'radar', category: 'parcel_fee', at: '2026-12-20T00:00:00Z' });
  library = first.library;
  assert.equal(first.added, true);
  assert.equal(library.length, 1);

  const again = learnTemplate(parcelB, library, { source: 'family', category: null, at: '2026-12-25T00:00:00Z' });
  assert.equal(again.added, false);
  assert.equal(again.library.length, 1);
  assert.equal(again.entry.source, 'radar');

  const match = matchLibrary(parcelB, library);
  assert.ok(match);
  assert.equal(match.entry.category, 'parcel_fee');
  assert.equal(match.similarity, 1);
});

test('a job offer and a parcel fee are not one campaign, however alike the slots look', () => {
  const job = readSlots('مبروك! تم اختيارك للعمل معنا براتب 4000 درهم شهريا. لتفعيل الملف ادفع رسوم التسجيل 150 درهم على https://jobs-maroc.online/x قبل نهاية اليوم.');
  const parcelShape = readSlots(parcelA);
  const similarity = shapeSimilarity(job, parcelShape);
  assert.ok(similarity >= 0.49, `the slots alone are close: ${similarity}`);
  assert.equal(sameCampaign(job, parcelShape), false);
});

test('a message the library has never seen does not match it', () => {
  const library = learnTemplate(parcelA, [], { source: 'radar', category: 'parcel_fee', at: '2026-12-20T00:00:00Z' }).library;
  assert.equal(matchLibrary(bankMessage, library), null);
  assert.equal(matchLibrary('salam, kif dayer?', library), null);
});
