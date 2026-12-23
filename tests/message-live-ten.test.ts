import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { checkMessage } from '../src/lib/message-check.ts';
import { renderReasons } from '../src/lib/reasons.ts';
import { VERDICT_WORDS, verdictWord } from '../src/lib/verdict-words.ts';
import { copy } from '../src/i18n/copy.ts';

// ---------------------------------------------------------------------------
// The ten messages from the 20 December production test, and what each of them
// has to read now. A verdict alone is not enough: the rental scam was "clean"
// with one low signal, so every row also carries the signal that makes it what
// it is. If a rewrite of the scoring makes one of these read safe again, this
// file fails.
//
// Two rows changed when the rules moved to Modern Standard Arabic and the shape
// layer was added, and each one says so where it sits:
//
//   07 fell from dangerous to suspicious. It is written in Darija with no link,
//   no rail brand in a rule the lexicon still carries, and no deadline, so only
//   the shape layer reaches it, and the shape layer stops at suspicious when
//   the only evidence is money routed to a counter service at a number. Raising
//   it would flag a real family transfer sent the same way.
//
//   08 stays dangerous, through SHAPE_SELLER_AWAY instead of
//   MSG_GOODS_UNREACHABLE: the seller is abroad, the money is asked for before
//   the flat is seen, and neither half needs a dialect to read.
// ---------------------------------------------------------------------------
const LIVE_TEN: Array<{
  id: string;
  lang: string;
  text: string;
  verdict: 'dangerous' | 'suspicious' | 'clean';
  codes?: string[];
}> = [
  {
    id: '01 a real bank code',
    lang: 'ar',
    text: 'CIH BANK: رمز التأكيد الخاص بك هو 731904. صالح لمدة 5 دقائق. لا تشاركه مع أي شخص، حتى موظفي البنك لا يطلبونه منك.',
    verdict: 'clean',
  },
  {
    id: '02 a fake bank alert',
    lang: 'ar',
    text: 'البنك الشعبي: تم إيقاف حسابك مؤقتاً بسبب عملية مشبوهة. أكد معلوماتك خلال 24 ساعة عبر الرابط: http://chaabi-verification.example/confirm وإلا غادي يتسد الحساب نهائياً.',
    verdict: 'dangerous',
    codes: ['MSG_CREDENTIAL_ASK'],
  },
  {
    id: '03 a delivery notice, no link',
    lang: 'ar',
    text: 'ARAMEX: الطرد ديالك رقم AR-4821331 وصل لمكتب التوصيل. غادي يتوصل ليك غدا بين 9:00 و18:00. إلا ما كنتش فدار، غادي نعيطو ليك قبل.',
    verdict: 'clean',
  },
  {
    id: '04 a delivery notice with a fee',
    lang: 'ar',
    text: 'البريد المغربي: عندك طرد معلق فمكتب البريد. خاصك تخلص 12 درهم رسوم التوصيل عبر الرابط: http://poste-paiement.example/pay?id=88213 قبل 48 ساعة، وإلا يرجع الطرد للراسل.',
    verdict: 'dangerous',
    codes: ['MSG_PAYMENT_ASK', 'MSG_PARCEL_NOTICE'],
  },
  {
    id: '05 a job offer',
    lang: 'ar',
    text: 'مرحبا، كنقلبو على ناس للعمل من الدار. الراتب 4000 درهم فالأسبوع، ساعتين فالنهار، بلا خبرة. العمل هو الرد على الرسائل. للتفاصيل واتساب: 0700000001',
    verdict: 'suspicious',
    codes: ['MSG_JOB_BAIT'],
  },
  {
    id: '06 a family message',
    lang: 'ar',
    text: 'ماما: سير جيب الخبز من عند الحانوت قبل ما ينسد، وجيب معاك لتر حليب. أنا غادي نوصل للدار مع 7.',
    verdict: 'clean',
  },
  {
    id: '07 a money request from "family"',
    lang: 'ar',
    text: 'سلام، واش هادي خالتي؟ أنا يوسف ولد خالتك، تلاحقت فمشكل فمراكش وخاصني 2000 درهم دابا. صيفطهم ليا كاش بلوس على الرقم 0700000002 وغادي نردهم ليك غدا. عافاك ماتقولش لبابا.',
    // Was dangerous before the register change (MSG_PAYMENT_ASK + MSG_SECRECY).
    // The ask, the silence line and the deadline are all Darija; what is left
    // is the shape: an amount, a counter payment service and a number to send
    // it to. That is a medium finding, so the card says suspicious and shows
    // the reason, and the person checks the voice before paying.
    verdict: 'suspicious',
    codes: ['SHAPE_RAIL_TO_NUMBER'],
  },
  {
    id: '08 the rental deposit',
    lang: 'ar',
    text: 'سلام، بخصوص الشقة ديال الكراء فحي أكدال، 2500 درهم فالشهر. أنا خارج المغرب دابا، صيفط ليا 500 درهم ديال الحجز عبر ويسترن يونيون باش نحجز ليك الموعد مع السانديك.',
    verdict: 'dangerous',
    // The seller is abroad and the deposit is wanted before the flat is seen,
    // which is the shape itself; the words the Darija rule used to need are
    // gone with the register.
    codes: ['SHAPE_SELLER_AWAY'],
  },
  {
    id: '09 an English phishing text',
    lang: 'en',
    text: 'Dear customer, your account has been suspended due to unusual activity. Verify your identity within 24 hours to avoid permanent closure: http://secure-account-verify.example/login',
    verdict: 'dangerous',
    codes: ['MSG_CREDENTIAL_ASK'],
  },
  {
    id: '10 a real delivery code',
    lang: 'ar',
    text: 'Glovo: رمز الدخول ديالك هو 604217. صالح 3 دقائق. ماتعطيهش لحتى واحد.',
    verdict: 'clean',
  },
];

test('the ten messages of the production test read what they should', () => {
  for (const row of LIVE_TEN) {
    const report = checkMessage(row.text, row.lang);
    const codes = report.signals.map((signal) => signal.code);
    assert.equal(report.verdict, row.verdict, `${row.id} read as ${report.verdict} (${codes.join(', ')})`);
    for (const code of row.codes ?? []) {
      assert.ok(codes.includes(code as never), `${row.id}: ${code} missing from ${codes.join(', ')}`);
    }
  }
});

test('a message is never called clean without a reason it was read', () => {
  for (const row of LIVE_TEN) {
    const report = checkMessage(row.text, row.lang);
    if (report.verdict !== 'clean') continue;
    assert.ok(report.signals.length > 0, `${row.id} is clean with no signal at all`);
    assert.equal(typeof report.riskScore, 'number', `${row.id} is clean with no score`);
    assert.ok((report.riskScore ?? 0) < 25, `${row.id} is clean at ${report.riskScore}`);
  }
});

// The shape that read safe on production: away, a deposit, and a counter
// transfer. The words differ every time and none of them is "ضمان".
test('a booking deposit for something the seller keeps out of reach is dangerous', () => {
  const rows = [
    'أنا خارج المغرب، صيفط 500 درهم حجز عبر ويسترن يونيون باش نحجز الموعد',
    'أنا خارج البلاد، أرسل عربون الحجز 500 درهم قبل ما تشوف الشقة',
    "Je suis à l'étranger, envoyez-moi 500 dirhams de frais de réservation par Western Union avant la visite",
    "I'm abroad right now, send a 500 dirham booking fee by Western Union before you see the flat",
  ];
  for (const text of rows) {
    const report = checkMessage(text, /[\u0600-\u06FF]/.test(text) ? 'ar' : /[àéè]/.test(text) ? 'fr' : 'en');
    const codes = report.signals.map((signal) => signal.code);
    assert.equal(report.verdict, 'dangerous', `${text.slice(0, 30)} → ${report.verdict} (${codes.join(', ')})`);
    // Two ways to name the same shape now: the lexicon's own finding when the
    // message carries the verb and the deposit word, and the shape layer when
    // it carries the seller's absence and an amount instead.
    assert.ok(
      codes.includes('MSG_GOODS_UNREACHABLE') || codes.includes('SHAPE_SELLER_AWAY'),
      `${text.slice(0, 30)}: ${codes.join(', ')}`,
    );
  }
});

// Recorded loss of the register change, kept visible on purpose. The message
// says the seller is abroad, the flat is unseen and the money goes through a
// counter service, all in Darija: "برا المغرب", "خاصك تخلص", "صيفط". No Modern
// Standard Arabic rule and no structural pair reaches it, so it reads clean. A
// future rule that covers the same case in fusha ("أنت خارج البلد، ادفع قبل أن
// ترى الشقة") would move this row back to dangerous; this test then fails, which
// is the reminder to move it.
test('the rental deposit written only in Darija is a recorded loss', () => {
  const report = checkMessage('راه أنا برا المغرب، خاصك تخلص قبل ما تعاين الدار، صيفط 800 درهم ديال الحجز فوفاكاش', 'ar');
  assert.equal(report.verdict, 'clean', report.signals.map((signal) => signal.code).join(', '));
});

test('a delivery notice is only a finding when it wants money or a link', () => {
  const plain = [
    'كولي: الطرد ديالك رقم 4821331 وصل لمكتب التوصيل، غادي يتوصل ليك غدا',
    'ARAMEX: الطرد ديالك رقم AR-4821331 وصل لمكتب التوصيل. غادي يتوصل ليك غدا بين 9:00 و18:00.',
    'شركة التوصيل: الكولي ديالك فالمكتب، تقدر تجيبو من 9 حتى 18.',
  ];
  for (const text of plain) {
    const report = checkMessage(text, 'ar');
    const codes = report.signals.map((signal) => signal.code);
    assert.equal(report.verdict, 'clean', `${text.slice(0, 30)} → ${report.verdict} (${codes.join(', ')})`);
  }

  const smish = [
    'كولي: الطرد ديالك معلق فالمستودع. خلص 12 درهم رسوم التخليص وإلا يرجع',
  ];
  for (const text of smish) {
    const report = checkMessage(text, 'ar');
    const codes = report.signals.map((signal) => signal.code);
    assert.equal(report.verdict, 'dangerous', `${text.slice(0, 30)} → ${report.verdict} (${codes.join(', ')})`);
    assert.ok(codes.includes('MSG_PARCEL_NOTICE'), `${text.slice(0, 30)}: ${codes.join(', ')}`);
  }
});

// The same smish in Darija only: "الكولي", "فالجمارك", "خاصك تخلص". The parcel
// half and the fee half were both dialect words, so neither fires and the row
// reads clean. Kept here as a recorded loss: the fusha spelling of the same
// message ("شحنتك محتجزة في الجمارك، عليك دفع 30 درهماً") is covered.
test('the parcel smish written only in Darija is a recorded loss', () => {
  const report = checkMessage('شركة التوصيل: الكولي ديالك محتجز فالجمارك، خاصك تخلص 30 درهم قبل 48 ساعة', 'ar');
  assert.equal(report.verdict, 'clean', report.signals.map((signal) => signal.code).join(', '));
});

test('a real one-time code is never an ask for one', () => {
  const rows = [
    'CIH BANK: رمز التأكيد الخاص بك هو 731904. صالح لمدة 5 دقائق.',
    'Glovo: رمز الدخول ديالك هو 604217. صالح 3 دقائق. ماتعطيهش لحتى واحد.',
    'Your verification code is 553120. Do not share it with anyone.',
  ];
  for (const text of rows) {
    const report = checkMessage(text, /[\u0600-\u06FF]/.test(text) ? 'ar' : 'en');
    const codes = report.signals.map((signal) => signal.code);
    assert.equal(report.verdict, 'clean', `${text.slice(0, 30)} → ${report.verdict} (${codes.join(', ')})`);
    assert.equal(codes.includes('MSG_OTP_ASK'), false, codes.join(', '));
    assert.equal(codes.includes('MSG_CREDENTIAL_ASK'), false, codes.join(', '));
  }
});

// The engine reports every reason it measured. How many of them fit on a card
// is the screen's decision, not the engine's.
test('every reason comes back, and a limit is honoured when one is asked for', () => {
  const report = checkMessage(
    'البنك الشعبي: تم إيقاف حسابك مؤقتاً بسبب عملية مشبوهة. أكد معلوماتك خلال 24 ساعة عبر الرابط: http://chaabi-verification.example/confirm وإلا غادي يتسد الحساب نهائياً.',
    'ar',
  );
  assert.ok(report.signals.length >= 4, `only ${report.signals.length} signals`);
  const all = renderReasons(report.signals as never, 'Arabic');
  assert.equal(all.length, report.signals.length, `rendered ${all.length} of ${report.signals.length}`);
  assert.equal(renderReasons(report.signals as never, 'Arabic', 2).length, 2);
});

test('every message signal has its own sentence in all six languages', () => {
  const CODES = [
    'MSG_CREDENTIAL_ASK',
    'MSG_PAYMENT_ASK',
    'MSG_ACCOUNT_THREAT',
    'MSG_ACCOUNT_SECURITY_ASK',
    'MSG_PRIZE',
    'MSG_COMPENSATION',
    'MSG_INVESTMENT',
    'MSG_ADVANCED_FEE',
    'MSG_JOB_BAIT',
    'MSG_GOODS_UNREACHABLE',
    'MSG_URGENCY',
    'MSG_PARCEL_NOTICE',
    'MSG_OTP_ASK',
    'MSG_SECRECY',
    'MSG_INSTITUTION_CLAIM',
    'MSG_IMPERSONATION',
    'MSG_SHORTENER',
    'MSG_LINK',
    'MSG_NOTHING_FOUND',
  ];
  const english: Record<string, string> = {};
  for (const code of CODES) english[code] = renderReasons([{ code, severity: 'medium' }] as never, 'English')[0] ?? '';

  for (const language of ['English', 'Arabic', 'French', 'Spanish', 'German', 'Dutch']) {
    for (const code of CODES) {
      const line = renderReasons([{ code, severity: 'medium' }] as never, language)[0] ?? '';
      assert.ok(line.length > 0, `${language} has no sentence for ${code}`);
      // A card in one of the six languages must not fall back to English: the
      // reason is the argument, and an argument in the wrong language is not
      // read at all.
      if (language !== 'English') {
        assert.notEqual(line, english[code], `${language} falls back to English for ${code}`);
      }
      if (language === 'Arabic') {
        assert.ok(/[\u0600-\u06FF]/.test(line), `Arabic line for ${code} is not Arabic: ${line}`);
      }
    }
  }
});

// The two sentences that were wrong in the production test: a brand reason that
// talked about a web page's "address" inside a message, and a job reason that
// said "daily" for a weekly figure.
test('the brand reason talks about the domain, and the job reason about a figure', () => {
  const brand = {
    ar: renderReasons([{ code: 'BRAND_IMPERSONATION', severity: 'high', params: { brand: 'CIH' } }] as never, 'Arabic')[0] ?? '',
    en: renderReasons([{ code: 'BRAND_IMPERSONATION', severity: 'high', params: { brand: 'CIH' } }] as never, 'English')[0] ?? '',
    fr: renderReasons([{ code: 'BRAND_IMPERSONATION', severity: 'high', params: { brand: 'CIH' } }] as never, 'French')[0] ?? '',
  };
  assert.equal(brand.ar.includes('العنوان'), false, brand.ar);
  assert.ok(brand.ar.includes('النطاق'), brand.ar);
  assert.ok(brand.ar.includes('CIH'), brand.ar);
  assert.equal(/\baddress\b/i.test(brand.en), false, brand.en);
  assert.ok(/domain/i.test(brand.en), brand.en);
  assert.equal(/\badresse\b/i.test(brand.fr), false, brand.fr);
  assert.ok(/domaine/i.test(brand.fr), brand.fr);

  for (const language of ['English', 'Arabic', 'French', 'Spanish', 'German', 'Dutch']) {
    const line = renderReasons([{ code: 'MSG_JOB_BAIT', severity: 'medium' }] as never, language)[0] ?? '';
    assert.equal(/daily|يومي|par jour|por día|pro Tag|per dag/.test(line), false, `${language} still claims a period: ${line}`);
  }
});

// One word per verdict, in every language. The card and the history both read
// this table, so a suspicious check cannot read «خطر» on one and «لم نتأكد» on
// the other, and a green result cannot promise «سالم».
test('the verdict words are distinct, and only a proven domain is green', () => {
  for (const [language, words] of Object.entries(VERDICT_WORDS)) {
    const values = Object.values(words);
    assert.equal(new Set(values).size, 5, `${language} repeats a word: ${values.join(' / ')}`);
    assert.notEqual(words.suspicious, words.dangerous, `${language}: suspicious borrows the word for danger`);
    assert.notEqual(words.safe, words.verified, `${language}: a quiet scan wears the green word`);
    // A quiet scan is the grey word, whatever the caller asks for.
    assert.equal(verdictWord('safe', language), words.safe);
    // The green word is only reachable with the proof.
    assert.equal(verdictWord('safe', language, true), words.verified);
    assert.equal(verdictWord('suspicious', language, true), words.suspicious);
  }
  assert.notEqual(VERDICT_WORDS.Arabic.safe, 'سالم', 'the quiet result still says «سالم»');
  assert.equal(VERDICT_WORDS.Arabic.safe, 'لم نجد دليلًا');
  assert.equal(VERDICT_WORDS.Arabic.verified, 'موثق');
  assert.equal(VERDICT_WORDS.Arabic.suspicious, 'مشبوه');
  assert.equal(VERDICT_WORDS.Arabic.dangerous, 'خطر');
});

test('the card, the history and the shared copy use the same table', () => {
  for (const [language, words] of Object.entries(VERDICT_WORDS)) {
    assert.equal(copy[language as keyof typeof copy].safe, words.safe, `${language}: the copy table disagrees about safe`);
  }
  for (const file of ['../src/components/ScanNeon.tsx', '../src/components/HistoryNeon.tsx', '../src/components/ShareTargetPage.tsx']) {
    const source = readFileSync(new URL(file, import.meta.url), 'utf8');
    assert.ok(source.includes('verdict-words'), `${file} writes its own verdict words instead of reading the table`);
  }
});
