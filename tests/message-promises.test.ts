import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  detectDepositMultiplier,
  detectPayoutReceipt,
  detectPrivateHandoff,
  detectProfitPromise,
} from '../src/lib/message-promises.ts';
import { checkMessage } from '../src/lib/message-check.ts';

// The messages come from the Darija corpus collected in December 2026: 29
// ordinary Moroccan messages, and the scams that were labelled beside them. The
// three rules below were written against those messages, so they are tested on
// them: a rule that costs one ordinary message is not a rule we keep.

type Row = { id: string; text: string };

const negatives: Row[] = JSON.parse(
  readFileSync(new URL('./fixtures/darija-negatives.json', import.meta.url), 'utf8'),
);
const positives: Row[] = JSON.parse(
  readFileSync(new URL('./fixtures/darija-positives.json', import.meta.url), 'utf8'),
);

const NEW_CODES = ['MSG_PROFIT_PROMISE', 'MSG_PAYOUT_RECEIPT', 'MSG_PRIVATE_HANDOFF'];

function codesOf(text: string): string[] {
  return checkMessage(text, 'ar').signals.map((signal) => signal.code);
}

// ---------------------------------------------------------------------------
// A payout receipt: a name, an amount, a bank and a transaction line. Three of
// the four fields, so a shop listing its payment methods is not one. The same
// template is posted with a crypto rail instead of a bank, and that is the
// second half of this section.
// ---------------------------------------------------------------------------
test('a payout receipt is the whole template, not the word "withdrawal"', () => {
  const receipt =
    'فاتورة سحب نقداً اسم المستلم : [اسم] أيدي المستخدم : [رقم] حالة العملية : نجاح الدفع مبلغ السحب: 5000 MAD طريقة الدفع : CIH Bank رابط البوت : [رابط]';
  assert.equal(detectPayoutReceipt(receipt), true);
});

test('a price list that names a bank and amounts is not a payout receipt', () => {
  const priceList =
    'خدمات انستغرام: متابعين انستغرام 5.00 دولار لكل 1000، طرق الدفع: بنك cih، الحد الأدنى 1 درهم';
  assert.equal(detectPayoutReceipt(priceList), false);
});

test('a receipt without the payout line is not a receipt', () => {
  const transfer =
    'اسم المستلم : [اسم] رقم المعاملة : [رقم] طريقة الدفع : Cashplus، وصلات الحوالة بسلامة.';
  assert.equal(detectPayoutReceipt(transfer), false);
});

// ---------------------------------------------------------------------------
// A profit promise: a sum going in, a bigger one coming out, in one breath.
// ---------------------------------------------------------------------------
test('a sum in and a bigger sum out is a profit promise', () => {
  assert.equal(
    detectProfitPromise('استثمري 1000 درهم – وغادي تربحي معايا 15000'),
    true,
  );
  assert.equal(
    detectProfitPromise('البدية: غي بـ 1000 درهم الربح: كيوصل لـ 20.000 درهم الوقت: ساعتين نتيجة مضمونة'),
    true,
  );
});

test('one figure and the word "profit" is not a promise', () => {
  assert.equal(detectProfitPromise('ربحت 5000 درهم فالمسابقة ديال الحي، شكرا للجميع'), false);
  assert.equal(detectProfitPromise('بعت التيليفون بـ 1200 درهم، ربح صافي 200 درهم'), false);
});

test('a price list with figures is not a promise', () => {
  assert.equal(
    detectProfitPromise('تخفيضات: 47 درهم من عرض التركيبة الثلاثية، شحن مجاني للمغرب، وخصم 20% على 100 درهم'),
    false,
  );
});

test('a job advert with a salary is not a promise', () => {
  assert.equal(
    detectProfitPromise('مطلوب عمال كابلاج بمدينة فاس، صالير 3422 درهم شهرياً، عقد CDI'),
    false,
  );
});

// ---------------------------------------------------------------------------
// A handoff: the message sells a way to make money and moves the reader into
// private messages. The earning half is required.
// ---------------------------------------------------------------------------
test('a money pitch that ends in "write to me privately" is a handoff', () => {
  assert.equal(
    detectPrivateHandoff('واش فكرتوا فدخل إضافي؟ صيفطوا ليا فالخاص ونتا تاخد الطريقة'),
    true,
  );
});

test('a shop asking for a private message is not a handoff', () => {
  assert.equal(
    detectPrivateHandoff('لي بغا تصميمات للمنتوجات ديالو يتواصل معنا عبر الخاص، الثمن مناسب'),
    false,
  );
});

test('the word "خاصة" is not a private message', () => {
  assert.equal(
    detectPrivateHandoff('عندك مشروع خاص بك، ويمكن ليك تربح منو، تواصل معنا'),
    false,
  );
});

// ---------------------------------------------------------------------------
// The same three shapes as the channels post them now, taken from the Telegram
// sweep of December 2026: a crypto proof instead of a bank receipt, a deposit
// multiplied by a promo code instead of a profit word, and a Telegram handle
// instead of "in private".
// ---------------------------------------------------------------------------
const CRYPTO_PROOF =
  '💸 إثبات سحب جديد — تم الدفع ✅ 👤 المستفيد: MOHAMED — @YAZNDAD 🆔 Telegram ID: 1542095053 🔗 Binance UID: 496141700 💰 المبلغ: 9.25 USDT 📅 التاريخ: 2026-10-04, 23:48';

test('a crypto payout proof is a receipt without a bank', () => {
  assert.equal(detectPayoutReceipt(CRYPTO_PROOF), true);
  assert.ok(codesOf(CRYPTO_PROOF).includes('MSG_PAYOUT_RECEIPT'));
  assert.equal(checkMessage(CRYPTO_PROOF, 'ar').verdict, 'dangerous');
});

test('a real transfer is not a proof of withdrawal', () => {
  // A bank's own notification: a recipient, an amount, a reference, no proof.
  assert.equal(
    detectPayoutReceipt('تم تحويل مبلغ 500 درهم من حسابك إلى المستفيد. رقم المعاملة 123456789. الرصيد الحالي 1.200 درهم.'),
    false,
  );
  // An exchange's own notification: every word is there, and it still is not
  // the template these apps post.
  assert.equal(
    detectPayoutReceipt('Your withdrawal of 100 USDT has been completed. TXID: 0x8f2a41. Beneficiary: your Binance account.'),
    false,
  );
});

const MULTIPLIED_DEPOSIT =
  'شكون باقي مفتحش حساب معنا فتح حساب في Melbet بكود برمو EHAFID و شحن المبلغ الي بغتي دك المبلغ غيتضرب في 4 مثلا شرجتي 1000 درهم تولي 4000 درهم قابلة لسحب على اول ايداع وثاني اداع و 3 و 4 ضروري تأكد حسابك برقم الهاتف والاسم';

test('a deposit multiplied on the way in is the promise, with no profit word', () => {
  assert.equal(detectDepositMultiplier(MULTIPLIED_DEPOSIT), true);
  assert.equal(detectProfitPromise(MULTIPLIED_DEPOSIT), true);
  assert.equal(checkMessage(MULTIPLIED_DEPOSIT, 'ar').verdict, 'dangerous');
});

test('a promo code and a deposit with no factor is advertising', () => {
  assert.equal(
    detectDepositMultiplier('ضروري تسجل بكود برومو EHAFID باش تربح تا 5000 درهم مغربية فـ أول إيداع لك'),
    false,
  );
  assert.equal(detectProfitPromise('ضروري تسجل بكود برومو EHAFID باش تربح تا 5000 درهم مغربية فـ أول إيداع لك'), false);
});

test('a factor over two sums that do not grow is not the promise', () => {
  assert.equal(detectDepositMultiplier('شحن 4000 درهم، غيتضرب في 2 فالنقاط، والحد الأدنى 1000 درهم'), false);
});

test('a shipping and discount message is not a deposit that multiplies', () => {
  assert.equal(detectDepositMultiplier('تخفيضات الصيف: شحن مجاني وكوبونات 20% على كل الطلبات'), false);
});

const HANDLE_HANDOFF =
  'عليك ديون 👌 اتنصب عليك . محتاج فلوس تساعدك في المعيشة . للتواصل والاشتراك في العروض . ابعتلي هنا . @DR_KHOLOD5 @DR_KHOLOD5';

test('a money pitch that ends at a Telegram handle is a handoff', () => {
  assert.equal(detectPrivateHandoff(HANDLE_HANDOFF), true);
  assert.ok(codesOf(HANDLE_HANDOFF).includes('MSG_PRIVATE_HANDOFF'));
});

test('an @mention is not a place to write to', () => {
  // A group mentioning a person, even about money.
  assert.equal(detectPrivateHandoff('شكرا @ahmed على المشاركة، تسلم'), false);
  assert.equal(detectPrivateHandoff('شكرا @ahmed، صيفط لينا الفلوس غدا'), false);
  // An address has an "@" in the middle of a word.
  assert.equal(detectPrivateHandoff('صيفطها لـ bouglala@gmail.com من فضلك'), false);
  // A shop's handle, with nothing about making money.
  assert.equal(detectPrivateHandoff('تواصل معنا @shopmaroc للمزيد من المنتجات'), false);
});

// ---------------------------------------------------------------------------
// The corpus itself: 29 ordinary Moroccan messages, and no false positive.
// ---------------------------------------------------------------------------
test('none of the 29 ordinary messages is flagged by the three new rules', () => {
  const flagged = negatives.filter((row) => codesOf(row.text).some((code) => NEW_CODES.includes(code)));
  assert.deepEqual(
    flagged.map((row) => row.id),
    [],
    `these ordinary messages were flagged: ${flagged.map((row) => row.id).join(', ')}`,
  );
});

test('no ordinary message in the corpus is called dangerous', () => {
  const dangerous = negatives.filter((row) => checkMessage(row.text, 'ar').verdict === 'dangerous');
  assert.deepEqual(dangerous.map((row) => row.id), []);
});

test('the corpus scams the new rules target are caught', () => {
  const caught = positives.filter((row) =>
    codesOf(row.text).some((code) => NEW_CODES.includes(code)),
  );
  // Seven of the twenty-six labelled scams carry one of these shapes; the rest
  // are the emotional and story messages that carry no figure at all.
  assert.ok(caught.length >= 7, `only ${caught.length} scams were caught`);
});
