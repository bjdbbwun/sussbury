// ---------------------------------------------------------------------------
// The numbers Moroccan institutions publish themselves.
//
// Every entry was read on the institution's own site, on the date in
// `verifiedAt`, and the page is in `source`. Nothing here comes from a
// comparison site, a directory or memory: a number that was not published by
// the institution is not in this file, however plausible it looks.
//
// What a match means, and what it does not:
//   - a match says this is a channel the institution publishes. It does not say
//     the message came from them. A sender's number can be spoofed, and a scam
//     can quote a real number next to a fake demand.
//   - a miss says we hold nothing on that number. It does not say the number is
//     not the institution's, because our list is not their list.
//   - the mobile/fixed distinction lives in moroccan-numbers.ts and is never
//     used to decide identity: MAMDA and MCMA publish mobile numbers as their
//     own contact lines, and a fixed number can be spoofed just as easily.
//
// Re-read the sources before changing an entry, and re-check the list
// periodically: a bank that changes its customer service number leaves a stale
// entry behind, and a stale entry is worse than none.
//
// Deliberately absent: anything built from user reports about personal numbers.
// A phone number is personal data under law 09-08 and the CNDP's guidance, so
// collecting reports about private numbers needs its own legal design (what is
// stored, for how long, with whose consent) before it can exist.
// ---------------------------------------------------------------------------

import { parseMoroccanNumbers, type MoroccanNumber, type MoroccanNumberKind } from './moroccan-numbers.js';

export type SenderCategory = 'bank' | 'insurance' | 'transport' | 'telecom' | 'government';

export interface OfficialSender {
  id: string;
  institution: string;
  institutionAr: string;
  category: SenderCategory;
  /** Digits as dialled in Morocco: "0522060000", or a short code such as "4747". */
  national: string;
  /** The E.164 form of a full number; null for a short code. */
  e164: string | null;
  /** What the number is for, in the institution's own words. */
  purpose: string;
  purposeAr: string;
  /** The page the number was read from. */
  source: string;
  /** The day that page was read. */
  verifiedAt: string;
}

export const OFFICIAL_SENDERS: OfficialSender[] = [
  // --- Banks -------------------------------------------------------------
  {
    id: 'cih-crc',
    institution: 'CIH Bank',
    institutionAr: 'CIH بنك',
    category: 'bank',
    national: '4747',
    e164: null,
    purpose: 'the customer service line',
    purposeAr: 'مركز الاتصال',
    source: 'https://cihbank.ma/etre-contacter',
    verifiedAt: '2026-12-18',
  },
  {
    id: 'attijariwafa-crc',
    institution: 'Attijariwafa Bank',
    institutionAr: 'التجاري وفا بنك',
    category: 'bank',
    national: '0522588888',
    e164: '+212522588888',
    purpose: 'the customer service line',
    purposeAr: 'مركز الاتصال',
    source: 'https://www.attijariwafabank.com/fr/contact-groupe',
    verifiedAt: '2026-12-18',
  },
  {
    id: 'bcp-sos',
    institution: 'Banque Centrale Populaire',
    institutionAr: 'البنك الشعبي',
    category: 'bank',
    national: '0522060000',
    e164: '+212522060000',
    purpose: 'the lost-and-stolen card line, day and night',
    purposeAr: 'خط السرقة والضياع، ليل ونهار',
    source: 'https://www.groupebcp.com/fr/Pages/sosurgence.aspx',
    verifiedAt: '2026-12-18',
  },
  {
    id: 'bcp-crc',
    institution: 'Banque Centrale Populaire',
    institutionAr: 'البنك الشعبي',
    category: 'bank',
    national: '0802002666',
    e164: '+212802002666',
    purpose: 'the customer service line',
    purposeAr: 'مركز الاتصال',
    source: 'https://particulier.groupebcp.com/fr/Pages/Contact.aspx',
    verifiedAt: '2026-12-18',
  },
  {
    id: 'bcp-2121',
    institution: 'Banque Centrale Populaire',
    institutionAr: 'البنك الشعبي',
    category: 'bank',
    national: '2121',
    e164: null,
    purpose: 'the customer service line',
    purposeAr: 'مركز الاتصال',
    source: 'https://particulier.groupebcp.com/fr/Pages/Contact.aspx',
    verifiedAt: '2026-12-18',
  },
  {
    id: 'boa-crc',
    institution: 'Bank of Africa',
    institutionAr: 'بنك إفريقيا',
    category: 'bank',
    national: '0801008100',
    e164: '+212801008100',
    purpose: 'the customer service line, day and night',
    purposeAr: 'مركز الاتصال، ليل ونهار',
    source: 'https://www.bankofafrica.ma/fr/contact',
    verifiedAt: '2026-12-18',
  },
  {
    id: 'boa-abroad',
    institution: 'Bank of Africa',
    institutionAr: 'بنك إفريقيا',
    category: 'bank',
    national: '0522421542',
    e164: '+212522421542',
    purpose: 'the customer service line from abroad',
    purposeAr: 'مركز الاتصال من الخارج',
    source: 'https://www.bankofafrica.ma/fr/contact',
    verifiedAt: '2026-12-18',
  },
  {
    id: 'cdm-3232',
    institution: 'Crédit du Maroc',
    institutionAr: 'كريدي دي ماروك',
    category: 'bank',
    national: '3232',
    e164: null,
    purpose: 'the customer service line',
    purposeAr: 'مركز الاتصال',
    source: 'https://www.creditdumaroc.ma/particulier/reclamation',
    verifiedAt: '2026-12-18',
  },
  {
    id: 'cdm-abroad',
    institution: 'Crédit du Maroc',
    institutionAr: 'كريدي دي ماروك',
    category: 'bank',
    national: '0522477477',
    e164: '+212522477477',
    purpose: 'the customer service line from abroad',
    purposeAr: 'مركز الاتصال من الخارج',
    source: 'https://www.creditdumaroc.ma/particulier/reclamation',
    verifiedAt: '2026-12-18',
  },
  {
    id: 'baridbank-crc',
    institution: 'Al Barid Bank',
    institutionAr: 'بريد بنك',
    category: 'bank',
    national: '0802003232',
    e164: '+212802003232',
    purpose: 'the customer service line',
    purposeAr: 'مركز الاتصال',
    source: 'https://www.albaridbank.ma/fr/demande-information',
    verifiedAt: '2026-12-18',
  },
  {
    id: 'bmci-2828',
    institution: 'BMCI',
    institutionAr: 'BMCI',
    category: 'bank',
    national: '2828',
    e164: null,
    purpose: 'the customer service line',
    purposeAr: 'مركز الاتصال',
    source: 'https://www.bmci.ma/',
    verifiedAt: '2026-12-18',
  },
  {
    id: 'bkam-standard',
    institution: 'Bank Al-Maghrib',
    institutionAr: 'بنك المغرب',
    category: 'bank',
    national: '0802001111',
    e164: '+212802001111',
    purpose: 'the main switchboard',
    purposeAr: 'الرقم العام',
    source: 'https://www.bkam.ma/A-propos/Organisation/Contact',
    verifiedAt: '2026-12-18',
  },

  // --- Insurance ---------------------------------------------------------
  {
    id: 'wafa-crc',
    institution: 'Wafa Assurance',
    institutionAr: 'وفا للتأمين',
    category: 'insurance',
    national: '0522545558',
    e164: '+212522545558',
    purpose: 'the customer service line',
    purposeAr: 'مركز الاتصال',
    source: 'https://www.wafaassurance.ma/fr',
    verifiedAt: '2026-12-18',
  },
  {
    id: 'wafa-assistance',
    institution: 'Wafa Assurance',
    institutionAr: 'وفا للتأمين',
    category: 'insurance',
    national: '0522582900',
    e164: '+212522582900',
    purpose: 'the assistance line',
    purposeAr: 'خط المساعدة',
    source: 'https://www.wafaassurance.ma/fr',
    verifiedAt: '2026-12-18',
  },
  {
    id: 'sanlam-crc',
    institution: 'Sanlam Maroc',
    institutionAr: 'سانلام',
    category: 'insurance',
    national: '0522420606',
    e164: '+212522420606',
    purpose: 'the customer service line',
    purposeAr: 'مركز الاتصال',
    source: 'https://www.sanlam.ma/fr/contact/',
    verifiedAt: '2026-12-18',
  },
  {
    id: 'rma-auto',
    institution: 'RMA Assurance',
    institutionAr: 'RMA',
    category: 'insurance',
    national: '2526',
    e164: null,
    purpose: 'the motor insurance claims line',
    purposeAr: 'مركز الاتصال للتأمين على السيارات',
    source: 'https://www.rmaassurance.com/fr/nous-contacter',
    verifiedAt: '2026-12-18',
  },
  {
    id: 'rma-work-accidents',
    institution: 'RMA Assurance',
    institutionAr: 'RMA',
    category: 'insurance',
    national: '0522262636',
    e164: '+212522262636',
    purpose: 'the workplace-accident line',
    purposeAr: 'مصلحة حوادث الشغل',
    source: 'https://www.rmaassurance.com/fr/nous-contacter',
    verifiedAt: '2026-12-18',
  },
  {
    id: 'mamda-contact',
    institution: 'MAMDA',
    institutionAr: 'MAMDA',
    category: 'insurance',
    national: '0666151515',
    e164: '+212666151515',
    purpose: 'the contact line',
    purposeAr: 'خط الاتصال',
    source: 'https://www.mamda-mcma.ma/contact',
    verifiedAt: '2026-12-18',
  },
  {
    id: 'mcma-contact',
    institution: 'MCMA',
    institutionAr: 'MCMA',
    category: 'insurance',
    national: '0666161616',
    e164: '+212666161616',
    purpose: 'the contact line',
    purposeAr: 'خط الاتصال',
    source: 'https://www.mamda-mcma.ma/contact',
    verifiedAt: '2026-12-18',
  },

  // --- Transport and delivery -------------------------------------------
  {
    id: 'ctm-crc',
    institution: 'CTM',
    institutionAr: 'CTM',
    category: 'transport',
    national: '0521640640',
    e164: '+212521640640',
    purpose: 'the customer service line',
    purposeAr: 'مركز الاتصال',
    source: 'https://ctm.ma/aide-et-faq-ctm/',
    verifiedAt: '2026-12-18',
  },
  {
    id: 'ram-maroc-1',
    institution: 'Royal Air Maroc',
    institutionAr: 'الخطوط الملكية المغربية',
    category: 'transport',
    national: '0890000800',
    e164: '+212890000800',
    purpose: 'the customer service line in Morocco',
    purposeAr: 'مركز الاتصال في المغرب',
    source: 'https://www.royalairmaroc.com/fr-fr/information/nous-contacter',
    verifiedAt: '2026-12-18',
  },
  {
    id: 'ram-maroc-2',
    institution: 'Royal Air Maroc',
    institutionAr: 'الخطوط الملكية المغربية',
    category: 'transport',
    national: '0802039797',
    e164: '+212802039797',
    purpose: 'the customer service line in Morocco',
    purposeAr: 'مركز الاتصال في المغرب',
    source: 'https://www.royalairmaroc.com/fr-fr/information/nous-contacter',
    verifiedAt: '2026-12-18',
  },
  {
    id: 'ram-short',
    institution: 'Royal Air Maroc',
    institutionAr: 'الخطوط الملكية المغربية',
    category: 'transport',
    national: '3260',
    e164: null,
    purpose: 'the customer service line',
    purposeAr: 'مركز الاتصال',
    source: 'https://www.royalairmaroc.com/fr-fr/information/nous-contacter',
    verifiedAt: '2026-12-18',
  },
  {
    id: 'ram-abroad',
    institution: 'Royal Air Maroc',
    institutionAr: 'الخطوط الملكية المغربية',
    category: 'transport',
    national: '0522489797',
    e164: '+212522489797',
    purpose: 'the customer service line from abroad',
    purposeAr: 'مركز الاتصال من الخارج',
    source: 'https://www.royalairmaroc.com/fr-fr/information/nous-contacter',
    verifiedAt: '2026-12-18',
  },
  {
    id: 'cathedis-crc',
    institution: 'Cathedis',
    institutionAr: 'كاثيديس',
    category: 'transport',
    national: '0520255255',
    e164: '+212520255255',
    purpose: 'the customer service line',
    purposeAr: 'مركز الاتصال',
    source: 'https://www.cathedis.ma/fr/contact/',
    verifiedAt: '2026-12-18',
  },
  {
    id: 'ozone-crc',
    institution: 'Ozone Express',
    institutionAr: 'أوزون إكسبريس',
    category: 'transport',
    national: '0520919919',
    e164: '+212520919919',
    purpose: 'the customer service line',
    purposeAr: 'مركز الاتصال',
    source: 'https://ozonexpress.ma/contact',
    verifiedAt: '2026-12-18',
  },

  // --- Telecom -----------------------------------------------------------
  {
    id: 'iam-888',
    institution: 'Maroc Telecom',
    institutionAr: 'اتصالات المغرب',
    category: 'telecom',
    national: '888',
    e164: null,
    purpose: 'the customer service line for mobile and prepaid internet',
    purposeAr: 'خدمة الزبناء للموبايل والأنترنت المسبق',
    source: 'https://selfcare.iam.ma/Pages/FAQ.aspx',
    verifiedAt: '2026-12-18',
  },
  {
    id: 'iam-0801-888',
    institution: 'Maroc Telecom',
    institutionAr: 'اتصالات المغرب',
    category: 'telecom',
    national: '0801000888',
    e164: '+212801000888',
    purpose: 'the customer service line for mobile and prepaid internet',
    purposeAr: 'خدمة الزبناء للموبايل والأنترنت المسبق',
    source: 'https://selfcare.iam.ma/Pages/FAQ.aspx',
    verifiedAt: '2026-12-18',
  },
  {
    id: 'iam-777',
    institution: 'Maroc Telecom',
    institutionAr: 'اتصالات المغرب',
    category: 'telecom',
    national: '777',
    e164: null,
    purpose: 'the customer service line for postpaid mobile internet',
    purposeAr: 'خدمة العملاء للإنترنت الموبايل بالاشتراك',
    source: 'https://selfcare.iam.ma/Pages/FAQ.aspx',
    verifiedAt: '2026-12-18',
  },
  {
    id: 'iam-115',
    institution: 'Maroc Telecom',
    institutionAr: 'اتصالات المغرب',
    category: 'telecom',
    national: '115',
    e164: null,
    purpose: 'the customer service line for ADSL and fibre',
    purposeAr: 'خدمة العملاء لـ ADSL والألياف',
    source: 'https://selfcare.iam.ma/Pages/FAQ.aspx',
    verifiedAt: '2026-12-18',
  },
  {
    id: 'orange-121',
    institution: 'Orange Maroc',
    institutionAr: 'أورنج المغرب',
    category: 'telecom',
    national: '121',
    e164: null,
    purpose: 'the customer service line',
    purposeAr: 'خدمة الزبناء',
    source: 'https://www.orange.ma/Contactez-nous',
    verifiedAt: '2026-12-18',
  },
  {
    id: 'orange-mobile',
    institution: 'Orange Maroc',
    institutionAr: 'أورنج المغرب',
    category: 'telecom',
    national: '0663121121',
    e164: '+212663121121',
    purpose: 'the customer service line',
    purposeAr: 'خدمة الزبناء',
    source: 'https://www.orange.ma/Contactez-nous',
    verifiedAt: '2026-12-18',
  },

  // --- Government --------------------------------------------------------
  {
    id: 'cnss-3939',
    institution: 'CNSS',
    institutionAr: 'الصندوق الوطني للضمان الاجتماعي',
    category: 'government',
    national: '3939',
    e164: null,
    purpose: 'the call centre',
    purposeAr: 'مركز الاتصال',
    source: 'https://www.cnss.ma/ar/node/789',
    verifiedAt: '2026-12-18',
  },
  {
    id: 'dgi-crc',
    institution: 'Direction Générale des Impôts',
    institutionAr: 'المديرية العامة للضرائب',
    category: 'government',
    national: '0537273727',
    e164: '+212537273727',
    purpose: 'the call centre',
    purposeAr: 'مركز الاتصال',
    source: 'https://www.tax.gov.ma/wps/portal/DGI/Nous-contacter',
    verifiedAt: '2026-12-18',
  },
  {
    id: 'douane-0801007000',
    institution: 'Administration des Douanes',
    institutionAr: 'الجمارك',
    category: 'government',
    national: '0801007000',
    e164: '+212801007000',
    purpose: 'the customs information line',
    purposeAr: 'الرقم الاقتصادي للجمارك',
    source: 'https://www.douane.gov.ma/contact/',
    verifiedAt: '2026-12-18',
  },
  {
    id: 'onee-1',
    institution: 'ONEE',
    institutionAr: 'المكتب الوطني للكهرباء والماء الصالح للشرب',
    category: 'government',
    national: '0537759600',
    e164: '+212537759600',
    purpose: 'the main switchboard',
    purposeAr: 'الرقم العام',
    source: 'https://www.onee.ma/fr/contact',
    verifiedAt: '2026-12-18',
  },
  {
    id: 'onee-2',
    institution: 'ONEE',
    institutionAr: 'المكتب الوطني للكهرباء والماء الصالح للشرب',
    category: 'government',
    national: '0522668080',
    e164: '+212522668080',
    purpose: 'the main switchboard',
    purposeAr: 'الرقم العام',
    source: 'https://www.onee.ma/fr/contact',
    verifiedAt: '2026-12-18',
  },
];

const BY_NATIONAL = new Map(OFFICIAL_SENDERS.map((sender) => [sender.national, sender]));

/** The registry entry for a number, or null when the registry holds nothing on it. */
export function findOfficialSender(number: MoroccanNumber): OfficialSender | null {
  const key = number.national ?? number.digits;
  return BY_NATIONAL.get(key) ?? null;
}


// ---------------------------------------------------------------------------
// The registry, read from the other side.
//
// Until now the registry answered one question: "is this number, mentioned in
// the text, one the institution publishes?" That confirms a channel. It says
// nothing about the number the message actually arrived from, which is the
// claim that matters: a message that says it is from CIH and arrived from a
// personal mobile is the shape people lose money to.
//
// What this can and cannot do, said plainly, because a wrong accusation against
// a real bank costs more than a miss:
//   - It needs a sender. A message pasted into the box has none, and an
//     alphanumeric sender id ("CIH", "ATTIJARI") is not a number we can judge.
//     Both cases say nothing at all.
//   - It needs a claim. No institution named, no finding, however odd the
//     number looks.
//   - A published short code we do not hold is not evidence: short codes are
//     rented by aggregators and shared between senders, so every unregistered
//     short code is recorded as information and never scored.
//   - A fixed line we do not hold is information unless the message also asks
//     for something, because a bank's collection service does text from an
//     ordinary landline.
//   - A mobile or a foreign number is the finding, and only when the claimed
//     institution is one that never texts from a personal mobile (banks,
//     insurers, government). A telecom is read one band lower on purpose:
//     Orange publishes its own mobile line, so a real Orange text from a mobile
//     is ordinary.
// ---------------------------------------------------------------------------

/**
 * Short forms people and institutions actually use, so a message naming "CIH"
 * or "التجاري" is read as a claim. Latin aliases match whole tokens only: "ram"
 * inside "program" is not Royal Air Maroc.
 */
const INSTITUTION_ALIASES: Record<string, string[]> = {
  'CIH Bank': ['cih', 'cih bank', 'بنك القرض العقاري'],
  'Attijariwafa Bank': ['attijariwafa', 'attijari', 'wafabank', 'التجاري وفا', 'التجاري'],
  'Banque Centrale Populaire': ['banque populaire', 'bcp', 'البنك الشعبي'],
  'Bank of Africa': ['bank of africa', 'bmce', 'بنك إفريقيا', 'بنك افريقيا'],
  'Crédit du Maroc': ['credit du maroc', 'كريدي دي ماروك'],
  'Al Barid Bank': ['al barid bank', 'barid bank', 'بريد بنك'],
  'BMCI': ['bmci'],
  'Bank Al-Maghrib': ['bank al-maghrib', 'bank al maghrib', 'بنك المغرب'],
  'Wafa Assurance': ['wafa assurance', 'وفا للتأمين'],
  'Sanlam Maroc': ['sanlam'],
  'RMA Assurance': ['rma assurance'],
  'MAMDA': ['mamda'],
  'MCMA': ['mcma'],
  'CTM': ['ctm'],
  'Royal Air Maroc': ['royal air maroc', 'الخطوط الملكية'],
  'Cathedis': ['cathedis', 'كاثيديس'],
  'Ozone Express': ['ozone express'],
  'Maroc Telecom': ['maroc telecom', 'اتصالات المغرب'],
  'Orange Maroc': ['orange maroc', 'أورنج'],
  'CNSS': ['cnss', 'الضمان الاجتماعي', 'الصندوق الوطني للضمان الاجتماعي'],
  'Direction Générale des Impôts': ['dgi', 'direction generale des impots', 'المديرية العامة للضرائب'],
  'Administration des Douanes': ['douane', 'الجمارك'],
  'ONEE': ['onee', 'المكتب الوطني للكهرباء'],
};

function matchesAlias(text: string, lower: string, alias: string): boolean {
  if (!alias) return false;
  // Arabic: a plain substring, because word boundaries are not written in Arabic.
  if (/[\u0600-\u06FF]/.test(alias)) return text.includes(alias);
  const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i').test(lower);
}

/** The institutions a message claims to come from, in registry order, unique. */
export function claimedInstitutions(text: string): OfficialSender[] {
  const body = text ?? '';
  const lower = body.toLowerCase();
  const seen = new Set<string>();
  const claimed: OfficialSender[] = [];
  for (const sender of OFFICIAL_SENDERS) {
    if (seen.has(sender.institution)) continue;
    const aliases = [sender.institution, sender.institutionAr, ...(INSTITUTION_ALIASES[sender.institution] ?? [])];
    if (!aliases.some((alias) => matchesAlias(body, lower, alias))) continue;
    seen.add(sender.institution);
    claimed.push(sender);
  }
  return claimed;
}

export type SenderMismatchBand = 'high' | 'medium' | 'info';

export interface SenderMismatch {
  /** The institution the message says it is from. */
  institution: string;
  institutionAr: string;
  category: SenderCategory;
  /** How strong the mismatch is. Never 'proof': a number can be spoofed. */
  severity: SenderMismatchBand;
  /** The institution whose published number the sender actually is, when it is one. */
  belongsTo: string | null;
  /** What the sentence needs. */
  params: Record<string, string>;
}

const FOREIGN_SENDER = /^(?:\+|00)(?!212)\d{8,15}$/;

function normaliseSender(sender: string): string {
  return (sender ?? '').trim().replace(/[\s().-]/g, '');
}

/**
 * A message that names an institution and did not arrive from a number that
 * institution publishes.
 *
 * Returns null whenever the answer would be a guess: no sender, no claim, an
 * alphanumeric sender id, or a number the institution does publish.
 */
export function senderMismatch(input: { sender: string; text: string; asks?: boolean }): SenderMismatch | null {
  const raw = (input.sender ?? '').trim();
  if (!raw || raw.length > 40) return null;

  const claimed = claimedInstitutions(input.text ?? '');
  if (claimed.length === 0) return null;

  const compact = normaliseSender(raw);
  const foreign = FOREIGN_SENDER.test(compact);
  const parsed = foreign ? null : parseMoroccanNumbers(raw)[0];
  if (!foreign && !parsed) return null; // an alphanumeric sender id: nothing we can judge
  const number: MoroccanNumber | null = parsed ?? null;
  const kind: MoroccanNumberKind = foreign ? 'unknown' : number!.kind;

  const official = number ? findOfficialSender(number) : null;
  if (official && claimed.some((entry) => entry.institution === official.institution)) return null;

  const institution = claimed[0];
  const severity = bandFor({ kind, foreign, claimed: institution, official, asks: Boolean(input.asks) });
  if (!severity) return null;

  return {
    institution: institution.institution,
    institutionAr: institution.institutionAr,
    category: institution.category,
    severity,
    belongsTo: official ? official.institution : null,
    params: {
      institution: institution.institution,
      institutionAr: institution.institutionAr,
      number: foreign ? raw.trim() : number!.raw,
    },
  };
}

/**
 * The band, not a binary.
 *
 * 'info' is recorded and never scored: the card may say what we hold, but the
 * verdict does not move. 'medium' and 'high' are findings; neither is 'proof',
 * because a sender's number can be spoofed and the registry is our list, not
 * the institution's.
 */
function bandFor(input: {
  kind: MoroccanNumberKind;
  foreign: boolean;
  claimed: OfficialSender;
  official: OfficialSender | null;
  asks: boolean;
}): SenderMismatchBand | null {
  const strict = input.claimed.category === 'bank' || input.claimed.category === 'insurance' || input.claimed.category === 'government';

  if (input.official) {
    // The number belongs to a different institution we hold. A bank does not
    // text from another bank's published line.
    if (!strict && !input.asks) return 'info';
    return input.asks ? 'high' : 'medium';
  }
  if (input.kind === 'short') return 'info';
  if (input.foreign || input.kind === 'mobile' || input.kind === 'unknown') {
    // The finding needs the ask. A bank notice that arrives from a mobile and
    // asks for nothing costs nobody anything, and marking it suspicious would
    // be an accusation on a message that did no harm: a real one, if the bank
    // ever sends from a line we do not hold. The sentence is still shown; the
    // verdict does not move.
    if (strict) return input.asks ? 'high' : 'info';
    return input.asks ? 'medium' : 'info';
  }
  // fixed, non-geographic: a call centre on an ordinary line is ordinary.
  return input.asks ? 'medium' : 'info';
}
