import test from 'node:test';
import assert from 'node:assert/strict';

import { normaliseMoroccanPhone, sendSms, smsConfigured, smsProvider, smsTextFor } from '../sms.ts';

// SMS costs money per message, so it stays off unless a provider is chosen. The
// tests pin the switch, the payload each provider expects, and the one segment
// the Arabic sentence has to fit in.

interface Call {
  url: string;
  init: any;
}

function makeFetch(status = 200) {
  const calls: Call[] = [];
  const fetchImpl = async (url: string, init: any) => {
    calls.push({ url, init });
    return { ok: status >= 200 && status < 300, status, text: async () => '' };
  };
  return { calls, fetchImpl };
}

const ADASMS = { SMS_PROVIDER: 'adasms', SMS_API_KEY: 'adasms_test', SMS_SENDER: 'Sussbury' };

test('SMS is off until a provider is chosen, and off if its key is missing', () => {
  assert.equal(smsProvider({}), null);
  assert.equal(smsConfigured({}), false);
  assert.equal(smsProvider({ SMS_PROVIDER: 'adasms' }), 'adasms');
  assert.equal(smsConfigured({ SMS_PROVIDER: 'adasms' }), false);
  assert.equal(smsConfigured(ADASMS), true);
  assert.equal(smsConfigured({ SMS_PROVIDER: 'twilio', TWILIO_ACCOUNT_SID: 'a', TWILIO_AUTH_TOKEN: 'b' }), false);
  assert.equal(
    smsConfigured({ SMS_PROVIDER: 'twilio', TWILIO_ACCOUNT_SID: 'a', TWILIO_AUTH_TOKEN: 'b', TWILIO_FROM: 'c' }),
    true,
  );
});

test('the Arabic sentence fits one segment, and every language has one', () => {
  for (const language of ['ar', 'en', 'fr', 'es', 'de', 'nl']) {
    const text = smsTextFor(language);
    assert.ok(text.length > 0, language);
    // Arabic is Unicode to a gateway: 70 characters is one segment.
    const limit = language === 'ar' ? 70 : 160;
    assert.ok(text.length <= limit, `${language} is ${text.length} characters, over ${limit}`);
  }
  assert.equal(smsTextFor(null), smsTextFor('en'));
});

test('a Moroccan number is normalised, and a foreign one is refused before any spend', async () => {
  assert.equal(normaliseMoroccanPhone('06 12 34 56 78'), '+212612345678');
  assert.equal(normaliseMoroccanPhone('+212612345678'), '+212612345678');
  assert.equal(normaliseMoroccanPhone('212612345678'), '+212612345678');
  assert.equal(normaliseMoroccanPhone('+33612345678'), null);
  assert.equal(normaliseMoroccanPhone(null), null);

  const { calls, fetchImpl } = makeFetch();
  const result = await sendSms('+33612345678', 'test', { env: ADASMS, fetchImpl });
  assert.deepEqual(result, { sent: false, reason: 'no-phone' });
  assert.equal(calls.length, 0, 'a foreign number must not reach the gateway');
});

test('adasms gets the documented request: endpoint, key header, JSON body', async () => {
  const { calls, fetchImpl } = makeFetch();
  const result = await sendSms('0612345678', smsTextFor('ar'), { env: ADASMS, fetchImpl });
  assert.equal(result.sent, true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://api.adasms.ma/v1/messages');
  assert.equal(calls[0].init.method, 'POST');
  assert.equal(calls[0].init.headers['X-API-Key'], 'adasms_test');
  const body = JSON.parse(calls[0].init.body);
  assert.equal(body.to, '+212612345678');
  assert.equal(body.text, smsTextFor('ar'));
  assert.equal(body.from, 'Sussbury');
  assert.equal(body.type, 'alert');
});

test('twilio gets the form body its API expects', async () => {
  const env = {
    SMS_PROVIDER: 'twilio',
    TWILIO_ACCOUNT_SID: 'AC123',
    TWILIO_AUTH_TOKEN: 'secret',
    TWILIO_FROM: '+12025550123',
  };
  const { calls, fetchImpl } = makeFetch();
  const result = await sendSms('0612345678', smsTextFor('fr'), { env, fetchImpl });
  assert.equal(result.sent, true);
  assert.match(calls[0].url, /Accounts\/AC123\/Messages\.json$/);
  assert.match(String(calls[0].init.headers.Authorization), /^Basic /);
  const body = String(calls[0].init.body);
  assert.match(body, /To=%2B212612345678/);
  assert.match(body, /From=%2B12025550123/);
});

test('a refused send is a failure, not a quiet success', async () => {
  const { fetchImpl } = makeFetch(402);
  const result = await sendSms('0612345678', 'test', { env: ADASMS, fetchImpl });
  assert.deepEqual(result, { sent: false, reason: 'failed' });
});
