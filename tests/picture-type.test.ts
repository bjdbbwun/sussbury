import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { buildMessageHistoryRow, recordedContentType } from '../scan-history.ts';

// A picture check reads text or a link out of an image and then takes the same
// path as a typed check. The record has to say where the content came from, or
// the history shows a picture as a message and the entry point is a promise the
// record cannot keep.

test('a picture is recorded as an image, whatever was read out of it', () => {
  assert.equal(recordedContentType('message', true), 'image');
  assert.equal(recordedContentType('url', true), 'image');
  assert.equal(recordedContentType('wallet', true), 'image');
});

test('the three existing types keep the values they always had', () => {
  assert.equal(recordedContentType('message', false), 'message');
  assert.equal(recordedContentType('url', false), 'url');
  // The wallet path has always been written as crypto_wallet, not wallet.
  assert.equal(recordedContentType('wallet', false), 'crypto_wallet');
});

test('a picture row is labelled image and carries no preview word', () => {
  const row = buildMessageHistoryRow({
    userId: 'user-test',
    source: 'user',
    verdict: 'suspicious',
    signals: [{ code: 'MSG_CREDENTIAL_ASK' }],
    language: 'ar',
    detectedLanguage: 'ar',
    score: 70,
    fromPicture: true,
  });
  assert.equal(row.content_type, 'image');
  // The chip says «صورة». A preview reading «رسالة» next to it said the opposite,
  // and the text read out of a picture is not kept either, so the row has none.
  assert.equal(row.content_preview, '');
});

test('the table already allows image, so no migration is needed', () => {
  const migration = readFileSync(fileURLToPath(new URL('../supabase_migration.sql', import.meta.url)), 'utf8');
  const line = migration.split('\n').find((row) => row.includes('CHECK (content_type IN'));
  assert.ok(line, 'the content_type CHECK is missing');
  assert.ok(line.includes("'image'"), 'the CHECK does not allow image');
});

test('the analyze path reads the flag and writes the type through one function', () => {
  const appSource = readFileSync(fileURLToPath(new URL('../app.ts', import.meta.url)), 'utf8');
  assert.ok(appSource.includes('fromPicture: fromPictureRaw'), 'the route does not read the flag');
  assert.equal(appSource.includes('const fromPicture = fromPictureRaw === true'), true);
  // The url and wallet rows call recordedContentType directly; the message row
  // goes through the builder, which calls it. Every response echoes the same
  // value, so the reply and the row cannot tell different stories.
  // Two row writes, four replies and the two family-alert calls all go through
  // the one function, so no two of them can disagree about what was checked.
  // Twelve now: the dead-domain answer writes a row of its own and echoes it,
  // and the named-impersonation answer does the same, so four row/reply pairs
  // past the message path all go through the one function as every other row.
  // Thirteen: the phone check answers with the same function, so a number row
  // and a number reply cannot disagree either.
  // Fourteen: the phone row is written now, so the check is in the history like
  // every other one, and its row uses the same function as its reply.
  assert.equal((appSource.match(/recordedContentType\(/g) ?? []).length, 14);
  assert.match(appSource, /buildMessageHistoryRow\(\{[\s\S]{0,400}?fromPicture,/, 'the message row does not carry the picture flag');
  // No response may hardcode a type again.
  assert.equal(/contentType: "/.test(appSource), false, 'a response still hardcodes a contentType');
  assert.equal(appSource.includes('content_type: "url"'), false);
  assert.equal(appSource.includes('content_type: "crypto_wallet"'), false);
  assert.equal(appSource.includes('content_type: "message"'), false);
});

test('the picture entry point tells the check where its content came from', () => {
  const screen = readFileSync(
    fileURLToPath(new URL('../src/components/CheckScreen.tsx', import.meta.url)),
    'utf8',
  );
  // The two ways a picture resolves: a link read out of a QR, or text read out
  // of the image. Both have to say so, or the row is labelled as a typed check.
  assert.equal((screen.match(/fromPicture: true \}\);/g) ?? []).length, 2);
});
