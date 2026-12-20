// ---------------------------------------------------------------------------
// Three shapes the Darija message path could not see.
//
// Each one is a conjunction, not a word: every half on its own is ordinary. A
// payout receipt needs the receipt's own fields; a profit promise needs a sum
// going in and a bigger one coming out; and a handoff to private messages only
// counts when the same message is selling a way to make money.
//
// The wording comes from the messages people forwarded to us: they are written
// in Darija, in Arabic script, with Latin brand names and Arabic-Indic digits.
// The text is normalised by checkMessage before it reaches these functions.
// ---------------------------------------------------------------------------

/** A figure with a currency beside it, in either script's digits. */
const AMOUNT =
  /(\d[\d\s.,]{0,9})\s*(?:درهم|دراهم|درهم مغربي|دولار|دولارات|يورو|يوروات|ريال|AED|MAD|USD|EUR|\$|€)/i;

const PROFIT_CUE =
  /(ربح|تربح|تربحي|تضاعف|تضاعفو|دوبل|أرباح|ارباح|مكسب|مكاسب|عائد|عوائد|دخل إضافي|دخل يومي|ثروة|حرية مالية)/;
const INVEST_CUE =
  /(استثمر|استثمري|استثمار|إيداع|ايداع|بداية|البدية|بديت|بدا|تضاعف|دوبل|رأس المال|راس المال|باقة|باقه|اشتراك|تسجيل)/;
const BARE_AFTER_PROFIT =
  /(ربح|تربح|تربحي|تضاعف|تضاعفو|دوبل|أرباح|ارباح|مكسب|عائد)[^\n.!؟]{0,20}?(\d{4,6})(?!\d)/;
const GUARANTEE_CUE = /(مضمون|مضمونة|مضمونه|بلا مخاطر|بلا ريسك|ربح مؤكد|أرباح مؤكدة)/;
// The tatweel in "لـ" is stripped by the normaliser before these patterns run,
// so the link is matched with or without it.
const RETURN_LINK = /(?:→|->|إلى|الى|حتى ل|لـ|ل\s)/;

const RECEIPT_PAYOUT = /(فاتورة سحب|مبلغ السحب|سحب نقدا|سحب نقداً|عملية سحب)/;
const RECEIPT_NAME = /(اسم المستلم|المستلم\s*:|أيدي المستخدم|ايدي المستخدم)/;
const RECEIPT_BANK =
  /(CIH|التجاري|وفا ?كاش|وفاكاش|كاش ?بلوس|cash ?plus|بريد بنك|البريد بنك|البنك الشعبي|BMCE|Attijari|اتجاري|أتلانتيك)/i;
const RECEIPT_TXN = /(رقم المعاملة|حالة العملية|نجاح الدفع|رقم العملية)/;

// "Write to me privately" is the phrase, not the word: "خاصة" is an ordinary
// adjective, and a page that says "your own account" is not a handoff.
const PRIVATE_TO = /(?:^|[\s،.:!؟(])(?:فالخاص|في الخاص|الخاص|البرايفت|واتساب|whatsapp|wa\.me)(?=$|[\s،.:!؟)])/i;
const HANDOFF_VERB = /(صيفط|صيفطي|سيفط|كتب|كتبي|تواصل|تواصلي|كلمني|كلميني|راسلني|عيط|اتصل|دخل|سجل)/;
const EARN_CUE = /(ربح|تربح|دخل|أرباح|ارباح|مكسب|استثمار|عمولة|فلوس)/;

/**
 * "Invest 1000 dirhams and you come back with 15000": a sum in, a bigger sum
 * out, with the two halves next to each other in the same sentence. The
 * adjacency is the rule. A price list has figures and a service page can say
 * "profit" somewhere in it; what it does not do is put a deposit and a return in
 * one breath.
 */
export function detectProfitPromise(text: string): boolean {
  // The figure that comes back is often written without a currency: "invest
  // 1000 dirhams and you leave with 15000". It only counts when it follows a
  // profit word, so a bare number in a price list is not a return.
  const bare = [...text.matchAll(new RegExp(BARE_AFTER_PROFIT.source, 'g'))].map((match) => ({
    index: (match.index ?? 0) + match[0].length - match[2].length,
    length: match[2].length,
  }));
  const money = [...text.matchAll(new RegExp(AMOUNT.source, 'gi'))].map((match) => ({
    index: match.index ?? 0,
    length: match[0].length,
  }));
  const amounts = [...money, ...bare].sort((a, b) => a.index - b.index);
  if (amounts.length === 0) return false;
  if (!PROFIT_CUE.test(text)) return false;

  const first = amounts[0];
  const before = text.slice(Math.max(0, first.index - 40), first.index);
  const invests = INVEST_CUE.test(before);

  // The word "guaranteed" on a sum that is going to be invested is the pitch in
  // one line, without the second figure.
  if (GUARANTEE_CUE.test(text) && invests) return true;
  if (amounts.length < 2) return false;
  if (!invests) return false;

  const second = amounts[1];
  const between = text.slice(first.index + first.length, second.index);
  const after = text.slice(second.index + second.length, second.index + second.length + 30);

  // The sentence between the two sums says what comes back: "and you come out
  // with", "reaches", "profit of".
  return RETURN_LINK.test(between) || PROFIT_CUE.test(between) || PROFIT_CUE.test(after);
}

/**
 * The receipt template these earning apps post to prove a withdrawal: a
 * recipient's name, a payout figure, a bank or a cash counter, and a
 * transaction line. Three of the four fields have to be there, so a shop
 * listing its payment methods is not read as one.
 */
export function detectPayoutReceipt(text: string): boolean {
  if (!RECEIPT_PAYOUT.test(text)) return false;
  const fields = [RECEIPT_PAYOUT, RECEIPT_NAME, RECEIPT_BANK, RECEIPT_TXN].filter((pattern) =>
    pattern.test(text),
  ).length;
  return fields >= 3;
}

/**
 * A message that sells a way to make money and moves the reader into private
 * messages, where nothing can be checked. The earning half is required: a
 * shop asking a customer to write in private is ordinary.
 */
export function detectPrivateHandoff(text: string): boolean {
  if (!EARN_CUE.test(text)) return false;
  const at = text.search(PRIVATE_TO);
  if (at < 0) return false;
  // The verb has to be in the same breath as the channel: "send me" then "in
  // private", or "in private" then "write".
  const window = text.slice(Math.max(0, at - 40), at + 60);
  return HANDOFF_VERB.test(window);
}
