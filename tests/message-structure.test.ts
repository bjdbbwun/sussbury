import test from 'node:test';
import assert from 'node:assert/strict';

import { readStructure } from '../src/lib/message-structure.ts';
import { checkMessage } from '../src/lib/message-check.ts';

function read(body: string, codes: string[] = [], link: string | null = null) {
  return readStructure({ body, codes: new Map(codes.map((code) => [code, 'medium' as const])), link });
}

const codesOf = (body: string, codes: string[] = [], link: string | null = null) =>
  read(body, codes, link).signals.map((signal) => signal.code);

test('a slot on its own is never a finding', () => {
  // An amount, a number and a rail each on their own are ordinary facts.
  assert.deepEqual(codesOf('الثمن 250 درهماً، ورقم الهاتف في الإعلان 0661223344'), []);
  assert.deepEqual(codesOf('سأحول المبلغ عبر ويسترن يونيون غداً'), []);
  assert.deepEqual(codesOf('الطقس غداً صافٍ في الدار البيضاء'), []);
});

test('a claimed institution that asks for something is the impersonation frame', () => {
  const signals = read('عزيزي العميل، أكد بيانات بطاقتك الآن', ['MSG_INSTITUTION_CLAIM', 'MSG_CREDENTIAL_ASK']).signals;
  assert.ok(signals.some((signal) => signal.code === 'SHAPE_AUTHORITY_ASK' && signal.severity === 'high'));
});

test('an institution that only speaks is not a finding', () => {
  assert.deepEqual(codesOf('بنك المغرب ينشر تقريره السنوي اليوم', ['MSG_INSTITUTION_CLAIM']), []);
});

test('money on a deadline is the fee shape', () => {
  // The fee word is the lexicon's slot; the deadline and the link are the
  // structure's. The finding exists only where the two layers meet.
  const signals = read('رسوم التخليص مطلوبة خلال 24 ساعة: https://exemple.example/pay', ['MSG_PAYMENT_ASK']).signals;
  assert.ok(signals.some((signal) => signal.code === 'SHAPE_DEADLINE_MONEY'));
});

test('a seller who cannot be met, and money wanted before the goods are seen', () => {
  const signals = read('أنا خارج المغرب، ادفع 500 درهم قبل أن ترى الشقة').signals;
  assert.ok(signals.some((signal) => signal.code === 'SHAPE_SELLER_AWAY' && signal.severity === 'high'));
});

test('money routed to a counter service at a number is a medium finding, and high when pressed', () => {
  const plain = read('حوّل 2000 درهم عبر كاش بلوس على الرقم 0661223344').signals;
  const rail = plain.find((signal) => signal.code === 'SHAPE_RAIL_TO_NUMBER');
  assert.ok(rail, 'the rail finding is missing');
  assert.equal(rail?.severity, 'medium');

  const pressed = read('حوّل 2000 درهم عبر كاش بلوس على الرقم 0661223344 ولا تخبر أحداً', ['MSG_SECRECY']).signals;
  assert.equal(pressed.find((signal) => signal.code === 'SHAPE_RAIL_TO_NUMBER')?.severity, 'high');
});

test('the same shapes read in Spanish', () => {
  const deadline = read('Tiene 24 horas para pagar la tasa: https://ejemplo.example/pagar', ['MSG_PAYMENT_ASK']).signals;
  assert.ok(deadline.some((signal) => signal.code === 'SHAPE_DEADLINE_MONEY'));

  const away = read('Estoy en el extranjero, envíe 500 euros antes de ver el piso').signals;
  assert.ok(away.some((signal) => signal.code === 'SHAPE_SELLER_AWAY'));

  const rail = read('Envíe 2000 euros por Bizum al número 612345678').signals;
  assert.ok(rail.some((signal) => signal.code === 'SHAPE_RAIL_TO_NUMBER'));
});

test('an ordinary message between two people stays ordinary', () => {
  const rows = [
    'وصلتني 2000 درهم من الشركة، سأحولها إلى حسابي غداً.',
    'هل يمكنك أن ترسل لي رقم حسابك لأحول لك ثمن التذكرة؟',
    'التوصيل غداً بين التاسعة والسادسة، والرسم 12 درهماً.',
    'Te envío 50 euros por Bizum esta noche, gracias por la cena.',
    'El paquete llega mañana, el envío cuesta 12 euros.',
  ];
  for (const body of rows) {
    const report = checkMessage(body, /[\u0600-\u06FF]/.test(body) ? 'ar' : 'es');
    assert.notEqual(report.verdict, 'dangerous', `${body} → ${report.verdict}`);
  }
});
