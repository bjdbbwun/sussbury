// ---------------------------------------------------------------------------
// Checking a message, not just a link.
//
// The link checker answers "is this address what it says it is". A pasted
// message needs a different question answered: what is this text asking me to
// do, and is that the shape of a scam? The wording differs by language, so the
// patterns do too, but the verdict logic underneath is shared: one rule set per
// language, one decision function, no language trusted to produce a different
// kind of answer.
//
// The rule this file keeps: nothing is called safe. A message with no known
// pattern gets "nothing known was found", which is what was actually measured.
// ---------------------------------------------------------------------------

import { parse as parseHost } from 'tldts';
import { extractUrl } from './share.js';
import { stripInvisible } from './host-skeleton.js';
import { readIntent } from './message-intent.js';
import { detectProofAsk } from './proof-asks.js';
import { parseMoroccanNumbers, type MoroccanNumberKind } from './moroccan-numbers.js';
import { OFFICIAL_SENDERS, findOfficialSender, senderMismatch } from './official-senders.js';
import { isVerifiedBrandDomain } from './verified-brand-domains.js';
import { numberVariants } from './ocr-digits.js';
import { detectPayoutReceipt, detectPrivateHandoff, detectProfitPromise } from './message-promises.js';

export type MessageLanguage = 'ar' | 'en' | 'fr' | 'es' | 'de' | 'nl';

export type MessageVerdict = 'dangerous' | 'suspicious' | 'clean' | 'empty';

export type MessageSeverity = 'proof' | 'high' | 'medium' | 'low';

export interface MessageSignal {
  code: MessageSignalCode;
  severity: MessageSeverity;
  /** Values a sentence interpolates, e.g. { brand: "CIH" }. */
  params?: Record<string, string | number>;
}

export type MessageSignalCode =
  | 'MSG_CREDENTIAL_ASK'
  | 'MSG_PAYMENT_ASK'
  | 'MSG_IMPOSSIBLE_ASK'
  | 'MSG_ACCOUNT_THREAT'
  | 'MSG_ACCOUNT_SECURITY_ASK'
  | 'MSG_PRIZE'
  | 'MSG_COMPENSATION'
  | 'MSG_INVESTMENT'
  | 'MSG_ADVANCED_FEE'
  | 'MSG_JOB_BAIT'
  | 'MSG_GOODS_UNREACHABLE'
  | 'PROOF_SEED_PHRASE'
  | 'PROOF_CARD_PIN'
  | 'PROOF_GIFT_CARD_PAYMENT'
  | 'PROOF_REMOTE_INSTALL'
  | 'PROOF_CRYPTO_PAYMENT'
  | 'MSG_URGENCY'
  | 'MSG_PARCEL_NOTICE'
  | 'MSG_OTP_ASK'
  | 'MSG_SECRECY'
  | 'MSG_INSTITUTION_CLAIM'
  | 'MSG_SENDER_MISMATCH'
  | 'MSG_IMPERSONATION'
  | 'MSG_SHORTENER'
  | 'MSG_LINK'
  | 'MSG_PROFIT_PROMISE'
  | 'MSG_PAYOUT_RECEIPT'
  | 'MSG_PRIVATE_HANDOFF'
  | 'MSG_NOTHING_FOUND';

export type PhoneFindingCode = 'PHONE_OFFICIAL_CHANNEL' | 'PHONE_NOT_IN_REGISTRY';

export interface PhoneFinding {
  code: PhoneFindingCode;
  /** What the sentence needs: the number as written, and who publishes it. */
  params: Record<string, string>;
  /** The number exactly as it appears in the message. */
  raw: string;
  /** What the numbering plan says it is. Information, never a verdict. */
  kind: MoroccanNumberKind;
}

export interface MessageReport {
  verdict: MessageVerdict;
  riskScore: number | null;
  signals: MessageSignal[];
  /** The first link in the message, if it has one. */
  link: string | null;
  language: MessageLanguage;
  /**
   * The first number in the message, when there is one, and what the registry
   * says about it. Null when the message carries no number to speak of.
   */
  phone: PhoneFinding | null;
}

interface Rule {
  code: MessageSignalCode;
  severity: MessageSeverity;
  patterns: RegExp[];
}

/**
 * The wording each language uses for the same four asks. These are not
 * translations of one sentence list: each entry is how that language actually
 * phrases the demand, including the shorter forms people type in a text.
 */
const LEXICON: Record<MessageLanguage, Rule[]> = {
  en: [

    // A payout nobody applied for, from a fund that does not text people. The
    // real aim is the code that follows, which is why the ask for one is what
    // turns this from a claim into a theft.
    {
      code: 'MSG_COMPENSATION',
      severity: 'medium',
      patterns: [
        /\b(cnss|social security|caisse nationale|compensation|payout|unclaimed (benefit|amount)|refund)\b[^.!?]{0,50}\b(claim|https?:|www\.|call|phone|confirm|bank details)\b/i,
      ],
    },
    // A profit the person did not make, plus a fee to get it out. The regulator
    // warned about these in December 2026: the gains are simulated and the
    // withdrawal is what costs the money.
    {
      code: 'MSG_INVESTMENT',
      severity: 'medium',
      patterns: [
        /\b(returns?|profits?|gains?)\b[^.!?]{0,50}\b(withdraw|release fee|unlock fee|commission)\b/i,
        /\b(investment|trading platform|vip (signals?|club))\b[^.!?]{0,60}\b(https?:|www\.)/i,
      ],
    },
    {
      code: 'MSG_PARCEL_NOTICE',
      severity: 'medium',
      patterns: [
        /\b(package|parcel|delivery|shipment)\b[^.!?]{0,40}\b(could not|couldn't|unable to|failed|pending|on hold|held|suspended|returned)\b/i,
        /\b(reschedule|redeliver|reschedule delivery|track your (package|parcel)|confirm your address)\b/i,
      ],
    },
    {
      code: 'MSG_JOB_BAIT',
      severity: 'medium',
      patterns: [
        /\b(work from home|remote (work|job)|online job|part[- ]time job)\b/i,
        /\b(earn|make|income|salary)\b[^.!?]{0,25}\b(per day|a day|daily|per week|weekly)\b/i,
        /\b(earn|make)\b[^.!?]{0,20}\b\d+\s*(€|eur|euros?|dirhams?|mad|usd|\$)\b/i,
      ],
    },
    {
      code: 'MSG_OTP_ASK',
      severity: 'high',
      patterns: [
        /\b(send|share|give|reply with|confirm|tell us|forward)\b[^.!?]{0,30}\b(code|otp|pin|password)\b/i,
        /\b(code|otp)\b[^.!?]{0,30}\b(sms|text message|you (just )?(received|got))\b/i,
      ],
    },
    {
      code: 'MSG_SECRECY',
      severity: 'low',
      patterns: [
        /\b(do not|don't|never)\s+(share|tell|give|show)\b[^.!?]{0,30}\b(anyone|anybody|a soul|person)\b/i,
        /\b(keep (this|it) (between us|secret)|between you and me)\b/i,
      ],
    },
    {
      code: 'MSG_CREDENTIAL_ASK',
      severity: 'high',
      patterns: [
        /\b(password|passcode|pin code|one[- ]time (code|password)|verification code|otp|login details|account details|card (number|cvv|details))\b/i,
        /\b(confirm|verify|update|re-?enter)\b[^.!?]{0,30}\b(account|identity|details|card)\b/i,
      ],
    },
    {
      code: 'MSG_PAYMENT_ASK',
      severity: 'high',
      patterns: [
        /(?<!\b(the|a|an|your|my|his|her|this|that|its)\s)\b(send|transfer|pay)\b[^.!?]{0,30}\b(money|funds|\$|£|€|usd|eur|mad|dirhams?|bitcoin|btc|usdt|gift cards?)\b/i,
        /\b(processing|clearance|customs|release|delivery) fee\b/i,
      ],
    },
    {
      // A suspicious transaction and an instruction to secure the account. It is
      // not a threat to close anything, and the card says what the message does.
      code: 'MSG_ACCOUNT_SECURITY_ASK',
      severity: 'medium',
      patterns: [
        /\b(secure|verify|confirm|protect|check)\b[^.!?]{0,25}\b(account|identity|transaction)\b/i,
        /\b(suspicious|unusual|unrecognised|unrecognized)\b[^.!?]{0,25}\b(transaction|activity|login|sign[- ]?in)\b/i,
      ],
    },
    {
      code: 'MSG_ACCOUNT_THREAT',
      severity: 'medium',
      patterns: [
        /\b(account|card|subscription)\b[^.!?]{0,25}\b(suspended|blocked|locked|closed|deactivated|restricted)\b/i,
        /\b(suspended|blocked|locked)\b[^.!?]{0,25}\b(account|card)\b/i,
      ],
    },
    {
      code: 'MSG_PRIZE',
      severity: 'medium',
      patterns: [
        /\byou('ve| have)? (won|been selected|been chosen)\b/i,
        /\b(prize|lottery|jackpot|reward|giveaway)\b[^.!?]{0,25}\b(claim|collect|receive|winner)\b/i,
      ],
    },
    {
      code: 'MSG_URGENCY',
      severity: 'low',
      patterns: [
        /\b(urgent|immediately|right now|within \d+ ?(hours?|minutes?)|final (notice|warning)|last chance|expires today)\b/i,
      ],
    },
  ],
  ar: [
    // The Arabic misses: a VIP investment group, a fee for a job abroad.
    {
      code: 'MSG_INVESTMENT',
      severity: 'medium',
      patterns: [
        /(مجموعتنا|مجموعة)[^.!?]{0,15}vip/i,
        /(ضاعف|مضاعفة|أرباح مضمونة|رأس المال)[^.!?]{0,45}(انضم|ابدأ|سجّل|استثمر|هذا الشهر)/i,
        /(مرخّص|مرخص)[^.!?]{0,25}(الجهة الرقابية|هيئة)[^.!?]{0,30}(ابدأ|انضم)/i,
      ],
    },
    {
      code: 'MSG_JOB_BAIT',
      severity: 'medium',
      patterns: [
        // A job with a salary is an advertisement. The bait is the fee, or the
        // promise that needs no qualification at all.
        /(توظيف|عمل|وظيفة)[^.!?]{0,45}(بدون شهادة|بدون خبرة|الأماكن محدودة)/i,
        /(ادفع|أدِّ|سدد)[^.!?]{0,25}(رسوم|مصاريف)[^.!?]{0,20}(الملف|التأشيرة|السفر)/i,
      ],
    },
    // Arabic misses, from the eight public Moroccan messages and the corpus: a
    // prize that asks you to send a word to a short number, an account that will
    // be closed, a withdrawal that is waiting for you.
    {
      code: 'MSG_ACCOUNT_THREAT',
      severity: 'medium',
      patterns: [
        /(تم|سيتم|سوف يتم)[^.!?]{0,25}(إيقاف|إغلاق|تجميد|تعليق|إلغاء)[^.!?]{0,20}(حساب|بطاقة|خدمة)/,
        /(حسابك|بطاقتك|اشتراكك)[^.!?]{0,25}(موقوف|مغلق|مجمد|ملغى|منتهي|سيتم إغلاقه)/,
        /(آخر تنبيه|إنذار أخير|تنبيه أخير)/,
      ],
    },
    {
      code: 'MSG_ACCOUNT_SECURITY_ASK',
      severity: 'medium',
      patterns: [
        /(حدّث|حدث|قم بتحديث|يرجى تأكيد|أكد|تحقق من|تأكيد)[^.!?]{0,30}(معلومات|بيانات|هويتك|حسابك|بطاقتك)/,
        /(سحب مبلغ|مبلغ)[^.!?]{0,30}درهم/,
      ],
    },
    {
      code: 'MSG_PRIZE',
      severity: 'medium',
      patterns: [
        /(جائزة|ربحت|فزت|مسابقة|مبروك)[^.!?]{0,50}(درهم|سيارة|هاتف|اتصل|أرسل|اربح)/,
        /(سعر الرسالة|رقم قصير)/,
      ],
    },
    {
      code: 'MSG_URGENCY',
      severity: 'low',
      patterns: [
        /(خلال \d+ ?ساعة|في أقرب وقت|عاجل|فوراً|فورا)/,
      ],
    },

    // تعويض من الضمان الاجتماعي أو من صندوق: لا صندوق يراسل الناس برابط
    // ويطلب رمز التحقق، وهذا هو الشكل الذي حذرت منه الصحافة المغربية في
    // دجنبر 2026.
    {
      code: 'MSG_COMPENSATION',
      severity: 'medium',
      patterns: [
        /(تعويض|تعويضات|الضمان الاجتماعي|الصندوق الوطني للضمان الاجتماعي|CNSS)[\s\S]{0,160}(https?:|www\.|اتصل|أكد|أكّد|المعلومات البنكية|رمز التحقق)/i,
      ],
    },
    // أرباح لم يجنها الشخص، ثم رسوم لإخراجها. هي المنصات التي حذرت منها
    // الهيئة المغربية لسوق الرساميل: الأرباح محاكاة، والسحب هو ما يكلف.
    {
      code: 'MSG_INVESTMENT',
      severity: 'medium',
      patterns: [
        /(أرباح|عائد|عوائد|استثمار|تداول)[\s\S]{0,120}(سحب|رسوم|عمولة|https?:|www\.)/,
        /(منصة|استثمار|تداول|إشارات)[\s\S]{0,80}(https?:|www\.)/,
      ],
    },
    {
      // A delivery notice. On its own it is what every courier writes, so it is
      // a hint here: what makes it a smish is the fee or the link, and those are
      // counted by the decision below. Without this rule an Arabic parcel smish
      // was read as an ordinary message, because the delivery rules only
      // existed in English and French.
      code: 'MSG_PARCEL_NOTICE',
      severity: 'low',
      patterns: [
        /(كولي|كوليس|بارسل|بارسيل|طرد|شحنة|شحنه|باكية|باكي)[^.!؟]{0,40}(توقف|موقوف|محبوس|معلق|محتجز|فالمستودع|فالمخزن|فمكتب|الجمارك|الديوانة|التخليص|ما وصلش|ما توصلش|غادي يرجع|يرجع للراسل|تعذر التوصيل|ما قدرناش نوصلو)/,
        /(شركة (التوصيل|الشحن|النقل)|مكتب البريد|البريد المغربي|أمانة|ارامكس|ARAMEX|GLS|DHL)[^.!؟]{0,30}(طرد|كولي|شحنة|توصيل|تتبع)/i,
        /(رقم التتبع|تتبع (الطرد|الشحنة|الكولي)|أكد العنوان|تأكيد العنوان|أعد التوصيل|إعادة التوصيل|جدولة التوصيل)/,
      ],
    },
    {
      // A code that arrived by SMS, wanted by the person writing. A bank never
      // asks for one, in fusha or in darija, so this is the ask itself and not
      // a hint towards one.
      code: 'MSG_OTP_ASK',
      severity: 'high',
      patterns: [
        /(صيفط|صيفطي|سيفط|بعث|ابعث|أرسل|ارسل|عطينا|قول لينا|شارك|دير لينا|مد لينا)[^.!؟]{0,30}(الرمز|رمز|الكود|كود)/,
        // The softer ask, in darija: "tell me the code". It only counts when the
        // code is the one that just arrived, so asking a cousin for the wi-fi
        // code stays an ordinary message.
        /(عطيني|عطيوني|قولي|خبرني|وريني)[^.!؟]{0,25}(الرمز|رمز|الكود|كود)[^.!؟]{0,30}(اللي وصلك|وصلك|جاتك|جاك|توصل|ف\s*SMS|SMS)/i,
        /(الرمز|رمز|الكود|كود)[^.!؟]{0,25}(اللي وصلك|وصلك|جاتك|جاك|توصل|ف\s*SMS|SMS)/,
        /(SMS|sms)[^.!؟]{0,25}(الرمز|رمز|الكود|كود)/,
      ],
    },
    {
      // "Do not tell anyone." Alone it is a friend asking for a secret; next to
      // a code or a payment it is the sentence that keeps the victim quiet.
      code: 'MSG_SECRECY',
      severity: 'low',
      patterns: [
        /(ما|لا|مات|مت)\s*(تقول|تخبر|تقوليش|تخبري|تگول|تقولها)[^.!؟]{0,25}(حد|لحد|لشي حد|لأي حد|لأي شخص|لواحد)/,
        /(بينك وبين|سر|سري)[^.!؟]{0,20}(الرمز|الكود|رقم البطاقة)/,
        /(ماتقولش|ما تقولهاش|لا تخبر أحدا|لا تخبر أحداً)/,
        // The same sentence in the spelling it arrives in: "وما تقولش لوالدين".
        /(ما|مات|لا)\s*(تقولش|تخبرش|تقولهاش|تخبرهاش|تقولها)[^.!؟]{0,25}(حد|لوالدين|لوالدي|لأمك|لأبوك|لبابا|لماما|لخوتك|للعائلة|لشي حد|لأي حد)/,
        /(ما|مات)\s*(تقول|تخبر)[^.!؟]{0,15}(لوالدين|لوالدي|لأمك|لأبوك|لبابا|لماما)/,
      ],
    },
    {
      // A job offered over the phone, with a daily figure and a foreign number
      // to write to. The work does not exist; the number is the product.
      code: 'MSG_JOB_BAIT',
      severity: 'medium',
      patterns: [
        /(العمل|الخدمة|الشغل|شغل|عمل|خدمة)[^.!؟]{0,25}(عن بعد|من الدار|من التيليفون|من الهاتف|اونلاين|أونلاين)/,
        /(الربح|الدخل|المكسب|الأجر|ربح|دخل)[^.!؟]{0,30}(بين|من)?\s*\d+/,
        /(ربح|دخل|أرباح)[^.!؟]{0,20}(يومي|فاليوم|في اليوم|بالنهار)/,
      ],
    },
    {
      code: 'MSG_CREDENTIAL_ASK',
      severity: 'high',
      patterns: [
        /(كلمة (ال)?مرور|رمز (ال)?تحقق|رمز (ال)?دخول|بيانات (ال)?بطاقة|رقم (ال)?بطاقة|الرقم السري|معلومات (ال)?حساب)/,
        /(أكد|تأكيد|تحقق|حدّث|حدث|أدخل|ادخل|راجع|أكمل|أكِّد|رجّع|أعد)[^.!؟]{0,30}(حساب|هويتك|بيانات|بطاقت|معلوماتك|رمز|الرقم السري)/,
      ],
    },
    {
      code: 'MSG_PAYMENT_ASK',
      severity: 'high',
      patterns: [
        /(أرسل|ارسل|حوّل|حول|ادفع|دفع|سدّد|سدد|خلّص|خلص|صيفط|بعث|أدّ|ادّ|أدّى|أدى|ادّى)[^.!؟]{0,30}(مبلغ|درهم|دولار|يورو|مال|بطاقة|بيتكوين|عملة|رسوم|عمولة)/,
        // «أدِّ مبلغ …» is the imperative of أَدَّى, and after the marks are
        // stripped it is the bare «أد»: the space keeps it away from «أدخل».
        /(^|\s)(أد|اد)\s+[^.!؟]{0,12}(مبلغ|درهم|دولار|يورو|رسوم|عمولة|دينار)/,
        /(خاصني|خاصتني|بغيت|محتاج)[^.!؟]{0,20}(درهم|فلوس|مال|مبلغ|يورو|دولار|ألف|الف)/,
        /(صيفطهم|صيفطها|صيفط لي|أرسلهم|حولهم)[^.!؟]{0,25}(رقم|حساب|بطاقة)/,
        /(رسوم|مصاريف)[^.!؟]{0,20}(توصيل|تخليص|جمارك|تحويل)/,
        // The counter channels a stranger uses instead of a bank account, in the
        // spelling they arrive in: "صيفط ليا 500 درهم كاش بلوس".
        /(كاش ?بلوس|cash ?plus|ويسترن يونيون|western union|وفاكاش|wafacash)[^.!؟]{0,25}(\d{3,}|درهم|مبلغ)/i,
        /(صيفط|سيفط|بعث|أرسل|ارسل|خلص|خلّص|دفع)[^.!؟]{0,25}(كاش ?بلوس|cash ?plus|ويسترن يونيون|western union|وفاكاش|wafacash)/i,
      ],
    },
    {
      // "Secure your account" is a request, not a threat to close it.
      code: 'MSG_ACCOUNT_SECURITY_ASK',
      severity: 'medium',
      patterns: [
        /(أمّن|امن|أمن|سيكوريزي|تأكد من|تحقق من)[^.!؟]{0,20}(حسابك|حساب|بطاقتك|هويتك)/,
        /(عملية|معاملة|تحويل)[^.!؟]{0,20}(مشبوهة|مشبوه|غير معتادة|غريبة)/,
      ],
    },
    {
      code: 'MSG_ACCOUNT_THREAT',
      severity: 'medium',
      patterns: [
        /(سيتم|تم|سوف)[^.!؟]{0,25}(إغلاق|ايقاف|إيقاف|تجميد|تعليق)[^.!؟]{0,20}(حساب|بطاقة)/,
        /(حسابك|بطاقتك)[^.!؟]{0,25}(مغلق|موقوف|مجمد|محظور)/,
        // The same threat written the way it arrives: "the account will be shut".
        /(الحساب|حسابك|بطاقتك|الكارط)[^.!؟]{0,25}(غادي يتسد|غادي يتقفل|غادي يتوقف|غيتسد|يتقفل)/,
        /(غادي يتسد|غادي يتقفل|غادي يتوقف)[^.!؟]{0,20}(الحساب|حسابك|البطاقة|الكارط)/,
      ],
    },
    {
      code: 'MSG_PRIZE',
      severity: 'medium',
      patterns: [
        /(فزت|ربحت|تم اختيارك|تهانينا)/,
        /(جائزة|جائزتك|هدية|قسيمة)[^.!؟]{0,25}(استلم|احصل|اسحب|اضغط)/,
        // The promo SMS shape: a coupon, a winner or a prize, with a link or an
        // amount next to it. Measured on the evaluation set: 4 scam rows, 0
        // legitimate messages.
        /(قسيمة|قسائم|كوبون|فائز|فائزين|جوائز|جائزة)[^.!؟]{0,40}(https?:|www\.|\d{2,})/,
        /(فائزين|جوائز|هدية|قسيمة)[^.!؟]{0,30}(سيارة|سياره|نقدية|نقدیه|يومية|يومیه)/,
      ],
    },
    {
      code: 'MSG_URGENCY',
      severity: 'low',
      patterns: [
        /(عاجل|فورا|فوراً|خلال \d+ ساعة|آخر فرصة|ينتهي اليوم|تحذير أخير)/,
        /(بزربة|بزربه|دغيا|فالحين|قبل اليوم|دابا دابا|ضروري اليوم)/,
      ],
    },
  ],
  fr: [
    // The sentences the nineteen public Moroccan messages use and the lexicon
    // did not carry: a transaction nobody made, a transfer to contest, a job that
    // asks for a fee, a fine to pay, a courier asking to read the code aloud.
    {
      code: 'MSG_ACCOUNT_SECURITY_ASK',
      severity: 'medium',
      patterns: [
        /(transaction|op[eé]ration|paiement|virement|connexion|tentative)[^.!?]{0,30}(suspecte?|inhabituel|non reconnu|non autoris[eé])/i,
        /(cliquez ici pour (?:le )?contester|contester (?:ce |le )?virement|s[eé]curisez votre compte)/i,
      ],
    },
    {
      code: 'MSG_OTP_ASK',
      severity: 'high',
      patterns: [
        /(lis[- ]le[- ]moi|dis[- ]moi le code|lisez[- ]moi le code)/i,
        /(je (?:t'ai|vous ai) envoy[eé] un code|code)[^.!?]{0,25}(valider|confirmer|pour que je valide)/i,
      ],
    },
    {
      code: 'MSG_JOB_BAIT',
      severity: 'medium',
      patterns: [
        /(recrutement|recrute|nous recrutons|offre d'emploi)[^.!?]{0,45}(sans dipl[oô]me|sans exp[eé]rience|places limit[eé]es)/i,
        /(frais de dossier|versez \d+ ?(?:mad|dh)|payez \d+ ?(?:mad|dh))/i,
        /(concours garanti|place r[eé]serv[eé]e|nous vous r[eé]servons une place)/i,
      ],
    },
    {
      code: 'MSG_PAYMENT_ASK',
      severity: 'medium',
      patterns: [
        /(amende|avis d'ex[eé]cution|infraction)[^.!?]{0,30}(payer|r[eé]gler|paiement)/i,
        /(paie[- ]moi|payez|r[eé]glez)[^.!?]{0,35}(rembourser|remboursement|frais de r[eé]exp[eé]dition)/i,
      ],
    },
    // The French half of the same corpus: 14% caught, and every miss was one of
    // these sentences. "Votre compte sera bloqué" is the whole genre.
    {
      code: 'MSG_ACCOUNT_THREAT',
      severity: 'medium',
      patterns: [
        /compte[^.!?]{0,30}(sera |va [eê]tre )?(bloqu[eé]|suspendu|ferm[eé]|cl[oô]tur[eé]|d[eé]sactiv[eé])/i,
        /carte[^.!?]{0,30}(sera |va [eê]tre )?(d[eé]sactiv[eé]e|bloqu[eé]e|suspendue|annul[eé]e)/i,
        /(derni[eè]re mise [aà] jour|dernier avis|dernier avertissement)/i,
      ],
    },
    {
      code: 'MSG_ACCOUNT_SECURITY_ASK',
      severity: 'medium',
      patterns: [
        /(confirmez|validez|mettez [aà] jour|r[eé]activez|v[eé]rifiez|actualisez)[^.!?]{0,35}(vos )?(informations|identit[eé]|identifiants|coordonn[eé]es|donn[eé]es|compte)/i,
        /espace client/i,
      ],
    },
    {
      code: 'MSG_PARCEL_NOTICE',
      severity: 'medium',
      patterns: [
        /(colis|livraison)[^.!?]{0,45}(retenu|bloqu[eé]|en attente|frais|douane|non livr[eé]|suspendu)/i,
      ],
    },
    {
      code: 'MSG_CREDENTIAL_ASK',
      severity: 'high',
      patterns: [
        /(code|mot de passe|identifiants)[^.!?]{0,25}(carte|compte|bancaire|confidentiel)/i,
      ],
    },
    {
      code: 'MSG_URGENCY',
      severity: 'low',
      patterns: [
        /(sous \d+ ?h|dans les \d+ ?heures|24h|48h|imm[eé]diatement|urgent)/i,
      ],
    },
  // A word boundary in JavaScript is drawn against \w, which is ASCII only, so
  // \b after "bloqué" or "gagné" never matches and the alternative is dead. The
  // French patterns that end on an accented word therefore carry no trailing \b.

    // Une indemnisation que personne n'a demandée, d'un organisme qui n'écrit
    // pas de lien. Le but réel est le code qui suit.
    {
      code: 'MSG_COMPENSATION',
      severity: 'medium',
      patterns: [
        /\b(cnss|caisse nationale|indemnisation|remboursement|allocation)\b[\s\S]{0,140}\b(r[ée]clamer|https?:|www\.|0\d[\s.-]?\d{2}\d|appelez|confirmer|coordonn[ée]es bancaires)\b/i,
      ],
    },
    // Un gain que la personne n'a pas fait, puis des frais pour le retirer.
    {
      code: 'MSG_INVESTMENT',
      severity: 'medium',
      patterns: [
        /\b(commission de d[ée]blocage|frais de (retrait|d[ée]blocage|dossier)|release fee|unlock fee)\b/i,
        /\b(gains?|rendement|profits?|b[ée]n[ée]fices)\b[\s\S]{0,120}(https?:|www\.)/i,
        /\b(plateforme agr[ée][ée]e|agr[ée][ée] par l'ammc)\b/i,
      ],
    },
    {
      code: 'MSG_PARCEL_NOTICE',
      severity: 'medium',
      patterns: [
        /\b(colis|livraison|paquet)\b[^.!?]{0,40}\b(n['’]?a pas pu|impossible|n['’]?est pas|non livré|en attente|bloqué|retenu|suspendu)\b/i,
        /\b(reprogrammer|replanifier|relivraison|nouvelle livraison|suivre votre colis)\b/i,
      ],
    },
    {
      // The same job offer, in French: remote work, a daily figure, a number to
      // write to.
      code: 'MSG_JOB_BAIT',
      severity: 'medium',
      patterns: [
        /\b(travail|emploi|poste|mission)\b[^.!?]{0,30}(à distance|de chez vous|en ligne|depuis votre téléphone)/i,
        /\b(gain|revenu|salaire|rémunération)\b[^.!?]{0,25}\b(par jour|par semaine|quotidien)\b/i,
        /\b(gagnez|gagner)\b[^.!?]{0,20}\b\d+\s*(€|euros?|dirhams?|mad)\b/i,
      ],
    },
    {
      code: 'MSG_OTP_ASK',
      severity: 'high',
      patterns: [
        /\b(envoyez|envoyez-nous|transmettez|communiquez|donnez|répondez avec|renvoyez)\b[^.!?]{0,30}\b(code|sms|mot de passe)\b/i,
        /\b(code|sms)\b[^.!?]{0,25}\b(reçu|reçue|que vous venez de recevoir|par sms)\b/i,
      ],
    },
    {
      code: 'MSG_SECRECY',
      severity: 'low',
      patterns: [
        /\bne (le |la )?(dites|partagez|communiquez|montrez)\b[^.!?]{0,30}\b(à personne|personne)\b/i,
        /\b(gardez|garder)\b[^.!?]{0,20}\b(pour vous|secret)\b/i,
      ],
    },
    {
      code: 'MSG_CREDENTIAL_ASK',
      severity: 'high',
      patterns: [
        /\b(mot de passe|code de (vérification|sécurité)|code confidentiel|identifiants|numéro de carte|cryptogramme|coordonnées bancaires)\b/i,
        /\b(confirmer|vérifier|mettre à jour|saisir)\b[^.!?]{0,30}\b(compte|identité|coordonnées|carte)\b/i,
      ],
    },
    {
      code: 'MSG_PAYMENT_ASK',
      severity: 'high',
      patterns: [
        /(?<!\b(le|la|les|un|une|votre|mon|ce|cette)\s)\b(envoyer|envoyez|transférer|transférez|payer|payez|régler|réglez)\b[^.!?]{0,30}\b(argent|somme|euros?|dollars?|dirhams?|bitcoin|cartes? cadeaux?)\b/i,
        /\b(frais de|paiement de)\b[^.!?]{0,20}\b(douane|livraison|déblocage|dossier)\b/i,
        // A deposit wanted before the goods change hands: the amount is written
        // out, so the sentence is longer than the rule above allows.
        /\b(caution|acompte|dépôt de garantie|arrhes)\b[^.!?]{0,40}\b(dirhams?|euros?|€|virement|espèces|bitcoin)\b/i,
        /\b(envoyez|versez|transférez|payez)[^.!?]{0,40}\b(dirhams?|euros?|montant|somme|\d{3,})\b/i,
      ],
    },
    {
      code: 'MSG_ACCOUNT_THREAT',
      severity: 'medium',
      patterns: [
        // Past tense stays out of the first pattern: "mon compte a été bloqué
        // hier" is an ordinary sentence, not a threat. Only the announced
        // future counts, which is why the accented states live in the second.
        /\b(compte|carte|abonnement)\b[^.!?]{0,25}\b(suspendu|verrouillé|restreint)\b/i,
        /\b(sera|va être)\b[^.!?]{0,20}\b(suspendu|bloqué|clôturé)/i,
      ],
    },
    {
      // The same request in French: secure the account, a suspicious transaction.
      code: 'MSG_ACCOUNT_SECURITY_ASK',
      severity: 'medium',
      patterns: [
        /\b(sécurisez|sécuriser|protégez|vérifiez|confirmez)\b[^.!?]{0,25}\b(compte|identité|transaction|opération)\b/i,
        /\b(transaction|opération|paiement)\b[^.!?]{0,25}\b(suspecte|inhabituelle|non reconnue)\b/i,
      ],
    },
    {
      code: 'MSG_PRIZE',
      severity: 'medium',
      patterns: [
        /\bvous (avez|venez de) (gagné|été sélectionné)/i,
        /\b(lot|cagnotte|récompense|gains?)\b[^.!?]{0,25}\b(récupérer|réclamer|retirer|gagnant)\b/i,
      ],
    },
    {
      code: 'MSG_URGENCY',
      severity: 'low',
      patterns: [/\b(urgent|immédiatement|tout de suite|dans les \d+ ?heures?|dernier (avis|avertissement)|expire aujourd'hui)\b/i],
    },
  ],
  es: [
    // Measured again on the Spanish corpus after the first round of patterns:
    // still the weakest language. What the misses had in common was the passive
    // frame Spanish uses for everything - "ha sido bloqueada", "no ha podido ser
    // entregado", "ha realizado un pago" - plus the institution's own vocabulary:
    // Correos, DGT, Hacienda, the health card, the phone bill.
    {
      code: 'MSG_ACCOUNT_THREAT',
      severity: 'medium',
      patterns: [
        /ha (?:sido|sido\s+)?(bloquead|suspendid|desactivad|cancelad|anulad)[ao]/i,
        /(ha realizado|se ha realizado|hemos detectado)[^.!?]{0,40}(pago|cargo|compra|transferencia|movimiento)/i,
        /(si no (?:ha sido|reconoce|es) usted|si no lo ha realizado)/i,
        /(su (?:l[ií]nea|servicio|tarjeta|cuenta))[^.!?]{0,35}(ser[aá] (?:suspendid|cancelad|bloquead)|quedar[aá] suspendid)/i,
      ],
    },
    {
      code: 'MSG_ACCOUNT_SECURITY_ASK',
      severity: 'medium',
      patterns: [
        /(acceda|acceder|entre|entrar|inicie sesi[oó]n)[^.!?]{0,30}(banca|su cuenta|su perfil|enlace|sitio)/i,
        /(verifique|verificar|confirme|confirmar)[^.!?]{0,30}(su identidad|sus datos|su cuenta|la operaci[oó]n)/i,
        /(actualice|actualizar)[^.!?]{0,30}(sus datos|su informaci[oó]n|su tarjeta sanitaria)/i,
      ],
    },
    {
      code: 'MSG_PARCEL_NOTICE',
      severity: 'medium',
      patterns: [
        /(no ha podido ser entregad|pendiente de (?:pago|entrega)|abone|abonar)[^.!?]{0,40}(tasa|tasas|importe|paquete|env[ií]o)/i,
        /(su (?:paquete|env[ií]o|pedido))[^.!?]{0,45}(aduanas|retenid|bloquead|pendiente|impago)/i,
      ],
    },
    {
      code: 'MSG_PAYMENT_ASK',
      severity: 'medium',
      patterns: [
        /(multa|sanci[oó]n|expediente)[^.!?]{0,40}(pague|abone|pag[oa]r|importe)/i,
        /(hacienda|agencia tributaria)[^.!?]{0,45}(reembolso|declaraci[oó]n|pago|deuda)/i,
        /(factura|recibo)[^.!?]{0,35}(pendiente|impagad|vencid)/i,
      ],
    },
    {
      code: 'MSG_CREDENTIAL_ASK',
      severity: 'high',
      patterns: [
        /(c[oó]digo|clave|pin)[^.!?]{0,25}(que (?:ha|has) recibido|de (?:su|tu) (?:banco|tarjeta)|sms)/i,
        /(n[uú]mero de (?:su |tu )?tarjeta|datos de (?:su |tu )?tarjeta)[^.!?]{0,30}(confirme|verifique|introduzca)/i,
      ],
    },
    // Measured on the Spanish half of a public smishing corpus, where the engine
    // caught 12% and 4% of the bank texts. The wording is the same in Spanish as
    // in the other languages: an account that will stop working, a card that
    // will be cancelled, a parcel held for a small fee, an institution asking
    // for an update. The brand is not what makes it a scam.
    {
      code: 'MSG_ACCOUNT_THREAT',
      severity: 'medium',
      patterns: [
        /(cuenta|tarjeta)[^.!?]{0,30}(bloquead[ao]|suspendid[ao]|desactivad[ao]|anulad[ao]|cancelad[ao])/i,
        /(no podr[aá]s?|no podr[aá])[^.!?]{0,25}(utilizar|usar|acceder)[^.!?]{0,20}(cuenta|tarjeta|servicio)/i,
        /(cuenta|tarjeta)[^.!?]{0,25}(ser[aá]|va a ser)[^.!?]{0,15}(bloquead|suspendid|desactivad|cancelad)/i,
        /(último aviso|ultimo aviso|aviso final)/i,
      ],
    },
    {
      code: 'MSG_ACCOUNT_SECURITY_ASK',
      severity: 'medium',
      patterns: [
        /(verific|actualiz|confirm|activ)[a-záéíóúñ]{0,6}\s+(tus |sus |tu |su )?(datos|informaci[oó]n|identidad|cuenta|tarjeta|sistema de seguridad)/i,
        /(sitio seguro|enlace seguro|sistema de seguridad web|banca en l[ií]nea)/i,
      ],
    },
    {
      code: 'MSG_PARCEL_NOTICE',
      severity: 'medium',
      patterns: [
        /(paquete|env[ií]o|pedido|entrega)[^.!?]{0,45}(retenid[ao]|aduanas|impago|tasas|no (?:se )?ha podido|pendiente|bloquead[ao])/i,
        /(correos|seur|mrw|dhl|amazon)[^.!?]{0,45}(paquete|env[ií]o|entrega|aduanas)/i,
      ],
    },
    {
      code: 'MSG_PRIZE',
      severity: 'medium',
      patterns: [
        /(felicidades|enhorabuena|has ganado|ha sido (?:el )?ganador|premiad[ao])/i,
        /(premio|sorteo|loteria|lot[eé]r[ií]a)[^.!?]{0,30}(reclama|recoge|ganad|premio)/i,
      ],
    },
    {
      code: 'MSG_CREDENTIAL_ASK',
      severity: 'high',
      patterns: [
        /(pin|c[oó]digo|contrase[nñ]a|clave)[^.!?]{0,25}(de (?:tu |su )?(?:tarjeta|cuenta)|bancari[ao]|de acceso)/i,
      ],
    },
    {
      code: 'MSG_URGENCY',
      severity: 'low',
      patterns: [
        /(en las pr[oó]ximas \d+ ?horas|dentro de \d+ ?horas|24 horas|48 horas|urgente|inmediatamente)/i,
      ],
    },

    {
      code: 'MSG_COMPENSATION',
      severity: 'medium',
      patterns: [
        /\b(cnss|seguridad social|compensaci[oó]n|reembolso|prestaci[oó]n)\b[^.!?]{0,50}\b(reclamar|https?:|www\.|llamar|confirmar)\b/i,
      ],
    },
    {
      code: 'MSG_INVESTMENT',
      severity: 'medium',
      patterns: [
        /\b(ganancias|rendimiento|beneficios)\b[^.!?]{0,50}\b(retirar|comisi[oó]n|desbloqueo)\b/i,
        /\b(inversi[oó]n|plataforma|trading)\b[^.!?]{0,60}\b(https?:|www\.)/i,
      ],
    },
    {
      code: 'MSG_CREDENTIAL_ASK',
      severity: 'high',
      patterns: [
        /\b(contraseña|clave|pin|código de (verificación|seguridad)|datos (bancarios|de la tarjeta)|número de tarjeta|cvv)\b/i,
        /\b(confirma|confirme|verifica|verifique|actualiza|actualice)\b[^.!?]{0,30}\b(cuenta|identidad|datos|tarjeta)\b/i,
      ],
    },
    {
      code: 'MSG_PAYMENT_ASK',
      severity: 'high',
      patterns: [
        /\b(envía|envíe|transferir|transfiera|paga|pague)\b[^.!?]{0,30}\b(dinero|euros?|dólares?|dírhams?|bitcoin|tarjetas? regalo)\b/i,
        /\b(gastos|tarifa|pago) de\b[^.!?]{0,20}\b(aduana|envío|entrega|liberación)\b/i,
      ],
    },
    {
      code: 'MSG_ACCOUNT_THREAT',
      severity: 'medium',
      patterns: [
        /\b(cuenta|tarjeta|suscripción)\b[^.!?]{0,25}\b(suspendida|bloqueada|cerrada|restringida)\b/i,
        /\bserá\b[^.!?]{0,20}\b(suspendida|bloqueada|cerrada)\b/i,
      ],
    },
    {
      code: 'MSG_PRIZE',
      severity: 'medium',
      patterns: [
        /\b(ha ganado|has ganado|ha sido seleccionado)\b/i,
        /\b(premio|sorteo|lotería|recompensa)\b[^.!?]{0,25}\b(reclamar|recoger|cobrar|ganador)\b/i,
      ],
    },
    {
      code: 'MSG_URGENCY',
      severity: 'low',
      patterns: [/\b(urgente|inmediatamente|ahora mismo|en \d+ ?horas|último aviso|expira hoy)\b/i],
    },
  ],
  de: [

    {
      code: 'MSG_COMPENSATION',
      severity: 'medium',
      patterns: [
        /\b(cnss|sozialversicherung|entsch[äa]digung|erstattung|leistung)\b[^.!?]{0,50}\b(beanspruchen|https?:|www\.|anrufen|best[äa]tigen)\b/i,
      ],
    },
    {
      code: 'MSG_INVESTMENT',
      severity: 'medium',
      patterns: [
        /\b(gewinne|rendite|ertrag)\b[^.!?]{0,50}\b(abheben|auszahlen|geb[üu]hr|freigabe)\b/i,
        /\b(investment|plattform|trading)\b[^.!?]{0,60}\b(https?:|www\.)/i,
      ],
    },
    {
      code: 'MSG_CREDENTIAL_ASK',
      severity: 'high',
      patterns: [
        /\b(passwort|kennwort|pin|bestätigungscode|sicherheitscode|kartennummer|kartenprüfnummer|cvv|zugangsdaten)\b/i,
        /\b(bestätigen|bestätige|überprüfen|überprüfe|aktualisieren|aktualisiere)\b[^.!?]{0,30}\b(konto|identität|daten|karte)\b/i,
      ],
    },
    {
      code: 'MSG_PAYMENT_ASK',
      severity: 'high',
      patterns: [
        /\b(senden|sende|überweisen|überweise|zahlen|zahle)\b[^.!?]{0,30}\b(geld|euro|dollar|dirham|bitcoin|gutschein)\b/i,
        /\b(gebühr|kosten|zahlung)\b[^.!?]{0,20}\b(zoll|lieferung|freigabe|bearbeitung)\b/i,
      ],
    },
    {
      code: 'MSG_ACCOUNT_THREAT',
      severity: 'medium',
      patterns: [
        /\b(konto|karte|abo)\b[^.!?]{0,25}\b(gesperrt|blockiert|eingefroren|geschlossen|eingeschränkt)\b/i,
        /\b(wird|werden)\b[^.!?]{0,20}\b(gesperrt|blockiert|geschlossen)\b/i,
      ],
    },
    {
      code: 'MSG_PRIZE',
      severity: 'medium',
      patterns: [
        /\b(sie haben|du hast)\b[^.!?]{0,15}\b(gewonnen|teilgenommen)\b/i,
        /\b(preis|gewinn|lotterie|belohnung)\b[^.!?]{0,25}\b(abholen|einlösen|erhalten|gewinner)\b/i,
      ],
    },
    {
      code: 'MSG_URGENCY',
      severity: 'low',
      patterns: [/\b(dringend|sofort|umgehend|innerhalb von \d+ ?stunden|letzte (warnung|mahnung)|läuft heute ab)\b/i],
    },
  ],
  nl: [

    {
      code: 'MSG_COMPENSATION',
      severity: 'medium',
      patterns: [
        /\b(cnss|sociale zekerheid|compensatie|terugbetaling|uitkering)\b[^.!?]{0,50}\b(claimen|https?:|www\.|bellen|bevestigen)\b/i,
      ],
    },
    {
      code: 'MSG_INVESTMENT',
      severity: 'medium',
      patterns: [
        /\b(winst|rendement|opbrengst)\b[^.!?]{0,50}\b(opnemen|kosten|commissie|vrijgeven)\b/i,
        /\b(investering|platform|trading)\b[^.!?]{0,60}\b(https?:|www\.)/i,
      ],
    },
    {
      code: 'MSG_CREDENTIAL_ASK',
      severity: 'high',
      patterns: [
        /\b(wachtwoord|pincode|bevestigingscode|verificatiecode|inloggegevens|kaartnummer|cvv|bankgegevens)\b/i,
        /\b(bevestig|bevestigen|verifieer|verifiëren|werk|werken)\b[^.!?]{0,30}\b(account|identiteit|gegevens|kaart)\b/i,
      ],
    },
    {
      code: 'MSG_PAYMENT_ASK',
      severity: 'high',
      patterns: [
        /\b(stuur|storten|overmaken|maak|maakt|betaal|betalen)\b[^.!?]{0,30}\b(geld|euro|dollar|dirham|bitcoin|cadeaubon)\b/i,
        /\bmaak\b[^.!?]{0,15}\bover\b[^.!?]{0,25}\b(euro|euros|dollar|dirham|geld)\b/i,
        /\b(kosten|kosten voor|verwerkingskosten)\b[^.!?]{0,20}\b(douane|levering|vrijgave|verzending)\b/i,
      ],
    },
    {
      code: 'MSG_ACCOUNT_THREAT',
      severity: 'medium',
      patterns: [
        /\b(account|kaart|abonnement)\b[^.!?]{0,25}\b(geblokkeerd|opgeschort|gesloten|beperkt|geblokkeerd)\b/i,
        /\b(wordt|zullen)\b[^.!?]{0,20}\b(geblokkeerd|opgeschort|gesloten)\b/i,
      ],
    },
    {
      code: 'MSG_PRIZE',
      severity: 'medium',
      patterns: [
        /\b(je hebt|u heeft)\b[^.!?]{0,15}\b(gewonnen|prijs)\b/i,
        /\b(prijs|loterij|beloning|winnaar)\b[^.!?]{0,25}\b(claimen|ophalen|ontvangen)\b/i,
      ],
    },
    {
      code: 'MSG_URGENCY',
      severity: 'low',
      patterns: [/\b(dringend|onmiddellijk|meteen|binnen \d+ ?uur|laatste (waarschuwing|kans)|verloopt vandaag)\b/i],
    },
  ],
};

// ---------------------------------------------------------------------------
// Arabic written the way it arrives.
//
// A message is typed on a phone, forwarded, and typed again. The same word
// comes back with a Persian yeh, an Arabic-Indic digit, a tatweel stretched
// between letters, or a byte-order mark glued to the first word. None of that
// changes what the message says, so it is normalised before the patterns read
// it. The text kept for the report is the original.
// ---------------------------------------------------------------------------
export function normalizeArabic(text: string): string {
  return (text ?? '')
    .replace(/[\uFEFF\u200B-\u200F\u202A-\u202E]/g, '')
    .replace(/\u0640/g, '')
    .replace(/[\u0660-\u0669]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/\u06CC/g, '\u064A')
    .replace(/\u06A9/g, '\u0643')
    // The marks people actually type: a shadda on «أكّد» or a kasra on «أدِّ»
    // must not be the reason a rule misses the word. They carry pronunciation,
    // never meaning, so the rules read the bare letters.
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g, '');
}

// ---------------------------------------------------------------------------
// Gulf bank SMS.
//
// The Moroccan lexicon below is written for the messages that arrive in
// Morocco: "سيتم إيقاف حسابك", "أكد بياناتك". The Gulf messages that reach the
// same people are built differently: the card is "محظور" or "وقف", the bank is
// named in the first line, and the whole demand is a phone number to call.
// They get their own rules so that adding them does not loosen the Moroccan
// ones, and so a word that means one thing in Casablanca is not stretched to
// mean another here.
// ---------------------------------------------------------------------------
const GULF_AR: Rule[] = [
  {
    code: 'MSG_ACCOUNT_THREAT',
    severity: 'medium',
    patterns: [
      /(تم|سيتم|سوف)\s*(حظر|ايقاف|إيقاف|اغلاق|إغلاق|تجميد|تعليق|وقف)\s*(بطاقة|بطاقه|حساب|حسابك)/,
      /(بطاقة|بطاقه)\s*(الصراف|صراف)?[^.!؟]{0,15}(وقف|محظور|مغلق|موقوف|متوقف)/,
      /(حسابك|بطاقتك|بطاقه)[^.!؟]{0,20}(محظور|موقوف|مغلق|متوقف|موقف)/,
    ],
  },
  {
    code: 'MSG_IMPERSONATION',
    severity: 'medium',
    patterns: [
      /(الراجحي|الأهلي|الاهلي|مصرف الرياض|سامبا|بنك البلاد|الجزيرة|الإنماء|الانماء|السعودي الفرنسي|بنك)[^.!؟]{0,40}(اتصل|اتصلي|اتصلوا|تواصل|تصل|راسل)/,
      /(تحديث|تجديد)\s*(بطاقة|بطاقه|البطاقة|بيانات|حسابك)/,
    ],
  },
];

// ---------------------------------------------------------------------------
// A code that arrives is not a code that is asked for.
//
// "كلمة مرور لمرة واحدة، رمز: 7682" is the bank sending the person a code. The
// same words become a credential ask the moment the message wants the secret
// back: send it, share it, confirm it, enter it. Only the second one is a
// finding, and the ask has to be there in words.
// ---------------------------------------------------------------------------
// The message states the code itself: "your verification code is 4821". That is
// the bank or the platform sending one, not a person asking for it.
const CODE_DELIVERED =
  /(رمز|كود|code|otp)[^.!؟?]{0,20}(هو|:|\bis\b|\best\b)\s*\d{4,8}|\d{4,8}\s*(هو|is)?\s*(رمز|كود)/i;

const OTP_DELIVERY =
  /(كلمة مرور لمرة واحدة|كلمة المرور المؤقتة|الرقم السري المؤقت|رمز التحقق|رمز الدخول|رمز:|one[- ]time (code|password)|verification code|mot de passe à usage unique|code de vérification)/i;
const OTP_ASK =
  /(أرسل|ارسل|ابعث|شارك|أكد|اكد|تأكيد|أدخل|ادخل|تحقق|قم بتأكيد|send|share|confirm|enter|reply|communiquez|envoyez|confirmez|saisissez|transmettez)/i;

/** Links that hide where they go. They are not proof of anything on their own. */
const SHORTENER_HOSTS = new Set([
  'bit.ly',
  'tinyurl.com',
  't.co',
  'goo.gl',
  'ow.ly',
  'is.gd',
  'cutt.ly',
  'rb.gy',
  'shorturl.at',
  'rebrand.ly',
  'tiny.cc',
  'bit.do',
]);

const WEIGHT: Record<MessageSeverity, number> = { proof: 100, high: 40, medium: 25, low: 10 };

/**
 * "Confirm your details" and "call this number", the two halves a claimed
 * institution uses to move a person off the message and onto a channel it
 * controls. Both are read on the normalised body, so Arabizi and Arabic script
 * answer the same way.
 */
const ASKS_PERSONAL_INFO = /(?:أكد|تأكيد|تحديث|حدّث|حدث|تحقق من|مراجعة)\S{0,3}\s+(?:ال)?(?:معلومات|معلوماتك|بياناتك|بيانات|المعطيات|معطياتك)|confirm(?:ez|er|a)?\s+(?:your\s+|vos\s+)?(?:personal\s+)?(?:information|details|infos|données)|vérifi(?:ez|er)\s+vos\s+(?:informations|données)|actualiza\s+tus\s+datos|bestätige\s+deine\s+daten|bevestig\s+je\s+gegevens/i;

const ASKS_TO_CALL = /(?:عيط|عيّط|اتصل|اتصلي|كلمني|call|appelez|appele|llama|llame|ruf\s+an|bel\s+op)[^.!?\n]{0,60}(?:\d{6,}|رقم|number|numéro|numero|téléphone|telephone)/i;

export function normalizeMessageLanguage(input: string | null | undefined): MessageLanguage {
  const value = (input ?? '').trim().toLowerCase();
  if (value.startsWith('ar') || value === 'arabic' || value === 'darija') return 'ar';
  if (value.startsWith('fr') || value === 'french') return 'fr';
  if (value.startsWith('es') || value === 'spanish') return 'es';
  if (value.startsWith('de') || value === 'german') return 'de';
  if (value.startsWith('nl') || value === 'dutch') return 'nl';
  return 'en';
}

function hostOf(link: string | null): string | null {
  if (!link) return null;
  try {
    return new URL(link).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return null;
  }
}

// The words that make a number the subject of the message: the message is
// pretending to be an institution, so the number it gives is worth a sentence.
const INSTITUTION_CLAIM =
  /(بنك|بنكي|حساب|حسابك|رصيد|بطاقة|بطاقتك|كارط|تسديد|سدد|خلص|خلّص|دفع|أداء|تحويل|شركة|مؤسسة|اتصالات|تأمين|ضمان|جمارك|ضرائب|بريد|كوليس|طرد|شحنة|توصيل|compte|banque|carte|paiement|impôt|douane|assurance|livraison|colis|bank|account|payment)/i;

// Saying you paid a bill is not claiming to be the company you paid. This is the
// narrower test: the message says it IS the institution, in the first person, or
// it opens as a service desk.
const CLAIMS_TO_BE =
  /(أنا|نحن|هذه|هذا)[^.!؟]{0,25}(من|نيابة عن|باسم)[^.!؟]{0,25}(بنك|شركة|مؤسسة|إدارة|مصلحة|مكتب|اتصالات|تأمين|بريد)/;
const SERVICE_DESK =
  /(خدمة (العملاء|الزبناء|المشتركين)|فريق (الدعم|الأمن)|المصلحة (المالية|التجارية)|إدارة (البنك|الحسابات))/;
const CLAIMS_TO_BE_FR =
  /\b(je suis|nous sommes)\b[^.!?]{0,25}\b(du|de la|des|de votre)\b[^.!?]{0,25}\b(service|banque|compte|société|entreprise)\b/i;
const CLAIMS_TO_BE_EN =
  /\b(i am|i'm|we are|this is)\b[^.!?]{0,25}\b(from|with|of|your)\b[^.!?]{0,25}\b(bank|company|service|team|support)\b/i;
const SERVICE_DESK_FR = /\b(service client|service des comptes|équipe (support|fraude))\b/i;
const SERVICE_DESK_EN = /\b(customer service|fraud team|support team|security team)\b/i;

/** True only when the message says it comes from an institution. */
function claimsToBeInstitution(text: string): boolean {
  return (
    CLAIMS_TO_BE.test(text) ||
    SERVICE_DESK.test(text) ||
    CLAIMS_TO_BE_FR.test(text) ||
    CLAIMS_TO_BE_EN.test(text) ||
    SERVICE_DESK_FR.test(text) ||
    SERVICE_DESK_EN.test(text)
  );
}

/** True when the message names an institution, or talks like one. */
function claimsInstitution(text: string): boolean {
  if (INSTITUTION_CLAIM.test(text)) return true;
  const lower = text.toLowerCase();
  return OFFICIAL_SENDERS.some(
    (sender) => lower.includes(sender.institution.toLowerCase()) || text.includes(sender.institutionAr),
  );
}

/**
 * The first number in the message, and what the registry says about it.
 *
 * One number only: the card carries one sentence, and the number the reader
 * meets first is the one the message is putting in front of them. A short code
 * is only worth a sentence when the registry publishes it (4747) or when the
 * message asks the reader to call it; otherwise every price in the text would
 * become a finding.
 *
 * This never touches the verdict or the score. A published channel is not proof
 * of a sender, and a number we do not hold is not proof against one.
 */
function findPhoneFinding(text: string, lang: MessageLanguage): PhoneFinding | null {
  // A number is only worth a sentence when the message is about an institution:
  // it names one, it talks like one, or the number is a short code. A mobile
  // number in an ordinary message is not a finding, and saying "we hold nothing
  // on this number" there would frighten someone about their cousin's phone.
  const institutional = claimsInstitution(text);
  for (const number of parseMoroccanNumbers(text)) {
    const sender = findOfficialSender(number);
    if (!sender && number.kind === 'short' && !number.called) continue;
    if (!sender && number.kind !== 'short' && !institutional) continue;
    if (sender) {
      return {
        code: 'PHONE_OFFICIAL_CHANNEL',
        raw: number.raw,
        kind: number.kind,
        params: {
          number: number.raw,
          institution: lang === 'ar' ? sender.institutionAr : sender.institution,
          purpose: lang === 'ar' ? sender.purposeAr : sender.purpose,
        },
      };
    }
    return { code: 'PHONE_NOT_IN_REGISTRY', raw: number.raw, kind: number.kind, params: { number: number.raw } };
  }
  return null;
}

/**
 * What the message asks for, measured in the language it is written in.
 * The same four asks are looked for in every language: credentials, money, a
 * threat to the account, and a prize. Urgency and a disguised link are counted
 * as supporting evidence, never as the reason on their own.
 */
// A smish writes the address without a scheme: "cih-securite.com/verify". The
// shared extractor wants a scheme, so the message reader supplies one rather
// than reporting that the message has no link at all.
// The rental-and-resale scam: a deposit wanted for something the seller will not
// let you see, because they are away and the keys are with someone else. Each
// half is an ordinary sentence; together they are the reason the goods stay out
// of reach.
const SELLER_AWAY =
  /(خارج (المغرب|البلاد|المدينة)|برا المغرب|ماشي فالمغرب|ما كنش فالمغرب|انا خارج المغرب|je suis (à l['’]?étranger|pas sur place)|j['’]habite à l['’]étranger|i['’]?m (abroad|out of (the )?country|not in town)|i am (abroad|out of (the )?country|not in town))/i;
const GOODS_HELD =
  /((الكيسان|المفاتيح|السلعة|المنتج|الشقة|الدار)[^.!؟]{0,30}(عند (صاحبي|صاحبتي|جاري|واحد|الشركة)|فالمستودع|عندو)|(clés|bien|appartement|marchandise)[^.!?]{0,30}(chez (mon|un|une) (ami|amie|voisin|voisine)|en dépôt|au dépôt)|(keys|goods|item|flat|apartment)[^.!?]{0,30}(with (my|a) (friend|neighbour|neighbor)|in storage|at (my|a) friend))/i;
// A deposit is not only "ضمان" and "عربون". In the messages that reach people it
// is "الحجز" (the booking), and it is written as an instruction: pay first, see
// the goods after. The English and French halves carry the same shapes, plus the
// counter channels a seller who is really away never asks for.
const DEPOSIT_WORD =
  /(ضمان|عربون|تسبيق|شهر ضمان|الحجز|حجز|حجز الموعد|تسبيق الحجز|خلّص قبل|خلص قبل|تخلص قبل|صيفط قبل|سيفط قبل|تصيفط قبل|قبل ما تشوف|قبل ما تعاين|قبل ما تزور|caution|acompte|dépôt de garantie|arrhes|frais de (réservation|dossier)|deposit|down payment|advance payment|booking fee|reservation fee|western union|ويسترن يونيون|كاش ?بلوس|cash ?plus|moneygram)/i;

// A number from outside the country: the contact a fake job offer wants you to
// write to. A country code is written with a plus, and the rest of the number is
// long. The two are tested apart because a reading out of an Arabic picture can
// split them — "88472 +91" is one number the reader put back to front.
const FOREIGN_NUMBER = /(?:^|[^\d])\+\d{1,3}(?!\d)/;
const ENOUGH_DIGITS = /(?:\d[^\d]*){5,}/;

// Which suffixes are addresses is not a list this file keeps. It was one, and it
// drifted: .tk, .ml, .ga, .cf, .gq, .cc, .ws and .ly were all missing, so the
// cheapest domains to register were the ones a bare domain in a text was never
// seen on. The suffix now comes from the public suffix list (tldts, MIT).
const DOMAIN_CANDIDATE =
  /(?<![@\w.-])((?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+([a-z]{2,24}))(?![\w-])(\/[^\s]*)?/gi;

// Suffixes that are also file extensions. "report.zip" and "clip.mov" are files,
// not addresses, and reading them as links would put a scan in front of a word
// that is not a link. Kept out by decision, written down here rather than left
// to whichever list happened to be typed.
const FILE_EXTENSION_SUFFIXES = new Set([
  'zip', 'mov', 'md', 'sh', 'py', 'rs', 'pl', 'csv', 'ts', 'tsv',
  'apk', 'exe', 'dmg', 'iso', 'rar', 'gz', 'tar', 'json', 'txt', 'pdf', 'doc',
  'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'html', 'htm', 'css', 'js', 'png', 'jpg',
  'jpeg', 'gif', 'mp3', 'mp4', 'wav', 'avi', 'mkv', 'heic', 'svg', 'yml', 'yaml',
  'bat', 'cmd', 'msi', 'ico', 'webp', 'tif', 'tiff', 'odt', 'ods', 'epub',
]);

function bareLink(body: string): string | null {
  for (const match of body.matchAll(DOMAIN_CANDIDATE)) {
    const host = match[1].toLowerCase();
    const suffix = match[2].toLowerCase();
    const path = match[3] ?? '';
    if (FILE_EXTENSION_SUFFIXES.has(suffix)) continue;
    const parsed = parseHost(host, { allowPrivateDomains: false, validateHostname: false });
    // Only a suffix the registry actually delegates: "شكرا.نتكلم" and a hundred
    // other words with a dot in them are not addresses.
    if (!parsed.isIcann || !parsed.domain) continue;
    // "3.pm" is a time. A label that is only digits is not a registrant's name.
    if (/^\d+$/.test(parsed.domainWithoutSuffix ?? '')) continue;
    return `https://${host}${path}`;
  }
  return null;
}

export function checkMessage(
  text: string,
  language: string | null | undefined = 'en',
  options: { sender?: string } = {},
): MessageReport {
  const lang = normalizeMessageLanguage(language);
  // What the message says is what a person can see in it. A soft hyphen or a
  // zero-width space changes nothing on the screen and everything in a string
  // comparison: inside a domain it used to hide the address from the extractor,
  // and inside a path it used to make the link miss its own blocklist entry.
  // The text is read without them, on every language, before the link is found.
  const body = stripInvisible((text ?? '').trim());
  const link = extractUrl({ title: '', text: body, url: '' }) ?? bareLink(body);

  if (!body) {
    return { verdict: 'empty', riskScore: null, signals: [], link: null, language: lang, phone: null };
  }

  const phone = findPhoneFinding(body, lang);

  // The rules follow the script the message is written in, not the language the
  // screen is set to: a French bank SMS pasted with the app in Arabic is still a
  // French message, and it was read with Arabic rules and missed.
  const arabicScript = /[\u0600-\u06FF]/.test(body);
  // Arabic is read the way it was written, not the way it was typed.
  const matchBody = arabicScript ? normalizeArabic(body) : body;
  // A delivered code is not an ask, whether or not the message also says not to
  // share it: that sentence is what every real one-time-code SMS says.
  const delivered = CODE_DELIVERED.test(matchBody);
  const otpDelivery = (OTP_DELIVERY.test(matchBody) && !OTP_ASK.test(matchBody)) || delivered;

  const found = new Map<MessageSignalCode, MessageSeverity>();
  // A Latin-script message is read with both the French and the English rules:
  // the two are word-specific enough that the pair costs nothing on the other's
  // messages, and a message is not always written in the language of the screen.
  const rules = arabicScript
    ? [...LEXICON.ar, ...GULF_AR]
    : [...(LEXICON[lang] ?? []), ...LEXICON.en, ...LEXICON.fr];
  for (const rule of rules) {
    // A delivered one-time code is not an ask for one.
    if (rule.code === 'MSG_CREDENTIAL_ASK' && otpDelivery) continue;
    if ((rule.code === 'MSG_OTP_ASK' || rule.code === 'MSG_SECRECY') && delivered) continue;
    if (rule.patterns.some((pattern) => pattern.test(matchBody))) {
      const existing = found.get(rule.code);
      if (!existing || WEIGHT[rule.severity] > WEIGHT[existing]) found.set(rule.code, rule.severity);
    }
  }

  // A prize or an inheritance, plus a payment wanted before it is released, is
  // the advanced-fee shape the IC3 report files 2,020 complaints and $65.9m
  // under. Both halves are already detected; the pair is the finding.
  if (found.has('MSG_PRIZE') && found.has('MSG_PAYMENT_ASK')) found.set('MSG_ADVANCED_FEE', 'high');

  // The proof layer, the same one the page path runs. A seed-phrase ask in a
  // message is the same ask as a seed-phrase ask on a page, and the person who
  // pasted it came to us before acting.
  const proofAsk = detectProofAsk(body);
  if (proofAsk) found.set(proofAsk.code as MessageSignalCode, 'proof');

  // Three Darija shapes the lexicon cannot write as one pattern, because each is
  // a conjunction: a receipt's fields, a sum in and a bigger one out, and a way
  // to make money that ends in "write to me privately". They are measured on the
  // same normalised body, so Arabic-Indic digits read the same as Latin ones.
  if (detectPayoutReceipt(matchBody)) found.set('MSG_PAYOUT_RECEIPT', 'high');
  if (detectProfitPromise(matchBody)) found.set('MSG_PROFIT_PROMISE', 'medium');
  if (detectPrivateHandoff(matchBody)) found.set('MSG_PRIVATE_HANDOFF', 'low');

  // Saying "I am from the bank's accounts desk" is not a scam on its own: people
  // forward bank notices to each other. It is the frame the other signals sit
  // in, so it counts, at the weight of a hint. The frame stops being a hint when
  // the same message asks the reader to confirm personal details: no bank asks
  // for those in a message, and that pair is the impersonation shape people lose
  // money to. A number to call from the claimed institution is the same shape,
  // one step weaker, so it lifts the frame to a finding and no further.
  if (claimsToBeInstitution(body)) {
    const asksPersonalInfo = ASKS_PERSONAL_INFO.test(matchBody);
    const asksToCall = ASKS_TO_CALL.test(matchBody);
    found.set('MSG_INSTITUTION_CLAIM', asksPersonalInfo || asksToCall ? 'medium' : 'low');
    // A link on the institution's own proven domain is the one case where the
    // claim is checkable, so it does not become an impersonation finding.
    const claimedHost = hostOf(link);
    if (asksPersonalInfo && !(claimedHost && isVerifiedBrandDomain(claimedHost))) {
      found.set('MSG_IMPERSONATION', 'high');
    }
  }

  // "I sent you 500 dirhams" is an ordinary sentence between two people. The
  // verb alone is not a demand: without an institution, a link, a deadline or a
  // secrecy line, the money rule drops to a hint.
  const demandContext =
    claimsInstitution(body) ||
    Boolean(link) ||
    found.has('MSG_URGENCY') ||
    found.has('MSG_SECRECY') ||
    found.has('MSG_ACCOUNT_THREAT');
  if (found.get('MSG_PAYMENT_ASK') === 'high' && !demandContext) {
    found.set('MSG_PAYMENT_ASK', 'low');
  }

  if (link) {
    // Nothing but a link, with no words around it: that is what an unsolicited
    // phishing SMS looks like, and there is nothing else to read.
    const words = body.replace(link, '').replace(/https?:\/\/\S+/g, '').trim();
    found.set('MSG_LINK', words.length < 3 ? 'medium' : 'low');
  }
  const host = hostOf(link);
  if (host && SHORTENER_HOSTS.has(host)) found.set('MSG_SHORTENER', 'low');

  // A deposit for goods the seller keeps out of reach: away, or the keys are
  // with a third party, or the item is in a warehouse. The money goes first and
  // the goods never arrive.
  if (
    found.has('MSG_PAYMENT_ASK') &&
    DEPOSIT_WORD.test(matchBody) &&
    (SELLER_AWAY.test(matchBody) || GOODS_HELD.test(matchBody))
  ) {
    found.set('MSG_GOODS_UNREACHABLE', 'high');
  }

  // The registry, read from the other side: the message names an institution,
  // and the number it arrived from is not one that institution publishes. The
  // band decides whether it is a finding or only information, and a message with
  // no sender, no claim, or an alphanumeric sender id produces nothing at all.
  const mismatch = options.sender
    ? senderMismatch({
        sender: options.sender,
        text: matchBody,
        asks:
          found.has('MSG_CREDENTIAL_ASK') ||
          found.has('MSG_PAYMENT_ASK') ||
          found.has('MSG_OTP_ASK') ||
          found.has('MSG_ACCOUNT_SECURITY_ASK'),
      })
    : null;
  // The band's 'info' is a 'low' here: recorded and shown, five points, never
  // enough to move a verdict on its own.
  if (mismatch) found.set('MSG_SENDER_MISMATCH', mismatch.severity === 'info' ? 'low' : mismatch.severity);

  const signals: MessageSignal[] = [...found.entries()].map(([code, severity]) => ({ code, severity }));
  if (mismatch) {
    const entry = signals.find((signal) => signal.code === 'MSG_SENDER_MISMATCH');
    if (entry) entry.params = { institution: mismatch.params.institution, number: mismatch.params.number };
  }
  const score = signals.reduce((total, signal) => total + WEIGHT[signal.severity], 0);
  const has = (code: MessageSignalCode) => signals.some((signal) => signal.code === code);

  if (signals.length === 0) {
    signals.push({ code: 'MSG_NOTHING_FOUND', severity: 'low' });
    return { verdict: 'clean', riskScore: 0, signals, link, language: lang, phone };
  }

  // Credentials or money, plus a threat or a prize, is the classic pairing: the
  // two halves of a scam do not usually appear alone in the same message.
  const twoHalves =
    (has('MSG_CREDENTIAL_ASK') || has('MSG_PAYMENT_ASK')) && (has('MSG_ACCOUNT_THREAT') || has('MSG_PRIZE'));
  // Money wanted through a link, with a clock on it, is the parcel-fee and
  // customs-fee shape. An invoice that expects to be paid does not usually
  // threaten a deadline in the same breath.
  const moneyOnADeadline = has('MSG_PAYMENT_ASK') && has('MSG_URGENCY') && has('MSG_LINK');
  const hasProof = signals.some((signal) => signal.severity === 'proof');
  // Two sentences that never appear in a real one: a code that arrived by SMS,
  // wanted by the sender, and a request for silence about it. Either pairing is
  // the whole scam, whatever the rest of the message says.
  const otpWithSilence = has('MSG_OTP_ASK') && (has('MSG_SECRECY') || has('MSG_INSTITUTION_CLAIM'));
  // A stranger's money request that tells the reader to keep it quiet is the
  // WhatsApp takeover: the account is not the person any more.
  const moneyWithSilence = has('MSG_PAYMENT_ASK') && has('MSG_SECRECY');
  // A parcel notice with a link is a notice to act on a link, which is the shape
  // of every delivery smish.
  const parcelWithLink = has('MSG_PARCEL_NOTICE') && Boolean(link);
  // A parcel notice that wants money is the same shape without the link: the fee
  // is the point of the message, and a courier never asks for it in a text.
  const parcelWithMoney = has('MSG_PARCEL_NOTICE') && has('MSG_PAYMENT_ASK');
  // Money wanted on a link that is not the sender's own proven domain: the fee
  // demand, the deposit before the goods, the customs charge. A brand's proven
  // domain is not that shape, so it does not decide anything on its own.
  const moneyWithLink = has('MSG_PAYMENT_ASK') && Boolean(host) && !isVerifiedBrandDomain(host!);
  // A job offer with a daily figure, plus a number or a link to answer: the
  // work does not exist, the contact is the product.
  // A number read out of an Arabic screenshot can arrive with its digits in the
  // wrong order, so the signal reads the variants rather than the raw line.
  const foreignNumber = numberVariants(body).some(
    (variant) => FOREIGN_NUMBER.test(variant) && ENOUGH_DIGITS.test(variant),
  );
  const jobBaitWithContact = has('MSG_JOB_BAIT') && (Boolean(phone) || Boolean(link) || foreignNumber);
  // A threat to the account with a clock on it is the bank-alert shape: no bank
  // asks you to secure an account in the next hour through a message.
  const accountThreatWithClock =
    (has('MSG_ACCOUNT_THREAT') || has('MSG_ACCOUNT_SECURITY_ASK')) && has('MSG_URGENCY');
  // A payout nobody applied for is only a scam when it asks the person to do
  // something: open a link, call a number, or confirm bank details. A family
  // talking about a real CNSS refund has none of those.
  const compensationBait =
    has('MSG_COMPENSATION') && (Boolean(link) || Boolean(phone) || foreignNumber);
  // A profit plus a fee to release it is the platform shape the regulator warned
  // about. The money leaves through the withdrawal, not through the "gains".
  const investmentBait = has('MSG_INVESTMENT') && (Boolean(link) || has('MSG_PAYMENT_ASK'));
  // A payout receipt is the template itself: a name, a figure, a payment rail
  // and a reference. There is no ordinary message that carries all four.
  const payoutReceipt = has('MSG_PAYOUT_RECEIPT');
  // A promised return, and a funnel into private messages where nothing can be
  // checked afterwards. The promise alone is already a finding; the pair is how
  // it is actually sold.
  const profitPromise = has('MSG_PROFIT_PROMISE');
  const promiseFunnel = profitPromise && has('MSG_PRIVATE_HANDOFF');

  // A hint is not an accusation. A message that only mentions a bank, or only
  // says money was sent, is an ordinary message: it stays safe, with the hints
  // kept as the reason it was read that way. Suspicion starts at a medium
  // finding or two hints together.
  const hasMediumOrWorse = signals.some(
    (signal) => signal.severity === 'medium' || signal.severity === 'high' || signal.severity === 'proof',
  );
  // Two questions, in this order: what is being asked for, and whether the party
  // the message claims to be could ask for it. An impossible pair is a finding on
  // its own, with no urgent word and no keyword needed.
  const intent = readIntent(matchBody, link, lang);
  if (intent.impossible && intent.ask && intent.claimantName) {
    const existing = found.get('MSG_IMPOSSIBLE_ASK');
    if (!existing || WEIGHT.high > WEIGHT[existing]) found.set('MSG_IMPOSSIBLE_ASK', 'high');
    signals.push({ code: 'MSG_IMPOSSIBLE_ASK', severity: 'high', params: { ask: intent.ask, claimant: intent.claimantName } });
  }

  // A link on its own is what every advertisement carries. A link that arrives
  // with a threat about the account, a parcel held for a fee, or a request to
  // confirm who you are is the shape of a phishing text in all six languages,
  // and it must not read as clean just because no single word is strong enough.
  const linkWithAsk =
    has('MSG_LINK') &&
    (has('MSG_ACCOUNT_THREAT') ||
      has('MSG_ACCOUNT_SECURITY_ASK') ||
      has('MSG_PARCEL_NOTICE') ||
      has('MSG_CREDENTIAL_ASK'));

  const verdict: MessageVerdict =
    hasProof ||
    twoHalves ||
    moneyOnADeadline ||
    otpWithSilence ||
    moneyWithSilence ||
    parcelWithLink ||
    parcelWithMoney ||
    moneyWithLink ||
    jobBaitWithContact ||
    // A deposit for goods the seller keeps out of reach is the whole finding.
    has('MSG_GOODS_UNREACHABLE') ||
    compensationBait ||
    investmentBait ||
    payoutReceipt ||
    profitPromise ||
    promiseFunnel ||
    // The two-step finding: the ask is one the claimed party never makes.
    intent.impossible ||
    accountThreatWithClock ||
    // A link next to an ask for a code or a card number is the phishing frame
    // itself, whatever wording surrounds it: every language in the corpus sends
    // it that way, and no ordinary message asks for a card number.
    (has('MSG_LINK') && (has('MSG_OTP_ASK') || has('MSG_CREDENTIAL_ASK'))) ||
    score >= 65
    ? 'dangerous'
    : !hasMediumOrWorse && score < 25 && !linkWithAsk
      ? 'clean'
      : 'suspicious';

  return {
    verdict,
    riskScore: Math.max(0, Math.min(100, score)),
    signals,
    link,
    language: lang,
    phone,
  };
}
