// The four verdicts, said in words, once.
//
// A verdict is never a colour on its own: the card, the history row and the
// shared screen all print a word for the same result. When those tables drifted
// apart, one check read "خطر" on the card and "لم نتأكد" in the history, and a
// green card said "سالم" for a message nothing had actually cleared. So the
// words live here, and every screen reads them from here.
//
// Three of the words are deliberately careful:
//
// - `safe` is not "safe" and it is not green. It means the checks ran and found
//   no evidence either way, which is a fact about our search, not about the
//   site. The word says exactly that.
// - `verified` is the only green one, and it is never a verdict on its own: it
//   is the domain, proven to belong to the name it carries. When it appears it
//   means something, because nothing else earns it.
// - `suspicious` is its own word, never the word for danger, so a middle result
//   cannot borrow the alarm of the worst one.

export type VerdictKey = 'dangerous' | 'suspicious' | 'safe' | 'verified' | 'unknown';

export const VERDICT_WORDS: Record<string, Record<VerdictKey, string>> = {
  Arabic: {
    dangerous: 'خطر',
    suspicious: 'مشبوه',
    // Not "سالم": nothing here established that the message is safe.
    safe: 'لم نجد دليلًا',
    // The green word, and only for a domain proven to belong to its name.
    verified: 'موثق',
    unknown: 'تعذر التحقق',
  },
  English: {
    dangerous: 'Danger',
    suspicious: 'Suspicious',
    safe: 'We found no evidence',
    verified: 'Verified',
    unknown: 'Could not verify',
  },
  French: {
    dangerous: 'Danger',
    suspicious: 'Douteux',
    safe: 'Aucune preuve trouvée',
    verified: 'Vérifié',
    unknown: 'Vérification impossible',
  },
  Spanish: {
    dangerous: 'Peligro',
    suspicious: 'Dudoso',
    safe: 'No encontramos pruebas',
    verified: 'Verificado',
    unknown: 'No se pudo verificar',
  },
  German: {
    dangerous: 'Gefahr',
    suspicious: 'Verdächtig',
    safe: 'Kein Hinweis gefunden',
    verified: 'Bestätigt',
    unknown: 'Nicht prüfbar',
  },
  Dutch: {
    dangerous: 'Gevaar',
    suspicious: 'Verdacht',
    safe: 'Geen aanwijzing gevonden',
    verified: 'Geverifieerd',
    unknown: 'Niet te controleren',
  },
};

/** The word for one verdict in one language, English when the language is new. */
export function verdictWord(verdict: VerdictKey, language: string, verified = false): string {
  const table = VERDICT_WORDS[language] ?? VERDICT_WORDS.English;
  // A quiet scan is the grey word. The green one belongs to the domain being
  // proven, which is a fact the scan carries and this table cannot invent.
  if (verdict === 'safe' && verified) return table.verified;
  return table[verdict];
}
