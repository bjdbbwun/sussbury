// ---------------------------------------------------------------------------
// The two questions: what is asked for, and whether the party asking could ask.
//
// The point of this file is the case no keyword catches. A message that says
// nothing alarming, and asks a bank for the code it just sent, is a scam because
// the pair cannot exist - not because of how it is written.
// ---------------------------------------------------------------------------

import test from 'node:test';
import assert from 'node:assert/strict';

import { readIntent, readAsk, readClaimant } from '../src/lib/message-intent.js';
import { checkMessage } from '../src/lib/message-check.js';

test('a bank that asks for the code it just sent is impossible, in four languages', () => {
  const cases: Array<[string, string]> = [
    ['ar', 'البنك: لإلغاء العملية أرسل لنا الرمز الذي وصلك الآن.'],
    ['fr', 'Banque Populaire : pour annuler le virement, confirmez le code reçu par SMS.'],
    ['es', 'Santander: para cancelar la operación, confirme el código que ha recibido.'],
    ['en', 'Barclays: to cancel the payment, confirm the code we just sent you.'],
  ];
  for (const [lang, text] of cases) {
    const intent = readIntent(text, null, lang);
    assert.equal(intent.claimant, 'bank', lang);
    assert.equal(intent.impossible, true, lang);
    assert.ok(intent.ask && intent.claimantName, lang);
    // The wording is the message's own language, so the card can say both steps.
    assert.ok(!/[a-z]{4,}/.test(intent.ask!) || lang === 'fr' || lang === 'es' || lang === 'en', lang);
  }
});

test('an employer who charges for the file is impossible', () => {
  const intent = readIntent('توظيف عاجل في ألمانيا. ادفع رسوم الملف اليوم: jobs.example', null, 'ar');
  assert.equal(intent.claimant, 'employer');
  assert.equal(intent.impossible, true);
  assert.equal(intent.ask, 'تحويل مبلغ مالي');
});

test('a ministry that takes money through a link is impossible', () => {
  const intent = readIntent('Hacienda: tiene un reembolso pendiente. Pague aquí: https://x.example', 'https://x.example', 'es');
  assert.equal(intent.claimant, 'government');
  assert.equal(intent.impossible, true);
});

test('an ordinary message is not impossible, and the reading says so', () => {
  const cases = [
    'سلام، واش غادي تجي للعشاء اليوم؟',
    'Votre commande a été expédiée, elle arrive demain.',
    'أقل طلب للبيع بالجملة هو 500 درهم. تواصلوا معنا على الواتساب.',
    'Su pedido ha sido enviado y llegará mañana.',
  ];
  for (const text of cases) {
    const intent = readIntent(text, null, 'ar');
    assert.equal(intent.impossible, false, text);
  }
});

test('the ask and the claimant are read apart from the verdict', () => {
  assert.deepEqual(readAsk('حوّل 2000 درهم وأرسل الرمز', null).sort(), ['code', 'money']);
  assert.equal(readClaimant('CIH Bank: votre compte'), 'bank');
  assert.equal(readClaimant('Correos: su paquete'), 'parcel');
  assert.equal(readClaimant('سلام، واش راك بخير'), 'person');
});

test('the finding reaches the report with both steps, and it is dangerous', () => {
  const report = checkMessage('BMCI : pour confirmer, envoyez le code reçu par SMS au 06 00 00 00 00.', 'fr');
  assert.equal(report.verdict, 'dangerous');
  const finding = report.signals.find((signal) => signal.code === 'MSG_IMPOSSIBLE_ASK');
  assert.ok(finding, JSON.stringify(report.signals));
  assert.equal(finding?.severity, 'high');
  assert.equal(finding?.params?.claimant, 'une banque');
  assert.ok(String(finding?.params?.ask).length > 0);
});
