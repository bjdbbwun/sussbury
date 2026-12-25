import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { normalizeReportedPhone } from '../src/lib/number-normalize.js';
import { readMoneyTarget } from '../src/lib/money-target.js';
import { reportedNumberWeight, summarizeReportedNumberEvents, type ReportedNumberEvent, type ReportedNumberSummary } from '../src/lib/number-registry.js';
import { phoneNumberPatternContext, phonePatternSignal } from '../src/lib/number-pattern.js';
import { hasReportedNumberSpoofRisk } from '../src/lib/number-spoof.js';
import { decideReportedNumber, verdictWithReportedNumber } from '../src/lib/number-decide.js';

const NOW = new Date('2026-12-24T20:00:00.000Z');
const number = '+212600000001';
const day = 24 * 60 * 60 * 1000;
const report = (report_ref: number, daysAgo: number, reporter_key = `reporter-${report_ref}`, category = 'asked_money'): ReportedNumberEvent => ({
  source: 'user_report', report_ref, reporter_key, category,
  created_at: new Date(NOW.getTime() - daysAgo * day).toISOString(),
});
const reportAt = (report_ref: number, ageMs: number, reporter_key: string): ReportedNumberEvent => ({
  source: 'user_report', report_ref, reporter_key, category: 'asked_money',
  created_at: new Date(NOW.getTime() - ageMs).toISOString(),
});
const summary = (values: Partial<ReportedNumberSummary> = {}): ReportedNumberSummary => ({
  number_e164: number,
  report_count: 1,
  category: 'asked_money',
  score: 1,
  active: true,
  multiple_reports: false,
  spoof_risk: false,
  ...values,
});

test('normalizes Moroccan mobile spellings to the same E.164 number', () => {
  assert.equal(normalizeReportedPhone('06 00 00 00 01'), number);
  assert.equal(normalizeReportedPhone('+212 6 00 00 00 01'), number);
  assert.equal(normalizeReportedPhone('00212 6 00 00 00 01'), number);
  assert.equal(normalizeReportedPhone('07-12-34-56-78'), '+212712345678');
  assert.equal(normalizeReportedPhone('05 22 00 00 00'), null);
  assert.equal(normalizeReportedPhone('+12025550123'), null);
});

test('report weights use a 30-day half-life and spam threshold 0.25', () => {
  assert.equal(reportedNumberWeight(NOW.toISOString(), NOW), 1);
  assert.equal(reportedNumberWeight('2026-11-24T20:00:00.000Z', NOW), 0.5);
  assert.equal(reportedNumberWeight('2026-10-25T20:00:00.000Z', NOW), 0.25);
  assert.equal(summarizeReportedNumberEvents([report(1, 60)], NOW).active, true);
  assert.equal(summarizeReportedNumberEvents([report(2, 61)], NOW).active, false);
});

test('old reports decay but are not cut off at 12 months', () => {
  const result = summarizeReportedNumberEvents([report(3, 400), report(4, 370)], NOW);
  assert.equal(result.report_count, 2);
  assert.ok(result.score > 0);
  assert.equal(result.active, false);
});

test('the same report reference is counted once', () => {
  const result = summarizeReportedNumberEvents([
    report(17, 1, 'same-reporter', 'asked_money'),
    report(17, 0, 'same-reporter', 'fake_seller'),
  ], NOW);
  assert.equal(result.report_count, 1);
  assert.equal(result.multiple_reports, false);
});

test('distinct reporters less than 24 hours apart count in score but not in multiple reports', () => {
  const result = summarizeReportedNumberEvents([
    reportAt(21, day, 'reporter-a'),
    reportAt(22, 1, 'reporter-b'),
  ], NOW);
  assert.equal(result.report_count, 2);
  assert.equal(result.active, true);
  assert.equal(result.multiple_reports, false);
});

test('two distinct reporters separated by 24 hours set multiple reports', () => {
  const result = summarizeReportedNumberEvents([
    reportAt(31, 25 * 60 * 60 * 1000, 'reporter-a'),
    reportAt(32, 0, 'reporter-b'),
  ], NOW);
  assert.equal(result.multiple_reports, true);
});

test('spoof risk requires all reports within 48 hours and 30 days of silence', () => {
  const cluster = [
    reportAt(41, 31 * day, 'reporter-a'),
    reportAt(42, 31 * day - 20 * 60 * 60 * 1000, 'reporter-b'),
  ];
  assert.equal(hasReportedNumberSpoofRisk(cluster, NOW), true);
  assert.equal(hasReportedNumberSpoofRisk([...cluster, reportAt(43, 2 * day, 'reporter-c')], NOW), false);
  assert.equal(hasReportedNumberSpoofRisk([cluster[0], reportAt(42, 31 * day - 49 * 60 * 60 * 1000, 'reporter-b')], NOW), false);
  assert.equal(hasReportedNumberSpoofRisk([cluster[0]], NOW), false);
});

test('a seed adds weight without creating an independent-reporter quorum', () => {
  const seed: ReportedNumberEvent = { source: 'seed_public_complaints', category: 'bank_information', created_at: NOW.toISOString() };
  const result = summarizeReportedNumberEvents([seed], NOW);
  assert.equal(result.score, 1);
  assert.equal(result.active, true);
  assert.equal(result.multiple_reports, false);
});

test('prefix, repeated, sequential and foreign patterns are gated context signals', () => {
  assert.equal(phoneNumberPatternContext('0808112345'), 'non_geographic_block');
  assert.equal(phoneNumberPatternContext('+212612345678'), 'sequential_digits');
  assert.equal(phoneNumberPatternContext('+212600000000'), 'repeated_digits');
  assert.equal(phoneNumberPatternContext('+12025550123'), 'foreign_number');
  assert.equal(phonePatternSignal({ raw: '+12025550123', institutionalClaim: false, hasSharedReport: false, language: 'en' }), null);
  assert.equal(phonePatternSignal({ raw: '+12025550123', institutionalClaim: true, hasSharedReport: false, language: 'en' })?.code, 'PHONE_NUMBER_PATTERN_CONTEXT');
});

test('named phone signals only change the verdict when the weighted score is active', () => {
  const decision = decideReportedNumber({
    baseVerdict: 'safe', summary: summary({ spoof_risk: true, multiple_reports: true }),
    rawNumber: '+212612345678', institutionalClaim: true, lookupUnavailable: false, language: 'en',
  });
  assert.equal(decision.verdict, 'suspicious');
  assert.equal(decision.riskScore, 40);
  assert.equal(decision.shouldRunAi, false);
  assert.deepEqual(new Set(decision.signals.map((signal) => signal.code)), new Set([
    'PHONE_REPORTED_SPAM', 'PHONE_MULTIPLE_REPORTS', 'PHONE_NUMBER_PATTERN_CONTEXT', 'PHONE_SPOOF_RISK',
  ]));
  assert.equal(verdictWithReportedNumber('dangerous', true), 'dangerous');
  const contextOnly = decideReportedNumber({
    baseVerdict: 'safe', summary: null, rawNumber: '+12025550123', institutionalClaim: true,
    lookupUnavailable: false, language: 'en',
  });
  assert.equal(contextOnly.verdict, 'safe');
  assert.equal(contextOnly.riskScore, 0);
  assert.equal(contextOnly.shouldRunAi, true);
  assert.deepEqual(contextOnly.signals.map((signal) => signal.code), ['PHONE_NUMBER_PATTERN_CONTEXT']);
  const nonVerdictSignals = decideReportedNumber({
    baseVerdict: 'safe', summary: summary({ score: 0.1, active: false, multiple_reports: true, spoof_risk: true }),
    rawNumber: '+212600000001', institutionalClaim: false, lookupUnavailable: false, language: 'en',
  });
  assert.equal(nonVerdictSignals.verdict, 'safe');
  assert.equal(nonVerdictSignals.riskScore, 0);
  assert.deepEqual(new Set(nonVerdictSignals.signals.map((signal) => signal.code)), new Set([
    'PHONE_MULTIPLE_REPORTS', 'PHONE_SPOOF_RISK',
  ]));
});

test('deleting a referenced source report removes its weight and count', () => {
  const sourceReports = new Set([51, 52]);
  let sharedRows = [report(51, 0), report(52, 30)];
  const before = summarizeReportedNumberEvents(sharedRows, NOW);
  assert.equal(before.report_count, 2);
  assert.equal(before.score, 1.5);
  sourceReports.delete(51);
  sharedRows = sharedRows.filter((row) => sourceReports.has(Number(row.report_ref)));
  const after = summarizeReportedNumberEvents(sharedRows, NOW);
  assert.equal(after.report_count, 1);
  assert.equal(after.score, 0.5);
  assert.equal(sharedRows.some((row) => row.report_ref === 51), false);
});

test('migration declares cascade, existing reporter-key use, weighted decay and no private seed rows', () => {
  const migration = readFileSync(path.resolve('supabase_migration_reported_numbers.sql'), 'utf8');
  assert.match(migration, /report_ref\s+BIGINT\s+NULL\s+REFERENCES\s+public\.money_reports\(id\)\s+ON DELETE CASCADE/i);
  assert.match(migration, /reporter_key/i);
  assert.match(migration, /number_report_events/i);
  assert.match(migration, /GRANT EXECUTE ON FUNCTION public\.number_report_events\(TEXT\) TO service_role/i);
  assert.doesNotMatch(migration, /POWER\s*\(/i);
  assert.doesNotMatch(migration, /^\s*\('\+212\d{9}',\s*NULL,\s*'seed_public_complaints'/m);
});

test('number logic is split into the required source modules', () => {
  for (const filename of ['number-normalize.ts', 'number-registry.ts', 'number-pattern.ts', 'number-spoof.ts', 'number-decide.ts']) {
    assert.ok(readFileSync(path.resolve('src/lib', filename), 'utf8').length > 0, `${filename} is missing`);
  }
});

test('a landline is checkable, even though only mobiles are reportable', () => {
  // A bank publishes its customer-service line as a landline. The check has to
  // take it, or the registry can never answer for the numbers it exists to
  // name; reporting stays mobile-only, which is where the spam is.
  assert.deepEqual(readMoneyTarget('+212522588888'), { kind: 'phone', value: '+212522588888' });
  assert.deepEqual(readMoneyTarget('05 22 58 88 88'), { kind: 'phone', value: '+212522588888' });
  assert.equal(normalizeReportedPhone('+212522588888'), null);
});

test('something that is not a Moroccan number is still refused', () => {
  assert.equal(readMoneyTarget('+33612345678'), null);
  assert.equal(readMoneyTarget('hello'), null);
  assert.equal(normalizeReportedPhone('+21252258888'), null);
});
