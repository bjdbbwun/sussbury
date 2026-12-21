import { useEffect, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { NavIcon } from './HomeNeon';
import { DANGER_TEXT } from '../lib/neon-colors';
import { getAuthHeaders } from '../lib/api';
import type { Language } from '../i18n';

/* ---------------------------------------------------------------------------
   Settings, in the same language as the rest.

   Nothing here is a preference the app cannot honour: the language, the theme,
   the account, what is kept of a check, and the two ways out. Every value shown
   is one the app already holds.
--------------------------------------------------------------------------- */

const BG = 'var(--nb-bg)';
const PANEL = 'var(--nb-panel)';
const PANEL_BORDER = 'var(--nb-border)';
const TEXT = 'var(--nb-text)';
const MUTED = 'var(--nb-muted)';
const FAINT = 'var(--nb-faint)';
const AMBER = '#FF8A3D';
// The identity is navy and gold; green stays the word for safe. Gold is the
// action colour (buttons, the active rail item, the rings) and the hairline
// accent. It is deliberately far from the orange that means suspicious.
const GOLD = 'var(--nb-gold)';
const GOLD_BRIGHT = 'var(--nb-gold-bright)';
const GOLD_DEEP = 'var(--nb-gold-deep)';
const GOLD_SOFT = 'var(--nb-gold-soft)';
const GREEN = '#22E07A';

interface Labels {
  title: string;
  account: string;
  language: string;
  appearance: string;
  dark: string;
  light: string;
  privacy: string;
  keepsTitle: string;
  keepsBody: string;
  notKeptTitle: string;
  notKeptBody: string;
  help: string;
  signOut: string;
  deleteAccount: string;
  learning: string;
  learningTotal: string;
  learningWrong: string;
  learningEmpty: string;
  nav: string[];
}

const LABELS: Record<string, Labels> = {
  Arabic: {
    title: 'الإعدادات', account: 'الحساب', language: 'اللغة', appearance: 'المظهر',
    dark: 'داكن', light: 'فاتح', privacy: 'الخصوصية',
    keepsTitle: 'ما يُحفظ', keepsBody: 'نتيجة الفحص، ونوعه، ومعاينة قصيرة، والتاريخ.',
    notKeptTitle: 'ما لا يُحفظ', notKeptBody: 'الرسالة نفسها لا تُخزَّن ولا تُسجَّل.',
    help: 'المساعدة', signOut: 'تسجيل الخروج', deleteAccount: 'حذف الحساب',
    learning: 'التعلم', learningTotal: 'مثال محفوظ', learningWrong: 'قالوا إننا أخطأنا', learningEmpty: 'لا يوجد مثال بعد. أجب تحت أي نتيجة، وسيُحفظ أول مثال.',
    nav: ['الرئيسية', 'افحص', 'العائلة', 'السجل', 'الإعدادات'],
  },
  English: {
    title: 'Settings', account: 'Account', language: 'Language', appearance: 'Appearance',
    dark: 'Dark', light: 'Light', privacy: 'Privacy',
    keepsTitle: 'What is kept', keepsBody: 'The verdict, what kind of check it was, a short preview, and the time.',
    notKeptTitle: 'What is not kept', notKeptBody: 'The message itself is not stored or logged.',
    help: 'Help', signOut: 'Sign out', deleteAccount: 'Delete account',
    learning: 'Learning', learningTotal: 'examples we keep', learningWrong: 'said we were wrong', learningEmpty: 'No example yet. Answer under a result and the first one arrives.',
    nav: ['Home', 'Check', 'Family', 'History', 'Settings'],
  },
  French: {
    title: 'Réglages', account: 'Compte', language: 'Langue', appearance: 'Apparence',
    dark: 'Sombre', light: 'Clair', privacy: 'Confidentialité',
    keepsTitle: 'Ce qui est gardé', keepsBody: 'Le verdict, le type de vérification, un court aperçu et la date.',
    notKeptTitle: 'Ce qui ne l’est pas', notKeptBody: 'Le message lui-même n’est ni stocké ni journalisé.',
    help: 'Aide', signOut: 'Se déconnecter', deleteAccount: 'Supprimer le compte',
    learning: 'Apprentissage', learningTotal: 'exemples gardés', learningWrong: 'ont dit que nous avions tort', learningEmpty: 'Aucun exemple pour l’instant. Répondez sous un résultat.',
    nav: ['Accueil', 'Vérifier', 'Famille', 'Historique', 'Réglages'],
  },
  German: {
    title: 'Einstellungen', account: 'Konto', language: 'Sprache', appearance: 'Darstellung',
    dark: 'Dunkel', light: 'Hell', privacy: 'Privatsphäre',
    keepsTitle: 'Was gespeichert wird', keepsBody: 'Das Ergebnis, die Art der Prüfung, eine kurze Vorschau und die Zeit.',
    notKeptTitle: 'Was nicht gespeichert wird', notKeptBody: 'Die Nachricht selbst wird nicht gespeichert und nicht protokolliert.',
    help: 'Hilfe', signOut: 'Abmelden', deleteAccount: 'Konto löschen',
    learning: 'Lernen', learningTotal: 'gespeicherte Beispiele', learningWrong: 'sagten, wir lagen falsch', learningEmpty: 'Noch kein Beispiel. Antworte unter einem Ergebnis.',
    nav: ['Start', 'Prüfen', 'Familie', 'Verlauf', 'Einstellungen'],
  },
  Spanish: {
    title: 'Ajustes', account: 'Cuenta', language: 'Idioma', appearance: 'Apariencia',
    dark: 'Oscuro', light: 'Claro', privacy: 'Privacidad',
    keepsTitle: 'Qué se guarda', keepsBody: 'El resultado, el tipo de comprobación, una vista corta y la fecha.',
    notKeptTitle: 'Qué no se guarda', notKeptBody: 'El mensaje en sí no se almacena ni se registra.',
    help: 'Ayuda', signOut: 'Cerrar sesión', deleteAccount: 'Eliminar cuenta',
    learning: 'Aprendizaje', learningTotal: 'ejemplos guardados', learningWrong: 'dijeron que nos equivocamos', learningEmpty: 'Aún no hay ejemplos. Responde bajo un resultado.',
    nav: ['Inicio', 'Comprobar', 'Familia', 'Historial', 'Ajustes'],
  },
  Dutch: {
    title: 'Instellingen', account: 'Account', language: 'Taal', appearance: 'Weergave',
    dark: 'Donker', light: 'Licht', privacy: 'Privacy',
    keepsTitle: 'Wat wordt bewaard', keepsBody: 'Het oordeel, het soort controle, een korte voorbeeldtekst en de tijd.',
    notKeptTitle: 'Wat niet wordt bewaard', notKeptBody: 'Het bericht zelf wordt niet opgeslagen en niet gelogd.',
    help: 'Help', signOut: 'Afmelden', deleteAccount: 'Account verwijderen',
    learning: 'Leren', learningTotal: 'bewaarde voorbeelden', learningWrong: 'zeiden dat we fout zaten', learningEmpty: 'Nog geen voorbeeld. Antwoord onder een resultaat.',
    nav: ['Start', 'Controle', 'Familie', 'Logboek', 'Instellingen'],
  },
};

const ICON = {
  shield: 'M12 3.6 5.4 6v5.4c0 3.6 2.7 6.6 6.6 7.9 3.9-1.3 6.6-4.3 6.6-7.9V6L12 3.6Z',
  chevron: 'M9.5 6.5 15 12l-5.5 5.5',
  check: 'm5.5 12.5 4.2 4.2 8.8-9.4',
  lock: 'M7.6 10.4V8.2a4.4 4.4 0 0 1 8.8 0v2.2M5.8 10.4h12.4v8.2H5.8v-8.2Z',
};

function Glyph({ d, colour = MUTED, size = 13, width = 1.6 }: { d: string; colour?: string; size?: number; width?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d={d} stroke={colour} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Panel({ children, className = '', style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <div className={className} style={{ borderRadius: 20, background: PANEL, border: `1px solid ${PANEL_BORDER}`, boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.08)', ...style }}>
      {children}
    </div>
  );
}

const LANGUAGE_LABELS: { id: Language; label: string }[] = [
  { id: 'Arabic', label: 'العربية' },
  { id: 'English', label: 'English' },
  { id: 'French', label: 'Français' },
  { id: 'German', label: 'Deutsch' },
  { id: 'Spanish', label: 'Español' },
  { id: 'Dutch', label: 'Nederlands' },
];

export interface SettingsNeonProps {
  language: Language;
  theme?: 'dark' | 'light';
  name?: string;
  email?: string;
  className?: string;
  /** The rail is the navigation, so each item knows where it goes. */
  onNav?: (index: number) => void;
  /** The rows do their real work: the language, the theme, and the two ways out. */
  onLanguage?: (language: Language) => void;
  onTheme?: (theme: 'dark' | 'light') => void;
  onHelp?: () => void;
  onSignOut?: () => void;
  onDelete?: () => void;
}

export function SettingsNeon({ language, theme = 'dark', name = '', email = '', className = '', onNav, onLanguage, onTheme, onHelp, onSignOut, onDelete }: SettingsNeonProps) {
  const labels = LABELS[language] ?? LABELS.Arabic;
  // Two counts, read from the server: the screen never guesses how many examples
  // exist, and it says zero when the answer is zero.
  const [stats, setStats] = useState<{ total: number; agreed: number; disagreed: number } | null>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const headers = await getAuthHeaders();
        const response = await fetch('/api/v1/learning/stats', { headers });
        if (!response.ok) return;
        const payload = await response.json();
        if (!cancelled && typeof payload?.total === 'number') {
          setStats({ total: payload.total, agreed: payload.agreed ?? 0, disagreed: payload.disagreed ?? 0 });
        }
      } catch {
        /* a count that cannot be read stays absent rather than invented */
      }
    })();
    return () => { cancelled = true; };
  }, []);
  const initial = (name || email || 'S').slice(0, 1).toUpperCase();

  return (
    <section
      dir={language === 'Arabic' ? 'rtl' : 'ltr'}
      className={`flex w-full flex-col ${className}`}
      style={{ background: BG, color: TEXT, height: '100%', minHeight: 844, fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif' }}
    >
      <div className="relative flex-1 overflow-y-auto px-3.5 pb-24 pt-3 lg:mx-auto lg:w-full lg:max-w-[900px]">
        <div className="relative flex items-center justify-between">
          <p className="text-[20px]" style={{ fontWeight: 500 }}>{labels.title}</p>
          <span className="inline-flex h-9 w-9 items-center justify-center" style={{ borderRadius: 12, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.12)' }}>
            <Glyph d={ICON.shield} colour={MUTED} size={14} />
          </span>
        </div>

        {/* Account: the real identity on this device, nothing more. */}
        <Panel className="mt-3.5 flex items-center gap-3 px-4 py-3">
          <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[16px]" style={{ background: GOLD_SOFT, border: '1px solid rgba(217,174,85,0.38)', color: GOLD, fontWeight: 600 }}>
            {initial}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px]" style={{ color: FAINT }}>{labels.account}</p>
            <p dir="auto" className="mt-0.5 truncate text-[15px]" style={{ fontWeight: 500 }}>{name || email}</p>
            {name && email ? (
              <p dir="ltr" className="mt-0.5 truncate text-[12px]" style={{ color: FAINT, textAlign: 'start' }}>{email}</p>
            ) : null}
          </div>
        </Panel>

        {/* Language: the six the app speaks, the current one marked. */}
        <p className="mt-4 px-1 text-[12px]" style={{ color: FAINT }}>{labels.language}</p>
        <Panel className="mt-1.5 overflow-hidden">
          <div className="grid grid-cols-3 gap-2 p-3">
            {LANGUAGE_LABELS.map((entry) => {
              const active = entry.id === language;
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => onLanguage?.(entry.id as Language)}
                  className="flex items-center justify-between px-3 py-2 text-[13.5px]"
                  style={{
                    borderRadius: 12,
                    background: active ? 'rgba(217,174,85,0.12)' : 'rgba(255,255,255,0.04)',
                    border: `1px solid ${active ? 'rgba(34,224,122,0.42)' : 'rgba(255,255,255,0.10)'}`,
                    color: active ? GOLD : TEXT,
                  }}
                >
                  <span>{entry.label}</span>
                  {active ? <Glyph d={ICON.check} colour={GOLD} size={13} width={2} /> : null}
                </button>
              );
            })}
          </div>
        </Panel>

        {/* Appearance: two, and the one in use is the one marked. */}
        <p className="mt-4 px-1 text-[12px]" style={{ color: FAINT }}>{labels.appearance}</p>
        <Panel className="mt-1.5 flex items-center gap-2 p-2">
          {(['dark', 'light'] as const).map((mode) => {
            const active = theme === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => onTheme?.(mode)}
                className="flex flex-1 items-center justify-center gap-1.5 px-1 py-2.5 text-[13px]"
                style={{
                  borderRadius: 12,
                  background: active ? 'rgba(217,174,85,0.12)' : 'transparent',
                  border: `1px solid ${active ? 'rgba(34,224,122,0.42)' : 'transparent'}`,
                  color: active ? GOLD : MUTED,
                }}
              >
                <span className="inline-block rounded-full" style={{ width: 10, height: 10, background: mode === 'dark' ? '#0A121C' : '#F4F7F6', border: `1px solid ${active ? GOLD : 'rgba(255,255,255,0.3)'}` }} />
                {mode === 'dark' ? labels.dark : labels.light}
              </button>
            );
          })}
        </Panel>

        {/* Privacy: what a check leaves behind, in two plain lines. */}
        <p className="mt-4 px-1 text-[12px]" style={{ color: FAINT }}>{labels.privacy}</p>
        <Panel className="mt-1.5 px-4 py-3.5">
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 shrink-0"><Glyph d={ICON.lock} colour={GOLD} size={13} /></span>
            <div>
              <p className="text-[13px]" style={{ fontWeight: 500 }}>{labels.keepsTitle}</p>
              <p className="mt-1 text-[12.5px] leading-[1.6]" style={{ color: MUTED }}>{labels.keepsBody}</p>
            </div>
          </div>
          <div className="mt-3 flex items-start gap-2.5" style={{ borderTop: '1px solid rgba(255,255,255,0.09)', paddingTop: 12 }}>
            <span className="mt-0.5 shrink-0"><Glyph d={ICON.lock} colour={FAINT} size={13} /></span>
            <div>
              <p className="text-[13px]" style={{ fontWeight: 500 }}>{labels.notKeptTitle}</p>
              <p className="mt-1 text-[12.5px] leading-[1.6]" style={{ color: MUTED }}>{labels.notKeptBody}</p>
            </div>
          </div>
        </Panel>

        {/* The measure: how many examples exist, and how many say we were wrong.
            Two numbers and no text of anyone's, read from the same rows the
            export writes. */}
        <Panel className="mt-4 p-4">
          <div className="flex items-baseline justify-between">
            <p className="text-[14px]" style={{ color: TEXT }}>{labels.learning}</p>
            <span className="text-[11.5px]" style={{ color: FAINT }}>{stats ? stats.total : '—'}</span>
          </div>
          {stats && stats.total === 0 ? (
            <p className="mt-2 text-[12.5px] leading-[1.5]" style={{ color: MUTED }}>{labels.learningEmpty}</p>
          ) : (
            <div className="mt-3 grid grid-cols-2 gap-2">
              <div className="px-3 py-2.5" style={{ borderRadius: 14, background: 'rgba(34,224,122,0.07)', border: '1px solid rgba(34,224,122,0.22)' }}>
                <p className="tabular-nums text-[18px]" style={{ color: GOLD, fontWeight: 600 }}>{stats ? stats.total : '—'}</p>
                <p className="mt-1 text-[11.5px]" style={{ color: MUTED }}>{labels.learningTotal}</p>
              </div>
              <div className="px-3 py-2.5" style={{ borderRadius: 14, background: 'rgba(240,178,60,0.07)', border: '1px solid rgba(240,178,60,0.22)' }}>
                <p className="tabular-nums text-[18px]" style={{ color: AMBER, fontWeight: 600 }}>{stats ? stats.disagreed : '—'}</p>
                <p className="mt-1 text-[11.5px]" style={{ color: MUTED }}>{labels.learningWrong}</p>
              </div>
            </div>
          )}
        </Panel>

        {/* The ways out. */}
        <div className="mt-4 flex flex-col gap-2">
          <button type="button" onClick={onHelp} className="flex w-full items-center justify-between px-4 py-3" style={{ borderRadius: 18, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.10)' }}>
            <span className="text-[14px]">{labels.help}</span>
            <Glyph d={ICON.chevron} colour={FAINT} size={13} />
          </button>
          <button type="button" onClick={onSignOut} className="flex w-full items-center justify-between px-4 py-3" style={{ borderRadius: 18, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.10)' }}>
            <span className="text-[14px]">{labels.signOut}</span>
            <Glyph d={ICON.chevron} colour={FAINT} size={13} />
          </button>
          <button type="button" onClick={onDelete} className="flex w-full items-center justify-between px-4 py-3" style={{ borderRadius: 20, background: 'rgba(194,58,78,0.07)', border: `1px solid ${DANGER_TEXT}55` }}>
            <span className="text-[14px]" style={{ color: DANGER_TEXT }}>{labels.deleteAccount}</span>
            <Glyph d={ICON.chevron} colour={DANGER_TEXT} size={13} />
          </button>
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 flex items-center justify-between px-2 pb-2 pt-1 lg:mx-auto lg:w-full lg:max-w-[900px]" style={{ background: 'rgba(5,10,18,0.92)' }}>
        {labels.nav.map((label, index) => (
          <button key={label} type="button" onClick={() => onNav?.(index)} className="flex flex-1 flex-col items-center gap-1" style={{ background: 'transparent' }}>
            <NavIcon index={index} active={index === 4} />
            <span className="text-[11px]" style={{ color: index === 4 ? GOLD : FAINT }}>{label}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
