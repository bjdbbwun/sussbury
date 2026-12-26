// How long ago a check was made, in the reader's own language.
//
// This used to be Arabic or English and nothing else: every other language got
// the English sentence, so a French screen read «Dernière vérification 16 h
// ago». A missing translation that falls back to another language is worse than
// a plain date, because the person reads two languages at once and cannot tell
// which one the app is speaking.
//
// Minutes are the unit that matters here: an absolute clock time is only right
// if the device's timezone is right, and a phone that reports one zone while
// showing another turns 12:10 into 13:10 for no reason the person can see.

export type AgoLanguage = 'Arabic' | 'English' | 'French' | 'Spanish' | 'German' | 'Dutch';

const LANG: Record<string, AgoLanguage> = {
  Arabic: 'Arabic', English: 'English', French: 'French', Spanish: 'Spanish', German: 'German', Dutch: 'Dutch',
  ar: 'Arabic', en: 'English', fr: 'French', es: 'Spanish', de: 'German', nl: 'Dutch',
};

/** The locale each language's dates are written in. */
export const LOCALE: Record<AgoLanguage, string> = {
  Arabic: 'ar-MA-u-nu-latn',
  English: 'en-GB',
  French: 'fr-FR',
  Spanish: 'es-ES',
  German: 'de-DE',
  Dutch: 'nl-NL',
};

export function localeFor(language: string | undefined): string {
  return LOCALE[LANG[String(language ?? '')] ?? 'English'];
}

/**
 * Arabic counts in fours: one, two, a few (3-10), then the singular again.
 * «قبل 1 دقيقة» is the machine talking; «قبل دقيقة» is a person.
 */
function arabic(n: number, one: string, two: string, few: string, many: string): string {
  if (n === 1) return one;
  if (n === 2) return two;
  if (n <= 10) return `${n} ${few}`;
  return `${n} ${many}`;
}

export function timeAgo(value: Date | string | number, language?: string): string {
  const when = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(when.getTime())) return '';
  const lang = LANG[String(language ?? '')] ?? 'English';
  const minutes = Math.max(0, Math.round((Date.now() - when.getTime()) / 60000));

  if (minutes < 1) {
    return { Arabic: 'الآن', English: 'now', French: 'à l’instant', Spanish: 'ahora', German: 'gerade eben', Dutch: 'nu' }[lang];
  }
  if (minutes < 60) {
    if (lang === 'Arabic') return `قبل ${arabic(minutes, 'دقيقة', 'دقيقتين', 'دقائق', 'دقيقة')}`;
    return {
      English: `${minutes} min ago`,
      French: `il y a ${minutes} min`,
      Spanish: `hace ${minutes} min`,
      German: `vor ${minutes} Min.`,
      Dutch: `${minutes} min geleden`,
    }[lang as Exclude<AgoLanguage, 'Arabic'>];
  }
  const hours = Math.round(minutes / 60);
  if (hours < 24) {
    if (lang === 'Arabic') return `قبل ${arabic(hours, 'ساعة', 'ساعتين', 'ساعات', 'ساعة')}`;
    return {
      English: `${hours} h ago`,
      French: `il y a ${hours} h`,
      Spanish: `hace ${hours} h`,
      German: `vor ${hours} Std.`,
      Dutch: `${hours} uur geleden`,
    }[lang as Exclude<AgoLanguage, 'Arabic'>];
  }
  const days = Math.round(hours / 24);
  if (days < 7) {
    if (lang === 'Arabic') return `قبل ${arabic(days, 'يوم', 'يومين', 'أيام', 'يومًا')}`;
    return {
      English: `${days} d ago`,
      French: `il y a ${days} j`,
      Spanish: `hace ${days} d`,
      German: `vor ${days} Tg.`,
      Dutch: `${days} dgn. geleden`,
    }[lang as Exclude<AgoLanguage, 'Arabic'>];
  }
  return when.toLocaleDateString(localeFor(language), { day: '2-digit', month: '2-digit', year: 'numeric' });
}
