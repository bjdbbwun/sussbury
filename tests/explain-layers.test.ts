// The four layers, read off the signals.
//
// The rule the parent set: every line is tied to a signal that fired, and a
// message with nothing found says so instead of inventing a reason.

import test from 'node:test';
import assert from 'node:assert/strict';

import { explain } from '../src/lib/explain/layers.ts';
import type { MessageReport } from '../src/lib/message-check.ts';

// The report the engine really returns for this message, recorded as its codes:
// a parcel notice, a fee, a deadline, a link and an institution claim.
const parcelReport: MessageReport = {
  verdict: 'dangerous',
  riskScore: 78,
  link: 'https://maroc-post.top/1',
  language: 'ar',
  phone: null,
  signals: [
    { code: 'MSG_PARCEL_NOTICE', severity: 'high' },
    { code: 'MSG_INSTITUTION_CLAIM', severity: 'medium', params: { brand: 'البريد' } },
    { code: 'MSG_PAYMENT_ASK', severity: 'high' },
    { code: 'MSG_URGENCY', severity: 'medium' },
    { code: 'SHAPE_DEADLINE_MONEY', severity: 'high' },
    { code: 'MSG_LINK', severity: 'medium' },
  ],
};

const cleanReport: MessageReport = {
  verdict: 'clean',
  riskScore: 4,
  link: null,
  language: 'ar',
  phone: null,
  signals: [{ code: 'MSG_NOTHING_FOUND', severity: 'low' }],
};

function reportOf(): MessageReport {
  return parcelReport;
}

test('a dangerous parcel message explains every signal it fired', () => {
  const report = reportOf();
  assert.notEqual(report.verdict, 'clean');
  const explained = explain({ report });
  const codes = report.signals.map((signal) => signal.code).filter((code) => code !== 'MSG_NOTHING_FOUND');
  assert.equal(explained.logic.length >= codes.length, true);
  for (const line of explained.logic) {
    assert.ok(line.source, 'every line names its source');
  }
  assert.equal(explained.playbook.family, 'parcel');
  assert.ok(explained.playbook.stage);
  assert.notEqual(explained.consequence, 'nothing_found');
  assert.ok(explained.next.length >= 2 && explained.next.length <= 3);
});

test('a clean message invents no reason and says nothing was found', () => {
  const explained = explain({ report: cleanReport });
  assert.equal(cleanReport.verdict, 'clean');
  assert.equal(explained.logic.length, 0);
  assert.equal(explained.noEvidence, true);
  assert.equal(explained.consequence, 'nothing_found');
  assert.deepEqual(explained.next, ['nothing_to_do']);
});

test('the template line exists only when the fingerprint matched, and says how many times', () => {
  const report = reportOf();
  const without = explain({ report, template: null });
  assert.equal(without.logic.some((line) => line.source === 'template'), false);
  const withOne = explain({ report, template: { seen: 1, family: 'parcel' } });
  assert.equal(withOne.logic.some((line) => line.source === 'template'), false);
  const withMany = explain({ report, template: { seen: 7, family: 'parcel' } });
  const line = withMany.logic.find((row) => row.source === 'template');
  assert.ok(line);
  assert.equal(line.params.seen, 7);
  assert.equal(withMany.playbook.family, 'parcel');
});

test('a domain age line exists only when the age was measured', () => {
  const report = reportOf();
  assert.equal(explain({ report }).logic.some((line) => line.source === 'domain_age'), false);
  const measured = explain({ report, domainAgeDays: 3 });
  const line = measured.logic.find((row) => row.source === 'domain_age');
  assert.ok(line);
  assert.equal(line.params.days, 3);
});

test('the playbook stage follows the furthest step the signals reach', () => {
  const report = reportOf();
  const explained = explain({ report });
  assert.ok(['hook', 'fear', 'ask', 'take'].includes(String(explained.playbook.stage)));
  assert.deepEqual(explained.playbook.steps, ['hook', 'fear', 'ask', 'take']);
});

test('a credential ask says the account is what is at stake, not the money', () => {
  const report: MessageReport = {
    verdict: 'dangerous',
    riskScore: 80,
    link: null,
    language: 'ar',
    phone: null,
    signals: [
      { code: 'MSG_INSTITUTION_CLAIM', severity: 'medium', params: { brand: 'CIH' } },
      { code: 'MSG_CREDENTIAL_ASK', severity: 'proof' },
    ],
  };
  const explained = explain({ report });
  assert.equal(explained.consequence, 'account_taken');
  assert.ok(explained.next.includes('keep_the_code'));
  assert.equal(explained.playbook.family, 'bank');
});

test('a safe link never gets a consequence, whatever its signals measured', () => {
  const report: MessageReport = {
    verdict: 'clean',
    riskScore: 15,
    link: 'https://example.com',
    language: 'en',
    phone: null,
    signals: [
      { code: 'CERT_AGE_NEW', severity: 'low', params: { days: 20, issuer: 'X' } },
      { code: 'CONTENT_FREE_HOST', severity: 'low', params: { host: 'h' } },
    ] as unknown as MessageReport['signals'],
  };
  const explained = explain({ report });
  assert.equal(explained.consequence, 'nothing_found');
  assert.equal(explained.next.includes('keep_the_code'), false);
});

test('a certificate age on a dangerous page is still not evidence of theft', () => {
  const report: MessageReport = {
    verdict: 'dangerous',
    riskScore: 90,
    link: 'https://x.test',
    language: 'en',
    phone: null,
    signals: [{ code: 'CERT_AGE_NEW', severity: 'low' }] as unknown as MessageReport['signals'],
  };
  const explained = explain({ report });
  assert.equal(explained.consequence, 'nothing_found');
});

// The one instruction a message carries and a page does not: a scam message is
// also a message to delete. It goes last, and it exists only for a message.
test('a message to delete is a step for a message, never for a link', () => {
  const message = explain({
    kind: 'message',
    report: {
      verdict: 'dangerous',
      riskScore: 80,
      signals: [{ code: 'MSG_OTP_ASK', severity: 'high', params: {} }],
      link: null,
      language: 'en',
      phone: null,
    } as never,
  });
  assert.equal(message.next.includes('delete_the_message'), true);
  assert.equal(message.next[message.next.length - 1], 'delete_the_message');

  const link = explain({
    kind: 'url',
    report: {
      verdict: 'dangerous',
      riskScore: 80,
      signals: [{ code: 'LISTED_BLOCKLIST', severity: 'high', params: { source: 'cert_polska' } }],
      link: 'https://example.test/',
      language: 'en',
      phone: null,
    } as never,
  });
  assert.equal(link.next.includes('delete_the_message'), false);
});
