// ---------------------------------------------------------------------------
// Who carries a Moroccan number.
//
// The table is the ANRT's, the Moroccan telecom regulator: "Number ranges
// assigned to Moroccan telecommunications operators", the English issue of the
// version of 07.11.2025, read 2026-12-21:
//   https://anrt.ma/sites/default/files/2025-10/Blocs%20de%20num%C3%A9ros%20par%20op%C3%A9rateur%20-%20Site%20Web%20-%20Ver.%20Ang%20-%2017.10.2025%20-.pdf
//
// It answers three questions about a number: which operator holds its range,
// what kind of line it is, and, for the five geographic areas the plan groups
// under one city, which city that is.
//
// What it does not answer, and must never be read as answering: whose number it
// is, or whether the caller is honest. A prefix says who carries the line. A
// scammer calling from an inwi mobile sits on the same range as everyone else
// on inwi, and this table cannot tell them apart.
//
// No personal data is in this file. A prefix is a range of numbers, not a
// person, and nothing here was collected from anyone.
// ---------------------------------------------------------------------------

export type MoroccanOperator = 'iam' | 'orange' | 'inwi';

/** The line as the ANRT plan defines it, not as the number looks. */
export type MoroccanLine = 'mobile' | 'fixed' | 'service';

export type MoroccanArea = 'casablanca' | 'marrakech' | 'agadir' | 'rabat' | 'tanger';

export interface NetworkLabel {
  operator: MoroccanOperator;
  line: MoroccanLine;
  /** The city the plan groups this range under; null where the plan groups several. */
  area: MoroccanArea | null;
}

/** Operator names as each operator writes them, in Arabic and in Latin script. */
export const OPERATOR_NAMES: Record<MoroccanOperator, { ar: string; latin: string }> = {
  iam: { ar: 'اتصالات المغرب', latin: 'Maroc Telecom' },
  orange: { ar: 'أورنج', latin: 'Orange' },
  inwi: { ar: 'إنوي', latin: 'inwi' },
};

/** The line, in Arabic. Neutral nouns: nothing here says anything about the caller. */
export const LINE_NAMES_AR: Record<MoroccanLine, string> = {
  mobile: 'هاتف محمول',
  fixed: 'هاتف ثابت',
  service: 'رقم خدمة',
};

/** The five geographic areas the plan names a single city for, in Arabic. */
export const AREA_NAMES_AR: Record<MoroccanArea, string> = {
  casablanca: 'الدار البيضاء',
  marrakech: 'مراكش',
  agadir: 'أكادير',
  rabat: 'الرباط',
  tanger: 'طنجة',
};

// Mobile ranges: the four digits after the leading zero, from section 1 of the
// plan. 149 prefixes: 57 Maroc Telecom, 45 Orange, 47 inwi.
const MOBILE: Record<string, MoroccanOperator> = {
  '0610': 'iam',
  '0611': 'iam',
  '0612': 'orange',
  '0613': 'iam',
  '0614': 'orange',
  '0615': 'iam',
  '0616': 'iam',
  '0617': 'orange',
  '0618': 'iam',
  '0619': 'orange',
  '0620': 'orange',
  '0621': 'orange',
  '0622': 'iam',
  '0623': 'iam',
  '0624': 'iam',
  '0625': 'orange',
  '0626': 'inwi',
  '0627': 'inwi',
  '0628': 'iam',
  '0629': 'inwi',
  '0630': 'inwi',
  '0631': 'orange',
  '0632': 'orange',
  '0633': 'inwi',
  '0634': 'inwi',
  '0635': 'inwi',
  '0636': 'iam',
  '0637': 'iam',
  '0638': 'inwi',
  '0639': 'iam',
  '0640': 'inwi',
  '0641': 'iam',
  '0642': 'iam',
  '0643': 'iam',
  '0644': 'orange',
  '0645': 'orange',
  '0646': 'inwi',
  '0647': 'inwi',
  '0648': 'iam',
  '0649': 'orange',
  '0650': 'iam',
  '0651': 'iam',
  '0652': 'iam',
  '0653': 'iam',
  '0654': 'iam',
  '0655': 'iam',
  '0656': 'orange',
  '0657': 'orange',
  '0658': 'iam',
  '0659': 'iam',
  '0660': 'orange',
  '0661': 'iam',
  '0662': 'iam',
  '0663': 'orange',
  '0664': 'orange',
  '0665': 'orange',
  '0666': 'iam',
  '0667': 'iam',
  '0668': 'iam',
  '0669': 'orange',
  '0670': 'iam',
  '0671': 'iam',
  '0672': 'iam',
  '0673': 'iam',
  '0674': 'orange',
  '0675': 'orange',
  '0676': 'iam',
  '0677': 'iam',
  '0678': 'iam',
  '0679': 'orange',
  '0680': 'inwi',
  '0681': 'inwi',
  '0682': 'iam',
  '0684': 'orange',
  '0687': 'inwi',
  '0688': 'orange',
  '0689': 'iam',
  '0690': 'inwi',
  '0691': 'orange',
  '0693': 'orange',
  '0694': 'orange',
  '0695': 'inwi',
  '0696': 'iam',
  '0697': 'iam',
  '0698': 'inwi',
  '0699': 'inwi',
  '0700': 'inwi',
  '0701': 'inwi',
  '0702': 'inwi',
  '0703': 'inwi',
  '0704': 'inwi',
  '0705': 'inwi',
  '0706': 'inwi',
  '0707': 'inwi',
  '0708': 'inwi',
  '0709': 'inwi',
  '0710': 'inwi',
  '0711': 'inwi',
  '0712': 'inwi',
  '0713': 'inwi',
  '0714': 'inwi',
  '0715': 'inwi',
  '0716': 'inwi',
  '0717': 'inwi',
  '0718': 'inwi',
  '0719': 'inwi',
  '0720': 'inwi',
  '0721': 'inwi',
  '0722': 'inwi',
  '0723': 'inwi',
  '0724': 'inwi',
  '0725': 'inwi',
  '0726': 'inwi',
  '0727': 'inwi',
  '0728': 'inwi',
  '0750': 'iam',
  '0751': 'iam',
  '0752': 'iam',
  '0753': 'iam',
  '0754': 'iam',
  '0755': 'iam',
  '0760': 'iam',
  '0761': 'iam',
  '0762': 'iam',
  '0763': 'iam',
  '0764': 'iam',
  '0765': 'iam',
  '0766': 'iam',
  '0767': 'iam',
  '0768': 'iam',
  '0769': 'iam',
  '0770': 'orange',
  '0771': 'orange',
  '0772': 'orange',
  '0773': 'orange',
  '0774': 'orange',
  '0775': 'orange',
  '0776': 'orange',
  '0777': 'orange',
  '0778': 'orange',
  '0779': 'orange',
  '0780': 'orange',
  '0781': 'orange',
  '0782': 'orange',
  '0783': 'orange',
  '0784': 'orange',
  '0785': 'orange',
  '0786': 'orange',
  '0787': 'orange',
};

// Fixed and next-generation ranges at five digits, from section 2 of the plan.
// A five-digit block is more precise than the area code, so it is tried first.
const FIXED_BLOCKS: Record<string, MoroccanOperator> = {
  '0518': 'inwi',
  '0520': 'orange',
  '0521': 'orange',
  '05220': 'iam',
  '05221': 'iam',
  '05222': 'iam',
  '05223': 'iam',
  '05224': 'iam',
  '05225': 'iam',
  '05226': 'iam',
  '05227': 'iam',
  '05228': 'iam',
  '05229': 'iam',
  '05231': 'iam',
  '05232': 'iam',
  '05233': 'iam',
  '05234': 'iam',
  '05235': 'iam',
  '05237': 'iam',
  '05238': 'iam',
  '05240': 'iam',
  '05242': 'iam',
  '05243': 'iam',
  '05244': 'iam',
  '05246': 'iam',
  '05247': 'iam',
  '05248': 'iam',
  '0525': 'orange',
  '0526': 'inwi',
  '0527': 'inwi',
  '05280': 'iam',
  '05282': 'iam',
  '05283': 'iam',
  '05285': 'iam',
  '05286': 'iam',
  '05287': 'iam',
  '05288': 'iam',
  '05289': 'iam',
  '05290': 'inwi',
  '05291': 'inwi',
  '05292': 'inwi',
  '05293': 'inwi',
  '05294': 'inwi',
  '05295': 'inwi',
  '05296': 'inwi',
  '05297': 'inwi',
  '05298': 'inwi',
  '05299': 'inwi',
  '0530': 'orange',
  '0531': 'orange',
  '0532': 'orange',
  '0533': 'inwi',
  '0534': 'inwi',
  '05350': 'iam',
  '05352': 'iam',
  '05353': 'iam',
  '05354': 'iam',
  '05355': 'iam',
  '05356': 'iam',
  '05357': 'iam',
  '05358': 'iam',
  '05359': 'iam',
  '05360': 'iam',
  '05362': 'iam',
  '05363': 'iam',
  '05364': 'iam',
  '05365': 'iam',
  '05366': 'iam',
  '05367': 'iam',
  '05368': 'iam',
  '05370': 'iam',
  '05371': 'iam',
  '05372': 'iam',
  '05373': 'iam',
  '05374': 'iam',
  '05375': 'iam',
  '05376': 'iam',
  '05377': 'iam',
  '05378': 'iam',
  '05379': 'iam',
  '05380': 'inwi',
  '05381': 'inwi',
  '05382': 'inwi',
  '05383': 'inwi',
  '05384': 'inwi',
  '05385': 'inwi',
  '05386': 'inwi',
  '05387': 'inwi',
  '05388': 'inwi',
  '05389': 'inwi',
  '05393': 'iam',
  '05394': 'iam',
  '05395': 'iam',
  '05396': 'iam',
  '05397': 'iam',
  '05398': 'iam',
  '05399': 'iam',
  '0540': 'inwi',
  '0546': 'inwi',
  '0547': 'inwi',
  '0549': 'inwi',
  '0550': 'inwi',
  '0553': 'inwi',
};

// The area code, for ranges the plan lists only at five digits. A four-digit
// area belongs to one operator throughout the plan, so a number in a block the
// plan does not itemise still gets the right network instead of nothing.
const FIXED_AREAS: Record<string, MoroccanOperator> = {
  '0518': 'inwi',
  '0520': 'orange',
  '0521': 'orange',
  '0522': 'iam',
  '0523': 'iam',
  '0524': 'iam',
  '0525': 'orange',
  '0526': 'inwi',
  '0527': 'inwi',
  '0528': 'iam',
  '0529': 'inwi',
  '0530': 'orange',
  '0531': 'orange',
  '0532': 'orange',
  '0533': 'inwi',
  '0534': 'inwi',
  '0535': 'iam',
  '0536': 'iam',
  '0537': 'iam',
  '0538': 'inwi',
  '0539': 'iam',
  '0540': 'inwi',
  '0546': 'inwi',
  '0547': 'inwi',
  '0549': 'inwi',
  '0550': 'inwi',
  '0553': 'inwi',
};

// Non-geographic ranges (08), the paid and free services.
const SERVICE: Record<string, MoroccanOperator> = {
  '08080': 'iam',
  '08081': 'inwi',
  '08082': 'orange',
  '08083': 'iam',
  '08084': 'iam',
  '08085': 'iam',
  '08086': 'iam',
  '08098': 'iam',
  '08099': 'iam',
  '089293': 'iam',
};

// The city the plan groups an area under. Only the areas whose entry in the
// plan names one city are here; 0523, 0529, 0530, 0535, 0536 and 0538 each
// cover several cities, and a wrong city is worse than none.
const AREA_BY_CODE: Record<string, MoroccanArea> = {
  '0522': 'casablanca',
  '0524': 'marrakech',
  '0528': 'agadir',
  '0537': 'rabat',
  '0539': 'tanger',
};

/**
 * What the plan says about a Moroccan number, or null when it says nothing.
 *
 * `national` is the ten-digit form with its leading zero: "0612345678". A
 * number outside the plan returns null, and the caller keeps saying it does not
 * know the number rather than inventing an operator for it.
 */
export function describeMoroccanNumber(national: string): NetworkLabel | null {
  if (!/^0\d{9}$/.test(national)) return null;
  const lead = national.charAt(1);

  if (lead === '6' || lead === '7') {
    const operator = MOBILE[national.slice(0, 4)];
    return operator ? { operator, line: 'mobile', area: null } : null;
  }

  if (lead === '5') {
    const operator = FIXED_BLOCKS[national.slice(0, 5)] ?? FIXED_AREAS[national.slice(0, 4)];
    if (!operator) return null;
    return { operator, line: 'fixed', area: AREA_BY_CODE[national.slice(0, 4)] ?? null };
  }

  if (lead === '8') {
    const operator = SERVICE[national.slice(0, 5)] ?? SERVICE[national.slice(0, 6)];
    return operator ? { operator, line: 'service', area: null } : null;
  }

  return null;
}

/** How many prefixes the table carries, for the tests and for the report. */
export const PREFIX_COUNT = {
  mobile: Object.keys(MOBILE).length,
  fixed: Object.keys(FIXED_BLOCKS).length + Object.keys(FIXED_AREAS).length,
  service: Object.keys(SERVICE).length,
};

// ---------------------------------------------------------------------------
// The same label, worded for each language the app speaks.
//
// These are nouns, not verdicts. Nothing in this table says a call is safe, and
// nothing may be styled to look as if it does.
// ---------------------------------------------------------------------------

type LabelLang = 'ar' | 'en' | 'fr' | 'es' | 'de' | 'nl';

const OPERATOR_BY_LANG: Record<LabelLang, Record<MoroccanOperator, string>> = {
  ar: { iam: 'اتصالات المغرب', orange: 'أورنج', inwi: 'إنوي' },
  en: { iam: 'Maroc Telecom', orange: 'Orange', inwi: 'inwi' },
  fr: { iam: 'Maroc Telecom', orange: 'Orange', inwi: 'inwi' },
  es: { iam: 'Maroc Telecom', orange: 'Orange', inwi: 'inwi' },
  de: { iam: 'Maroc Telecom', orange: 'Orange', inwi: 'inwi' },
  nl: { iam: 'Maroc Telecom', orange: 'Orange', inwi: 'inwi' },
};

const LINE_BY_LANG: Record<LabelLang, Record<MoroccanLine, string>> = {
  ar: { mobile: 'هاتف محمول', fixed: 'هاتف ثابت', service: 'رقم خدمة' },
  en: { mobile: 'mobile line', fixed: 'fixed line', service: 'service number' },
  fr: { mobile: 'ligne mobile', fixed: 'ligne fixe', service: 'numéro de service' },
  es: { mobile: 'línea móvil', fixed: 'línea fija', service: 'número de servicio' },
  de: { mobile: 'Mobilfunknummer', fixed: 'Festnetznummer', service: 'Servicenummer' },
  nl: { mobile: 'mobiel nummer', fixed: 'vast nummer', service: 'servicenummer' },
};

const AREA_BY_LANG: Record<LabelLang, Record<MoroccanArea, string>> = {
  ar: { casablanca: 'الدار البيضاء', marrakech: 'مراكش', agadir: 'أكادير', rabat: 'الرباط', tanger: 'طنجة' },
  en: { casablanca: 'Casablanca', marrakech: 'Marrakech', agadir: 'Agadir', rabat: 'Rabat', tanger: 'Tangier' },
  fr: { casablanca: 'Casablanca', marrakech: 'Marrakech', agadir: 'Agadir', rabat: 'Rabat', tanger: 'Tanger' },
  es: { casablanca: 'Casablanca', marrakech: 'Marrakech', agadir: 'Agadir', rabat: 'Rabat', tanger: 'Tánger' },
  de: { casablanca: 'Casablanca', marrakech: 'Marrakesch', agadir: 'Agadir', rabat: 'Rabat', tanger: 'Tanger' },
  nl: { casablanca: 'Casablanca', marrakech: 'Marrakech', agadir: 'Agadir', rabat: 'Rabat', tanger: 'Tanger' },
};

/** The preposition each language puts in front of a city, with the space it needs. */
const AREA_PREFIX: Record<LabelLang, string> = {
  ar: ' في ',
  en: ' in ',
  fr: ' à ',
  es: ' en ',
  de: ' in ',
  nl: ' in ',
};

export interface LabelWords {
  /** The operator, written the way it writes itself. */
  network: string;
  /** The line: mobile, fixed or service. */
  line: string;
  /** " in Casablanca", or an empty string when the plan names no single city. */
  area: string;
}

/** The label in words, for a sentence that has to read naturally in `lang`. */
export function labelWords(label: NetworkLabel, lang: string): LabelWords {
  const key: LabelLang = (['ar', 'en', 'fr', 'es', 'de', 'nl'] as const).includes(lang as LabelLang)
    ? (lang as LabelLang)
    : 'en';
  return {
    network: OPERATOR_BY_LANG[key][label.operator],
    line: LINE_BY_LANG[key][label.line],
    area: label.area ? AREA_PREFIX[key] + AREA_BY_LANG[key][label.area] : '',
  };
}
