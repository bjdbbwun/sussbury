import type { Language } from './copy';

// The settings screen's own words, in the six languages. The screen is rebuilt
// on the design system in the next phase; its words move here now so that a
// French or German account never reads an English label.
export interface SettingsCopy {
  title: string;
  account: string;
  language: string;
  appearance: string;
  light: string;
  dark: string;
  help: string;
  logout: string;
  you: string;
}

export const settingsCopy: Record<Language, SettingsCopy> = {
  English: { title: 'Settings', account: 'Account', language: 'Language', appearance: 'Appearance', light: 'Light', dark: 'Dark', help: 'Help', logout: 'Log out', you: 'You' },
  Arabic: { title: 'الإعدادات', account: 'الحساب', language: 'اللغة', appearance: 'المظهر', light: 'فاتح', dark: 'غامق', help: 'المساعدة', logout: 'تسجيل الخروج', you: 'أنت' },
  French: { title: 'Réglages', account: 'Compte', language: 'Langue', appearance: 'Apparence', light: 'Clair', dark: 'Sombre', help: 'Aide', logout: 'Se déconnecter', you: 'Vous' },
  Spanish: { title: 'Ajustes', account: 'Cuenta', language: 'Idioma', appearance: 'Apariencia', light: 'Claro', dark: 'Oscuro', help: 'Ayuda', logout: 'Cerrar sesión', you: 'Tú' },
  German: { title: 'Einstellungen', account: 'Konto', language: 'Sprache', appearance: 'Darstellung', light: 'Hell', dark: 'Dunkel', help: 'Hilfe', logout: 'Abmelden', you: 'Du' },
  Dutch: { title: 'Instellingen', account: 'Account', language: 'Taal', appearance: 'Weergave', light: 'Licht', dark: 'Donker', help: 'Help', logout: 'Afmelden', you: 'Jij' },
};
