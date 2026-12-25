// The blocking system, on plain inputs.
//
// Nothing here touches a network or a database: facts go in, a score and a
// decision come out. The cases that matter are the ones where a wrong answer
// would hurt a real person: a doctor blocked, a scam passed, a correction
// ignored.

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  CORRECTION_STEP,
  MAX_SINGLE_SIGNAL_POINTS,
  MIN_SIGNAL_WEIGHT,
  RISK_SIGNALS,
  RISK_WEIGHTS,
  applyCorrection,
  scoreRisk,
  type RiskSignalCode,
} from '../src/lib/block/risk-score.ts';
import {
  DEFAULT_BLOCKING_LEVEL,
  LEVEL_RULES,
  bandOf,
  blockedFrom,
  decide,
  dominantSignal,
  isBlocked,
  learnFromRelease,
  manualBlock,
  releaseFromBlock,
} from '../src/lib/block/block-decision.ts';
import {
  REPORT_SATURATION,
  conclusiveEvidence,
  signalsFromScan,
  toSignals,
} from '../src/lib/block/signal-inputs.ts';

const total = (weights: Record<RiskSignalCode, number>) =>
  RISK_SIGNALS.reduce((sum, code) => sum + weights[code], 0);

test('nothing measured scores zero and passes', () => {
  const scored = scoreRisk({});
  assert.equal(scored.score, 0);
  assert.equal(scored.signalsUsed, 0);
  assert.equal(decide({ score: 0, signalsUsed: 0, evidence: [] }).band, 'pass');
});

test('no single signal can raise a warning, whatever it is worth', () => {
  for (const code of RISK_SIGNALS) {
    const scored = scoreRisk({ [code]: 1 });
    assert.ok(scored.score <= MAX_SINGLE_SIGNAL_POINTS, `${code} alone scored ${scored.score}`);
    assert.ok(scored.score < LEVEL_RULES.conclusive.warnAt, `${code} alone reached the warn band`);
    assert.equal(decide({ score: scored.score, signalsUsed: 1, evidence: ['known_template'] }).band, 'pass');
  }
});

test('all six signals together reach 100 and can block', () => {
  const scored = scoreRisk({ engine: 1, reports: 1, template: 1, network: 1, institution: 1, domainAge: 1 });
  assert.equal(scored.score, 100);
  assert.equal(scored.signalsUsed, 6);
  const signals = { engine: 1, reports: 1, template: 1, network: 1, institution: 1, domainAge: 1 };
  const decision = decide({ score: scored.score, signalsUsed: scored.signalsUsed, evidence: ['reported_network'], signals });
  assert.equal(decision.band, 'block');
  assert.equal(decision.autoBlock, true);
});

test('a high score without conclusive evidence only warns', () => {
  const decision = decide({ score: 95, signalsUsed: 4, evidence: [] });
  assert.equal(decision.band, 'warn');
  assert.equal(decision.autoBlock, false);
  assert.equal(decision.reason, 'no_conclusive_evidence');
});

test('conclusive evidence with nothing measured behind it only warns', () => {
  const decision = decide({ score: 88, signalsUsed: 1, evidence: ['known_template'], signals: { engine: 1 } });
  assert.equal(decision.band, 'warn');
  assert.equal(decision.autoBlock, false);
  assert.equal(decision.reason, 'no_supporting_signal');
});

test('the boundary: conclusive plus one measured fact blocks, conclusive alone does not', () => {
  // Zero supporting facts: the engine verdict and the template do not count.
  const alone = decide({ score: 30, signalsUsed: 1, evidence: ['known_template'], signals: { engine: 1 } });
  assert.equal(alone.autoBlock, false);
  // One measured fact behind it: blocks without needing a high score.
  for (const code of ['reports', 'network', 'domainAge', 'institution'] as const) {
    const decision = decide({ score: 30, signalsUsed: 2, evidence: ['known_template'], signals: { engine: 1, [code]: 0.4 } });
    assert.equal(decision.autoBlock, true, `${code} should stand behind the evidence`);
    assert.equal(decision.reason, 'conclusive_supported');
    assert.equal(decision.band, 'block');
  }
  // A different claimed institution never reaches the evidence at all.
  const different = decide({
    score: 90,
    signalsUsed: 4,
    evidence: [],
    signals: { engine: 1, reports: 1, domainAge: 1, institution: 1 },
  });
  assert.equal(different.autoBlock, false);
});

test('the default bands sit exactly where they were set', () => {
  assert.equal(bandOf(0), 'pass');
  assert.equal(bandOf(39), 'pass');
  assert.equal(bandOf(40), 'warn');
  assert.equal(bandOf(70), 'warn');
  assert.equal(bandOf(71), 'block');
  assert.equal(bandOf(100), 'block');
  assert.equal(DEFAULT_BLOCKING_LEVEL, 'conclusive');
  assert.equal(LEVEL_RULES.conclusive.warnAt, 40);
  assert.equal(LEVEL_RULES.conclusive.blockAt, 71);
});

test('the person picks the level, and each level moves the line', () => {
  // Block only the conclusive: the default, and the strictest about evidence.
  assert.equal(decide({ score: 85, signalsUsed: 3, evidence: ['known_template'], signals: { engine: 1, template: 1, domainAge: 1 } }).autoBlock, true);
  // Block everything suspicious: 40 blocks, without evidence.
  const strict = decide({ score: 45, signalsUsed: 2, evidence: [], level: 'strict', signals: { engine: 1, reports: 1 } });
  assert.equal(strict.band, 'block');
  assert.equal(strict.autoBlock, true);
  assert.equal(strict.reason, 'user_level');
  // Warn only: never blocks, not even at 100 with evidence.
  const warnOnly = decide({ score: 100, signalsUsed: 5, evidence: ['known_template', 'reported_network'], level: 'warn_only' });
  assert.equal(warnOnly.band, 'warn');
  assert.equal(warnOnly.autoBlock, false);
  assert.equal(bandOf(100, 'warn_only'), 'warn');
  // And no level ever blocks a trusted contact.
  for (const level of ['conclusive', 'strict', 'warn_only'] as const) {
    const decision = decide({ score: 100, signalsUsed: 5, evidence: ['known_template'], level, trustedContact: true });
    assert.equal(decision.autoBlock, false, level);
  }
});

test('a block is written with its number, category, score and signals', () => {
  const scored = scoreRisk({ engine: 1, reports: 1, template: 1, network: 0.8 });
  const decision = decide({
    score: scored.score,
    signalsUsed: scored.signalsUsed,
    evidence: ['known_template'],
    signals: { engine: 1, reports: 1, template: 1, network: 0.8 },
  });
  const record = blockedFrom('+212600000000', scored.score, decision, '2026-12-25T00:00:00Z', {
    category: 'parcel_fee',
    signals: scored.contributions.map((row) => row.code),
  });
  assert.ok(record);
  assert.equal(record.number, '+212600000000');
  assert.equal(record.category, 'parcel_fee');
  assert.equal(record.source, 'algorithm');
  assert.equal(record.releasedAt, null);
  assert.deepEqual(record.signals, ['engine', 'reports', 'template', 'network']);
  assert.equal(isBlocked(record), true);
});

test('a number the person blocked by hand is a record too', () => {
  const record = manualBlock('+212611111111', '2026-12-25T00:00:00Z', 'annoying');
  assert.equal(record.source, 'manual');
  assert.equal(record.score, 0);
  assert.equal(record.category, 'annoying');
  assert.equal(isBlocked(record), true);
  assert.equal(isBlocked(releaseFromBlock(record, '2026-12-25T00:10:00Z')), false);
});

test('an unblock corrects the signal that took the decision', () => {
  const scored = scoreRisk({ reports: 0.2, template: 1 });
  const heaviest = dominantSignal(scored.contributions);
  assert.equal(heaviest, 'template');
  const after = learnFromRelease({ ...RISK_WEIGHTS }, scored.contributions);
  assert.ok(after.template < RISK_WEIGHTS.template);
  assert.ok(Math.abs(RISK_SIGNALS.reduce((sum, code) => sum + after[code], 0) - 100) < 0.01);
  assert.equal(dominantSignal([]), null);
});

test('a correction releases the number at once, whatever the score', () => {
  const decision = decide({ score: 99, signalsUsed: 5, evidence: ['known_template'], signals: { engine: 1, reports: 1, template: 1 } });
  const record = blockedFrom('+212600000000', 99, decision, '2026-12-25T00:00:00Z');
  assert.ok(record);
  assert.equal(isBlocked(record), true);
  const released = releaseFromBlock(record, '2026-12-25T00:05:00Z');
  assert.equal(isBlocked(released), false);
  assert.equal(released.releasedAt, '2026-12-25T00:05:00Z');
  assert.equal(decide({ score: 100, signalsUsed: 5, evidence: ['known_template'], corrected: true }).band, 'pass');
});

test('a trusted contact is never blocked, even at 100 with evidence', () => {
  const decision = decide({
    score: 100,
    signalsUsed: 5,
    evidence: ['known_template', 'reported_network', 'impersonated_official'],
    trustedContact: true,
  });
  assert.equal(decision.autoBlock, false);
  assert.equal(decision.band, 'warn');
  assert.equal(decision.reason, 'trusted_contact');
});

test('a correction shifts the weight of the signal that was wrong, not the others at random', () => {
  const before = { ...RISK_WEIGHTS };
  const after = applyCorrection(before, 'template', 'down');
  assert.equal(after.template, before.template - CORRECTION_STEP);
  assert.ok(Math.abs(total(after) - 100) < 0.01, `weights sum to ${total(after)}`);
  assert.ok(after.reports > before.reports, 'the other signals take up what template gave away');
  for (const code of RISK_SIGNALS) {
    assert.ok(after[code] >= MIN_SIGNAL_WEIGHT, `${code} fell below the floor`);
  }
});

test('repeated corrections stop at the floor instead of deleting a signal', () => {
  let weights = { ...RISK_WEIGHTS };
  for (let i = 0; i < 40; i += 1) weights = applyCorrection(weights, 'institution', 'down');
  assert.equal(weights.institution, MIN_SIGNAL_WEIGHT);
  assert.ok(Math.abs(total(weights) - 100) < 0.01);
});

test('the engine verdict is a signal now, and still cannot block alone', () => {
  const dangerous = scoreRisk({ engine: 1 });
  assert.equal(dangerous.signalsUsed, 1);
  assert.ok(dangerous.score > 0 && dangerous.score < LEVEL_RULES.conclusive.warnAt);
  assert.equal(decide({ score: dangerous.score, signalsUsed: 1, evidence: ['known_template'] }).autoBlock, false);
  const both = scoreRisk({ engine: 1, template: 1 });
  assert.ok(both.score >= 40);
  assert.equal(toSignals({ engineVerdict: 'dangerous' }).engine, 1);
  assert.equal(toSignals({ engineVerdict: 'suspicious' }).engine, 0.6);
  assert.equal(toSignals({ engineVerdict: 'clean' }).engine, undefined);
});

test('a scan fact reaches the score: feed hit, redirect chain, domain age, campaign size', () => {
  const feed = toSignals({ feedHit: true });
  assert.equal(feed.reports, 1);
  const redirects = toSignals({ redirectHops: 2 });
  assert.ok((redirects.network ?? 0) > 0 && (redirects.network ?? 0) < 1);
  const cloaked = toSignals({ redirectHops: 6 });
  assert.equal(cloaked.network, 1);
  const campaign = toSignals({ networkSize: 4 });
  assert.ok((campaign.network ?? 0) > 0);
  const everything = scoreRisk(toSignals({
    engineVerdict: 'dangerous',
    feedHit: true,
    redirectHops: 3,
    domainAgeDays: 2,
    claimsInstitution: true,
    officialChannel: false,
  }));
  assert.equal(everything.signalsUsed >= 4, true);
});

test('the link scan facts reach the score, and a missing fact is not a zero', () => {
  const known = signalsFromScan({ domainAge: { status: 'known', ageDays: 2 }, redirects: ['a', 'b', 'c'], engineVerdict: 'dangerous' });
  assert.equal(known.domainAge, 1);
  assert.ok((known.network ?? 0) > 0);
  assert.equal(known.engine, 1);

  const unknown = signalsFromScan({ domainAge: { status: 'unknown' }, redirects: [], engineVerdict: 'clean' });
  assert.equal(unknown.domainAge, undefined, 'an unknown age contributes nothing');
  assert.equal(unknown.network, undefined);
  assert.equal(unknown.engine, undefined);

  const reported = signalsFromScan({ reportedNumber: { report_count: 3, active: true } });
  assert.ok((reported.reports ?? 0) > 0);
  const inactive = signalsFromScan({ reportedNumber: { report_count: 3, active: false } });
  assert.equal(inactive.reports, undefined);

  const familyOnly = signalsFromScan({ familyReports: [{ fromFamily: true, weight: 1 }] });
  assert.ok((familyOnly.reports ?? 0) > 0);
});

test('the score does not depend on the order the signals arrive in', () => {
  const a = scoreRisk({ reports: 0.4, template: 0.9, network: 0.2 });
  const b = scoreRisk({ network: 0.2, template: 0.9, reports: 0.4 });
  assert.equal(a.score, b.score);
});

test('family reports weigh more than a stranger, and both count', () => {
  const stranger = toSignals({ reports: [{ fromFamily: false, weight: 1 }] });
  const family = toSignals({ reports: [{ fromFamily: true, weight: 1 }] });
  assert.ok(family.reports > stranger.reports);
  assert.ok(family.reports <= 1);
  const saturated = toSignals({
    reports: Array.from({ length: 3 }, () => ({ fromFamily: true, weight: 1 })),
  });
  assert.equal(saturated.reports, 1);
  assert.ok(REPORT_SATURATION > 0);
});

test('a template below the floor is not a template match', () => {
  assert.equal(toSignals({ bestTemplateSimilarity: 0.5 }).template, 0);
  const mid = toSignals({ bestTemplateSimilarity: 0.8 }).template ?? 0;
  assert.ok(mid > 0.4 && mid < 0.7, `0.8 similarity gave ${mid}`);
  assert.equal(toSignals({ bestTemplateSimilarity: 1 }).template, 1);
});

test('a fresh domain counts, an old one does not, and an unknown one is not guessed', () => {
  assert.equal(toSignals({ domainAgeDays: 2 }).domainAge, 1);
  assert.equal(toSignals({ domainAgeDays: 400 }).domainAge, 0);
  assert.equal(toSignals({}).domainAge, undefined);
});

test('a template match is conclusive only when the institution agrees and the verdict is dangerous', () => {
  const base = { bestTemplateSimilarity: 0.67, engineVerdict: 'dangerous' as const };
  // Same institution on both sides: conclusive.
  assert.deepEqual(
    conclusiveEvidence({ ...base, templateInstitution: { matched: 'bank', message: 'bank' } }),
    ['known_template'],
  );
  // One side names none: still the same campaign.
  assert.deepEqual(
    conclusiveEvidence({ ...base, templateInstitution: { matched: 'bank', message: 'none' } }),
    ['known_template'],
  );
  // Different institution: a strong warning, never the conclusive evidence.
  assert.deepEqual(
    conclusiveEvidence({ ...base, templateInstitution: { matched: 'bank', message: 'post' } }),
    [],
  );
  // Not dangerous: never conclusive, however similar.
  assert.deepEqual(
    conclusiveEvidence({ ...base, engineVerdict: 'suspicious', templateInstitution: { matched: 'bank', message: 'bank' } }),
    [],
  );
  // Below the measured bar: not conclusive.
  assert.deepEqual(
    conclusiveEvidence({ bestTemplateSimilarity: 0.6, engineVerdict: 'dangerous', templateInstitution: { matched: 'bank', message: 'bank' } }),
    [],
  );
});

test('only three things are conclusive, and a fresh domain is not one of them', () => {
  assert.deepEqual(conclusiveEvidence({ bestTemplateSimilarity: 0.9, engineVerdict: 'dangerous' }), ['known_template']);
  assert.deepEqual(conclusiveEvidence({ networkSize: 3 }), ['reported_network']);
  assert.deepEqual(
    conclusiveEvidence({ claimsInstitution: true, officialChannel: false }),
    ['impersonated_official'],
  );
  assert.deepEqual(conclusiveEvidence({ claimsInstitution: true, officialChannel: true }), []);
  assert.deepEqual(conclusiveEvidence({ claimsInstitution: true }), []);
  assert.deepEqual(conclusiveEvidence({ domainAgeDays: 1 }), []);
});

test('the whole path: a fresh-domain parcel scam blocks, a doctor never does', () => {
  const scamFacts = {
    engineVerdict: 'dangerous' as const,
    reports: [
      { fromFamily: true, weight: 1 },
      { fromFamily: false, weight: 0.8 },
      { fromFamily: false, weight: 0.7 },
    ],
    bestTemplateSimilarity: 0.86,
    networkSize: 4,
    claimsInstitution: true,
    officialChannel: false,
    domainAgeDays: 3,
  };
  const scamScore = scoreRisk(toSignals(scamFacts));
  const scamDecision = decide({
    score: scamScore.score,
    signalsUsed: scamScore.signalsUsed,
    evidence: conclusiveEvidence(scamFacts),
    signals: toSignals(scamFacts),
  });
  assert.equal(scamDecision.autoBlock, true, `scam scored ${scamScore.score} with ${scamScore.signalsUsed} signals`);

  const doctorFacts = {
    reports: [{ fromFamily: false, weight: 0.2 }],
    bestTemplateSimilarity: 0.4,
    networkSize: 1,
    claimsInstitution: false,
    domainAgeDays: 1800,
  };
  const doctorScore = scoreRisk(toSignals(doctorFacts));
  const doctorDecision = decide({
    score: doctorScore.score,
    signalsUsed: doctorScore.signalsUsed,
    evidence: conclusiveEvidence(doctorFacts),
    trustedContact: true,
  });
  assert.equal(doctorDecision.autoBlock, false);
  assert.notEqual(doctorDecision.band, 'block');
});

// A host on a CERT's published list is a finding, not a hint. The score stays
// where it was - a feed hit and a two-day certificate add up to 33 - so the test
// is that the decision no longer depends on the score for this one case, and
// that a community feed does not get the same treatment.
test('an authoritative listing blocks on its own, under the score', () => {
  const signals = { reports: 1, domainAge: 1 };
  const scored = scoreRisk(signals);
  assert.ok(scored.score < LEVEL_RULES.conclusive.blockAt!, 'the score is below the block band on purpose');
  const decision = decide({
    score: scored.score,
    signalsUsed: scored.signalsUsed,
    evidence: ['authoritative_listing'],
    signals,
  });
  assert.equal(decision.band, 'block');
  assert.equal(decision.autoBlock, true);
  assert.equal(decision.reason, 'authoritative_listing');
});

test('a community feed hit alone still passes, and still only warns when it adds up', () => {
  const signals = { reports: 1, domainAge: 1 };
  const scored = scoreRisk(signals);
  const decision = decide({ score: scored.score, signalsUsed: scored.signalsUsed, evidence: [], signals });
  assert.equal(decision.autoBlock, false);
  assert.equal(decision.band, 'pass');
});

test('the person can still say no to an authoritative listing', () => {
  const corrected = decide({ score: 33, signalsUsed: 2, evidence: ['authoritative_listing'], corrected: true });
  assert.equal(corrected.autoBlock, false);
  assert.equal(corrected.reason, 'corrected');
  const trusted = decide({ score: 33, signalsUsed: 2, evidence: ['authoritative_listing'], trustedContact: true });
  assert.equal(trusted.autoBlock, false);
  const never = decide({ score: 33, signalsUsed: 2, evidence: ['authoritative_listing'], level: 'warn_only' });
  assert.equal(never.autoBlock, false);
});

test('only a named authoritative feed becomes conclusive evidence', () => {
  const cert = conclusiveEvidence({ authoritativeFeed: 'cert_polska', feedHit: true });
  assert.ok(cert.includes('authoritative_listing'));
  const community = conclusiveEvidence({ authoritativeFeed: null, feedHit: true });
  assert.equal(community.includes('authoritative_listing'), false);
  // A community hit is still a report: it fills the reports signal and nothing more.
  const signals = toSignals({ feedHit: true });
  assert.equal(signals.reports, 1);
});

test('the block record keeps the feed that made the finding', () => {
  const decision = decide({ score: 33, signalsUsed: 2, evidence: ['authoritative_listing'] });
  const record = blockedFrom('frtkarahan.com', 33, decision, '2026-12-25T00:00:00.000Z', {
    category: 'phishing',
    evidenceSource: 'cert_polska',
  });
  assert.equal(record?.evidenceSource, 'cert_polska');
  assert.deepEqual(record?.evidence, ['authoritative_listing']);
});
