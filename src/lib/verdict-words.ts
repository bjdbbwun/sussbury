// The four verdicts, said in words, once.
//
// A verdict is never a colour on its own: the card, the history row and the
// shared screen all print a word for the same result. When those tables drifted
// apart, one check read "خطر" on the card and "لم نتأكد" in the history, and a
// green card said "سالم" for a message nothing had actually cleared. So the
// words live here, and every screen reads them from here.
//
// Two of the words are deliberately careful:
//
// - `safe` is not "safe". A green result means the checks ran and none of them
//   found a known warning sign. The word says that, and nothing more.
// - `suspicious` is its own word, never the word for danger, so a middle result
//   cannot borrow the alarm of the worst one.

export type VerdictKey = 'dangerous' | 'suspicious' | 'safe' | 'unknown';

export const VERDICT_WORDS: Record<string, Record<VerdictKey, string>> = {
  Arabic: {
    dangerous: 'خطر',
    suspicious: 'مشبوه',
    // Not "سالم": nothing here established that the message is safe.
    safe: 'ما لقيناش شي حاجة',
    unknown: 'تعذر التحقق',
  },
  English: {
    dangerous: 'Danger',
    suspicious: 'Suspicious',
    safe: 'Nothing found',
    unknown: 'Could not verify',
  },
  French: {
    dangerous: 'Danger',
    suspicious: 'Douteux',
    safe: 'Rien trouvé',
    unknown: 'Vérification impossible',
  },
  Spanish: {
    dangerous: 'Peligro',
    suspicious: 'Dudoso',
    safe: 'Nada encontrado',
    unknown: 'No se pudo verificar',
  },
  German: {
    dangerous: 'Gefahr',
    suspicious: 'Verdächtig',
    safe: 'Nichts gefunden',
    unknown: 'Nicht prüfbar',
  },
  Dutch: {
    dangerous: 'Gevaar',
    suspicious: 'Verdacht',
    safe: 'Niets gevonden',
    unknown: 'Niet te controleren',
  },
};

/** The word for one verdict in one language, English when the language is new. */
export function verdictWord(verdict: VerdictKey, language: string): string {
  const table = VERDICT_WORDS[language] ?? VERDICT_WORDS.English;
  return table[verdict];
}
