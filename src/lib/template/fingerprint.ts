// The seven slots, and the fingerprint that comes out of them.
//
// This is the axis of the product. A scammer changes the number, the domain, the
// name and the digits; the story stays. So the fingerprint is taken from the
// story and nothing else: who the message claims to be, what it wants, how
// urgent it says it is, whether it carries a link, whether it names an amount,
// whether it sets a deadline, and what it asks the reader to do.
//
// Every slot is canonical: a bank in Arabic, French, English, Spanish, German or
// Dutch lands on the same token, and any number, link, name or emoji is dropped
// before the slot is read. Two messages with the same fingerprint are the same
// campaign, whatever they are carrying this week.
//
// Nothing here reads the network. The library is seeded from what we already
// have (the radar's sightings, the messages people submit) and grows one
// sighting at a time.

export type SlotName = 'claimsToBe' | 'wants' | 'urgency' | 'link' | 'amount' | 'deadline' | 'action';

export const SLOT_NAMES: SlotName[] = ['claimsToBe', 'wants', 'urgency', 'link', 'amount', 'deadline', 'action'];

/** How much each slot says about identity. The seven sum to 1. */
export const SLOT_WEIGHTS: Record<SlotName, number> = {
  claimsToBe: 0.2,
  wants: 0.2,
  action: 0.15,
  link: 0.15,
  urgency: 0.1,
  amount: 0.1,
  deadline: 0.1,
};

export type Slots = Record<SlotName, string>;

/** The canonical shape of a message, before anything is weighed. */
export interface Shape {
  slots: Slots;
  /** The slots that are not 'none': a fingerprint with one slot says little. */
  filled: number;
}

const INSTITUTIONS: Array<[string, RegExp]> = [
  ['bank', /(بنك|بنكي|حساب بنكي|compte bancaire|banque|bank\b|bankkonto|rekening|cuenta bancaria)/i],
  ['post', /(بريد|البريد بنك|طرد|شحنة|جمارك|colis|douane|poste|postal|parcel|customs|paket|zoll|paquete|aduanas)/i],
  ['telecom', /(اتصالات|اتصالات المغرب|رصيد الهاتف|forfait|op[ée]rateur|telecom|mobilfunk|telefoon|operador)/i],
  ['tax', /(ضرائب|الضريبة|imp[oô]t|fisc|hacienda|steuer|belasting|tax\b)/i],
  ['insurance', /(تأمين|ضمان اجتماعي|assurance|cnss|seguro|versicherung|verzekering)/i],
  ['delivery', /(توصيل|livraison|delivery|lieferung|levering|entrega)/i],
  ['government', /(وزارة|مصلحة|إدارة|minist[èe]re|government|gobierno|ministerium|overheid)/i],
  ['lottery', /(جائزة|يانصيب|لوتري|lottery|tirage|loter[ií]a|gewinn|prijs)/i],
  ['job', /(عمل|وظيفة|شغل|emploi|recrutement|job\b|empleo|arbeit|baan)/i],
  ['investment', /(استثمار|أرباح|ربح مضمون|investissement|crypto|bitcoin|invest|inversi[oó]n)/i],
];

const WANTS: Array<[string, RegExp]> = [
  ['money', /(ادفع|أداء|سدد|تسديد|تحويل|درهم|رسوم|مبلغ|payer|paiement|verser|frais|montant|pay\b|payment|fee\b|transfer|zahlen|bezahlen|gebühr|pagar|pago|tarifa)/i],
  ['credentials', /(كلمة السر|الرمز السري|رمز|mot de passe|code|password|contrase[ñn]a|passwort|wachtwoord)/i],
  ['identity', /(بطاقة|رقم البطاقة|carte|cin|iban|cvv|identit[ée]|documento|karte)/i],
  ['confirmation', /(أكد|تأكيد|تحقق|confirmer|v[ée]rifier|confirm|verify|best[äa]tigen|bevestig|confirmar)/i],
];

const URGENCY = /(عاجل|فورا|فوراً|حالا|آخر فرصة|urgent|imm[ée]diat|aujourd'hui|maintenant|\bnow\b|immediately|sofort|\bjetzt\b|\bnu\b|ahora|urgente)/i;
const DEADLINE = /(خلال \d+|في غضون|قبل \d+|آخر أجل|sous \d+|avant \d+|d'ici|within \d+|before \d+|bis \d+|binnen \d+|antes del|dentro de)/i;
const AMOUNT = /(\d+[\s.,]*\d*\s*(درهم|ريال|دينار|dh\b|mad\b|eur|€|\$|usd|euros?|d[oó]lares?))/i;
const LINK = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(?:top|xyz|info|online|site|link|click|shop|live|club|buzz|icu|cf|tk|ml|ga|gq|com|net|ma|fr|es|de|nl)\b)/i;
const ACTION: Array<[string, RegExp]> = [
  ['click', /(اضغط|انقر|cliquez|cliquer|click\b|klicken|klik|haz clic|pulsa)/i],
  ['call', /(اتصل|appelez|call\b|rufen|bel\b|llama)/i],
  ['reply', /(أجب|رد على|r[ée]pondez|reply|antworten|antwoord|responde)/i],
  ['download', /(حمّل|حمل التطبيق|t[ée]l[ée]chargez|download|herunterladen|descarga)/i],
  ['validate', /(صادق|تحقق من|validez|valider|confirm the|bestätigen)/i],
];

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/[إأآا]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function firstTag(table: Array<[string, RegExp]>, text: string): string | null {
  for (const [tag, pattern] of table) {
    if (pattern.test(text)) return tag;
  }
  return null;
}

/**
 * The seven slots of a message.
 *
 * The link slot records that a link is there, never which one: the domain is the
 * thing the scammer rotates, so it is the thing the fingerprint must not hold.
 */
export function readSlots(text: string): Shape {
  const normalized = normalize(text || '');
  const slots: Slots = {
    claimsToBe: firstTag(INSTITUTIONS, normalized) ?? 'none',
    wants: firstTag(WANTS, normalized) ?? 'none',
    urgency: URGENCY.test(normalized) ? 'urgent' : 'none',
    link: LINK.test(normalized) ? 'link' : 'none',
    amount: AMOUNT.test(normalized) ? 'amount' : 'none',
    deadline: DEADLINE.test(normalized) ? 'deadline' : 'none',
    action: firstTag(ACTION, normalized) ?? 'none',
  };
  const filled = SLOT_NAMES.filter((name) => slots[name] !== 'none').length;
  return { slots, filled };
}

/** The fingerprint: the seven slots in a fixed order, nothing else. */
export function fingerprintOf(shape: Shape): string {
  return SLOT_NAMES.map((name) => shape.slots[name]).join('|');
}

/** How alike two shapes are, 0..1, each slot weighed by what it says. */
export function shapeSimilarity(a: Shape, b: Shape): number {
  let matched = 0;
  let compared = 0;
  for (const name of SLOT_NAMES) {
    // A slot neither message fills says nothing about either of them, so it is
    // left out of both sides: the answer is over the slots that were read.
    if (a.slots[name] === 'none' && b.slots[name] === 'none') continue;
    compared += SLOT_WEIGHTS[name];
    if (a.slots[name] === b.slots[name]) matched += SLOT_WEIGHTS[name];
  }
  if (compared <= 0) return 0;
  return Math.max(0, Math.min(1, matched / compared));
}

/**
 * Two messages are the same campaign when they share the slots that carry the
 * story. One slot in common is never enough: 'bank' alone is every bank message.
 */
export const CAMPAIGN_FLOOR = 0.65;
export const CAMPAIGN_MIN_FILLED = 3;

/**
 * Two different institutions are two campaigns.
 *
 * A job offer and a parcel fee share 'money, link, amount' and nothing else; on
 * the numbers alone they reach 0.6, and grouping them would teach the family the
 * wrong campaign. When both messages name who they claim to be and the names
 * differ, they are not the same campaign, whatever the rest adds up to.
 */
export function sameCampaign(a: Shape, b: Shape, floor = CAMPAIGN_FLOOR): boolean {
  if (Math.min(a.filled, b.filled) < CAMPAIGN_MIN_FILLED) return false;
  if (a.slots.claimsToBe !== 'none' && b.slots.claimsToBe !== 'none' && a.slots.claimsToBe !== b.slots.claimsToBe) {
    return false;
  }
  return shapeSimilarity(a, b) >= floor;
}

/** One known campaign: its fingerprint and the slots that made it. */
export interface TemplateEntry {
  fingerprint: string;
  shape: Shape;
  /** Where it came from: a radar sighting, a submitted message, a member's scan. */
  source: 'radar' | 'submitted' | 'family' | 'seed';
  /** The threat it belongs to, when the source named one. */
  category: string | null;
  firstSeen: string;
}

/** The closest known campaign to a message, or null when nothing matches. */
export interface TemplateMatch {
  entry: TemplateEntry;
  similarity: number;
}

export function matchLibrary(text: string, library: TemplateEntry[], floor = CAMPAIGN_FLOOR): TemplateMatch | null {
  const shape = readSlots(text);
  let best: TemplateMatch | null = null;
  for (const entry of library) {
    const similarity = shapeSimilarity(shape, entry.shape);
    if (!sameCampaign(shape, entry.shape, floor)) continue;
    if (!best || similarity > best.similarity) best = { entry, similarity };
  }
  return best;
}

/**
 * Adding a sighting to the library.
 *
 * A fingerprint already in the library is not added twice: the library is a set
 * of campaigns, and a second sighting of the same one strengthens it by being
 * seen, not by making a duplicate row. The returned entry is the one that was
 * already there.
 */
export function learnTemplate(
  text: string,
  library: TemplateEntry[],
  meta: { source: TemplateEntry['source']; category?: string | null; at: string },
): { library: TemplateEntry[]; entry: TemplateEntry; added: boolean } {
  const shape = readSlots(text);
  const fingerprint = fingerprintOf(shape);
  const existing = library.find((entry) => entry.fingerprint === fingerprint);
  if (existing) return { library, entry: existing, added: false };
  const entry: TemplateEntry = {
    fingerprint,
    shape,
    source: meta.source,
    category: meta.category ?? null,
    firstSeen: meta.at,
  };
  return { library: [...library, entry], entry, added: true };
}
