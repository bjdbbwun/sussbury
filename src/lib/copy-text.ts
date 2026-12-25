// ---------------------------------------------------------------------------
// Copying what was checked.
//
// A person who has just been told a number is dangerous wants to send that
// number to someone: their bank, their family, the police. So the value that was
// checked is copyable, on the verdict and on every history row, and the screen
// says "copied" for a moment so the press is not a guess.
//
// navigator.clipboard needs a secure context and a permission, and it is missing
// on older browsers and inside some in-app webviews. The old execCommand path is
// kept for exactly those, because a copy button that does nothing on the phone
// someone actually owns is worse than no button.
// ---------------------------------------------------------------------------

export type CopyLanguage = 'ar' | 'en' | 'fr' | 'es' | 'de' | 'nl';

const WORDS: Record<CopyLanguage, { copy: string; copied: string; copyFull: string; share: string; sharing: string; shareFailed: string; appName: string; back: string }> = {
  ar: { copy: 'نسخ', copied: 'تم النسخ', copyFull: 'نسخ النص كاملًا', share: 'مشاركة', sharing: 'نجهّز الصورة…', shareFailed: 'تعذّر إنشاء الصورة', appName: 'سوسبري', back: 'رجوع' },
  en: { copy: 'Copy', copied: 'Copied', copyFull: 'Copy the full text', share: 'Share', sharing: 'Preparing the picture…', shareFailed: 'The picture could not be made', appName: 'Sussbury', back: 'Back' },
  fr: { copy: 'Copier', copied: 'Copié', copyFull: 'Copier tout le texte', share: 'Partager', sharing: 'Préparation de l’image…', shareFailed: 'L’image n’a pas pu être créée', appName: 'Sussbury', back: 'Retour' },
  es: { copy: 'Copiar', copied: 'Copiado', copyFull: 'Copiar todo el texto', share: 'Compartir', sharing: 'Preparando la imagen…', shareFailed: 'No se pudo crear la imagen', appName: 'Sussbury', back: 'Volver' },
  de: { copy: 'Kopieren', copied: 'Kopiert', copyFull: 'Den ganzen Text kopieren', share: 'Teilen', sharing: 'Das Bild wird vorbereitet…', shareFailed: 'Das Bild konnte nicht erstellt werden', appName: 'Sussbury', back: 'Zurück' },
  nl: { copy: 'Kopiëren', copied: 'Gekopieerd', copyFull: 'De hele tekst kopiëren', share: 'Delen', sharing: 'De afbeelding wordt gemaakt…', shareFailed: 'De afbeelding kon niet worden gemaakt', appName: 'Sussbury', back: 'Terug' },
};

/** The line that travels with the picture, in the reader's language. */
const SHARE_LINES: Record<CopyLanguage, Record<'dangerous' | 'suspicious' | 'unknown', string>> = {
  ar: {
    dangerous: 'هذا الرابط خطر. لا تفتحه، وافحص قبل أن تفتح أي رابط.',
    suspicious: 'هذا الرابط مشبوه. افحص قبل ما تفتح.',
    unknown: 'تعذّر التحقق من هذا الرابط. لا تفتحه قبل أن تتأكد.',
  },
  en: {
    dangerous: 'This link is dangerous. Do not open it. Check before you open any link.',
    suspicious: 'This link is suspicious. Check before you open it.',
    unknown: 'This link could not be verified. Do not open it before you confirm.',
  },
  fr: {
    dangerous: 'Ce lien est dangereux. Ne l’ouvrez pas. Vérifiez avant d’ouvrir un lien.',
    suspicious: 'Ce lien est douteux. Vérifiez avant de l’ouvrir.',
    unknown: 'Ce lien n’a pas pu être vérifié. Ne l’ouvrez pas avant de confirmer.',
  },
  es: {
    dangerous: 'Este enlace es peligroso. No lo abras. Revisa antes de abrir cualquier enlace.',
    suspicious: 'Este enlace es sospechoso. Revísalo antes de abrirlo.',
    unknown: 'No se pudo verificar este enlace. No lo abras antes de confirmar.',
  },
  de: {
    dangerous: 'Dieser Link ist gefährlich. Öffne ihn nicht. Prüfe, bevor du einen Link öffnest.',
    suspicious: 'Dieser Link ist verdächtig. Prüfe ihn, bevor du ihn öffnest.',
    unknown: 'Dieser Link konnte nicht geprüft werden. Öffne ihn nicht, bevor du es bestätigt hast.',
  },
  nl: {
    dangerous: 'Deze link is gevaarlijk. Open hem niet. Controleer voordat je een link opent.',
    suspicious: 'Deze link is verdacht. Controleer hem voordat je hem opent.',
    unknown: 'Deze link kon niet worden gecontroleerd. Open hem niet voordat je het zeker weet.',
  },
};

export function shareLineFor(tone: string, language: string): string {
  const lang = (WORDS as Record<string, unknown>)[String(language)] ? (String(language) as CopyLanguage) : 'en';
  const key = tone === 'dangerous' ? 'dangerous' : tone === 'unknown' ? 'unknown' : 'suspicious';
  return SHARE_LINES[lang][key];
}

export function copyWords(language: string): { copy: string; copied: string; copyFull: string; share: string; sharing: string; shareFailed: string; appName: string; back: string } {
  return WORDS[(String(language) as CopyLanguage)] ?? WORDS.en;
}

/**
 * Put text on the clipboard, or say it did not work.
 *
 * The modern API first; the old one only when the modern one is missing or
 * refuses. A silent failure is the one outcome that must not happen, because the
 * screen would then claim a copy that never happened.
 */
export async function copyText(text: string): Promise<boolean> {
  const value = String(text ?? '');
  if (!value) return false;

  const legacy = (): boolean => {
    if (typeof document === 'undefined') return false;
    const area = document.createElement('textarea');
    area.value = value;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '-1000px';
    area.style.opacity = '0';
    document.body.appendChild(area);
    try {
      area.select();
      area.setSelectionRange(0, value.length);
      return document.execCommand('copy');
    } catch {
      return false;
    } finally {
      document.body.removeChild(area);
    }
  };

  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    /* permission denied, or no secure context: the old path is next */
  }
  return legacy();
}
