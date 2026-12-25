// The explanation, read off the signals that actually fired.
//
// This module does not write sentences. It decides which lines exist, in what
// order, and what each line is about, and it ties every line to the signal that
// produced it. The words live in the copy layer, so a sentence can never claim
// something the engine did not find: if a signal did not fire, its line does not
// exist, and a message with nothing found says exactly that.
//
// Four layers, as the person reads them:
//   1. logic       every signal that counted, with the fact behind it
//   2. playbook    where this message sits in the scam's own script
//   3. consequence what happens if the reader does what the message asks
//   4. next        two or three ordered steps

import type { MessageReport, MessageSignalCode } from '../message-check.js';

export type PlaybookFamily =
  | 'parcel'
  | 'bank'
  | 'prize'
  | 'job'
  | 'investment'
  | 'seller'
  | 'generic';

export type PlaybookStage = 'hook' | 'fear' | 'ask' | 'take';

export const PLAYBOOK_STAGES: PlaybookStage[] = ['hook', 'fear', 'ask', 'take'];

export type ConsequenceCode =
  | 'money_taken'
  | 'account_taken'
  | 'link_harvest'
  | 'nothing_found';

export type ActionCode =
  | 'do_not_reply'
  | 'do_not_click'
  | 'do_not_pay'
  | 'verify_official_channel'
  | 'keep_the_code'
  | 'report_and_block'
  | 'delete_the_message'
  | 'nothing_to_do';

/** A line of the explanation: what it is about, never the sentence itself. */
/** The codes the link scan emits, which the message path does not. */
export type LinkSignalCode =
  | 'LISTED_BLOCKLIST'
  | 'LISTED_CANDIDATE'
  | 'LISTED_LEAD'
  | 'CONTENT_BRAND_TITLE'
  | 'NEW_AND_IMITATING'
  | 'CONTENT_URGENCY_DEMAND'
  | 'CONTENT_FREE_HOST'
  | 'CONTENT_FREE_HOST_CREDENTIALS'
  | 'CONTENT_HIDDEN_EMBED'
  | 'CONTENT_FORM_OFFSITE'
  | 'CONTENT_FORM_OFFSITE_BRAND'
  | 'CONTENT_OFFSITE_PAYMENT'
  | 'CONTENT_WALLET_DEPOSIT'
  | 'CONTENT_WALLET_ADDRESS'
  | 'CONTENT_TECH_SUPPORT'
  | 'REDIRECT_THROUGH_SHORTENER'
  | 'REDIRECT_TO_FREE_HOST'
  | 'HTTPS_DOWNGRADE'
  | 'HTTPS_DOWNGRADE_OFFSITE'
  | 'CERT_AGE_NEW'
  | 'HOSTING_DISPOSABLE'
  | 'PAGE_DOMAIN_FOR_SALE';

export interface ExplanationLine {
  /** Which signal, or which measured fact, this line stands on. */
  source: MessageSignalCode | LinkSignalCode | 'template' | 'domain_age' | 'reports';
  /** Values the sentence interpolates, e.g. { brand: 'CIH' }. */
  params: Record<string, string | number>;
}

export interface Explanation {
  logic: ExplanationLine[];
  /** Empty when the message is clean or nothing was found. */
  playbook: { family: PlaybookFamily; stage: PlaybookStage | null; steps: PlaybookStage[] };
  consequence: ConsequenceCode;
  next: ActionCode[];
  /** Set when no signal fired: the screen says this instead of inventing a reason. */
  noEvidence: boolean;
}

export interface ExplanationFacts {
  report: MessageReport;
  /**
   * What was checked. One step belongs to a message and to nothing else: a
   * message that is a scam is a message to delete, and there is nothing to
   * delete on a page.
   */
  kind?: 'message' | 'url';
  /** How many times this template has been seen, and what kind it is. */
  template?: { seen: number; family: PlaybookFamily | null } | null;
  /** Age of the first link's domain in days, when it was measured. */
  domainAgeDays?: number | null;
  /** Weighted reports on the number the message carries. */
  reports?: number | null;
}

const FAMILY_OF_SIGNAL: Partial<Record<MessageSignalCode, PlaybookFamily>> = {
  MSG_PARCEL_NOTICE: 'parcel',
  MSG_GOODS_UNREACHABLE: 'parcel',
  MSG_ACCOUNT_THREAT: 'bank',
  MSG_ACCOUNT_SECURITY_ASK: 'bank',
  MSG_CREDENTIAL_ASK: 'bank',
  MSG_OTP_ASK: 'bank',
  PROOF_CARD_PIN: 'bank',
  MSG_PRIZE: 'prize',
  MSG_COMPENSATION: 'prize',
  MSG_JOB_BAIT: 'job',
  MSG_ADVANCED_FEE: 'job',
  MSG_INVESTMENT: 'investment',
  PROOF_CRYPTO_PAYMENT: 'investment',
  SHAPE_SELLER_AWAY: 'seller',
};

const STAGE_OF_SIGNAL: Partial<Record<MessageSignalCode, PlaybookStage>> = {
  MSG_INSTITUTION_CLAIM: 'hook',
  MSG_IMPERSONATION: 'hook',
  MSG_SENDER_MISMATCH: 'hook',
  MSG_PARCEL_NOTICE: 'hook',
  MSG_PRIZE: 'hook',
  MSG_COMPENSATION: 'hook',
  MSG_JOB_BAIT: 'hook',
  MSG_INVESTMENT: 'hook',
  SHAPE_SELLER_AWAY: 'hook',
  MSG_ACCOUNT_THREAT: 'fear',
  MSG_URGENCY: 'fear',
  SHAPE_DEADLINE_MONEY: 'fear',
  MSG_SECRECY: 'fear',
  MSG_PAYMENT_ASK: 'ask',
  MSG_CREDENTIAL_ASK: 'ask',
  MSG_OTP_ASK: 'ask',
  MSG_ACCOUNT_SECURITY_ASK: 'ask',
  MSG_LINK: 'ask',
  MSG_SHORTENER: 'ask',
  MSG_ADVANCED_FEE: 'ask',
  PROOF_SEED_PHRASE: 'ask',
  SHAPE_AUTHORITY_ASK: 'ask',
  PROOF_GIFT_CARD_PAYMENT: 'take',
  PROOF_CRYPTO_PAYMENT: 'take',
  PROOF_REMOTE_INSTALL: 'take',
  SHAPE_RAIL_TO_NUMBER: 'take',
  PROOF_CARD_PIN: 'take',
};

/** The link path's own codes, in the same three layers. */
const LINK_STAGE: Record<LinkSignalCode, PlaybookStage> = {
  CONTENT_BRAND_TITLE: 'hook',
  NEW_AND_IMITATING: 'hook',
  LISTED_CANDIDATE: 'hook',
  LISTED_LEAD: 'hook',
  LISTED_BLOCKLIST: 'hook',
  CONTENT_URGENCY_DEMAND: 'fear',
  CERT_AGE_NEW: 'fear',
  CONTENT_FREE_HOST: 'ask',
  CONTENT_FREE_HOST_CREDENTIALS: 'ask',
  CONTENT_HIDDEN_EMBED: 'ask',
  CONTENT_FORM_OFFSITE: 'ask',
  CONTENT_FORM_OFFSITE_BRAND: 'ask',
  REDIRECT_THROUGH_SHORTENER: 'ask',
  REDIRECT_TO_FREE_HOST: 'ask',
  HTTPS_DOWNGRADE: 'ask',
  HTTPS_DOWNGRADE_OFFSITE: 'ask',
  HOSTING_DISPOSABLE: 'ask',
  CONTENT_OFFSITE_PAYMENT: 'take',
  CONTENT_WALLET_DEPOSIT: 'take',
  CONTENT_WALLET_ADDRESS: 'take',
  CONTENT_TECH_SUPPORT: 'take',
  PAGE_DOMAIN_FOR_SALE: 'hook',
};

const LINK_CONSEQUENCE: Partial<Record<LinkSignalCode, ConsequenceCode>> = {
  CONTENT_BRAND_TITLE: 'link_harvest',
  NEW_AND_IMITATING: 'link_harvest',
  LISTED_BLOCKLIST: 'link_harvest',
  CONTENT_FREE_HOST_CREDENTIALS: 'account_taken',
  CONTENT_FORM_OFFSITE: 'account_taken',
  CONTENT_FORM_OFFSITE_BRAND: 'account_taken',
  CONTENT_OFFSITE_PAYMENT: 'money_taken',
  CONTENT_WALLET_DEPOSIT: 'money_taken',
  CONTENT_WALLET_ADDRESS: 'money_taken',
  CONTENT_TECH_SUPPORT: 'money_taken',
  PAGE_DOMAIN_FOR_SALE: 'link_harvest',
};

const CONSEQUENCE_SIGNALS: Array<[MessageSignalCode, ConsequenceCode]> = [
  ['PROOF_GIFT_CARD_PAYMENT', 'money_taken'],
  ['PROOF_CRYPTO_PAYMENT', 'money_taken'],
  ['PROOF_REMOTE_INSTALL', 'money_taken'],
  ['SHAPE_RAIL_TO_NUMBER', 'money_taken'],
  ['PROOF_CARD_PIN', 'account_taken'],
  ['MSG_CREDENTIAL_ASK', 'account_taken'],
  ['MSG_OTP_ASK', 'account_taken'],
  ['PROOF_SEED_PHRASE', 'account_taken'],
  ['MSG_PAYMENT_ASK', 'money_taken'],
  ['MSG_ADVANCED_FEE', 'money_taken'],
  ['MSG_LINK', 'link_harvest'],
  ['MSG_SHORTENER', 'link_harvest'],
];

function familyOf(codes: Array<MessageSignalCode | LinkSignalCode>, template: ExplanationFacts['template']): PlaybookFamily {
  if (template && template.family) return template.family;
  for (const code of codes) {
    const family = FAMILY_OF_SIGNAL[code as MessageSignalCode];
    if (family) return family;
  }
  return 'generic';
}

function stageOf(codes: Array<MessageSignalCode | LinkSignalCode>): PlaybookStage | null {
  let furthest: PlaybookStage | null = null;
  for (const code of codes) {
    const stage = STAGE_OF_SIGNAL[code as MessageSignalCode] ?? LINK_STAGE[code as LinkSignalCode];
    if (!stage) continue;
    if (!furthest || PLAYBOOK_STAGES.indexOf(stage) > PLAYBOOK_STAGES.indexOf(furthest)) furthest = stage;
  }
  return furthest;
}

function consequenceOf(codes: Array<MessageSignalCode | LinkSignalCode>, verdict: string): ConsequenceCode {
  // A clean or unknown verdict has no consequence to describe. Saying "this will
  // steal what you type" under «لم نجد دليلًا» is the one mistake a trust product
  // cannot explain away, and it came from treating a measurement (a certificate's
  // age) as an accusation.
  if (verdict !== 'dangerous' && verdict !== 'suspicious') return 'nothing_found';
  for (const [code, consequence] of CONSEQUENCE_SIGNALS) {
    if (codes.includes(code)) return consequence;
  }
  // The link path names the outcome with its own codes; the furthest one wins,
  // because money leaving is worse than a page that only harvests a form.
  let found: ConsequenceCode = 'nothing_found';
  for (const code of codes) {
    const consequence = LINK_CONSEQUENCE[code as LinkSignalCode];
    if (!consequence) continue;
    if (consequence === 'money_taken') return 'money_taken';
    if (consequence === 'account_taken' || found === 'nothing_found') found = consequence;
  }
  return found;
}

function nextOf(
  verdict: string,
  consequence: ConsequenceCode,
  family: PlaybookFamily,
  kind: 'message' | 'url' = 'url',
): ActionCode[] {
  if (verdict === 'clean') return ['nothing_to_do'];
  const steps: ActionCode[] = ['do_not_reply'];
  if (consequence === 'account_taken') steps.push('keep_the_code');
  if (consequence === 'money_taken') steps.push('do_not_pay');
  if (consequence === 'link_harvest') steps.push('do_not_click');
  if (family === 'bank' || family === 'parcel') steps.push('verify_official_channel');
  steps.push('report_and_block');
  const ordered = steps.slice(0, 3);
  // The one instruction the old card had that the codes did not: a scam message
  // is also a message to delete. It goes last, because it is the cleanup after
  // the warning, and it only exists where there is a message to delete.
  if (kind === 'message' && !ordered.includes('delete_the_message')) ordered.push('delete_the_message');
  return ordered;
}

/**
 * The four layers, from the report the engine returned and the facts measured
 * around it. A signal that did not fire leaves no line, and the template line
 * exists only when the fingerprint really matched something.
 */
export function explain(facts: ExplanationFacts): Explanation {
  const report = facts.report;
  const codes = report.signals
    .map((signal) => signal.code as MessageSignalCode | LinkSignalCode)
    .filter((code) => code !== 'MSG_NOTHING_FOUND');
  const nothingFound = report.signals.some((signal) => signal.code === 'MSG_NOTHING_FOUND');

  const logic: ExplanationLine[] = [];
  for (const signal of report.signals) {
    if (signal.code === 'MSG_NOTHING_FOUND') continue;
    logic.push({ source: signal.code, params: { ...(signal.params ?? {}) } });
  }

  // The number the message carries, when the registry had something to say.
  if (report.phone && report.phone.code === 'PHONE_NOT_IN_REGISTRY') {
    logic.push({ source: 'reports', params: { ...report.phone.params } });
  }

  if (facts.template && facts.template.seen > 1) {
    logic.push({ source: 'template', params: { seen: facts.template.seen } });
  }

  if (typeof facts.domainAgeDays === 'number' && Number.isFinite(facts.domainAgeDays)) {
    logic.push({ source: 'domain_age', params: { days: facts.domainAgeDays } });
  }

  if (typeof facts.reports === 'number' && facts.reports > 0) {
    logic.push({ source: 'reports', params: { reports: facts.reports } });
  }

  const family = familyOf(codes, facts.template);
  const stage = report.verdict === 'clean' ? null : stageOf(codes);
  const consequence = consequenceOf(codes, report.verdict);
  const noEvidence = logic.length === 0;

  return {
    logic,
    playbook: { family, stage, steps: PLAYBOOK_STAGES },
    consequence,
    next: nextOf(report.verdict, consequence, family, facts.kind ?? 'url'),
    noEvidence: noEvidence && (nothingFound || report.verdict === 'clean'),
  };
}
