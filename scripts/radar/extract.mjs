// Turning a public page into a radar candidate.
//
// Everything here is a pure function over text, so the parsing, the scam-type
// decision, the dedupe key and the privacy scrub can be tested without the
// internet and without a database (tests/radar.test.ts).
//
// The rule that shapes this file: the collector is a *finder*, not a writer.
// It never publishes, never translates, never invents. It keeps the source's
// own title, one short excerpt of what the source said, a type, and the steps a
// person should take. A human decides what goes on the radar screen.

import { createHash } from 'node:crypto';

// ---------------------------------------------------------------------------
// Text basics
// ---------------------------------------------------------------------------

const ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  laquo: '«',
  raquo: '»',
  hellip: '…',
  mdash: '—',
  ndash: '–',
  rsquo: '’',
  lsquo: '‘',
  ldquo: '“',
  rdquo: '”',
};

export function decodeEntities(text) {
  return String(text).replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (whole, body) => {
    if (body[0] === '#') {
      const code = body[1] === 'x' || body[1] === 'X'
        ? parseInt(body.slice(2), 16)
        : parseInt(body.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
    }
    const named = ENTITIES[body.toLowerCase()];
    return named === undefined ? whole : named;
  });
}

export function stripHtml(html) {
  return decodeEntities(
    String(html)
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, ' ')
      .replace(/<[^>]+>/g, ' '),
  )
    .replace(/[\u200b-\u200f\u202a-\u202e\ufeff]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const ARABIC_MARKS = /[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640]/g;

/**
 * The shape a title keeps when we compare two titles: no diacritics, one form
 * of alef, no punctuation, no spaces. Two outlets rewording the same story
 * still differ; the same story read twice does not.
 */
export function titleKey(title) {
  return String(title)
    .replace(ARABIC_MARKS, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\p{L}\p{N}]+/gu, '')
    .toLowerCase();
}

export function dedupeKey(title, scamType = '') {
  return createHash('sha256').update(`${titleKey(title)}|${scamType}`).digest('hex');
}

export function detectLang(text) {
  const arabic = (String(text).match(/[\u0600-\u06ff]/g) || []).length;
  const letters = (String(text).match(/\p{L}/gu) || []).length || 1;
  if (arabic / letters > 0.25) return 'ar';
  const french = /\b(le|la|les|des|une|pour|avec|dans|sur|est|sont|votre|compte|attention|méfiez|vérifiez)\b/i
    .test(text);
  return french ? 'fr' : 'en';
}

/**
 * Contact details and links out of anything we store.
 *
 * The Telegram channels in the source list republish the phone numbers, IBANs
 * and handles of people they accuse. Sussbury's promise is that it does not
 * carry that: a radar entry says what the technique is, never who the accused
 * is or how to reach them. Scam links go too, for the obvious reason.
 */
export function scrub(text) {
  return String(text)
    .replace(/\bMA\d{2}[\sA-Z0-9]{10,32}\b/gi, '[رقم حساب]')
    .replace(/(?:\+?212|00212)[\d\s().-]{8,}/g, '[رقم]')
    .replace(/\b0[5-7](?:[\s.-]?\d{2}){4}\b/g, '[رقم]')
    .replace(/\b(?:\d[ -]?){12,19}\b/g, '[رقم]')
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[بريد]')
    .replace(/(^|\s)@[A-Za-z0-9_]{4,}/g, '$1[حساب]')
    .replace(/https?:\/\/\S+/gi, '[رابط]')
    .replace(/\s+/g, ' ')
    .trim();
}

function firstSentences(text, count = 2, maxChars = 320) {
  const clean = String(text).replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  const parts = clean.split(/(?<=[.!?؟])\s+/);
  let out = '';
  for (const part of parts) {
    if (out && out.length + part.length > maxChars) break;
    out = out ? `${out} ${part}` : part;
    if (--count === 0) break;
  }
  return out.slice(0, maxChars).trim();
}

// ---------------------------------------------------------------------------
// What the radar knows how to say
// ---------------------------------------------------------------------------

/**
 * Words that mean "this is about a scam".
 *
 * Split in two, because the generic half is not enough on its own: "تحذير" and
 * "met en garde" are how Moroccan outlets write a weather warning and a Court
 * of Accounts report too. A strong word carries an item by itself; a weak one
 * needs a scam-shaped neighbour (a link, a bank account, a WhatsApp message).
 */
export const SCAM_WORDS = [
  // Arabic
  'نصب', 'نصاب', 'احتيال', 'محتال', 'تصيد', 'انتحال', 'ابتزاز', 'رسالة مزيفة',
  'موقع مزيف', 'حساب مزيف', 'قرصنة', 'التسويق الهرمي', 'التسويق الشبكي',
  // French
  'arnaque', 'escroquerie', 'fraude', 'frauduleu', 'hameçonnage', 'phishing',
  'usurpation', "faux site", 'faux profil', 'smishing', 'piratage',
  // English
  'scam', 'fraud', 'phishing', 'spoofing', 'impersonat',
];

/** Too common on their own; counted only beside a scam-shaped neighbour. */
export const WEAK_SCAM_WORDS = [
  'تحذير', 'تحذر', 'مشبوه', 'مشبوهة',
  'mise en garde', 'met en garde', 'mettaient en garde', 'vigilance', 'alerte',
  'warning', 'fake',
];

/** What a weak word has to sit next to before the item counts. */
export const SCAM_CONTEXT_WORDS = [
  'رابط', 'رسالة', 'مكالمة', 'حساب', 'بطاقة', 'بنك', 'واتساب', 'تلغرام',
  'موقع', 'منصة', 'تطبيق', 'استثمار', 'تحويل', 'مال',
  'lien', 'sms', 'message', 'appel', 'compte', 'carte', 'banque', 'whatsapp',
  'telegram', 'site', 'plateforme', 'application', 'investissement', 'argent',
  'link', 'call', 'account', 'card', 'bank', 'money', 'investment',
];

/** What a text needs to read like a technique rather than a court report. */
export const TECHNIQUE_SIGNALS = [
  'كيف', 'طريقة', 'أسلوب', 'يستدرج', 'يستهدف', 'رسالة', 'رابط', 'مكالمة',
  'منصة', 'تطبيق', 'مجموعة', 'عرض', 'حساب',
  'mode opératoire', 'méthode', 'procédé', 'technique', 'appel', 'message',
  'lien', 'plateforme', 'application', 'groupe',
  'how', 'method', 'scheme', 'call', 'text', 'link', 'app', 'group',
];

/** Arrests and hearings: kept only when the same text describes a technique. */
export const COURT_WORDS = [
  'المحكمة', 'القضاء', 'قضائي', 'النيابة العامة', 'قاضي', 'اعتقال', 'سجن', 'استمعت',
  'الفرقة الوطنية', 'أحيل', 'تحقيق قضائي', 'محاكمة', 'ملف قضائي', 'محامون', 'محامي',
  'tribunal', 'procureur', 'juge', 'interpellation', 'garde à vue', 'mis en examen',
  'court', 'prosecutor', 'indicted', 'arrested', 'trial',
];

/** Anything that ties an item to Morocco, for sources that are not Moroccan. */
export const MOROCCO_WORDS = [
  'المغرب', 'مغربي', 'مغربية', 'درهم', 'الدرهم', 'المغاربة', 'الرباط',
  'الدار البيضاء', 'الدارالبيضاء', 'مراكش', 'فاس', 'طنجة', 'أكادير', 'وجدة',
  'تطوان', 'القنيطرة', 'مكناس', 'سلا', 'الجديدة', 'بني ملال', 'الناظور',
  'الحسيمة', 'العيون', 'خريبكة', 'سطات', 'برشيد', 'تازة', 'العرائش',
  'خنيفرة', 'الصويرة', 'ورزازات', 'الرشيدية', 'تارودانت', 'إنزكان',
  'بنك المغرب', 'التجاري وفا', 'البنك الشعبي', 'البريد بنك', 'اتصالات المغرب',
  'إنوي', 'أورنج', 'CIH', 'AMMC', 'DGSSI', 'CNSS', '+212',
  'maroc', 'marocain', 'moroccan', 'morocco', 'casablanca', 'rabat',
  'marrakech', 'fès', 'fes', 'tanger', 'agadir', 'oujda', 'meknès', 'mad',
];

/**
 * The types the radar sorts a technique into, most specific first. The first
 * type with the highest number of hits wins; ties go to the type higher in the
 * list, because "a bank call asking for the code" is a bank scam even when the
 * caller also mentioned an investment.
 */
export const TECHNIQUE_RULES = [
  {
    type: 'bank_impersonation',
    keywords: [
      'بنك', 'بنكي', 'البنك', 'حسابك البنكي', 'بطاقة بنكية', 'بطاقتك', 'رمز التحقق',
      'الرمز السري', 'رمز سري', 'خدمة العملاء', 'سحب', 'تحويل مالي',
      'banque', 'bancaire', 'carte bancaire', 'code confidentiel', 'guichet',
      'bank', 'card', 'account',
    ],
  },
  {
    // A messenger takeover needs both halves: the app, and something about
    // taking the account over. "WhatsApp" on its own is a bank scam's channel,
    // not the technique, and treating it as one mislabels half the queue.
    type: 'whatsapp_takeover',
    keywords: ['واتساب', 'واتس', 'تلغرام', 'تلجرام', 'تيليغرام', 'whatsapp', 'telegram'],
    all_of: [[
      'رمز التحقق', 'كود التحقق', 'الرمز السري', 'اختراق', 'السيطرة على', 'انتحال حساب',
      'verification code', 'takeover', 'hijack', 'piratage', 'pirates', 'usurpation',
    ]],
  },
  {
    type: 'pyramid_scheme',
    keywords: [
      'التسويق الهرمي', 'التسويق الشبكي', 'تسويق هرمي', 'تسويق شبكي', 'الهرمي',
      'pyramidal', 'marketing de réseau', 'pyramid', 'ponzi',
    ],
  },
  {
    type: 'investment_fraud',
    keywords: [
      'استثمار', 'استثماري', 'أرباح', 'تداول', 'التداول', 'عملات رقمية', 'عملة رقمية',
      'بيتكوين', 'كريبتو', 'فوركس', 'منصة استثمار', 'عائد', 'ربح مضمون', 'الربح السريع',
      'investissement', 'investir', 'rendement', 'crypto', 'trading', 'forex',
      'investissement frauduleux', 'invest', 'crypto', 'bitcoin', 'trading',
    ],
  },
  {
    type: 'gov_impersonation',
    keywords: [
      'وزارة', 'إدارة', 'ضريبة', 'غرامة', 'مخالفة', 'الجمارك', 'الشرطة', 'الأمن الوطني',
      'الضمان الاجتماعي', 'الصندوق الوطني', 'إدارة الضرائب', 'CNSS', 'DGSN',
      'impôts', 'amende', 'douane', 'ministère', 'administration', 'police',
      'tax', 'fine', 'customs',
    ],
  },
  {
    type: 'delivery_scam',
    keywords: [
      'توصيل', 'شحنة', 'طرد', 'طلبية', 'بريد سريع', 'شركة التوصيل', 'أمانة',
      'colis', 'livraison', 'chronopost', 'relais', 'delivery', 'parcel',
    ],
  },
  {
    type: 'prize_scam',
    keywords: [
      'جائزة', 'ربحت', 'فزت', 'قرعة', 'هدية', 'يانصيب', 'مسابقة', 'الجائزة الكبرى',
      'loterie', 'tirage', 'cadeau', 'gagné', 'prize', 'lottery', 'winner',
    ],
  },
  {
    type: 'job_scam',
    keywords: [
      'توظيف', 'وظيفة', 'عمل من المنزل', 'راتب', 'عرض عمل', 'تشغيل', 'سيرة ذاتية',
      'recrutement', 'emploi', 'salaire', 'télétravail', 'job offer', 'hiring',
    ],
  },
  {
    type: 'sextortion',
    keywords: [
      'ابتزاز', 'صور خاصة', 'فيديو', 'تشهير', 'chantage', 'sextortion', 'blackmail',
    ],
  },
  {
    type: 'phishing',
    keywords: [
      'رابط', 'تصيد', 'رسالة مزيفة', 'بريد إلكتروني', 'موقع مزيف', 'انتحال',
      'lien', 'hameçonnage', 'phishing', 'faux site', 'email', 'link', 'sms',
    ],
  },
];

/**
 * The steps the card shows. Written once, in Arabic, from what the technique
 * itself calls for; never generated per item, so the advice cannot drift into
 * something wrong. `warning_signs` are the defaults used when the source text
 * has no sentence that reads like a tell.
 */
export const TYPE_ADVICE = {
  bank_impersonation: {
    signs: [
      'متصل يقول إنه من البنك ويطلب رمز التحقق أو الرمز السري',
      'رقم هاتف يظهر مكان رقم البنك الرسمي',
      'طلب عاجل بتحويل المال إلى «حساب آمن»',
    ],
    steps: [
      'لا تعط رمز التحقق أو الرمز السري لأي شخص، حتى لو قال إنه من البنك.',
      'اتصل ببنكك على الرقم المطبوع على البطاقة أو الموقع الرسمي، لا على الرقم الذي جاء في المكالمة.',
      'إذا أعطيت معلوماتك، اطلب من البنك إيقاف البطاقة أو الحساب فورًا.',
      'أبلغ عن المكالمة لدى الشرطة عبر e-blagh.ma أو الرقم 19.',
    ],
  },
  whatsapp_takeover: {
    signs: [
      'رسالة من رقم صديق تطلب رمز التحقق الذي وصلك',
      'طلب «تصويت» أو «كود» من حساب تعرفه',
      'انقطاع حسابك ثم رسالة تطلب رمزًا لإعادته',
    ],
    steps: [
      'لا تشارك رمز التحقق الذي يصلك في واتساب أو رسالة قصيرة مع أي شخص.',
      'فعّل التحقق بخطوتين في واتساب من الإعدادات.',
      'إذا سيطر أحد على حسابك، أخبر أصدقاءك وعائلتك وأعد تفعيل الحساب برمز جديد.',
      'أبلغ e-blagh.ma.',
    ],
  },
  pyramid_scheme: {
    signs: [
      'الربح يأتي من ضمّ أشخاص جدد أكثر من بيع منتج حقيقي',
      'طلب شراء منتج أو عضوية أولًا قبل أن تبدأ',
      'وعود بدخل شهري ثابت مقابل «الانضمام»',
      'أسماء معروفة أو فنانين يظهرون في الإعلانات لكسب الثقة',
    ],
    steps: [
      'لا تنضم ولا تدفع مقابل عضوية أو تكوين.',
      'لا تضم أصدقاءك أو عائلتك إلى شبكة قبل أن تتأكد من قانونيتها.',
      'إذا كنت عضوًا، توقف عن الدفع واحتفظ بالعقود والإثباتات.',
      'أبلغ e-blagh.ma، ويمكنك سؤال AMMC إن كانت الشركة مرخصة.',
    ],
  },
  investment_fraud: {
    signs: [
      'أرباح مضمونة أو مرتفعة بلا مخاطر',
      'مجموعة واتساب أو تلغرام تُقدَّم كمساحة تعليم أو استشارة استثمارية',
      'أرقام أرباح تظهر في التطبيق لكن السحب يتعطل',
      'طلب رسوم إضافية «لفك تجميد» المال',
    ],
    steps: [
      'لا تحوّل أي مبلغ إلى منصة لم تتأكد من ترخيصها.',
      'تحقق من قائمة المتدخلين المرخصين عند الهيئة المغربية لسوق الرساميل (ammc.ma) قبل أي تحويل.',
      'الوعود بعائد مرتفع أو مضمون علامة نصب، وليست فرصة.',
      'أبلغ AMMC وe-blagh.ma.',
    ],
  },
  gov_impersonation: {
    signs: [
      'رسالة تدّعي وجود غرامة أو مخالفة عليك مع رابط للدفع',
      'طلب الدفع عبر واتساب أو تحويل شخصي',
      'مهلة قصيرة جدًا قبل «إحالة الملف»',
    ],
    steps: [
      'لا تدفع عبر رابط جاء في رسالة.',
      'تحقق من الموقع الرسمي للإدارة المعنية مباشرة، أو اتصل على رقمها المنشور.',
      'أبلغ e-blagh.ma.',
    ],
  },
  delivery_scam: {
    signs: [
      'رسالة عن شحنة متوقفة تطلب رسومًا صغيرة عبر رابط',
      'شركة توصيل لا تعرف أنك تنتظر طردًا',
      'رابط تتبع في نطاق لا يشبه نطاق الشركة',
    ],
    steps: [
      'لا تدفع رسومًا عبر رابط في رسالة.',
      'تتبع الشحنة من موقع شركة التوصيل الرسمي أو تطبيقها فقط.',
      'أبلغ e-blagh.ma.',
    ],
  },
  prize_scam: {
    signs: [
      'جائزة لم تشارك في أي سحب عليها',
      'طلب دفع رسوم أو ضرائب قبل تسليم الجائزة',
      'مهلة قصيرة للرد',
    ],
    steps: [
      'لا تدفع أي مبلغ للحصول على جائزة لم تشارك فيها.',
      'لا ترسل صورة بطاقتك أو بطاقة تعريفك للحصول على جائزة.',
      'أبلغ e-blagh.ma.',
    ],
  },
  job_scam: {
    signs: [
      'عرض عمل بأجر مرتفع مقابل عمل بسيط من الهاتف',
      'طلب دفع مقابل التكوين أو الملف',
      'طلب فتح حساب بنكي أو استقبال تحويلات لصالح «الشركة»',
    ],
    steps: [
      'لا تدفع مالًا مقابل وعد بعمل.',
      'تحقق من الشركة في السجل التجاري قبل أي تعامل.',
      'لا تستقبل تحويلات لصالح شخص آخر: قد تكون أموال نصب.',
      'أبلغ e-blagh.ma.',
    ],
  },
  sextortion: {
    signs: [
      'تهديد بنشر صور أو محادثة مقابل مال',
      'محادثة بدأت بطلب صور أو فيديو',
      'طلب الدفع بالعملات الرقمية',
    ],
    steps: [
      'لا تدفع: الدفع يزيد الطلب ولا يوقف التهديد.',
      'احفظ الأدلة وأغلق المحادثة وأبلغ e-blagh.ma.',
      'أخبر شخصًا تثق به، ولا تبق وحدك في هذا الموقف.',
    ],
  },
  phishing: {
    signs: [
      'رابط في رسالة غير متوقعة',
      'نطاق يشبه نطاقًا تعرفه لكنه ليس هو',
      'طلب معلومات شخصية أو بنكية عبر صفحة',
    ],
    steps: [
      'لا تضغط على الرابط، وافتح الموقع بكتابته في المتصفح.',
      'تحقق من النطاق قبل إدخال أي معلومة.',
      'أبلغ e-blagh.ma.',
    ],
  },
};

const DEFAULT_TYPE = 'phishing';

const ARABIC_LETTER = /[\u0600-\u06ff]/;
const patternCache = new Map();

/**
 * A word boundary that Arabic actually has.
 *
 * Arabic glues its prepositions and its article onto the front of a word
 * (و+ال+نصب), so `\b` does not exist here and a plain substring test is wrong:
 * "منصب" (a post, an office) contains "نصب" and every appointment story in the
 * country became a scam candidate. One optional prefix and a letter check
 * either side is enough, and it is the difference between the queue being
 * useful and the queue being noise.
 */
function wordPattern(word) {
  const cached = patternCache.get(word);
  if (cached) return cached;
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  let pattern;
  if (!ARABIC_LETTER.test(word)) {
    pattern = new RegExp(`(?:^|[^\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'iu');
  } else {
    const prefix = word.startsWith('ال')
      ? '(?:و|ف|ب|ل|ك|س)?'
      : '(?:و|ف|ب|ل|ك|س|ال|وال|فال|بال|كال|لل)?';
    pattern = new RegExp(`(?:^|[^\\p{L}\\p{N}])${prefix}${escaped}(?![\\p{L}\\p{N}])`, 'u');
  }
  patternCache.set(word, pattern);
  return pattern;
}

function hitsOf(text, keywords) {
  const clean = String(text).replace(ARABIC_MARKS, '');
  const found = [];
  for (const keyword of keywords) {
    if (patternCache.get(keyword)?.test(clean) || wordPattern(keyword).test(clean)) found.push(keyword);
  }
  return found;
}

export function matchesAny(text, words) {
  return hitsOf(text, words).length > 0;
}

/**
 * The technique an item describes, and the words that decided it. The hits are
 * kept in the run log so a wrong type can be traced back to the word that
 * caused it.
 */
export function classify(text) {
  const clean = String(text).replace(ARABIC_MARKS, '').toLowerCase();
  let best = { type: DEFAULT_TYPE, score: 0, hits: [] };
  for (const rule of TECHNIQUE_RULES) {
    const groups = [rule.keywords || [], ...(rule.all_of || [])];
    const hits = [];
    let total = 0;
    let matched = true;
    for (const group of groups) {
      const found = hitsOf(clean, group);
      if (found.length === 0) {
        matched = false;
        break;
      }
      total += found.length;
      hits.push(...found);
    }
    if (matched && total > best.score) best = { type: rule.type, score: total, hits };
  }
  return best;
}

// ---------------------------------------------------------------------------
// Parsers: one per `type` in sources.mjs
// ---------------------------------------------------------------------------

function parseDate(value) {
  if (!value) return null;
  const trimmed = String(value).trim();
  const parsed = new Date(trimmed);
  if (Number.isFinite(parsed.getTime())) return parsed.toISOString();
  // AMMC and other French sites print 22/12/2026.
  const french = trimmed.match(/(\d{2})\/(\d{2})\/(\d{4})/);
  if (french) {
    const date = new Date(Date.UTC(Number(french[3]), Number(french[2]) - 1, Number(french[1])));
    if (Number.isFinite(date.getTime())) return date.toISOString();
  }
  return null;
}

function absolute(url, base) {
  if (!url) return '';
  if (/^https?:\/\//i.test(url)) return url;
  try {
    return new URL(url, base).toString();
  } catch {
    return url;
  }
}

/**
 * A feed title without the outlet's name on the end. Most Moroccan feeds append
 * " | Site" or " – Site"; a pipe or a dash is only stripped when what follows
 * is short and has no sentence punctuation in it, so a real headline that
 * happens to contain a dash keeps its second half.
 */
function cleanTitle(raw) {
  const text = stripHtml(raw).trim();
  const parts = text.split(/\s+[|–—]\s+/);
  if (parts.length > 1) {
    const tail = parts[parts.length - 1];
    if (tail.length <= 30 && !/[.!?؟]/.test(tail)) return parts.slice(0, -1).join(' | ').trim();
  }
  return text;
}

export function parseRss(xml, source) {
  const items = [];
  const blocks = String(xml).match(/<item\b[\s\S]*?<\/item>/gi) || [];
  for (const block of blocks) {
    const pick = (tag) => {
      const match = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, 'i'));
      return match ? match[1] : '';
    };
    const title = cleanTitle(pick('title').replace(/<!\[CDATA\[|\]\]>/g, ''));
    const link = stripHtml(pick('link')) || stripHtml(pick('guid'));
    const body = stripHtml(pick('description') || pick('content:encoded'));
    if (!title || !link) continue;
    items.push({
      title,
      url: absolute(link, source.url),
      text: body,
      published_at: parseDate(stripHtml(pick('pubDate') || pick('dc:date'))),
      source,
    });
  }
  return items;
}

/**
 * AMMC's press-release listing. The same "latest news" block repeats in the
 * site's mega-menu, so every href appears twice; the caller dedupes by url.
 * Each entry is a <time datetime="..."> followed by the link to the release.
 */
export function parseAmmc(html, source) {
  const text = String(html);
  const items = [];
  const timeRe = /<time[^>]*datetime="([^"]+)"[^>]*>([\s\S]*?)<\/time>/gi;
  let match;
  while ((match = timeRe.exec(text)) !== null) {
    const window = text.slice(match.index, match.index + 900);
    const link = window.match(/<a[^>]+href="(\/fr\/actualites\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
    if (!link) continue;
    const title = cleanTitle(link[2]);
    if (!title || title.length < 12) continue;
    items.push({
      title,
      url: absolute(link[1], source.url),
      text: '',
      published_at: parseDate(match[1]),
      source,
    });
  }
  return items;
}

/** A listing page: every link whose href starts with the source's prefix. */
export function parseHtmlLinks(html, source) {
  const text = String(html);
  const prefix = source.link_prefix || '/';
  const items = [];
  const re = /<a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
  let match;
  while ((match = re.exec(text)) !== null) {
    const href = match[1];
    if (!href.startsWith(prefix)) continue;
    if (href.replace(/\/$/, '') === prefix.replace(/\/$/, '')) continue;
    const title = cleanTitle(match[2]);
    if (title.length < 15) continue;
    items.push({
      title,
      url: absolute(href, source.url),
      text: '',
      published_at: null,
      source,
    });
  }
  return items;
}

/**
 * A standing page (a bank's fraud-awareness page): the page is the item.
 *
 * Paragraphs only. A bank's page is mostly navigation, and the first version of
 * this parser stored the menu ("Ouvrir un compte Accéder à mon espace") as the
 * summary of a scam technique, which is worse than storing nothing.
 */
export function parseHtmlPage(html, source) {
  const text = String(html);
  const paragraphs = [...text.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)]
    .map((match) => stripHtml(match[1]))
    .filter((paragraph) => paragraph.length > 40);
  const headings = [...text.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/gi)]
    .map((match) => stripHtml(match[1]))
    .filter(Boolean);
  const title = cleanTitle(headings[0] || source.name);
  const content = paragraphs.join(' ').slice(0, 4000);
  if (!title || content.length < 80) return [];
  return [{ title, url: source.url, text: content, published_at: null, source }];
}

/** The t.me/s/ preview: what a browser without an account sees. */
export function parseTelegram(html, source) {
  const text = String(html);
  const channel = source.url.split('/s/')[1] || '';
  const items = [];
  const re = /<div class="tgme_widget_message[^"]*"[^>]*data-post="([^"]+)"([\s\S]*?)(?=<div class="tgme_widget_message[^"]*"[^>]*data-post=|<footer|$)/gi;
  let match;
  while ((match = re.exec(text)) !== null) {
    const [, post, block] = match;
    const body = block.match(/<div class="tgme_widget_message_text[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
    const time = block.match(/<time[^>]*datetime="([^"]+)"/i);
    const content = stripHtml(body ? body[1] : '');
    if (content.length < 40) continue;
    items.push({
      title: content.slice(0, 140),
      url: `https://t.me/${post}`,
      text: content,
      published_at: parseDate(time ? time[1] : ''),
      source: { ...source, id: source.id || channel },
    });
  }
  return items;
}

export function parseSource(body, source) {
  switch (source.type) {
    case 'rss':
      return parseRss(body, source);
    case 'ammc_list':
      return parseAmmc(body, source);
    case 'html_links':
      return parseHtmlLinks(body, source);
    case 'html_page':
      return parseHtmlPage(body, source);
    case 'telegram':
      return parseTelegram(body, source);
    default:
      throw new Error(`unknown source type: ${source.type}`);
  }
}

// ---------------------------------------------------------------------------
// Item -> candidate
// ---------------------------------------------------------------------------

const MAX_AGE_DAYS = 45;

/**
 * Whether an item belongs in the radar at all. A Moroccan source only has to be
 * about a scam; anything else has to say Morocco. Undated items from a listing
 * page are allowed through, because the listing itself is recent.
 */
export function relevance(item, now = new Date()) {
  const text = `${item.title} ${item.text}`;
  const extra = item.source.extra_signals || [];
  if (item.title.trim().length < 12) return { ok: false, why: 'title too short' };
  const strong = matchesAny(text, [...SCAM_WORDS, ...extra]);
  if (!strong) {
    const weak = matchesAny(text, WEAK_SCAM_WORDS);
    if (!weak) return { ok: false, why: 'no scam signal' };
    // A weak word only counts when the headline itself carries the context.
    // "تحذير" in a headline about mountain roads, or "met en garde" in one
    // about the stock market, is not a scam story however the body reads.
    if (!matchesAny(item.title, SCAM_CONTEXT_WORDS)) return { ok: false, why: 'weak signal only' };
  }
  // A court report is where a technique often first surfaces, so it is kept
  // when it describes one; a report that is only arrests and hearings is not a
  // radar entry and would bury the ones that are.
  if (matchesAny(text, COURT_WORDS) && hitsOf(text, TECHNIQUE_SIGNALS).length === 0) {
    return { ok: false, why: 'court report, no technique' };
  }
  if (!item.source.moroccan && !matchesAny(text, MOROCCO_WORDS)) {
    return { ok: false, why: 'not about Morocco' };
  }
  if (item.published_at) {
    const age = (now.getTime() - new Date(item.published_at).getTime()) / 86_400_000;
    if (age > MAX_AGE_DAYS) return { ok: false, why: `older than ${MAX_AGE_DAYS} days` };
    if (age < -2) return { ok: false, why: 'dated in the future' };
  }
  return { ok: true };
}

/**
 * A row for radar_candidates. `status` is always 'candidate': the collector has
 * no way to approve anything, and the screen only shows what a person approved.
 */
export function buildCandidate(item) {
  const advice = TYPE_ADVICE[classify(`${item.title} ${item.text}`).type] || TYPE_ADVICE[DEFAULT_TYPE];
  const { type, hits } = classify(`${item.title} ${item.text}`);
  const title = scrub(item.title).slice(0, 200);
  const body = scrub(item.text);
  const summary = firstSentences(body, 2, 320) || title;
  const signs = [];
  for (const sentence of body.split(/(?<=[.!?؟])\s+/)) {
    if (signs.length >= 3) break;
    if (sentence.length < 25 || sentence.length > 220) continue;
    if (!/(احذر|تحقق|لا ت|لا تعطي|لا تضغط|مكالمة|رسالة|رابط|طلب|méfiez|vérifiez|ne |attention|warning|verify|never)/i.test(sentence)) continue;
    signs.push(sentence.trim());
  }
  const lang = detectLang(`${item.title} ${item.text}`);
  // How much the text reads like a described technique rather than a report of
  // an arrest. It is a hint for the reviewer, not a decision: a low-confidence
  // item still goes in the queue, because a court story is often the first
  // public trace of a technique.
  const techniqueHits = hitsOf(`${item.title} ${body}`, TECHNIQUE_SIGNALS).length;
  // A regulator's release is about a technique by definition, so one signal is
  // enough there; a news item needs two before it reads as more than a report.
  const threshold = item.source.kind === 'regulator' ? 1 : 2;
  return {
    dedupe_key: dedupeKey(item.title, type),
    status: 'candidate',
    confidence: techniqueHits >= threshold ? 'high' : 'low',
    lang,
    title,
    summary,
    warning_signs: signs.length ? signs : advice.signs,
    what_to_do: advice.steps,
    scam_type: type,
    source_name: item.source.name,
    source_url: item.url,
    source_kind: item.source.kind,
    source_published_at: item.published_at || null,
    raw_excerpt: body.slice(0, 600) || null,
    extractor: 'rules-v1',
    notes: hits.length ? `matched: ${hits.slice(0, 6).join(', ')}` : null,
  };
}
