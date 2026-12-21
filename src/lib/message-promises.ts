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

// The same receipt in the vocabulary the earning bots post now: a title that
// says the withdrawal is proven, a beneficiary, a Telegram ID, a Binance UID and
// the amount in USDT. A real transfer notification names an account, a sum and a
// reference; it has no Telegram ID and no beneficiary block, and it never
// announces itself as proof that the app pays.
const CRYPTO_PROOF_TITLE =
  /(?:إثبات|اثبات)\s*(?:ال)?(?:سحب|دفع|تحويل)|proof of (?:withdrawal|payment)|withdrawal (?:proof|receipt)/i;
const CRYPTO_RAIL = /(?:USDT|TRC\s*-?\s*20|ERC\s*-?\s*20|BEP\s*-?\s*20|TXID|TX\s*(?:ID|HASH)|transaction hash)/i;
const CRYPTO_PROOF_FIELDS = [
  /(?:Binance|بينانس)/i,
  /(?:Telegram\s*ID|معرف\s*(?:ال)?تل(?:ي)?غرام|تل(?:ي)?غرام\s*ID)/i,
  /(?:المستفيد|اسم\s*المستفيد|beneficiary)/i,
  /(?:تم\s*(?:ال)?دفع|تم\s*(?:ال)?تحويل|تم\s*(?:ال)?إرسال|payment (?:sent|done|completed)|paid)/i,
];

// A deposit that is multiplied on the way in: "deposit 1000 dirhams, it is
// multiplied by four, it becomes 4000 you can withdraw". No profit word, no
// return link: the multiplication is the whole promise. The factor is what
// separates it from a betting post that only mentions a promo code and a
// deposit, which is ordinary advertising for a bookmaker.
const DEPOSIT_CUE = /(?:شحن|تشحن|اشحن|أشحن|إيداع|ايداع|إيدع|deposit)/i;
const MULTIPLY_CUE = /(?:(?:ي|ت|ك|غي|كت|غيت|غادي\s*يت|غادي\s*ت)?ضرب\s*(?:في|ف)\s*(?:[2-9]|\d{2})|(?:يت|ت|كت|غيت)?ضاعف|(?:^|[\s،:])\s*[x×]\s*[2-9])/;
const BECOMES_CUE = /(?:تولي|غادي\s*تولي|تصبح|غادي\s*تصبح|تربح|كتربح|تصل|كيوصل|becomes)/;
const WITHDRAWABLE_CUE = /(?:قابل(?:ة|ين)?\s*(?:ل|لل)?\s*سحب|قابلة\s*للسحب|withdrawable)/;

// "Write to me privately" is the phrase, not the word: "خاصة" is an ordinary
// adjective, and a page that says "your own account" is not a handoff.
const PRIVATE_TO = /(?:^|[\s،.:!؟(])(?:فالخاص|في الخاص|الخاص|البرايفت|واتساب|whatsapp|wa\.me)(?=$|[\s،.:!؟)])/i;
const HANDOFF_VERB =
  /(صيفط|صيفطي|سيفط|كتب|كتبي|ابعت|ابتعتي|ابعتلي|بعتلي|تواصل|تواصلي|كلمني|كلميني|راسلني|عيط|اتصل|دخل|سجل|send|contact|write|dm\b|message|text|join)/i;
const EARN_CUE =
  /(ربح|تربح|دخل|أرباح|ارباح|مكسب|استثمار|عمولة|فلوس|USDT|Binance|profit|earnings|investment|commission)/i;

/** The figures in a message: where each one sits, and what it is worth. */
function amountsIn(text: string): { index: number; value: number }[] {
  return [...text.matchAll(new RegExp(AMOUNT.source, 'gi'))].map((match) => ({
    index: match.index ?? 0,
    value: Number((match[1] ?? '').replace(/[^\d]/g, '')) || 0,
  }));
}

/**
 * "Deposit 1000 dirhams, it is multiplied by four, it becomes 4000 you can
 * withdraw": a sum goes in, a factor is applied, and a bigger sum comes out
 * with a way to take it out. All three halves are needed. A bookmaker's post
 * that says "deposit" and "promo code" and never names a factor is advertising,
 * not this, and it stays unflagged.
 */
export function detectDepositMultiplier(text: string): boolean {
  if (!DEPOSIT_CUE.test(text)) return false;
  const factor = MULTIPLY_CUE.exec(text);
  if (!factor) return false;
  const amounts = amountsIn(text);
  if (amounts.length < 2) return false;

  const before = amounts.filter((amount) => amount.index < factor.index).pop();
  const after = amounts.filter((amount) => amount.index > factor.index);
  if (after.length === 0) return false;
  // The sum going in is written before the factor or right after it
  // ("multiplied by 4: you deposit 1000"), so both orders are read.
  const base = before ?? after[0];
  const out = after.find((amount) => amount.index > base.index);
  if (!out || out.value <= base.value) return false;

  const between = text.slice(base.index + 1, out.index);
  const tail = text.slice(out.index, out.index + 40);
  return BECOMES_CUE.test(between) || BECOMES_CUE.test(tail) || WITHDRAWABLE_CUE.test(text);
}

/**
 * "Invest 1000 dirhams and you come back with 15000": a sum in, a bigger sum
 * out, with the two halves next to each other in the same sentence. The
 * adjacency is the rule. A price list has figures and a service page can say
 * "profit" somewhere in it; what it does not do is put a deposit and a return in
 * one breath.
 */
export function detectProfitPromise(text: string): boolean {
  // The same promise in another vocabulary: no profit word at all, just a
  // deposit multiplied on the way in.
  if (detectDepositMultiplier(text)) return true;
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
  // The bank template: a payout line, a recipient, a bank and a transaction
  // line, three of the four fields.
  const fields = [RECEIPT_PAYOUT, RECEIPT_NAME, RECEIPT_BANK, RECEIPT_TXN].filter((pattern) =>
    pattern.test(text),
  ).length;
  if (RECEIPT_PAYOUT.test(text) && fields >= 3) return true;

  // The crypto template: a title that says the withdrawal is proven, a crypto
  // rail, and two of the fields the bots print beside it. A real transfer
  // notification carries none of the first two.
  if (CRYPTO_PROOF_TITLE.test(text) && CRYPTO_RAIL.test(text)) {
    const proofFields = CRYPTO_PROOF_FIELDS.filter((pattern) => pattern.test(text)).length;
    if (proofFields >= 2) return true;
  }
  return false;
}

/**
 * A Telegram handle used as the place to write to. The handle alone proves
 * nothing: an @mention is how people talk in a group, and an address has an "@"
 * in the middle of a word. It counts when a handoff verb points straight at it,
 * as in "send me here @name", with nothing but pointing words in between, so
 * "send us the money tomorrow @ahmed" stays a sentence about money.
 */
const HANDOFF_TO_VERB =
  /(?:ابعتلي|ابتعتي|ابعت|صيفطي|صيفط|سيفط|بعتلي|تواصلي|تواصل|كلميني|كلمني|راسلني|كتبلي|سجل|دخل|contact|message|write|send|text|join|dm)/i;
const POINTING_GAP =
  /^[\s،.:!؟()\-–—]*(?:هنا|على|إلى|الى|مع|عندي|عند|علي|في|ف|ل|عبر|here|at|to|via)?[\s،.:!؟()\-–—]*$/i;

function handoffToHandle(text: string): boolean {
  const handle = /(?:^|[\s،.:!؟()\[\]«»"'—–-])(@[A-Za-z][A-Za-z0-9_]{3,31})(?![\w.@])/g;
  for (const match of text.matchAll(handle)) {
    const at = match.index ?? 0;
    const after = text.slice(at + match[0].length, at + match[0].length + 8);
    // "@gmail.com" is an address, not a place to write to.
    if (/^\.[A-Za-z]/.test(after)) continue;
    const before = text.slice(Math.max(0, at - 30), at);
    const verb = [...before.matchAll(new RegExp(HANDOFF_TO_VERB.source, 'gi'))].pop();
    if (!verb) continue;
    const gap = before.slice((verb.index ?? 0) + verb[0].length);
    if (POINTING_GAP.test(gap)) return true;
  }
  return false;
}

/**
 * A message that sells a way to make money and moves the reader into private
 * messages, where nothing can be checked. The earning half is required: a
 * shop asking a customer to write in private is ordinary.
 */
export function detectPrivateHandoff(text: string): boolean {
  if (!EARN_CUE.test(text)) return false;
  const at = text.search(PRIVATE_TO);
  // The verb has to be in the same breath as the channel: "send me" then "in
  // private", or "in private" then "write".
  if (at >= 0) {
    const window = text.slice(Math.max(0, at - 40), at + 60);
    if (HANDOFF_VERB.test(window)) return true;
  }
  // A Telegram handle is the same handoff in the channels that run on it.
  return handoffToHandle(text);
}
