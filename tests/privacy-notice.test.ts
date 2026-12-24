import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { buildMessageHistoryRow, messageHistoryLabel } from '../scan-history.ts';
import { buildRequestBody } from '../ai-judge.ts';
import { inputCopy } from '../src/i18n/check.ts';

// The notice above the message field makes three claims, and this file holds
// each of them to the code:
//   1. the text goes to an external service on an eligible scan,
//   2. the message text is not saved,
//   3. codes and card numbers should not be pasted there.
// A hint that promises more than the code keeps is the failure this test exists
// to catch: the first version of it said "only the verdict is kept" while
// app.ts wrote the first 200 characters of the message to scan_history.

const LANGUAGES = ['English', 'Arabic', 'French', 'Spanish', 'German', 'Dutch'] as const;

// A synthetic message carrying a dummy verification code and a dummy card
// number, the two things the notice warns about.
const SYNTHETIC =
  'Salam, votre compte sera bloqué. Code de vérification 482913. Envoyez le code et la carte 4539148803436467 pour confirmer.';

test('a message row keeps the answer and the label, never the text', () => {
  const row = buildMessageHistoryRow({
    userId: 'user-test',
    source: 'app',
    verdict: 'dangerous',
    signals: [{ code: 'CREDENTIAL_ASK' }],
    language: 'ar',
    detectedLanguage: 'fr',
    score: 100,
  });

  const serialised = JSON.stringify(row);
  // No part of the message reaches any field, including the two secrets in it.
  for (const fragment of ['Salam', '482913', '4539148803436467', 'vérification', 'compte sera']) {
    assert.equal(serialised.includes(fragment), false, `row leaked: ${fragment}`);
  }
  // Not even a leading slice: the old row stored the first 200 characters.
  assert.equal(serialised.includes(SYNTHETIC.slice(0, 20)), false);

  assert.equal(row.content_type, 'message');
  assert.equal(row.content_preview, 'رسالة');
  // What the notice says is kept, and nothing else.
  assert.equal(row.verdict, 'dangerous');
  assert.equal(row.source, 'app');
  assert.equal(row.risk_level, 'high');
  assert.equal(row.explanation, 'CREDENTIAL_ASK');
  assert.ok(typeof row.processed_at === 'string' && row.processed_at.length > 0);
});

test('the label is one neutral word, in the language the person is reading', () => {
  const expected: Record<string, string> = {
    ar: 'رسالة',
    en: 'Message',
    fr: 'Message',
    es: 'Mensaje',
    de: 'Nachricht',
    nl: 'Bericht',
  };
  for (const [code, label] of Object.entries(expected)) {
    assert.equal(messageHistoryLabel(code), label);
    // A label is a word, not a fragment of anything: no digits, no punctuation.
    assert.equal(/[0-9]/.test(label), false, code);
  }
  // An unknown or missing language falls back to English rather than to nothing.
  assert.equal(messageHistoryLabel(null), 'Message');
  assert.equal(messageHistoryLabel('zz'), 'Message');
});

test('the model does receive the text, which is what the notice says', () => {
  const body = buildRequestBody('@cf/google/gemma-4-26b-a4b-it', SYNTHETIC) as {
    messages: Array<{ role: string; content: string }>;
  };
  const user = body.messages.find((message) => message.role === 'user');
  assert.ok(user);
  assert.equal(user.content, SYNTHETIC);
});

test('every notice says what is sent, what is kept, and what not to paste', () => {
  // One distinctive phrase per language for each of the three claims.
  const claims: Record<string, { sent: RegExp; kept: RegExp; warn: RegExp }> = {
    English: { sent: /external service/i, kept: /do not save the message text/i, warn: /codes or card numbers/i },
    Arabic: { sent: /خدمة خارجية/, kept: /لا نحفظ نص الرسالة/, warn: /رموز التحقق أو أرقام البطاقات/ },
    French: { sent: /service externe/i, kept: /ne gardons pas le texte/i, warn: /codes de vérification ni de numéros de carte/i },
    Spanish: { sent: /servicio externo/i, kept: /No guardamos el texto/i, warn: /códigos de verificación ni números de tarjeta/i },
    German: { sent: /externen Dienst/i, kept: /Text speichern wir nicht/i, warn: /Bestätigungscodes oder Kartennummern/i },
    Dutch: { sent: /externe dienst/i, kept: /tekst bewaren we niet/i, warn: /verificatiecodes of kaartnummers/i },
  };

  // The promise the code could not keep, in every language it was written in.
  const overpromise = [
    /only the verdict is kept/i,
    /seul le verdict est conservé/i,
    /solo se guarda el veredicto/i,
    /gespeichert wird nur das Urteil/i,
    /alleen het oordeel wordt bewaard/i,
    /لا يُحفظ منها إلا الحكم/,
  ];

  for (const language of LANGUAGES) {
    const notice = (inputCopy as Record<string, Record<string, string>>)[language].messagePrivacy;
    assert.ok(notice && notice.length > 40, `${language} notice is missing`);
    const rules = claims[language];
    assert.match(notice, rules.sent, `${language}: does not say the text leaves`);
    assert.match(notice, rules.kept, `${language}: does not say the text is not saved`);
    assert.match(notice, rules.warn, `${language}: no warning about codes and cards`);
    for (const promise of overpromise) {
      assert.doesNotMatch(notice, promise, `${language}: still overpromises`);
    }
  }
});

test('no code path still writes a message preview', () => {
  const appSource = readFileSync(fileURLToPath(new URL('../app.ts', import.meta.url)), 'utf8');
  // The wallet address and the URL keep their previews on purpose; the message
  // must not have one, in any form.
  assert.equal(appSource.includes('sanitizePreview("message"'), false);
  assert.equal(appSource.includes('sanitizePreview("wallet"'), true);
  assert.equal(appSource.includes('sanitizePreview("url"'), true);
  assert.equal(appSource.includes('buildMessageHistoryRow('), true);
});


test('the optional sender field is offered in all six languages, and says what happens to the number', async () => {
  const { inputCopy } = await import('../src/i18n/check.ts');
  const languages = Object.keys(inputCopy);
  assert.equal(languages.length, 6);
  for (const language of languages) {
    const copy = (inputCopy as any)[language];
    assert.ok(copy.senderLabel && copy.senderLabel.length > 0, `${language}: label`);
    assert.ok(copy.senderPlaceholder && copy.senderPlaceholder.length > 0, `${language}: placeholder`);
    // The field is optional and the number is not kept. Both must be said, in
    // every language, or the field reads as a requirement or as a collection.
    assert.match(copy.senderLabel, /\(|（/, `${language}: the label must say it is optional`);
    assert.ok(/not saved|n'est pas conservé|no se guarda|nicht gespeichert|niet bewaard|لا يُحفظ/.test(copy.senderHint), `${language}: the hint must say the number is not saved`);
  }
  // The app's Arabic is standard Arabic, never Darija.
  const ar = (inputCopy as any).Arabic;
  for (const darija of ['ديال', 'واش', 'غادي', 'دابا', 'شنو']) {
    assert.equal(ar.senderLabel.includes(darija) || ar.senderHint.includes(darija) || ar.senderPlaceholder.includes(darija), false, `Darija in the Arabic copy: ${darija}`);
  }
});

test('the history line names the host a message carried, never its words', () => {
  const withLink = buildMessageHistoryRow({
    userId: 'u', source: 'user', verdict: 'suspicious', signals: [{ code: 'MSG_LINK' }],
    language: 'ar', score: 40, link: 'https://www.cih-securite.com/verify?token=abc',
  });
  assert.equal(withLink.content_preview, 'cih-securite.com', 'the host, without www or query');
  const withoutLink = buildMessageHistoryRow({
    userId: 'u', source: 'user', verdict: 'suspicious', signals: [{ code: 'MSG_URGENCY' }],
    language: 'ar', score: 30,
  });
  assert.equal(withoutLink.content_preview, messageHistoryLabel('ar'), 'the neutral label when there is no host');
  // The message body never reaches the row, with or without a link.
  for (const row of [withLink, withoutLink]) {
    assert.equal(JSON.stringify(row).includes('token=abc'), false);
  }
});
