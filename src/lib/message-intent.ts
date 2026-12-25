// ---------------------------------------------------------------------------
// Two questions, in this order.
//
//   1. What does this message want from me?
//   2. Can the party it claims to be ask for that?
//
// The second question is the one that catches the messages no keyword catches.
// "Votre compte sera bloqué" is a sentence; a bank that asks for the code it just
// sent you is an impossibility, and an impossibility does not need an urgent word
// next to it to be a scam.
//
// The rules are not about brands. They are about what a party can and cannot ask
// for: no bank asks for the code it sent, no ministry takes a payment through a
// short link, no employer charges a fee for a job file, nobody pays a prize out
// by asking you to pay first, and nobody sells goods you will never see.
//
// Nothing here decides a verdict on its own: it returns a finding, with the ask
// and the claimant already worded in the message's own language, so the card can
// say the two steps rather than "suspicious".
// ---------------------------------------------------------------------------

export type Ask = 'code' | 'card' | 'money' | 'link' | 'call' | 'install' | 'none';
export type Claimant = 'bank' | 'government' | 'parcel' | 'telecom' | 'employer' | 'prize' | 'seller' | 'person';

export interface IntentReading {
  asks: Ask[];
  claimant: Claimant;
  /** True when the pair cannot exist: the claimant never asks for that. */
  impossible: boolean;
  /** The ask that makes it impossible, and the claimant, both already worded. */
  ask?: string;
  claimantName?: string;
}

const ASK_WORDS: Record<Ask, Record<string, string>> = {
  code: { ar: 'رمز التحقق', fr: 'le code de vérification', es: 'el código de verificación', en: 'the verification code' },
  card: { ar: 'معلومات البطاقة البنكية', fr: 'les informations de votre carte', es: 'los datos de su tarjeta', en: 'your card details' },
  money: { ar: 'تحويل مبلغ مالي', fr: 'un paiement', es: 'un pago', en: 'a payment' },
  link: { ar: 'فتح رابط', fr: 'l’ouverture d’un lien', es: 'abrir un enlace', en: 'opening a link' },
  call: { ar: 'الاتصال برقم', fr: 'un appel à un numéro', es: 'llamar a un número', en: 'calling a number' },
  install: { ar: 'تثبيت تطبيق', fr: 'l’installation d’une application', es: 'instalar una aplicación', en: 'installing an application' },
  none: { ar: 'لا شيء', fr: 'rien', es: 'nada', en: 'nothing' },
};

const CLAIMANT_WORDS: Record<Claimant, Record<string, string>> = {
  bank: { ar: 'البنك', fr: 'une banque', es: 'un banco', en: 'a bank' },
  government: { ar: 'مؤسسة رسمية', fr: 'une administration', es: 'una administración', en: 'a government body' },
  parcel: { ar: 'شركة توصيل', fr: 'un transporteur', es: 'una empresa de reparto', en: 'a delivery company' },
  telecom: { ar: 'شركة اتصالات', fr: 'un opérateur télécom', es: 'una operadora', en: 'a phone operator' },
  employer: { ar: 'جهة تشغيل', fr: 'un employeur', es: 'un empleador', en: 'an employer' },
  prize: { ar: 'جهة جوائز', fr: 'un organisateur de jeu', es: 'un organizador de premios', en: 'a prize organiser' },
  seller: { ar: 'بائع', fr: 'un vendeur', es: 'un vendedor', en: 'a seller' },
  person: { ar: 'شخص', fr: 'une personne', es: 'una persona', en: 'a person' },
};

const BANK = /(cih|attijari|bmce|bank of africa|bmci|banque populaire|cr[eé]dit du maroc|cr[eé]dit agricole|sgmb|soci[eé]t[eé] g[eé]n[eé]rale|santander|bbva|caixabank|sabadell|bankinter|unicaja|abanca|barclays|hsbc|lloyds|natwest|chase|citibank|bank|account|cuenta|compte|بنك|مصرف|حساب)/i;
const GOVERNMENT = /(imp[oô]t|dgi|douane|tr[eé]sor|amende|contravention|justice|tribunal|cnss|anapec|dgt|hacienda|seguridad social|agencia tributaria|derechos|ضريب|جمارك|عدالة|محكمة|غرامة|مخالفة|أنابيك|صندوق|وزارة)/i;
const PARCEL = /(colis|livraison|livreur|dhl|correos|paquete|env[ií]o|entrega|طرد|توصيل|شحنة|livreur)/i;
const TELECOM = /(inwi|orange|maroc telecom|iam|movistar|vodafone|yoigo|digi|اتصالات المغرب|اتصالات|الهاتف)/i;
const EMPLOYER = /(recrut|emploi|embauche|offre d'emploi|salaire|توظيف|عرض عمل|وظيفة|راتب)/i;
const PRIZE = /(gagn[eé]|loterie|tirage|prize|premio|sorteo|ganador|جائزة|ربحت|فزت|مسابقة|سحب قرعة)/i;
const SELLER = /(vente|vendre|wholesale|grossiste|prix|بالجملة|للبيع|ثمن|vente)/i;

/** What the message asks for, from the words the ask uses in the four languages. */
export function readAsk(body: string, link: string | null): Ask[] {
  const text = body ?? '';
  const asks: Ask[] = [];
  if (/(code|otp|pin|c[oó]digo|رمز|الرمز|code de v[eé]rification|كود)/i.test(text)) asks.push('code');
  if (/(carte bancaire|num[eé]ro de carte|cvv|tarjeta|بطاقة|بطاقتك|رقم البطاقة)/i.test(text)) asks.push('card');
  if (/(payer|payez|paie|versez|virement|r[eé]gler|abone|abonar|pague|transferencia|ادفع|حوّل|حول|سدد|الدفع)/i.test(text)) asks.push('money');
  if (link) asks.push('link');
  if (/(appelez|appeler|call|llame|اتصل|عيّط)/i.test(text)) asks.push('call');
  if (/(installez|t[eé]l[eé]chargez|instale|descargue|حمّل|ثبّت)/i.test(text)) asks.push('install');
  return asks;
}

/** Who the message says it is. The brand is not the point; the kind of party is. */
export function readClaimant(body: string): Claimant {
  const text = body ?? '';
  if (BANK.test(text)) return 'bank';
  if (GOVERNMENT.test(text)) return 'government';
  if (PARCEL.test(text)) return 'parcel';
  if (TELECOM.test(text)) return 'telecom';
  if (PRIZE.test(text)) return 'prize';
  if (EMPLOYER.test(text)) return 'employer';
  if (SELLER.test(text)) return 'seller';
  return 'person';
}

/**
 * The pairs that cannot exist.
 *
 * Each one is a thing the claimed party never does, so the message is not
 * suspicious because of how it is written but because of what it is asking a
 * bank, a ministry, an employer or a courier to ask for.
 */
const IMPOSSIBLE: Array<{ claimant: Claimant; ask: Ask }> = [
  { claimant: 'bank', ask: 'code' },
  { claimant: 'bank', ask: 'card' },
  { claimant: 'government', ask: 'card' },
  { claimant: 'government', ask: 'code' },
  { claimant: 'parcel', ask: 'code' },
  { claimant: 'parcel', ask: 'card' },
  { claimant: 'telecom', ask: 'card' },
  { claimant: 'employer', ask: 'money' },
  { claimant: 'prize', ask: 'money' },
];

export function readIntent(body: string, link: string | null, language = 'ar'): IntentReading {
  const asks = readAsk(body, link);
  const claimant = readClaimant(body);
  const lang = ['ar', 'fr', 'es', 'en'].includes(language) ? language : 'en';

  const hit = IMPOSSIBLE.find((rule) => rule.claimant === claimant && asks.includes(rule.ask));
  // A government payment is only impossible when it goes through a link in the
  // message: a tax office does send a bill, it does not take it through a link.
  const governmentMoney = claimant === 'government' && asks.includes('money') && Boolean(link);

  const ask = hit?.ask ?? (governmentMoney ? 'money' : undefined);
  if (!ask) return { asks, claimant, impossible: false };

  return {
    asks,
    claimant,
    impossible: true,
    ask: ASK_WORDS[ask][lang],
    claimantName: CLAIMANT_WORDS[claimant][lang],
  };
}
