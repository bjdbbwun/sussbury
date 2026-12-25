// The three family algorithms, on their own.
//
// None of these touches the network or the database: they take what they are
// given and answer. So they are held here, on plain inputs, before any screen
// uses them.

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  matchesInCircle,
  templateShingles,
  templateSimilarity,
  templateShape,
} from '../src/components/family-v2/template-fingerprint.ts';
import { buildNetworks, networkForNumber } from '../src/components/family-v2/relationship-graph.ts';
import { FAMILY_REPORT_WEIGHT, familyReportsAloneAreEnough, weightedScore } from '../src/components/family-v2/trust-weight.ts';

test('the template survives a new number, a new link and new digits', () => {
  const first = 'عزيزي، طردكم محتجز في الجمارك. أدّوا الرسوم على https://maroc-post.top/1 ورقم الطلب 88231';
  const second = 'عزيزي، طردكم محتجز في الجمارك. أدّوا الرسوم على https://livois.xyz/pay ورقم الطلب 55901';
  const similarity = templateSimilarity(templateShingles(first), templateShingles(second));
  assert.ok(similarity > 0.55, `expected a template match, got ${similarity}`);
});

test('two different messages are not the same template', () => {
  const scam = 'طردكم محتجز في الجمارك، أدّوا الرسوم على هذا الرابط';
  const normal = 'موعدك مع الطبيب غدًا في العاشرة صباحًا، لا تتأخر';
  assert.ok(templateSimilarity(templateShingles(scam), templateShingles(normal)) < 0.2);
});

test('the shape keeps letters and drops links, digits and diacritics', () => {
  const shape = templateShape('اتصل على 0600112233 https://x.co/a الآن');
  assert.equal(/\d/.test(shape), false);
  assert.equal(shape.includes('http'), false);
  assert.ok(shape.includes('اتصل'));
});

test('a member who met the same template is named, with the overlap', () => {
  const text = 'بنك الشعبي: حسابكم موقوف مؤقتًا. سجّلوا الدخول من https://chaabi-secure.top لتفعيله';
  const others = [
    { memberId: 'member-a', text: 'بنك الشعبي: حسابكم موقوف مؤقتًا. سجّلوا الدخول من https://chaabi-secure.xyz لتفعيله', at: '2026-12-24T20:00:00Z' },
    { memberId: 'member-b', text: 'غدًا موعد الغداء مع العائلة', at: '2026-12-24T19:00:00Z' },
  ];
  const matches = matchesInCircle(text, others);
  assert.equal(matches.length, 1);
  assert.equal(matches[0].memberId, 'member-a');
  assert.ok(matches[0].similarity > 0.55);
});

test('a number with no reports joins a network by template and window', () => {
  const observations = [
    { number: '+212600000001', template: 'parcel-held-pay-fee', host: 'maroc-post.top', at: '2026-12-20T10:00:00Z' },
    { number: '+212600000002', template: 'parcel-held-pay-fee', host: 'livois.xyz', at: '2026-12-21T09:00:00Z' },
    { number: '+212600000003', template: 'other-shape', host: null, at: '2026-12-21T09:00:00Z' },
  ];
  const networks = buildNetworks(observations);
  assert.equal(networks.length, 1);
  assert.deepEqual(networks[0].numbers.sort(), ['+212600000001', '+212600000002']);
  assert.equal(networkForNumber('+212600000002', observations)?.template, 'parcel-held-pay-fee');
  assert.equal(networkForNumber('+212600000003', observations), null);
});

test('a shared host bridges two sending windows', () => {
  const observations = [
    { number: '+212600000010', template: 'tpl', host: 'same-host.ma', at: '2026-12-01T10:00:00Z' },
    { number: '+212600000011', template: 'tpl', host: 'same-host.ma', at: '2026-12-10T10:00:00Z' },
  ];
  const networks = buildNetworks(observations);
  assert.equal(networks.length, 1);
  assert.deepEqual(networks[0].hosts, ['same-host.ma']);
});

test('one family report is worth more than one stranger report', () => {
  const stranger = weightedScore([{ fromFamily: false, weight: 1 }]);
  const family = weightedScore([{ fromFamily: true, weight: 1 }]);
  assert.equal(stranger, 1);
  assert.equal(family, FAMILY_REPORT_WEIGHT);
  assert.ok(family > stranger);
});

test('family reports alone can carry a number over the threshold, and are bounded', () => {
  assert.equal(familyReportsAloneAreEnough([{ fromFamily: true, weight: 1 }], 0.25), true);
  assert.equal(familyReportsAloneAreEnough([], 0.25), false);
  // A weight outside 0..1 is clamped, never trusted as a multiplier.
  assert.equal(weightedScore([{ fromFamily: true, weight: 9 }]), FAMILY_REPORT_WEIGHT);
  assert.equal(weightedScore([{ fromFamily: true, weight: -3 }]), 0);
});
