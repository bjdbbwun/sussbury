// What a contact message has to be before it is stored.
//
// The form is the one place a person can reach the operator, so the rules are
// deliberately plain: something to call it, something to say, and a length that
// fits on a screen. Everything here is pure, so the endpoint and the screen can
// agree about the limits without asking the network.
//
// A signed-out visitor has no account on file, so their own address is the only
// way a reply can reach them and it is required there. A signed-in person
// already has one on the account, so the field is optional and the account's
// address is used when it is left empty.

export const CONTACT_SUBJECT_MAX = 120;
export const CONTACT_BODY_MAX = 2000;
export const CONTACT_EMAIL_MAX = 200;

export type ContactReason =
  | 'empty_subject'
  | 'empty_body'
  | 'subject_too_long'
  | 'body_too_long'
  | 'email_required'
  | 'invalid_email';

export interface ContactInput {
  subject?: unknown;
  body?: unknown;
  email?: unknown;
  /** A sender with no account has no address on file: the reply address is required. */
  requireEmail?: boolean;
}

export interface ContactCheck {
  ok: boolean;
  /** Set when ok is false. */
  reason?: ContactReason;
  /** The cleaned values, set when ok is true. */
  subject?: string;
  body?: string;
  /** The address to reply to, or null when none was given. */
  email?: string | null;
}

/**
 * One @, something on either side, and a dot in the domain.
 *
 * Deliberately the shape a reply needs, not the whole of RFC 5322: a stricter
 * pattern rejects addresses that work, and the only thing this decides is
 * whether the operator has somewhere to write back to.
 */
const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function checkContactMessage(input: ContactInput): ContactCheck {
  const subject = String(input?.subject ?? '').trim();
  const body = String(input?.body ?? '').trim();
  const email = String(input?.email ?? '').trim();
  if (subject.length === 0) return { ok: false, reason: 'empty_subject' };
  if (body.length === 0) return { ok: false, reason: 'empty_body' };
  if (subject.length > CONTACT_SUBJECT_MAX) return { ok: false, reason: 'subject_too_long' };
  if (body.length > CONTACT_BODY_MAX) return { ok: false, reason: 'body_too_long' };
  if (email.length > CONTACT_EMAIL_MAX) return { ok: false, reason: 'invalid_email' };
  if (email.length > 0 && !EMAIL_SHAPE.test(email)) return { ok: false, reason: 'invalid_email' };
  if (input?.requireEmail && email.length === 0) return { ok: false, reason: 'email_required' };
  return { ok: true, subject, body, email: email.length > 0 ? email : null };
}

/** How many messages one account, or one address, may file in an hour. */
export const CONTACT_PER_HOUR = 5;
