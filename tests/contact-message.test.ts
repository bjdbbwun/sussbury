import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { CONTACT_BODY_MAX, CONTACT_SUBJECT_MAX, checkContactMessage } from '../src/lib/contact-message.ts';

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

test('the contact endpoint is authenticated, rate limited and owner readable', () => {
  const app = readFileSync(fileURLToPath(new URL('../app.ts', import.meta.url)), 'utf8');
  assert.match(app, /app\.post\("\/api\/v1\/contact",[\s\S]{0,400}?authenticateUser/);
  assert.match(app, /contact:\$\{user\.id\}/);
  assert.match(app, /app\.get\("\/api\/v1\/owner\/contact",[\s\S]{0,400}?OWNER_EMAILS/);
  // The owner list is never sent to a client: the endpoint answers 403 instead.
  assert.match(app, /Not available for this account\./);
});
