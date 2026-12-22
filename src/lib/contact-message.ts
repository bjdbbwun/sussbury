// What a contact message has to be before it is stored.
//
// The form is the one place a person can reach the operator, so the rules are
// deliberately plain: something to call it, something to say, and a length that
// fits on a screen. Everything here is pure, so the endpoint and the screen can
// agree about the limits without asking the network.

export const CONTACT_SUBJECT_MAX = 120;
export const CONTACT_BODY_MAX = 2000;

export type ContactReason = 'empty_subject' | 'empty_body' | 'subject_too_long' | 'body_too_long';

export interface ContactCheck {
  ok: boolean;
  /** Set when ok is false. */
  reason?: ContactReason;
  /** The cleaned values, set when ok is true. */
  subject?: string;
  body?: string;
}

export function checkContactMessage(input: { subject?: unknown; body?: unknown }): ContactCheck {
  const subject = String(input?.subject ?? '').trim();
  const body = String(input?.body ?? '').trim();
  if (subject.length === 0) return { ok: false, reason: 'empty_subject' };
  if (body.length === 0) return { ok: false, reason: 'empty_body' };
  if (subject.length > CONTACT_SUBJECT_MAX) return { ok: false, reason: 'subject_too_long' };
  if (body.length > CONTACT_BODY_MAX) return { ok: false, reason: 'body_too_long' };
  return { ok: true, subject, body };
}

/** How many messages one account may file in an hour. */
export const CONTACT_PER_HOUR = 5;
