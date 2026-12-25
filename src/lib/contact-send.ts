// Sending one contact message, and saying what happened.
//
// The form has to render before anyone has a session: a person reads the terms
// before signing up and writes to the operator from the same page. So the auth
// header is fetched when the button is pressed, not when the module loads, and
// an absent session is a normal send rather than a failure. The endpoint decides
// what an anonymous message needs; this module only reports its answer.

export type ContactSendResult = 'sent' | 'failed' | 'too_many' | 'refused';

export interface ContactSendInput {
  subject: string;
  body: string;
  /** The reply address, when the sender gave one. */
  email?: string | null;
}

export async function sendContactMessage(input: ContactSendInput): Promise<ContactSendResult> {
  try {
    const { getAuthHeaders } = await import('./api.js');
    const headers = await getAuthHeaders();
    const response = await fetch('/api/v1/contact', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        subject: input.subject,
        body: input.body,
        ...(input.email ? { email: input.email } : {}),
      }),
    });
    if (response.ok) return 'sent';
    if (response.status === 429) return 'too_many';
    if (response.status === 400) return 'refused';
    return 'failed';
  } catch {
    return 'failed';
  }
}
