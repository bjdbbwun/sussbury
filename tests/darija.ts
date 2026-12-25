// ---------------------------------------------------------------------------
// The Darija detector, shared by the tests that guard the app's Arabic.
//
// Darija has no single marker, so this is a list: the words and particles that
// are not Fusha. A sentence that uses one of them is not Fusha, which is all
// the guard needs to say.
//
// Words deliberately left out because they are ordinary Fusha too: غير، حتى،
// ولا، خاص (special), حاجة (need), كيف (how), ما (negation on its own).
// ---------------------------------------------------------------------------

export const DARIJA_WORDS = [
  'دابا', 'دروك', 'ضرك', 'دغيا', 'بزربة', 'فالحين',
  'هاد', 'هادا', 'هادي', 'هادو', 'هادشي', 'هاذ',
  'ديال', 'ديالي', 'ديالك', 'ديالو', 'ديالها', 'ديالنا', 'ديالهم', 'ديالكم',
  'نتا', 'نتي', 'نتوما', 'حنا', 'هوما',
  'غادي', 'غان', 'غانكون', 'غاندي',
  'واش', 'شنو', 'علاش', 'فين', 'كيفاش', 'امتى', 'فوقاش', 'شحال', 'أش', 'اش',
  'بغيت', 'بغيتي', 'بغا', 'بغينا', 'بغاو', 'بغيتو',
  'درت', 'درتي', 'دار', 'دارو', 'دير', 'ديرو', 'ندير', 'تدير',
  'خلي', 'خليك', 'خلينا', 'خليو',
  'كاين', 'كاينة', 'كاينين', 'مكانش', 'ماكاينش',
  'بصح', 'زعما', 'راه', 'راهم', 'راهي', 'برك',
  'خاصنا', 'خاصك', 'خاصكم', 'خاصهم', 'خاصو',
  'واخا', 'صافي', 'مزيان', 'مزيانة', 'بزاف', 'شوية', 'بحال', 'كولشي',
  'حيت', 'حيتاش', 'بلي', 'قالو', 'قالت', 'جاوب', 'عاود', 'عاودو', 'بقا',
  'تسنى', 'تسنّى', 'خليني', 'ندي', 'نمشي', 'تبارك', 'شي',
  'ماشي', 'توحش', 'نعس', 'نعسان', 'بلاصة', 'نتاع', 'تاع', 'تاعي',
  'كيدير', 'كتدير', 'كيدخل', 'كتدخل', 'كيقول', 'كتقول', 'كيبان', 'كتبان',
  'كيوصل', 'كتوصل', 'كيجي', 'كتجي', 'كيمشي', 'كتمشي', 'كيعرف', 'كتعرف',
  'كنعرف', 'كنشوف', 'كتشوف', 'كنقول', 'كتلقى', 'كيلقى', 'كتلقا',
  'مكتسمعش', 'كتسمع', 'مكتعرفش', 'مافيش',
  // The words the message rules used before the move to Fusha. They are here so
  // a rule that reaches for one again fails the guard instead of passing
  // quietly: the engine reads Fusha and Spanish now.
  'عيط', 'عيّط', 'صيفط', 'صيفطي', 'سيفط', 'كولي', 'كوليس', 'عطيني', 'عطيوني',
  // The relative pronoun and the suffixed negation are the two that slipped
  // through: «اللي» and the «ما …ش» shape of a verb.
  'اللي', 'نفسو', 'بش',
  'وريني', 'ماتقولش', 'تقوليش', 'كارط', 'فالمستودع', 'فالمخزن', 'باش', 'تگول',
];

/** Phrases, where one word alone would be ordinary Fusha. */
export const DARIJA_PHRASES = [
  'ما لقيناش',
  'شي حاجة',
  'شي حاجه',
  'شي واحد',
  'بلا ما',
  'ما كاين',
  'ما كانش',
  'ديال شنو',
];

/** The Darija words and phrases a piece of Arabic text uses. */
export function darijaInText(text: string): string[] {
  const found = new Set<string>();
  const normalised = text.replace(/[\u200e\u200f\u061c\u2066-\u2069]/g, ' ');
  for (const token of normalised.split(/[^\u0600-\u06FF\u0750-\u077F]+/)) {
    if (!token) continue;
    if (DARIJA_WORDS.includes(token)) found.add(token);
  }
  // Darija negates a verb by wrapping it: «ما» in front and a «ش» on the end
  // (ما تضغطش، ما جاوبش، ما قدرناش). Fusha never puts that ش there, so the
  // shape alone is enough, whatever the verb is.
  for (const m of normalised.matchAll(/(?:^|[^\u0621-\u064A])ما\s+([\u0621-\u064A]{2,}ش)(?![\u0621-\u064A])/g)) {
    found.add(`ما ${m[1]}`);
  }
  for (const phrase of DARIJA_PHRASES) {
    if (normalised.includes(phrase)) found.add(phrase);
  }
  return [...found];
}
