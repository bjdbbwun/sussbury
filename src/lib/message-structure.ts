// ---------------------------------------------------------------------------
// The shape of a message, apart from its words.
//
// The lexicon reads what a message says. This reads how it is built: who it
// claims to speak for, what it wants, how long it gives, and where the money
// would go. A scam keeps that shape when it changes language or register, so a
// message written in a wording the lexicon no longer carries still has the
// frame, and the frame is what a person is being pushed through.
//
// Two rules hold this file together:
//
//   a slot on its own is not a finding. "أرسل لي 200 درهم" between two people
//   is an ordinary sentence; it becomes the shape only next to something that
//   makes it a demand, such as a payment rail, a deadline, or a seller who
//   cannot be met;
//
//   nothing here decides a verdict. It returns findings with the same
//   severities the rest of the engine uses, and the one decision function
//   weighs them with everything else.
//
// The words that identify a slot are Modern Standard Arabic and Spanish, the
// two languages the product answers in. A brand name, a currency, a number and
// a deadline are not translated: they read the same in any register.
// ---------------------------------------------------------------------------

import type { MessageSeverity, MessageSignalCode } from './message-check.js';

export type StructureSlot =
  | 'authority'
  | 'ask_credentials'
  | 'ask_code'
  | 'ask_money'
  | 'deadline'
  | 'bait'
  | 'secrecy'
  | 'link'
  | 'number'
  | 'rail'
  | 'amount'
  | 'goods_unseen';

export interface StructureInput {
  /** The message as the rules read it: marks and invisible characters removed. */
  body: string;
  /** The codes the lexicon already fired. Slots are assembled from both layers. */
  codes: ReadonlyMap<string, MessageSeverity>;
  /** The first link in the message, when it has one. */
  link: string | null;
}

export interface StructureSignal {
  code: MessageSignalCode;
  severity: MessageSeverity;
  params?: Record<string, string | number>;
}

export interface StructureReading {
  slots: StructureSlot[];
  signals: StructureSignal[];
}

/** An amount with the currency people actually write next to it. */
const AMOUNT =
  /(\d[\d\s.,]{0,9})\s*(?:درهم|دراهم|دولار|يورو|ريال|دينار|MAD|USD|EUR|€|\$)/i;

/**
 * The channels a stranger uses instead of a bank account. These are brand names,
 * so they are the same in every register: a person writes "كاش بلوس" whatever
 * else the message says.
 */
const RAIL =
  /(كاش ?بلوس|cash ?plus|وفاكاش|wafacash|ويسترن يونيون|western ?union|moneygram|بزيم|bizum|كوريو|correos|bit2me|bitnovo)/i;

/** A phone number long enough to be one, in either country's writing. */
const NUMBER = /(\+?\d[\d\s().-]{7,}\d)/;

/** A deadline the message puts on the reader: a number with a unit. */
const DEADLINE =
  /(\d{1,2}\s*(?:ساعة|ساعات|يوم|أيام|دقيقة|دقائق|horas?|d[ií]as?|minutos?))|(آخر أجل|تحذير أخير|último aviso|plazo de)/i;

/** The seller cannot be met, or the goods are somewhere else. */
const GOODS_UNSEEN =
  /(خارج (?:المغرب|البلاد|المدينة|إسبانيا)|في الخارج|لست في المغرب|أنا خارج|en el extranjero|no estoy en el pa[ií]s|estoy fuera|vivo en el extranjero|قبل أن (?:ترى|تعاين|تزور)|قبل المعاينة|قبل الزيارة|antes de ver|sin ver (?:el|la))/i;

/** A question that only a stranger taking over an account would ask. */
const IDENTITY_CLAIM = /(هل هذا رقمك|هل أنت|هل هذه|من معي|¿es usted|¿eres tú|¿qui[eé]n eres)/i;

function hasAmount(body: string): boolean {
  return AMOUNT.test(body);
}

function hasNumber(body: string): boolean {
  const match = body.match(NUMBER);
  if (!match) return false;
  const digits = match[1].replace(/\D/g, '');
  return digits.length >= 9;
}

/**
 * Read the seven slots and return the findings their pairs produce.
 *
 * Each finding names the two slots that made it, so the card can say what the
 * message is doing rather than that it is suspicious.
 */
export function readStructure(input: StructureInput): StructureReading {
  const body = input.body ?? '';
  const codes = input.codes;
  const slots = new Set<StructureSlot>();
  const signals: StructureSignal[] = [];

  const fired = (code: string) => codes.has(code);

  // Slots the lexicon already read.
  if (fired('MSG_INSTITUTION_CLAIM') || fired('MSG_IMPERSONATION') || fired('MSG_SENDER_MISMATCH')) {
    slots.add('authority');
  }
  if (fired('MSG_CREDENTIAL_ASK')) slots.add('ask_credentials');
  if (fired('MSG_OTP_ASK')) slots.add('ask_code');
  if (fired('MSG_PAYMENT_ASK') || fired('MSG_GOODS_UNREACHABLE')) slots.add('ask_money');
  if (fired('MSG_URGENCY')) slots.add('deadline');
  if (fired('MSG_PRIZE') || fired('MSG_JOB_BAIT') || fired('MSG_COMPENSATION') || fired('MSG_INVESTMENT')) {
    slots.add('bait');
  }
  if (fired('MSG_SECRECY')) slots.add('secrecy');
  if (input.link) slots.add('link');

  // Slots that need no words.
  if (hasAmount(body)) slots.add('amount');
  if (RAIL.test(body)) slots.add('rail');
  if (hasNumber(body)) slots.add('number');
  if (DEADLINE.test(body)) slots.add('deadline');
  if (GOODS_UNSEEN.test(body)) slots.add('goods_unseen');

  const has = (slot: StructureSlot) => slots.has(slot);

  // A claimed institution that asks for something is the impersonation frame
  // itself, and it reads the same in both languages.
  if (has('authority') && (has('ask_credentials') || has('ask_code') || has('ask_money'))) {
    signals.push({ code: 'SHAPE_AUTHORITY_ASK', severity: 'high' });
  }

  // Money wanted with a clock on it. A link is where the fee is paid, so a
  // deadline next to an amount and a link is the same demand without the verb.
  if (has('deadline') && (has('ask_money') || (has('link') && has('amount')))) {
    signals.push({ code: 'SHAPE_DEADLINE_MONEY', severity: 'high' });
  }

  // A deposit wanted for something the seller keeps out of reach.
  if (has('goods_unseen') && (has('amount') || has('rail') || has('ask_money'))) {
    signals.push({ code: 'SHAPE_SELLER_AWAY', severity: 'high' });
  }

  // Money routed to a counter channel at a number, rather than to a person the
  // reader can name. That is how a taken-over account asks for money, and how a
  // stranger selling nothing asks for it. On its own it stays a medium finding:
  // people do send money to a relative through these channels, and a card that
  // says "مشبوه" with the reason is enough for them to check the voice on the
  // phone before paying.
  if (has('rail') && has('number') && (has('amount') || has('ask_money'))) {
    const pressed = has('secrecy') || has('deadline') || IDENTITY_CLAIM.test(body);
    signals.push({ code: 'SHAPE_RAIL_TO_NUMBER', severity: pressed ? 'high' : 'medium' });
  }

  return { slots: [...slots], signals };
}
