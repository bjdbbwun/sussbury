// ---------------------------------------------------------------------------
// Why this verdict, in one sentence, then the rest underneath.
//
// The engine returns a bag of signals: the blocklist hit, the lookalike
// domain, the domain's age, the words the message used, and a few things it
// could not check. Handing that bag to the reader in severity order is not an
// explanation. A person wants the one fact that decided it, said the way a
// person would say it ("this link imitates CIH Bank, and the domain is three
// days old"), and then, if they care, the rest.
//
// So this module does three things and nothing else:
//
//   1. picks the fact that carries the verdict (RANK below), and states it in
//      one sentence, joining a second fact only where the two together are
//      the scam's actual shape (an imitation on a young domain);
//   2. keeps the remaining findings as sentences, in the same order;
//   3. lifts the evidence the reader can check for themselves — the domain,
//      the number, the phrase that matched — out of the signal params.
//
// Nothing here invents a fact. Every sentence comes from reasons.ts, which
// restates what the engine measured. What this file adds is order, one
// combined sentence, and the evidence rows.
// ---------------------------------------------------------------------------

import { stripInvisible } from './host-skeleton';
import { renderReasons, resolveLanguage, sourceLabel, type ScanSignal } from './reasons.js';

export type ExplainLanguage = 'en' | 'ar' | 'fr' | 'es' | 'de' | 'nl';
export type ExplainKind = 'url' | 'message' | 'file' | 'wallet' | 'phone';

export type EvidenceKind = 'domain' | 'brand' | 'age' | 'number' | 'template' | 'list' | 'chain';

export interface EvidenceItem {
  kind: EvidenceKind;
  value: string;
}

export interface VerdictExplanation {
  /** The one sentence the screen leads with. Null when nothing was found. */
  headline: string | null;
  /** The finding the headline states, so the screen can tell whether the list repeats it. */
  headlineCode: string | null;
  /** The other findings, as sentences, strongest first. */
  supporting: string[];
  /** What the check could not establish. Never presented as a reason. */
  notes: string[];
  /** Facts the reader can check: the domain, the number, the phrase. */
  evidence: EvidenceItem[];
  /** How many findings the explanation carries, headline included. */
  findingCount: number;
}

/* ------------------------------------------------------------------------- */
/* Which fact carries the verdict                                             */
/* ------------------------------------------------------------------------- */

/**
 * How much a code explains by itself. Higher wins the headline. The numbers
 * are grouped by what the reader learns from the sentence, not by severity:
 * a request for a seed phrase explains a scam better than a young domain does,
 * and an imitation of a bank explains it better than "the message has a link".
 *
 * Codes that are not here are informational (they say what could not be
 * checked) and are carried as notes, never as the reason.
 */
const RANK: Record<string, number> = {
  // A request no legitimate service makes.
  PROOF_SEED_PHRASE: 100,
  PROOF_CARD_PIN: 100,
  PROOF_GIFT_CARD_PAYMENT: 100,
  PROOF_REMOTE_INSTALL: 100,
  PROOF_CRYPTO_PAYMENT: 100,

  // A file that is not what it says it is.
  FILE_NOT_AN_IMAGE: 95,
  FILE_TYPE_MISMATCH: 95,
  FILE_TRAILING_PAYLOAD: 90,
  FILE_TRAILING_DATA: 85,

  // On a list of known bad addresses.
  LISTED_BLOCKLIST: 88,
  // On a list of lookalike names, or a list that names it as suspicious: a
  // lead either way, so both rank below a finding.
  LISTED_CANDIDATE: 40,
  LISTED_LEAD: 40,
  PAGE_DOMAIN_FOR_SALE: 30,

  // Naming a brand it does not belong to.
  BRAND_IMPERSONATION: 80,
  NEW_AND_IMITATING: 78,
  CONTENT_BRAND_TITLE: 70,

  // Credentials or money going somewhere else.
  CONTENT_FORM_OFFSITE_BRAND: 72,
  CONTENT_OFFSITE_PAYMENT: 72,
  PAGE_PASSWORD_FIELD: 68,
  PAGE_CARD_FIELD: 68,
  CONTENT_FORM_OFFSITE: 62,
  PAGE_CROSS_ORIGIN_FORM: 62,
  MSG_CREDENTIAL_ASK: 66,
  MSG_OTP_ASK: 66,

  // The shapes a scam takes.
  CONTENT_WALLET_DEPOSIT: 64,
  CONTENT_TECH_SUPPORT: 64,
  MSG_SECRECY: 60,
  MSG_ADVANCED_FEE: 60,
  MSG_INVESTMENT: 58,
  MSG_ACCOUNT_SECURITY_ASK: 56,
  MSG_JOB_BAIT: 56,
  MSG_ACCOUNT_THREAT: 54,
  MSG_PRIZE: 52,
  MSG_COMPENSATION: 50,
  MSG_GOODS_UNREACHABLE: 48,
  CONTENT_SCAM_PHRASES: 46,
  CONTENT_URGENCY_DEMAND: 44,

  // The address itself.
  HTTPS_DOWNGRADE: 42,
  HTTPS_DOWNGRADE_OFFSITE: 42,
  DOMAIN_AGE_NEW: 40,
  CERT_AGE_NEW: 40,
  CONTENT_FREE_HOST_CREDENTIALS: 38,
  HOSTING_DISPOSABLE: 34,
  DOMAIN_AGE_YOUNG: 32,
  REDIRECT_TO_FREE_HOST: 30,
  REDIRECT_THROUGH_SHORTENER: 30,
  NO_HTTPS: 28,
  CONTENT_HIDDEN_EMBED: 26,
  CONTENT_FREE_HOST: 24,
  CROSS_DOMAIN_REDIRECT: 22,
  MANY_REDIRECTS: 20,
  MSG_INSTITUTION_CLAIM: 18,
  MSG_IMPERSONATION: 18,
  MSG_PAYMENT_ASK: 16,
  MSG_URGENCY: 16,
  MSG_PARCEL_NOTICE: 14,
  MSG_SHORTENER: 12,
  MSG_LINK: 10,
  PHONE_NOT_IN_REGISTRY: 10,
  PHONE_OFFICIAL_CHANNEL: 8,
  FILE_NOT_READ: 8,
  FILE_HOST_UNKNOWN: 8,
  WALLET_ADDRESS_AMBIGUOUS: 6,
  CONTENT_WALLET_ADDRESS: 6,
  WALLET_ADDRESS_FORMAT: 4,
  WALLET_NO_REPUTATION: 4,
  DNS_NO_RECORD: 4,
  URL_INVALID: 90,
};

/** Two findings that, together, are the scam's actual shape. */
const AGE_CODES = ['DOMAIN_AGE_NEW', 'DOMAIN_AGE_YOUNG', 'CERT_AGE_NEW'];

/* ------------------------------------------------------------------------- */
/* One sentence for the headline, in the reader's language                    */
/* ------------------------------------------------------------------------- */

interface HeadlineTemplates {
  /** "This link imitates {brand} and does not belong to it." */
  brand: { url: string; message: string };
  /** "This link imitates {brand}, and the domain is {age} old." */
  brandAge: { url: string; message: string };
  /** "This link imitates {brand}, and it is on a public list of bad addresses." */
  brandList: { url: string; message: string };
  /** "The name imitates {brand}, and we found no evidence it is used to phish." */
  brandCandidate: { url: string; message: string };
  /** "The name imitates {brand}, and the domain is for sale, and we found no evidence it is used to phish." */
  brandForSale: { url: string; message: string };
}

const HEADLINES: Record<ExplainLanguage, HeadlineTemplates> = {
  en: {
    brand: {
      url: 'This link imitates {brand} and does not belong to it.',
      message: 'The message carries a link that imitates {brand} and does not belong to it.',
    },
    brandAge: {
      url: 'This link imitates {brand}, and the domain is {age} old.',
      message: 'The message carries a link that imitates {brand}, and the domain is {age} old.',
    },
    brandList: {
      url: 'This link imitates {brand}, and the address is on a public list of known bad sites.',
      message: 'The message carries a link that imitates {brand}, and the address is on a public list of known bad sites.',
    },
    brandCandidate: {
      url: 'The name imitates {brand}, and we found no confirmed evidence that it is used to phish.',
      message: 'The name imitates {brand}, and we found no confirmed evidence that it is used to phish.',
    },
    brandForSale: {
      url: 'The name imitates {brand}, the domain is offered for sale, and we found no evidence that it is used to phish.',
      message: 'The name imitates {brand}, the domain is offered for sale, and we found no evidence that it is used to phish.',
    },
  },
  ar: {
    brand: {
      url: 'هذا الرابط ينتحل موقع ⁨{brand}⁩ وليس تابعاً لها.',
      message: 'الرسالة فيها رابط ينتحل موقع ⁨{brand}⁩ وليس تابعاً لها.',
    },
    brandAge: {
      url: 'هذا الرابط ينتحل موقع ⁨{brand}⁩، والنطاق عمره ⁨{age}⁩.',
      message: 'الرسالة فيها رابط ينتحل موقع ⁨{brand}⁩، والنطاق عمره ⁨{age}⁩.',
    },
    brandList: {
      url: 'هذا الرابط ينتحل موقع ⁨{brand}⁩، وهو مدرج في قائمة عامة للنطاقات الضارة.',
      message: 'الرسالة فيها رابط ينتحل موقع ⁨{brand}⁩، وهو مدرج في قائمة عامة للنطاقات الضارة.',
    },
    brandCandidate: {
      url: 'الاسم يقلّد ⁨{brand}⁩، ولم نجد دليلًا مؤكدًا على استعماله في النصب.',
      message: 'الاسم يقلّد ⁨{brand}⁩، ولم نجد دليلًا مؤكدًا على استعماله في النصب.',
    },
    brandForSale: {
      url: 'الاسم يقلّد ⁨{brand}⁩، والنطاق معروض للبيع، ولم نجد دليلًا على استعماله في النصب.',
      message: 'الاسم يقلّد ⁨{brand}⁩، والنطاق معروض للبيع، ولم نجد دليلًا على استعماله في النصب.',
    },
  },
  fr: {
    brand: {
      url: 'Ce lien imite {brand} sans lui appartenir.',
      message: 'Le message contient un lien qui imite {brand} sans lui appartenir.',
    },
    brandAge: {
      url: 'Ce lien imite {brand}, et le domaine a {age}.',
      message: 'Le message contient un lien qui imite {brand}, et le domaine a {age}.',
    },
    brandList: {
      url: 'Ce lien imite {brand}, et l’adresse figure sur une liste publique de sites dangereux connus.',
      message: 'Le message contient un lien qui imite {brand}, et l’adresse figure sur une liste publique de sites dangereux connus.',
    },
    brandCandidate: {
      url: 'Le nom imite {brand}, et nous n’avons trouvé aucune preuve confirmée qu’il serve à hameçonner.',
      message: 'Le nom imite {brand}, et nous n’avons trouvé aucune preuve confirmée qu’il serve à hameçonner.',
    },
    brandForSale: {
      url: 'Le nom imite {brand}, le domaine est mis en vente, et rien ne montre qu’il serve à hameçonner.',
      message: 'Le nom imite {brand}, le domaine est mis en vente, et rien ne montre qu’il serve à hameçonner.',
    },
  },
  es: {
    brand: {
      url: 'Este enlace imita a {brand} sin pertenecerle.',
      message: 'El mensaje trae un enlace que imita a {brand} sin pertenecerle.',
    },
    brandAge: {
      url: 'Este enlace imita a {brand}, y el dominio tiene {age}.',
      message: 'El mensaje trae un enlace que imita a {brand}, y el dominio tiene {age}.',
    },
    brandList: {
      url: 'Este enlace imita a {brand}, y la dirección está en una lista pública de sitios peligrosos conocidos.',
      message: 'El mensaje trae un enlace que imita a {brand}, y la dirección está en una lista pública de sitios peligrosos conocidos.',
    },
    brandCandidate: {
      url: 'El nombre imita a {brand}, y no encontramos prueba confirmada de que se use para estafar.',
      message: 'El nombre imita a {brand}, y no encontramos prueba confirmada de que se use para estafar.',
    },
    brandForSale: {
      url: 'El nombre imita a {brand}, el dominio está en venta, y no encontramos prueba de que se use para estafar.',
      message: 'El nombre imita a {brand}, el dominio está en venta, y no encontramos prueba de que se use para estafar.',
    },
  },
  de: {
    brand: {
      url: 'Dieser Link imitiert {brand} und gehört nicht dazu.',
      message: 'Die Nachricht enthält einen Link, der {brand} imitiert und nicht dazugehört.',
    },
    brandAge: {
      url: 'Dieser Link imitiert {brand}, und die Domain ist {age} alt.',
      message: 'Die Nachricht enthält einen Link, der {brand} imitiert, und die Domain ist {age} alt.',
    },
    brandList: {
      url: 'Dieser Link imitiert {brand}, und die Adresse steht auf einer öffentlichen Liste bekannter schädlicher Seiten.',
      message: 'Die Nachricht enthält einen Link, der {brand} imitiert, und die Adresse steht auf einer öffentlichen Liste bekannter schädlicher Seiten.',
    },
    brandCandidate: {
      url: 'Der Name imitiert {brand}, und wir haben keinen bestätigten Hinweis, dass er für Phishing genutzt wird.',
      message: 'Der Name imitiert {brand}, und wir haben keinen bestätigten Hinweis, dass er für Phishing genutzt wird.',
    },
    brandForSale: {
      url: 'Der Name imitiert {brand}, die Domain steht zum Verkauf, und Hinweise auf eine Phishing-Nutzung haben wir nicht gefunden.',
      message: 'Der Name imitiert {brand}, die Domain steht zum Verkauf, und Hinweise auf eine Phishing-Nutzung haben wir nicht gefunden.',
    },
  },
  nl: {
    brand: {
      url: 'Deze link doet zich voor als {brand} en hoort er niet bij.',
      message: 'Het bericht bevat een link die zich voordoet als {brand} en er niet bij hoort.',
    },
    brandAge: {
      url: 'Deze link doet zich voor als {brand}, en het domein is {age} oud.',
      message: 'Het bericht bevat een link die zich voordoet als {brand}, en het domein is {age} oud.',
    },
    brandList: {
      url: 'Deze link doet zich voor als {brand}, en het adres staat op een openbare lijst van bekende schadelijke sites.',
      message: 'Het bericht bevat een link die zich voordoet als {brand}, en het adres staat op een openbare lijst van bekende schadelijke sites.',
    },
    brandCandidate: {
      url: 'De naam lijkt op {brand}, en we vonden geen bevestigd bewijs dat hij voor phishing wordt gebruikt.',
      message: 'De naam lijkt op {brand}, en we vonden geen bevestigd bewijs dat hij voor phishing wordt gebruikt.',
    },
    brandForSale: {
      url: 'De naam lijkt op {brand}, het domein staat te koop, en bewijs dat het voor phishing wordt gebruikt, hebben we niet gevonden.',
      message: 'De naam lijkt op {brand}, het domein staat te koop, en bewijs dat het voor phishing wordt gebruikt, hebben we niet gevonden.',
    },
  },
};

/* ------------------------------------------------------------------------- */
/* Labels the result screen prints beside the evidence                       */
/* ------------------------------------------------------------------------- */

export interface ExplanationLabels {
  why: string;
  evidence: string;
  more: string;
  less: string;
  notChecked: string;
  domain: string;
  brand: string;
  age: string;
  number: string;
  template: string;
  list: string;
  chain: string;
}

export const EXPLANATION_LABELS: Record<ExplainLanguage, ExplanationLabels> = {
  en: {
    why: 'Why',
    evidence: 'Evidence',
    more: 'The other {count} findings',
    less: 'Hide the other findings',
    notChecked: 'What could not be checked',
    domain: 'Domain',
    brand: 'Brand imitated',
    age: 'Domain age',
    number: 'Number',
    template: 'Matched wording',
    list: 'List',
    chain: 'Chain',
  },
  ar: {
    why: 'لماذا هذا الحكم',
    evidence: 'الدليل',
    more: 'بقية النتائج ({count})',
    less: 'إخفاء بقية النتائج',
    notChecked: 'ما تعذر فحصه',
    domain: 'النطاق',
    brand: 'العلامة المقلَّدة',
    age: 'عمر النطاق',
    number: 'الرقم',
    template: 'القالب المطابق',
    list: 'القائمة',
    chain: 'الشبكة',
  },
  fr: {
    why: 'Pourquoi',
    evidence: 'Preuves',
    more: 'Les {count} autres constats',
    less: 'Masquer les autres constats',
    notChecked: 'Ce qui n’a pas pu être vérifié',
    domain: 'Domaine',
    brand: 'Marque imitée',
    age: 'Âge du domaine',
    number: 'Numéro',
    template: 'Formulation repérée',
    list: 'Liste',
    chain: 'Chaîne',
  },
  es: {
    why: 'Por qué',
    evidence: 'Pruebas',
    more: 'Los otros {count} hallazgos',
    less: 'Ocultar los otros hallazgos',
    notChecked: 'Lo que no se pudo comprobar',
    domain: 'Dominio',
    brand: 'Marca imitada',
    age: 'Edad del dominio',
    number: 'Número',
    template: 'Frase detectada',
    list: 'Lista',
    chain: 'Cadena',
  },
  de: {
    why: 'Warum',
    evidence: 'Belege',
    more: 'Die übrigen {count} Befunde',
    less: 'Übrige Befunde ausblenden',
    notChecked: 'Was nicht geprüft werden konnte',
    domain: 'Domain',
    brand: 'Imitierte Marke',
    age: 'Alter der Domain',
    number: 'Nummer',
    template: 'Erkannte Formulierung',
    list: 'Liste',
    chain: 'Chain',
  },
  nl: {
    why: 'Waarom',
    evidence: 'Bewijs',
    more: 'De overige {count} bevindingen',
    less: 'Overige bevindingen verbergen',
    notChecked: 'Wat niet gecontroleerd kon worden',
    domain: 'Domein',
    brand: 'Nagebootst merk',
    age: 'Leeftijd domein',
    number: 'Nummer',
    template: 'Herkende formulering',
    list: 'Lijst',
    chain: 'Chain',
  },
};

/* ------------------------------------------------------------------------- */
/* Building blocks                                                           */
/* ------------------------------------------------------------------------- */

/** "3 days" / "يومين" — the age of a domain, said the way the language says it. */
export function ageText(days: number, language: string): string {
  const lang = resolveLanguage(language);
  const n = Math.max(0, Math.round(days));
  if (lang === 'ar') {
    if (n <= 0) return 'أقل من يوم';
    if (n === 1) return 'يوم واحد';
    if (n === 2) return 'يومين';
    if (n <= 10) return `${n} أيام`;
    return `${n} يوماً`;
  }
  if (lang === 'fr') return n === 1 ? '1 jour' : `${n} jours`;
  if (lang === 'de') return n === 1 ? '1 Tag' : `${n} Tagen`;
  if (lang === 'es') return n === 1 ? '1 día' : `${n} días`;
  if (lang === 'nl') return n === 1 ? '1 dag' : `${n} dagen`;
  return n === 1 ? '1 day' : `${n} days`;
}

/** The first web address in a pasted text, as a bare host. */
export function hostInText(text: string): string | null {
  // An invisible character inside a name is how a link hides what it is: the
  // card must read the same name the engine judged, not the fragments a raw
  // regex finds around the character.
  const cleaned = stripInvisible(text);
  const match = cleaned.match(/\b((?:https?:\/\/)?(?:[a-z0-9-]+\.)+[a-z]{2,})(?::\d+)?(?:[/?#]|\b)/i);
  if (!match) return null;
  const host = match[1].replace(/^https?:\/\//i, '').replace(/^www\./i, '').toLowerCase();
  // A file name with an extension ("photo.jpg") is not a host: the last label
  // has to be a plausible top-level domain of two letters or more and the name
  // has to have at least one dot before it.
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(host)) return null;
  if (/\.(jpg|jpeg|png|gif|webp|pdf|apk|zip|docx?|xlsx?)$/i.test(host)) return null;
  return host;
}

/** A sentence for one signal, in the reader's language. */
function sentenceFor(signal: ScanSignal, language: string): string {
  return renderReasons([signal], language, 1)[0] ?? '';
}

function severityWeight(signal: ScanSignal): number {
  return signal.severity === 'proof' ? 4 : signal.severity === 'high' ? 3 : signal.severity === 'medium' ? 2 : 1;
}

function rankOf(signal: ScanSignal): number {
  return RANK[signal.code] ?? 0;
}

function fill(template: string, params: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (match, key) => (key in params ? params[key] : match));
}

const LIST_NAMES: Record<string, string> = {
  openphish: 'OpenPhish',
  'phishing-army': 'Phishing Army',
  phishingarmy: 'Phishing Army',
  spam404: 'Spam404',
  urlhaus: 'URLhaus',
};

function listName(value: string, language: string): string {
  const key = value.toLowerCase();
  // The ingest jobs write operator keys (bank_sweep_2026-12-19). The label a
  // person reads comes from the same table the sentence uses, so the row and
  // the sentence never disagree about whose list made the claim.
  const labelled = sourceLabel(value, language);
  if (labelled !== value) return labelled;
  return LIST_NAMES[key] ?? value;
}

/* ------------------------------------------------------------------------- */
/* Evidence                                                                  */
/* ------------------------------------------------------------------------- */

function evidenceFrom(signals: ScanSignal[], host: string | null, language: string): EvidenceItem[] {
  const items: EvidenceItem[] = [];
  const seen = new Set<string>();
  const add = (kind: EvidenceKind, value: string) => {
    const clean = String(value ?? '').trim();
    if (!clean) return;
    const key = `${kind}:${clean.toLowerCase()}`;
    if (seen.has(key)) return;
    seen.add(key);
    items.push({ kind, value: clean });
  };

  if (host) add('domain', host);

  for (const signal of signals) {
    const params = signal.params ?? {};
    switch (signal.code) {
      case 'BRAND_IMPERSONATION':
      case 'CONTENT_BRAND_TITLE':
      case 'FEED_ERROR_BRAND_OWNED':
        if (params.brand) add('brand', String(params.brand));
        break;
      case 'DOMAIN_AGE_NEW':
      case 'DOMAIN_AGE_YOUNG':
      case 'CERT_AGE_NEW':
        if (typeof params.days === 'number' || typeof params.days === 'string') {
          const days = Number(params.days);
          add('age', Number.isFinite(days) ? ageText(days, language) : String(params.days));
        }
        break;
      case 'PHONE_NOT_IN_REGISTRY':
      case 'PHONE_OFFICIAL_CHANNEL':
        if (params.number) add('number', String(params.number));
        break;
      case 'CONTENT_SCAM_PHRASES':
        if (params.phrase) add('template', String(params.phrase));
        break;
      case 'LISTED_BLOCKLIST':
      case 'LISTED_CANDIDATE':
      case 'LISTED_LEAD':
        if (params.source) add('list', listName(String(params.source), language));
        break;
      case 'CONTENT_WALLET_DEPOSIT':
      case 'CONTENT_WALLET_ADDRESS':
      case 'WALLET_ADDRESS_FORMAT':
        if (params.chain) add('chain', String(params.chain));
        break;
      default:
        break;
    }
  }

  return items;
}

/* ------------------------------------------------------------------------- */
/* The explanation                                                           */
/* ------------------------------------------------------------------------- */

export interface ExplainVerdictInput {
  verdict: string;
  signals: ScanSignal[] | undefined;
  /** What the person checked, so the sentence says "this link" or "this message". */
  kind?: ExplainKind;
  /** The text or link that was checked, used for the domain evidence. */
  content?: string;
  /** App language name ("Arabic", "English", …) or a code. */
  language: string;
}

/**
 * The explanation the result screen leads with.
 *
 * Only findings with a rank carry the headline. When the verdict is "safe" the
 * screen keeps its own line and this returns no headline: a cleared check does
 * not need a reason, it needs the sentence that says nothing was found.
 */
export function explainVerdict(input: ExplainVerdictInput): VerdictExplanation {
  const language = input.language;
  const lang = resolveLanguage(language) as ExplainLanguage;
  const kind: ExplainKind = input.kind ?? 'url';
  const all = Array.isArray(input.signals) ? input.signals : [];

  const withText = all
    .map((signal, index) => ({ signal, index, text: sentenceFor(signal, language) }))
    .filter((entry) => entry.text.length > 0);

  const findings = withText
    .filter((entry) => entry.signal.severity !== 'info')
    .sort((a, b) => rankOf(b.signal) - rankOf(a.signal) || severityWeight(b.signal) - severityWeight(a.signal) || a.index - b.index);

  const noteEntries = withText.filter(
    (entry) => entry.signal.severity === 'info' && entry.signal.code !== 'NO_SIGNALS',
  );

  const host = input.content ? hostInText(input.content) : null;

  // The headline: the strongest finding, joined with a second fact only where
  // the two together are the shape of the scam.
  let headline: string | null = null;
  let headlineCode: string | null = null;
  const consumed = new Set<number>();

  const brandEntry = findings.find((entry) => entry.signal.code === 'BRAND_IMPERSONATION' && entry.signal.params?.brand);
  const ageEntry = findings.find((entry) => AGE_CODES.includes(entry.signal.code) && entry.signal.params?.days !== undefined);
  const listedEntry = findings.find((entry) => entry.signal.code === 'LISTED_BLOCKLIST');
  // The page itself naming the brand is what turns a lookalike name into a claim
  // that the page is impersonating it.
  const brandShownOnPage = findings.some((entry) => entry.signal.code === 'CONTENT_BRAND_TITLE');
  const forSaleEntry = withText.find((entry) => entry.signal.code === 'PAGE_DOMAIN_FOR_SALE');

  if (brandEntry) {
    const templates = HEADLINES[lang];
    const brand = String(brandEntry.signal.params?.brand ?? '');
    const where = kind === 'message' ? 'message' : 'url';
    if (ageEntry) {
      headline = fill(templates.brandAge[where], { brand, age: ageText(Number(ageEntry.signal.params?.days ?? 0), language) });
      consumed.add(ageEntry.index);
    } else if (listedEntry) {
      headline = fill(templates.brandList[where], { brand });
      consumed.add(listedEntry.index);
    } else if (forSaleEntry) {
      // A name for sale is a lead, and the sentence says exactly that much: the
      // name looks like the bank, the domain is being sold, and nothing shows it
      // was used to phish.
      headline = fill(templates.brandForSale[where], { brand });
      consumed.add(forSaleEntry.index);
    } else {
      headline = fill(templates.brandCandidate[where], { brand });
    }
    consumed.add(brandEntry.index);
    headlineCode = 'BRAND_IMPERSONATION';
  } else if (findings.length > 0) {
    headline = findings[0].text;
    headlineCode = findings[0].signal.code;
    consumed.add(findings[0].index);
  }

  // Everything else, strongest first, each sentence once.
  const seen = new Set<string>();
  if (headline) seen.add(headline);
  const supporting: string[] = [];
  for (const entry of findings) {
    if (consumed.has(entry.index)) continue;
    if (seen.has(entry.text)) continue;
    seen.add(entry.text);
    supporting.push(entry.text);
  }

  // A note the headline already used is not repeated underneath it.
  const uniqueNotes = [...new Set(noteEntries.filter((entry) => !consumed.has(entry.index)).map((entry) => entry.text))].filter(
    (note) => !seen.has(note),
  );

  return {
    headline,
    headlineCode,
    supporting,
    notes: uniqueNotes,
    evidence: evidenceFrom(all, host, language),
    findingCount: (headline ? 1 : 0) + supporting.length,
  };
}
