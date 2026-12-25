// The feedback loop's terms, as tests.
//
// Consent is the whole design: a scan is not a training row, a no is a no, and a
// deletion request can still find the rows a person gave us without the table
// ever holding who they are.

import test from 'node:test';
import assert from 'node:assert/strict';

import { buildLearningRow, deleteLearningRows, subjectKeyFor, toJsonLine } from '../src/lib/learning.js';

const PEPPER = 'test-pepper-not-a-real-one';
const USER = 'user-6f1c';

function submit(overrides: Record<string, unknown> = {}) {
  return buildLearningRow(
    {
      message: 'سلام، عندك مخالفة في الحساب، دخل لهاد الرابط: http://cih-secure-verify.xyz/login',
      productVerdict: 'dangerous',
      agreed: true,
      language: 'Arabic',
      model: '@cf/google/gemma-4-26b-a4b-it',
      consent: true,
      ...overrides,
    },
    { userId: USER, pepper: PEPPER, now: new Date('2026-12-19T20:00:00.000Z') },
  );
}

test('a scan without consent stores nothing', () => {
  for (const consent of [false, undefined, null, 'true', 1, 'yes']) {
    const result = submit({ consent });
    assert.ok('reason' in result, `consent ${JSON.stringify(consent)} must be refused`);
    assert.equal((result as any).reason, 'no_consent');
    assert.equal((result as any).row, undefined);
  }
});

test('a scan with consent builds exactly one row', () => {
  const result = submit();
  assert.ok(!('reason' in result));
  const row = (result as any).row;
  assert.ok(row);

  // The columns, and nothing else: no user id, no email, no scan id.
  assert.deepEqual(Object.keys(row).sort(), [
    'agreed',
    'content_kind',
    'corrected_verdict',
    'created_at',
    'language',
    'message_text',
    'model',
    'note',
    'product_verdict',
    'reason',
    'risk_score',
    'signals',
    'subject_key',
  ]);
  assert.equal(row.product_verdict, 'dangerous');
  assert.equal(row.agreed, true);
  assert.equal(row.corrected_verdict, null);
  assert.equal(row.created_at, '2026-12-19T20:00:00.000Z');
  assert.ok(!JSON.stringify(row).includes(USER), 'the row must not carry the account id');
});

test('a correction only exists when the person disagreed, and it has to differ', () => {
  const agreedWithCorrection = submit({ correction: 'safe' });
  const row = (agreedWithCorrection as any).row;
  // A correction on a "yes" is dropped rather than stored: there is nothing to
  // correct.
  assert.equal(row.corrected_verdict, null);

  const disagreed = submit({ agreed: false, correction: 'safe', note: 'هذه رسالة عادية من صديق' });
  const corrected = (disagreed as any).row;
  assert.equal(corrected.agreed, false);
  assert.equal(corrected.corrected_verdict, 'safe');
  assert.equal(corrected.note, 'هذه رسالة عادية من صديق');

  // Saying "no, it should have been what you said" is not a correction.
  const same = submit({ agreed: false, correction: 'dangerous' });
  assert.equal((same as any).reason, 'correction_matches_verdict');

  // An invented verdict is refused.
  const invented = submit({ agreed: false, correction: 'probably-fine' });
  assert.equal((invented as any).reason, 'bad_correction');
});

test('a message the product never judged is refused', () => {
  assert.equal((submit({ productVerdict: 'maybe' }) as any).reason, 'bad_product_verdict');
  assert.equal((submit({ message: '   ' }) as any).reason, 'empty_message');
  assert.equal((submit({ message: 'x'.repeat(5001) }) as any).reason, 'message_too_long');
  assert.equal((submit({ agreed: 'yes' }) as any).reason, 'missing_agreement');
});

test('a deletion handle exists, and it is not the account id', () => {
  const key = subjectKeyFor(USER, PEPPER);
  assert.equal(key.length, 32);
  assert.ok(!key.includes(USER));
  // Same person, same pepper, same handle: that is what makes deletion work.
  assert.equal(subjectKeyFor(USER, PEPPER), key);
  // A different pepper is a different handle, which is why it is required.
  assert.notEqual(subjectKeyFor(USER, 'another-pepper'), key);
  assert.notEqual(subjectKeyFor('user-other', PEPPER), key);
});

test('without a pepper nothing is written, because nothing could be deleted', () => {
  assert.throws(() => subjectKeyFor(USER, '   '));
  const result = submit({});
  // A row built with the real pepper still works; the refusal path is the pepper.
  assert.ok((result as any).row);
  const refused = buildLearningRow(
    {
      message: 'سلام',
      productVerdict: 'safe',
      agreed: true,
      consent: true,
    },
    { userId: USER, pepper: '  ' },
  );
  assert.equal((refused as any).reason, 'no_pepper');
});

test('the export line carries the message and the verdict, never the handle', () => {
  const row = (submit({ agreed: false, correction: 'safe' }) as any).row;
  const line = toJsonLine({ ...row, id: 'uuid', subject_key: 'should-not-appear' });
  const parsed = JSON.parse(line);

  assert.equal(parsed.message_text, row.message_text);
  assert.equal(parsed.corrected_verdict, 'safe');
  assert.ok(!line.includes('subject_key'));
  assert.ok(!line.includes('should-not-appear'));
  assert.ok(!line.includes('"id"'));
  assert.ok(!line.includes(USER));
});

test('a deletion request removes that person\'s rows and leaves the others', async () => {
  // The table as the database holds it: a hash per contributor, no account id.
  const mine = subjectKeyFor(USER, PEPPER);
  const theirs = subjectKeyFor('user-elsewhere', PEPPER);
  const rows = [
    { id: '1', subject_key: mine, message_text: 'a' },
    { id: '2', subject_key: mine, message_text: 'b' },
    { id: '3', subject_key: theirs, message_text: 'c' },
  ];

  const store = {
    async rpc(name: string, args: Record<string, unknown>) {
      assert.equal(name, 'learning_feedback_delete');
      const before = rows.length;
      for (let index = rows.length - 1; index >= 0; index -= 1) {
        if (rows[index].subject_key === args.p_subject_key) rows.splice(index, 1);
      }
      return { data: before - rows.length, error: null };
    },
  };

  const removed = await deleteLearningRows(store, USER, PEPPER);
  assert.equal(removed, 2);
  assert.deepEqual(rows.map((row) => row.id), ['3']);
  assert.ok(rows.every((row) => row.subject_key !== mine));
});

test('a deletion that the database refuses fails loudly', async () => {
  const store = {
    async rpc() {
      return { data: null, error: { message: 'permission denied' } };
    },
  };
  await assert.rejects(() => deleteLearningRows(store, USER, PEPPER), /permission denied/);
});

test('the numbers on the card travel with the row, and only as numbers', () => {
  const withScore = submit({ score: 73.6, signals: ['LISTED_BLOCKLIST', 'CERT_AGE_NEW'] });
  const row = (withScore as any).row;
  assert.equal(row.risk_score, 74, 'the score is rounded to a whole number');
  assert.deepEqual(row.signals, ['LISTED_BLOCKLIST', 'CERT_AGE_NEW']);

  // A score outside 0-100 is clamped rather than stored as-is.
  const clamped = submit({ score: 240 });
  assert.equal((clamped as any).row.risk_score, 100);

  // Anything that is not a number is dropped: the engine's number is the only
  // one this column may hold.
  const junk = submit({ score: 'eighty' as any, signals: ['not a code', 'A_B', 42 as any] });
  assert.equal((junk as any).row.risk_score, null);
  assert.deepEqual((junk as any).row.signals, ['A_B']);
});

test('a quick reason is kept only on a disagreement', () => {
  const agreed = submit({ agreed: true, reason: 'scam_missed' });
  assert.equal((agreed as any).row.reason, null, 'a yes has no reason');

  const disagreed = submit({ agreed: false, correction: 'safe', reason: 'normal_flagged' });
  assert.equal((disagreed as any).row.reason, 'normal_flagged');

  // Only the two mistakes the card offers are accepted.
  const other = submit({ agreed: false, correction: 'safe', reason: 'something_else' });
  assert.equal((other as any).row.reason, null);
});

test('the row keeps the shape of the message, not what it said', () => {
  const row = (submit() as any).row;

  // The host is the impersonated brand, which is the whole signal. The path is
  // where a token would live, so it does not survive.
  assert.ok(row.message_text.includes('cih-secure-verify.xyz'), 'the host stays');
  assert.ok(!row.message_text.includes('/login'), 'the path does not');
  assert.ok(!row.message_text.includes('http'), 'no scheme');
  // Nothing that could name a person or an amount.
  assert.ok(!/[0-9\u0660-\u0669\u06F0-\u06F9]{2,}/.test(row.message_text), 'no run of digits survives');
  assert.ok(row.message_text.length <= 400);

  // And the phrasing the corpus exists for is still there.
  assert.ok(row.message_text.includes('دخل لهاد الرابط'));
});

test('a mailbox keeps its domain and loses the person', () => {
  const row = (submit({ message: 'راسلنا على yassine.bouglal+scam@gmail.com أو 0612345678' }) as any).row;
  assert.ok(row.message_text.includes('@gmail.com'), 'the domain stays');
  assert.ok(!row.message_text.includes('yassine'), 'the mailbox does not');
  assert.ok(!row.message_text.includes('0612345678'), 'the number does not');
});
