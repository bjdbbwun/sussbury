import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import {
  CONTACT_BODY_MAX,
  CONTACT_EMAIL_MAX,
  CONTACT_SUBJECT_MAX,
  checkContactMessage,
} from '../src/lib/contact-message.ts';

test('a message needs a subject and something to say', () => {
  assert.equal(checkContactMessage({ subject: '', body: 'hello' }).reason, 'empty_subject');
  assert.equal(checkContactMessage({ subject: 'hi', body: '   ' }).reason, 'empty_body');
  assert.equal(checkContactMessage({}).ok, false);
});

test('the message is trimmed and accepted inside the limits', () => {
  const ok = checkContactMessage({ subject: '  bug  ', body: '  the scan hangs  ' });
  assert.equal(ok.ok, true);
  assert.equal(ok.subject, 'bug');
  assert.equal(ok.body, 'the scan hangs');
});

test('a message longer than the form accepts is refused, not truncated', () => {
  assert.equal(checkContactMessage({ subject: 'x'.repeat(CONTACT_SUBJECT_MAX + 1), body: 'y' }).reason, 'subject_too_long');
  assert.equal(checkContactMessage({ subject: 'x', body: 'y'.repeat(CONTACT_BODY_MAX + 1) }).reason, 'body_too_long');
});

test('a signed-out sender has to leave an address a reply can reach', () => {
  // No account means no address on file, so the message would arrive with
  // nobody to answer. The endpoint and the form agree on this rule.
  assert.equal(checkContactMessage({ subject: 's', body: 'b', requireEmail: true }).reason, 'email_required');
  assert.equal(
    checkContactMessage({ subject: 's', body: 'b', email: 'them@example.com', requireEmail: true }).ok,
    true,
  );
  // A signed-in sender already has one on the account: the field is optional.
  assert.equal(checkContactMessage({ subject: 's', body: 'b', requireEmail: false }).ok, true);
  assert.equal(checkContactMessage({ subject: 's', body: 'b' }).email, null);
});

test('an address that a reply cannot reach is refused, not stored', () => {
  for (const email of ['them', 'them@', '@example.com', 'them@example', 'a b@example.com', 'them@@example.com']) {
    assert.equal(
      checkContactMessage({ subject: 's', body: 'b', email }).reason,
      'invalid_email',
      `${email} is not an address a reply can reach`,
    );
  }
  assert.equal(checkContactMessage({ subject: 's', body: 'b', email: 'x'.repeat(CONTACT_EMAIL_MAX) + '@example.com' }).reason, 'invalid_email');
  // The address is kept as written, trimmed, so the reply goes where they asked.
  assert.equal(checkContactMessage({ subject: 's', body: 'b', email: ' them@example.com ' }).email, 'them@example.com');
});

test('the contact endpoint takes a signed-out message and rate limits its address', () => {
  const app = readFileSync(fileURLToPath(new URL('../app.ts', import.meta.url)), 'utf8');
  // No token at all is a signed-out visitor, not a 401: the page is public.
  assert.match(app, /app\.post\("\/api\/v1\/contact",[\s\S]{0,600}?if \(req\.headers\.authorization\) \{/);
  assert.match(app, /requireEmail: !user/);
  // A signed-in sender is counted by account; a visitor by the address the edge
  // saw, never by a header the caller writes.
  assert.match(app, /contact:\$\{user\.id\}/);
  assert.match(app, /contact-ip:\$\{clientIp\(req\)\}/);
  assert.match(app, /from_email: user\?\.email \? String\(user\.email\) : check\.email \?\? null/);
  // The owner reads the inbox through the allowlist, never a client.
  assert.match(app, /app\.get\("\/api\/v1\/owner\/contact",[\s\S]{0,400}?OWNER_EMAILS/);
  assert.match(app, /Not available for this account\./);
});
