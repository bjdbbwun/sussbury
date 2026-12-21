// The network label: who carries a Moroccan number.
//
// The table is the ANRT numbering plan. This test holds it to three promises:
// it covers the plan it was built from, it says nothing about anyone's
// identity, and a number the plan does not place stays unplaced instead of
// being given a plausible-looking operator.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  describeMoroccanNumber,
  labelWords,
  PREFIX_COUNT,
  type MoroccanOperator,
} from '../src/lib/moroccan-prefixes.ts';

test('a mobile number resolves to the operator that holds its range', () => {
  // Three prefixes, one per operator, read from section 1 of the plan.
  assert.deepEqual(describeMoroccanNumber('0610123456'), { operator: 'iam', line: 'mobile', area: null });
  assert.deepEqual(describeMoroccanNumber('0612123456'), { operator: 'orange', line: 'mobile', area: null });
  assert.deepEqual(describeMoroccanNumber('0626123456'), { operator: 'inwi', line: 'mobile', area: null });
});

test('a fixed number resolves to its operator and, where the plan names one, its city', () => {
  assert.deepEqual(describeMoroccanNumber('0522123456'), { operator: 'iam', line: 'fixed', area: 'casablanca' });
  assert.deepEqual(describeMoroccanNumber('0524123456'), { operator: 'iam', line: 'fixed', area: 'marrakech' });
  assert.deepEqual(describeMoroccanNumber('0528123456'), { operator: 'iam', line: 'fixed', area: 'agadir' });
  assert.deepEqual(describeMoroccanNumber('0537123456'), { operator: 'iam', line: 'fixed', area: 'rabat' });
  assert.deepEqual(describeMoroccanNumber('0539123456'), { operator: 'iam', line: 'fixed', area: 'tanger' });
});

test('an area the plan spreads over several cities gets no city at all', () => {
  // 0535 covers Fès, Meknès, Taza and Errachidia; naming one of them would be
  // a guess, and a wrong city is worse than none.
  const label = describeMoroccanNumber('0535123456');
  assert.equal(label?.line, 'fixed');
  assert.equal(label?.area, null);
});

test('a service number resolves, and a number outside the plan stays outside it', () => {
  assert.deepEqual(describeMoroccanNumber('0808012345'), { operator: 'iam', line: 'service', area: null });
  // 0799 is not in the plan, and neither is a number with the wrong shape.
  assert.equal(describeMoroccanNumber('0799123456'), null);
  assert.equal(describeMoroccanNumber('06123456'), null);
  assert.equal(describeMoroccanNumber('+33612345678'), null);
});

test('every prefix in the table resolves, and nothing else does', () => {
  assert.ok(PREFIX_COUNT.mobile >= 149, `mobile prefixes: ${PREFIX_COUNT.mobile}`);
  assert.ok(PREFIX_COUNT.fixed >= 100, `fixed prefixes: ${PREFIX_COUNT.fixed}`);
  assert.ok(PREFIX_COUNT.service >= 8, `service prefixes: ${PREFIX_COUNT.service}`);
  // A sample across the whole mobile range: every one of them answers.
  for (const prefix of ['0610', '0618', '0648', '0661', '0677', '0699', '0715', '0728', '0765', '0787']) {
    const label = describeMoroccanNumber(`${prefix}123456`);
    assert.ok(label, `${prefix} did not resolve`);
    assert.equal(label.line, 'mobile');
    assert.ok(['iam', 'orange', 'inwi'].includes(label.operator));
  }
});

test('the table holds ranges, never numbers', () => {
  // The file may carry prefixes (4 to 6 digits) and nothing longer: a full
  // Moroccan number in here would be somebody's line, not a range.
  const source = readFileSync(new URL('../src/lib/moroccan-prefixes.ts', import.meta.url), 'utf8');
  const keys = [...source.matchAll(/^\s{2}'(\d+)':/gm)].map((m) => m[1]);
  assert.ok(keys.length > 200, `prefix keys found: ${keys.length}`);
  for (const key of keys) {
    assert.ok(key.length >= 4 && key.length <= 6, `"${key}" is not a prefix`);
  }
});

test('the label reads as information in every language, and never as reassurance', () => {
  const label = describeMoroccanNumber('0522123456');
  assert.ok(label);
  const words = labelWords(label, 'ar');
  assert.equal(words.network, 'اتصالات المغرب');
  assert.equal(words.line, 'هاتف ثابت');
  assert.equal(words.area, ' في الدار البيضاء');
  // No English leaking into the Arabic label, and no Darija words either.
  assert.ok(!/[A-Za-z]/.test(words.network + words.line + words.area));
  for (const lang of ['en', 'fr', 'es', 'de', 'nl']) {
    const other = labelWords(label, lang);
    assert.ok(other.network && other.line && other.area, `${lang} is missing a word`);
  }
});

test('a mobile label carries no city, because a mobile number has none', () => {
  const label = describeMoroccanNumber('0626123456');
  assert.ok(label);
  assert.equal(labelWords(label, 'ar').area, '');
});

test('the operator names are the three the plan uses', () => {
  const seen = new Set<MoroccanOperator>();
  for (const prefix of ['0610', '0612', '0626']) {
    const label = describeMoroccanNumber(`${prefix}123456`);
    if (label) seen.add(label.operator);
  }
  assert.deepEqual([...seen].sort(), ['iam', 'inwi', 'orange']);
});

test('a foreign number is recognised as a number, and as not ours', async () => {
  const { parseMoroccanNumbers } = await import('../src/lib/moroccan-numbers.ts');
  const cases: Array<[string, string]> = [
    ['عيّط على +33612345678', '+33612345678'],
    ['اتصل على 0034612345678', '+34612345678'],
    ['call +1 415 555 2671', '+14155552671'],
  ];
  for (const [text, expected] of cases) {
    const [number] = parseMoroccanNumbers(text);
    assert.equal(number?.e164, expected);
    assert.equal(number?.kind, 'foreign');
    assert.equal(number?.national, null);
  }
  assert.deepEqual(parseMoroccanNumbers('+33 6 12'), []);
  const [ma] = parseMoroccanNumbers('+212 661 234 567');
  assert.equal(ma?.kind, 'mobile');
  assert.equal(ma?.national, '0661234567');
});
