// ---------------------------------------------------------------------------
// The Darija detector, shared by the tests that guard the app's Arabic.
//
// Darija has no single marker, so this is a list: the words and particles that
// are not Fusha. A sentence that uses one of them is not Fusha, which is all
// the guard needs to say.
//
// Tokenising: Arabic punctuation (؟ ، ؛ ٪) sits inside the same Unicode block as
// the letters, so a split on "not in \u0600-\u06FF" keeps the mark glued to the
// word and the word is never matched. This takes runs of Arabic *script* letters
// instead, which excludes the punctuation, and drops the diacritics first so a
// vocalised word still matches.
//
// Two words are ambiguous: غير and بركة are ordinary Fusha too ("other than",
// "blessing"). They are only reported when the same string already carries an
// unambiguous Darija word, or when one of the phrases below uses them, so
// honest Fusha is not flagged.
//
// Words deliberately left out because they are ordinary Fusha too and carry no
// other signal: حتى، ولا، خاص (special), حاجة (need), كيف (how), ما (negation).
// ---------------------------------------------------------------------------

/** Darija words that are not Fusha in any context. */
export const DARIJA_WORDS = [
  'دابا', 'دروك', 'ضرك', 'دغيا', 'بزربة', 'فالحين',
  'هاد', 'هادا', 'هادي', 'هادو', 'هادشي', 'هاذ',
  'ديال', 'ديالي', 'ديالك', 'ديالو', 'ديالها', 'ديالنا', 'ديالهم', 'ديالكم',
  'نتا', 'نتي', 'نتوما', 'حنا', 'هوما',
  'غادي', 'غان', 'غانكون', 'غاندي',
  'واش', 'شنو', 'علاش', 'فين', 'كيفاش', 'امتى', 'فوقاش', 'شحال', 'أش', 'اش',
  'شكون', 'منين', 'قداش', 'فيناش',
  'بغيت', 'بغيتي', 'بغا', 'بغينا', 'بغاو', 'بغيتو', 'بغيتيها',
  'درت', 'درتي', 'دار', 'دارو', 'دير', 'ديرو', 'ندير', 'تدير',
  'خلي', 'خليك', 'خلينا', 'خليو',
  'كاين', 'كاينة', 'كاينين', 'مكانش', 'ماكاينش',
  'بصح', 'زعما', 'راه', 'راهم', 'راهي', 'برك',
  'خاصنا', 'خاصك', 'خاصكم', 'خاصهم', 'خاصو',
  'واخا', 'صافي', 'مزيان', 'مزيانة', 'بزاف', 'شوية', 'بحال', 'كولشي',
  'حيت', 'حيتاش', 'بلي', 'قالو', 'قالت', 'جاوب', 'عاود', 'عاودو', 'بقا',
  'ماشي', 'توحش', 'نعس', 'نعسان', 'بلاصة', 'نتاع', 'تاع', 'تاعي',
  'تا', 'ديك', 'ديكشي', 'هاداك', 'هاداكشي', 'هاديك', 'هاذاك',
  'كيخدم', 'كتخدم', 'كنخدم', 'كيخدمو', 'عافاك', 'ياك', 'خويا',
  'جاي', 'جاية', 'جايين', 'كيبقى', 'كتبقى',
  'كيدير', 'كتدير', 'كيدخل', 'كتدخل', 'كيقول', 'كتقول', 'كيبان', 'كتبان',
  'كيوصل', 'كتوصل', 'كيجي', 'كتجي', 'كيمشي', 'كتمشي', 'كيعرف', 'كتعرف',
  'كنعرف', 'كنشوف', 'كتشوف', 'كنقول', 'كتلقى', 'كيلقى', 'كتلقا',
  'مكتسمعش', 'كتسمع', 'مكتعرفش', 'مافيش',
];

/** Fusha words that Darija also uses. Reported only next to another marker. */
export const AMBIGUOUS_WORDS = ['غير', 'بركة'];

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
  'غير هادشي',
  'غير هكا',
  'بركة منك',
  'واش نتا',
];

/** Strip the diacritics and the tatweel so a vocalised word still matches. */
function normalise(text: string): string {
  return text.normalize('NFC').replace(/[\u064B-\u0652\u0670\u0640]/g, '');
}

/** The Arabic words in a piece of text, punctuation and digits dropped. */
export function arabicTokens(text: string): string[] {
  return normalise(text).match(/[\p{Script=Arabic}]+/gu) ?? [];
}

/** The Darija words and phrases a piece of Arabic text uses. */
export function darijaInText(text: string): string[] {
  const clean = normalise(text);
  const tokens = clean.match(/[\p{Script=Arabic}]+/gu) ?? [];
  const found = new Set<string>();
  for (const token of tokens) {
    if (DARIJA_WORDS.includes(token)) found.add(token);
  }
  for (const phrase of DARIJA_PHRASES) {
    if (clean.includes(phrase)) found.add(phrase);
  }
  // غير and بركة are Fusha too: only worth reporting beside a real marker.
  if (found.size > 0) {
    for (const token of tokens) {
      if (AMBIGUOUS_WORDS.includes(token)) found.add(token);
    }
  }
  return [...found];
}
