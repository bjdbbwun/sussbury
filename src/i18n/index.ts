import { copy, type Copy, type Language } from './copy';

export type { Copy, Language };

export const LANGUAGES: { id: Language; label: string; dir: 'ltr' | 'rtl' }[] = [
  { id: 'Arabic', label: 'العربية', dir: 'rtl' },
  { id: 'English', label: 'English', dir: 'ltr' },
  { id: 'French', label: 'Français', dir: 'ltr' },
  { id: 'Spanish', label: 'Español', dir: 'ltr' },
  { id: 'German', label: 'Deutsch', dir: 'ltr' },
  { id: 'Dutch', label: 'Nederlands', dir: 'ltr' },
];

const BY_TAG: Record<string, Language> = {
  ar: 'Arabic',
  en: 'English',
  fr: 'French',
  es: 'Spanish',
  de: 'German',
  nl: 'Dutch',
};

const LANGUAGE_KEY = 'sussbury_language_v2';
const THEME_KEY = 'sussbury_theme';

export function isLanguage(value: unknown): value is Language {
  return typeof value === 'string' && value in copy;
}

export function isRtl(language: Language): boolean {
  return language === 'Arabic';
}

/** The code the API is asked to answer in. */
export function languageCode(language: Language): 'ar' | 'en' | 'fr' | 'es' | 'de' | 'nl' {
  const entry = Object.entries(BY_TAG).find(([, id]) => id === language);
  return (entry?.[0] ?? 'en') as 'ar' | 'en' | 'fr' | 'es' | 'de' | 'nl';
}

/** The device's own language when it is one of the six, Arabic otherwise. */
export function detectLanguage(): Language {
  if (typeof navigator === 'undefined') return 'Arabic';
  const candidates = [navigator.language, ...(navigator.languages ?? [])];
  for (const candidate of candidates) {
    const tag = String(candidate || '').toLowerCase().slice(0, 2);
    if (BY_TAG[tag]) return BY_TAG[tag];
  }
  return 'Arabic';
}

export function loadLanguage(): Language {
  try {
    const saved = localStorage.getItem(LANGUAGE_KEY);
    if (isLanguage(saved)) return saved;
  } catch {
    /* storage blocked: the device language decides */
  }
  return detectLanguage();
}

export function saveLanguage(language: Language): void {
  try {
    localStorage.setItem(LANGUAGE_KEY, language);
  } catch {
    /* storage blocked: the choice lasts this session */
  }
}

export function loadTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    /* storage blocked: light is the default */
  }
  return 'light';
}

export function saveTheme(theme: 'light' | 'dark'): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    /* storage blocked: the choice lasts this session */
  }
}

export function copyFor(language: Language): Copy {
  return copy[language];
}
