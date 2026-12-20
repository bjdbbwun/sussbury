import type { CSSProperties, ReactNode } from 'react';
import { NavIcon } from './HomeNeon';

/* ---------------------------------------------------------------------------
   The scan screen: the field with the globe, the result card with its own
   illustration panel, the coloured verdict banner, the reasons the engine
   returned, and one full-width action.

   Nothing here is invented: the verdict word, the risk word, the preview and
   the reasons all arrive as props from the same engine payload the check
   screen uses. With no result yet the card keeps its shape and says so.
--------------------------------------------------------------------------- */

const BG = '#050A12';
const PANEL = 'rgba(255,255,255,0.07)';
const PANEL_BORDER = 'rgba(255,255,255,0.16)';
const TEXT = '#EAF2F2';
const MUTED = 'rgba(234,242,242,0.72)';
const FAINT = 'rgba(234,242,242,0.52)';
const GREEN = '#22E07A';
const TEAL = '#17C7C7';
const AMBER = '#E8A93A';
const RED = '#E11D2E';

export type ScanVerdict = 'dangerous' | 'suspicious' | 'safe' | 'unknown';

interface Labels {
  title: string;
  hero: string;
  placeholder: string;
  scan: string;
  reasons: string;
  empty: string;
  action: string;
  nav: string[];
}

const LABELS: Record<string, Labels> = {
  Arabic: {
    hero: 'افحص رابطاً قبل أن تفتحه',
    title: 'افحص',
    placeholder: 'الصق الرابط هنا',
    scan: 'افحص',
    reasons: 'الأسباب',
    empty: 'لا نتيجة بعد. الصق رابطاً أو رسالة لنفحصها.',
    action: 'ما العمل الآن',
    nav: ['الرئيسية', 'افحص', 'العائلة', 'السجل', 'الإعدادات'],
  },
  English: {
    hero: 'Check a link before you open it',
    title: 'Check',
    placeholder: 'Paste the link here',
    scan: 'Check',
    reasons: 'Why',
    empty: 'No result yet. Paste a link or a message and we will check it.',
    action: 'What to do now',
    nav: ['Home', 'Check', 'Family', 'History', 'Settings'],
  },
  French: {
    hero: 'Vérifiez un lien avant de l’ouvrir',
    title: 'Vérifier',
    placeholder: 'Collez le lien ici',
    scan: 'Vérifier',
    reasons: 'Pourquoi',
    empty: 'Pas encore de résultat. Collez un lien ou un message.',
    action: 'Que faire maintenant',
    nav: ['Accueil', 'Vérifier', 'Famille', 'Historique', 'Réglages'],
  },
  German: {
    hero: 'Prüfe einen Link, bevor du ihn öffnest',
    title: 'Prüfen',
    placeholder: 'Link hier einfügen',
    scan: 'Prüfen',
    reasons: 'Warum',
    empty: 'Noch kein Ergebnis. Link oder Nachricht einfügen.',
    action: 'Was jetzt zu tun ist',
    nav: ['Start', 'Prüfen', 'Familie', 'Verlauf', 'Einstellungen'],
  },
  Spanish: {
    hero: 'Revisa un enlace antes de abrirlo',
    title: 'Revisar',
    placeholder: 'Pega el enlace aquí',
    scan: 'Revisar',
    reasons: 'Por qué',
    empty: 'Aún no hay resultado. Pega un enlace o un mensaje.',
    action: 'Qué hacer ahora',
    nav: ['Inicio', 'Revisar', 'Familia', 'Historial', 'Ajustes'],
  },
  Dutch: {
    hero: 'Controleer een link voordat je hem opent',
    title: 'Controleren',
    placeholder: 'Plak de link hier',
    scan: 'Controleren',
    reasons: 'Waarom',
    empty: 'Nog geen resultaat. Plak een link of een bericht.',
    action: 'Wat nu te doen',
    nav: ['Start', 'Controleren', 'Gezin', 'Geschiedenis', 'Instellingen'],
  },
};


const DARK = { bg: BG, panel: PANEL, border: PANEL_BORDER, text: TEXT, muted: MUTED, faint: FAINT, chip: 'rgba(255,255,255,0.05)', chipLine: 'rgba(255,255,255,0.09)', grid: 'rgba(255,255,255,0.04)', edge: 'rgba(6,12,20,0)', streak: 'linear-gradient(100deg, transparent 32%, rgba(150,255,220,0.07) 44%, rgba(170,255,230,0.16) 50%, rgba(150,255,220,0.05) 57%, transparent 70%)' };
const LIGHT = { bg: '#F4F7F6', panel: 'rgba(10,22,28,0.05)', border: 'rgba(10,22,28,0.14)', text: '#0A161C', muted: 'rgba(10,22,28,0.72)', faint: 'rgba(10,22,28,0.52)', chip: 'rgba(10,22,28,0.05)', chipLine: 'rgba(10,22,28,0.12)', grid: 'rgba(10,22,28,0.05)', edge: 'rgba(244,247,246,0)', streak: 'linear-gradient(100deg, transparent 32%, rgba(23,199,199,0.05) 44%, rgba(23,199,199,0.12) 50%, rgba(23,199,199,0.04) 57%, transparent 70%)' };

const VERDICT_WORD: Record<string, Record<ScanVerdict, string>> = {
  Arabic: { dangerous: 'خطر', suspicious: 'خطر', safe: 'سالم', unknown: 'لم نتأكد' },
  English: { dangerous: 'Danger', suspicious: 'Suspicious', safe: 'Safe', unknown: 'Unconfirmed' },
  French: { dangerous: 'Danger', suspicious: 'Douteux', safe: 'Sûr', unknown: 'Non confirmé' },
  German: { dangerous: 'Gefahr', suspicious: 'Verdächtig', safe: 'Sicher', unknown: 'Unbestätigt' },
  Spanish: { dangerous: 'Peligro', suspicious: 'Dudoso', safe: 'Seguro', unknown: 'Sin confirmar' },
  Dutch: { dangerous: 'Gevaar', suspicious: 'Verdacht', safe: 'Veilig', unknown: 'Onbevestigd' },
};

const ICON = {
  back: 'M14.5 5.5 8 12l6.5 6.5',
  globe: 'M12 3.4a8.6 8.6 0 1 0 0 17.2 8.6 8.6 0 0 0 0-17.2Zm0 0c2.4 2 3.6 5 3.6 8.6s-1.2 6.6-3.6 8.6c-2.4-2-3.6-5-3.6-8.6S9.6 5.4 12 3.4ZM4 12h16',
  arrow: 'M9.5 6.5 15 12l-5.5 5.5',
  shield: 'M12 3.6 5.4 6v5.4c0 3.6 2.7 6.6 6.6 7.9 3.9-1.3 6.6-4.3 6.6-7.9V6L12 3.6Z',
};

function verdictColour(v: ScanVerdict) {
  return v === 'dangerous' ? RED : v === 'suspicious' ? AMBER : v === 'safe' ? GREEN : TEAL;
}

function Panel({ children, className = '', style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <div
      className={`relative ${className}`}
      style={{
        borderRadius: 20,
        background: PANEL,
        border: `1px solid ${PANEL_BORDER}`,
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.12), inset 0 0 34px -18px rgba(34,224,122,0.55), 0 18px 34px -28px rgba(0,0,0,0.9)',
        ...style,
      }}
    >
      {children}
    </div>
  );
}

function Glyph({ d, colour = MUTED, size = 13, width = 1.6 }: { d: string; colour?: string; size?: number; width?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d={d} stroke={colour} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export interface ScanNeonProps {
  language: string;
  /** null until a check has run */
  verdict: ScanVerdict | null;
  verdictWord?: string;
  riskWord?: string;
  preview?: string;
  meta?: string[];
  reasons?: string[];
  theme?: 'dark' | 'light';
  className?: string;
}

export function ScanNeon({ language, verdict, verdictWord = '', riskWord = '', preview = '', meta = [], reasons = [], theme = 'dark', className = '' }: ScanNeonProps) {
  const P = theme === 'light' ? LIGHT : DARK;
  const labels = LABELS[language] ?? LABELS.English;
  const colour = verdict ? verdictColour(verdict) : TEAL;
  const word = verdict ? (VERDICT_WORD[language] ?? VERDICT_WORD.English)[verdict] : '';

  return (
    <section
      dir={language === 'Arabic' ? 'rtl' : 'ltr'}
      className={`flex w-full flex-col ${className}`}
      style={{ background: P.bg, color: P.text, height: '100%', minHeight: 844, fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif' }}
    >
      <div className="relative flex-1 overflow-y-auto px-3.5 pb-5 pt-3">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-[-25%] top-[64px] h-[210px]"
          style={{
            transform: 'rotate(-11deg)',
            background: P.streak,
          }}
        />

        {/* Header */}
        <div className="relative flex items-center justify-between">
          <button type="button" className="inline-flex h-9 w-9 items-center justify-center" style={{ borderRadius: 12, background: P.panel, border: `1px solid ${P.border}` }} aria-label="back">
            <Glyph d={ICON.back} colour={P.text} size={15} />
          </button>
          <p className="text-[18px]" style={{ fontWeight: 500 }}>{labels.title}</p>
          <span className="inline-flex h-9 w-9 items-center justify-center" style={{ borderRadius: 12, background: P.chip, border: `1px solid ${P.chipLine}` }}>
            <Glyph d={ICON.shield} colour={P.muted} size={14} />
          </span>
        </div>

        {/* The field sits inside the lit band, the way his does */}
        <Panel className="relative mt-3.5 overflow-hidden">
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-[150px]"
            style={{ background: `radial-gradient(120% 90% at 50% -20%, rgba(23,199,199,0.30), rgba(5,10,18,0) 70%)` }}
          />
          <div className="relative px-3.5 pb-3.5 pt-4">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-full" style={{ background: 'rgba(23,199,199,0.14)', border: '1px solid rgba(23,199,199,0.45)' }}>
                <Glyph d={ICON.shield} colour={TEAL} size={16} />
              </span>
              <p className="text-[16px]" style={{ fontWeight: 500 }}>{labels.hero}</p>
            </div>

            <div className="mt-3 flex h-[48px] items-center gap-2.5 px-3" style={{ borderRadius: 14, background: P.chip, border: `1px solid ${P.border}` }}>
              <Glyph d={ICON.globe} colour={P.muted} size={16} width={1.4} />
              <span className="min-w-0 flex-1 truncate text-[14px]" style={{ color: P.faint }}>{labels.placeholder}</span>
              <span
                className="inline-flex h-8 items-center justify-center px-3 text-[13px]"
                style={{ borderRadius: 10, background: `linear-gradient(180deg, ${GREEN}, #10A85C)`, color: '#04120B', fontWeight: 600 }}
              >
                {labels.scan}
              </span>
            </div>
          </div>
        </Panel>

        {!verdict ? (
          <Panel className="mt-3.5 px-4 py-10 text-center">
            <p className="text-[13.5px]" style={{ color: P.muted }}>{labels.empty}</p>
          </Panel>
        ) : (
          <Panel className="mt-3.5 overflow-hidden">
            {/* its own illustration, then the verdict inside the same card */}
            <div
              className="relative overflow-hidden p-3.5"
              style={{ background: `radial-gradient(90% 120% at 50% 0%, ${colour}26, ${P.edge} 70%)` }}
            >
              <div
                aria-hidden="true"
                className="absolute inset-0"
                style={{ backgroundImage: `linear-gradient(${P.grid} 1px, transparent 1px), linear-gradient(90deg, ${P.grid} 1px, transparent 1px)`, backgroundSize: '24px 24px' }}
              />
              <div className="relative flex justify-center">
                <svg width="188" height="120" viewBox="0 0 180 130" aria-hidden="true" style={{ filter: `drop-shadow(0 0 18px ${colour}55)` }}>
                  {[56, 44, 32].map((r, i) => (
                    <circle key={r} cx="90" cy="66" r={r} fill="none" stroke={colour} strokeOpacity={0.26 + i * 0.14} strokeWidth={i === 2 ? 1.8 : 1.3} />
                  ))}
                  <circle cx="90" cy="66" r="22" fill={`${colour}2E`} stroke={colour} strokeOpacity="0.85" strokeWidth="1.6" />
                  <path d={ICON.shield} fill="none" stroke={colour} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" transform="translate(78 54) scale(1.05)" />
                </svg>
              </div>
              {preview && (
                <p
                  className={`relative mt-3 ${language === 'Arabic' ? 'text-[14.5px] leading-[1.75]' : 'text-[13.5px] leading-[1.6]'}`}
                  style={{ color: P.text, wordBreak: 'break-word', fontFamily: language === 'Arabic' ? 'inherit' : 'ui-monospace, SFMono-Regular, Menlo, monospace' }}
                >
                  {preview}
                </p>
              )}
            </div>

            <div className="px-3.5 pb-3.5 pt-3">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full" style={{ background: `${colour}22`, border: `1px solid ${colour}66` }}>
                  <Glyph d={ICON.shield} colour={colour} size={13} />
                </span>
                <span className="text-[15px]" style={{ color: colour, fontWeight: 600 }}>{word || verdictWord}</span>
                {riskWord && (
                  <span className="px-2 py-[3px] text-[11.5px]" style={{ borderRadius: 999, background: P.chip, border: `1px solid ${P.border}`, color: P.muted }}>
                    {riskWord}
                  </span>
                )}
              </div>

              {reasons.length > 0 && (
                <ul className="mt-3.5 space-y-2.5">
                  {reasons.slice(0, 3).map((r, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="mt-[6px] inline-block shrink-0 rounded-full" style={{ width: 5, height: 5, background: colour }} />
                      <span className="text-[13.5px] leading-[1.45]" style={{ color: P.text }}>{r}</span>
                    </li>
                  ))}
                </ul>
              )}

              {meta.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {meta.slice(0, 4).map((m) => (
                    <span key={m} className="px-2 py-0.5 text-[11px]" style={{ borderRadius: 7, background: P.chip, border: `1px solid ${P.chipLine}`, color: P.muted }}>{m}</span>
                  ))}
                </div>
              )}

              <button
                type="button"
                className="mt-3.5 flex h-[50px] w-full items-center justify-center text-[15px]"
                style={{
                  borderRadius: 14,
                  background: `linear-gradient(180deg, ${GREEN} 0%, #12B765 55%, #0C8F4E 100%)`,
                  color: '#04120B',
                  fontWeight: 600,
                  boxShadow: '0 0 26px -8px rgba(34,224,122,0.6), inset 0 1px 0 rgba(255,255,255,0.45)',
                }}
              >
                {labels.action}
              </button>
            </div>
          </Panel>
        )}
      </div>

      {/* Rail */}
      <div className="flex items-center justify-between px-2 pb-2 pt-1">
        {labels.nav.map((label, index) => (
          <div key={label} className="flex flex-1 flex-col items-center gap-1">
            <NavIcon index={index} active={index === 1} />
            <span className="text-[11.5px]" style={{ color: index === 1 ? GREEN : P.faint }}>{label}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
