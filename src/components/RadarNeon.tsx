import type { CSSProperties, ReactNode } from 'react';
import { NavIcon } from './HomeNeon';
import type { Language } from '../i18n';

/* ---------------------------------------------------------------------------
   The radar: one entry at a time.

   Everything on the card comes from the edition itself: the title, what it is,
   how it reaches you, the tell, what to do, the date and the source. The tell is
   the only block that gets the big type, because it is the line a person keeps
   and repeats. Nothing here is written by this screen.
--------------------------------------------------------------------------- */

const BG = 'var(--nb-bg)';
const PANEL = 'var(--nb-panel)';
const PANEL_BORDER = 'var(--nb-border)';
const TEXT = 'var(--nb-text)';
const MUTED = 'var(--nb-muted)';
const FAINT = 'var(--nb-faint)';
// The identity is navy and gold; green stays the word for safe. Gold is the
// action colour (buttons, the active rail item, the rings) and the hairline
// accent. It is deliberately far from the orange that means suspicious.
const GOLD = 'var(--nb-accent)';
const GOLD_BRIGHT = 'var(--nb-accent-bright)';
const GOLD_DEEP = 'var(--nb-accent-deep)';
const GOLD_SOFT = 'var(--nb-accent-soft)';
const GREEN = '#22E07A';

export type RadarRegion = 'MA' | 'GLOBAL';

export interface RadarEntry {
  id: string;
  region: RadarRegion;
  title: string;
  what: string;
  channel: string;
  tell: string;
  action: string;
  date: string;
  sources: string[];
}

interface Labels {
  title: string;
  updated: string;
  what: string;
  tell: string;
  channel: string;
  action: string;
  source: string;
  checkCta: string;
  of: string;
  regionMA: string;
  regionGlobal: string;
  nav: string[];
}

const LABELS: Record<string, Labels> = {
  Arabic: {
    title: 'الرادار', updated: 'آخر تحديث', what: 'ما هو', tell: 'العلامة',
    channel: 'كيف يصل', action: 'ما تفعله', source: 'المصدر',
    checkCta: 'هل وصلك رابط مثل هذا؟ افحصه', of: 'من',
    regionMA: 'المغرب', regionGlobal: 'عالمي',
    nav: ['الرئيسية', 'افحص', 'السجل', 'العائلة', 'الإعدادات'],
  },
  English: {
    title: 'Radar', updated: 'Last updated', what: 'What it is', tell: 'The tell',
    channel: 'How it reaches you', action: 'What to do', source: 'Source',
    checkCta: 'Got a link like this? Check it', of: 'of',
    regionMA: 'Morocco', regionGlobal: 'Worldwide',
    nav: ['Home', 'Check', 'Family', 'History', 'Settings'],
  },
  French: {
    title: 'Radar', updated: 'Dernière mise à jour', what: 'De quoi il s’agit', tell: 'Le signe',
    channel: 'Comment il arrive', action: 'Que faire', source: 'Source',
    checkCta: 'Un lien comme celui-ci ? Vérifiez-le', of: 'sur',
    regionMA: 'Maroc', regionGlobal: 'International',
    nav: ['Accueil', 'Vérifier', 'Famille', 'Historique', 'Réglages'],
  },
  German: {
    title: 'Radar', updated: 'Zuletzt aktualisiert', what: 'Worum es geht', tell: 'Das Erkennungszeichen',
    channel: 'Wie es ankommt', action: 'Was zu tun ist', source: 'Quelle',
    checkCta: 'So einen Link bekommen? Prüfen', of: 'von',
    regionMA: 'Marokko', regionGlobal: 'Weltweit',
    nav: ['Start', 'Prüfen', 'Familie', 'Verlauf', 'Einstellungen'],
  },
  Spanish: {
    title: 'Radar', updated: 'Última actualización', what: 'De qué se trata', tell: 'La señal',
    channel: 'Cómo llega', action: 'Qué hacer', source: 'Fuente',
    checkCta: '¿Te llegó un enlace así? Compruébalo', of: 'de',
    regionMA: 'Marruecos', regionGlobal: 'Mundial',
    nav: ['Inicio', 'Comprobar', 'Familia', 'Historial', 'Ajustes'],
  },
  Dutch: {
    title: 'Radar', updated: 'Laatst bijgewerkt', what: 'Wat het is', tell: 'Het teken',
    channel: 'Hoe het komt', action: 'Wat je doet', source: 'Bron',
    checkCta: 'Zo’n link gehad? Controleer hem', of: 'van',
    regionMA: 'Marokko', regionGlobal: 'Wereldwijd',
    nav: ['Start', 'Controle', 'Familie', 'Logboek', 'Instellingen'],
  },
};

const ICON = {
  shield: 'M12 3.6 5.4 6v5.4c0 3.6 2.7 6.6 6.6 7.9 3.9-1.3 6.6-4.3 6.6-7.9V6L12 3.6Z',
  chevron: 'M9.5 6.5 15 12l-5.5 5.5',
  globe: 'M12 3.6a8.4 8.4 0 1 0 0 16.8 8.4 8.4 0 0 0 0-16.8Zm0 0c-3.2 2.2-3.2 14.6 0 16.8m0-16.8c3.2 2.2 3.2 14.6 0 16.8M3.9 12h16.2',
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
    <div
      className={className}
      style={{
        borderRadius: 20,
        background: PANEL,
        border: `1px solid ${PANEL_BORDER}`,
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.08)',
        ...style,
      }}
    >
      {children}
    </div>
  );
}

export interface RadarNeonProps {
  language: Language;
  editionDate: string;
  entries: RadarEntry[];
  index?: number;
  onCheck?: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  className?: string;
}

export function RadarNeon({ language, editionDate, entries, index = 0, onCheck, onPrev, onNext, className = '' }: RadarNeonProps) {
  const labels = LABELS[language] ?? LABELS.Arabic;
  const entry = entries[Math.min(index, Math.max(0, entries.length - 1))];
  const total = entries.length;
  const region = entry ? (entry.region === 'MA' ? labels.regionMA : labels.regionGlobal) : '';

  return (
    <section
      dir={language === 'Arabic' ? 'rtl' : 'ltr'}
      className={`flex w-full flex-col ${className}`}
      style={{ background: BG, color: TEXT, height: '100%', minHeight: 844, fontFamily: '-apple-system, "Segoe UI", "Noto Sans Arabic", "Noto Sans", system-ui, Roboto, Tahoma, sans-serif' }}
    >
      <div className="relative flex-1 overflow-y-auto px-3.5 pb-4 pt-3">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-[-25%] top-[64px] h-[190px]"
          style={{
            transform: 'rotate(-11deg)',
            background: 'linear-gradient(100deg, transparent 32%, rgba(150,255,220,0.06) 44%, rgba(170,255,230,0.13) 50%, rgba(150,255,220,0.04) 57%, transparent 70%)',
          }}
        />

        {/* Top bar: the screen's name, and when the edition was last updated. */}
        <div className="relative flex items-center justify-between">
          <p className="text-[20px]" style={{ fontWeight: 500 }}>{labels.title}</p>
          <span className="inline-flex h-9 w-9 items-center justify-center" style={{ borderRadius: 12, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.12)' }}>
            <Glyph d={ICON.shield} colour={MUTED} size={14} />
          </span>
        </div>
        <p className="relative mt-1.5 flex items-center gap-1.5 text-[12px]" style={{ color: FAINT }}>
          <span className="inline-block rounded-full" style={{ width: 5, height: 5, background: GOLD }} />
          {labels.updated}: {editionDate}
        </p>

        {entry && (
          <>
            <Panel className="relative mt-3.5 overflow-hidden">
              <div
                className="pointer-events-none absolute inset-x-0 top-0 h-[130px]"
                style={{ background: 'radial-gradient(120% 90% at 50% -30%, rgba(23,199,199,0.22), rgba(5,10,18,0) 72%)' }}
              />

              <div className="relative px-4 pb-4 pt-4">
                {/* region and the date the source published it */}
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 text-[11.5px]" style={{ borderRadius: 8, background: GOLD_SOFT, border: '1px solid rgba(126,196,255,0.38)', color: GOLD }}>
                    <Glyph d={ICON.globe} colour={GOLD} size={11} width={1.5} />
                    {region}
                  </span>
                  <span className="text-[11.5px]" style={{ color: FAINT }}>{entry.date}</span>
                </div>

                <h2 className="mt-2.5 text-[19px] leading-[1.4]" style={{ fontWeight: 600 }}>{entry.title}</h2>

                <p className="mt-2.5 text-[11px]" style={{ color: FAINT }}>{labels.what}</p>
                <p className="mt-1 text-[13px] leading-[1.65]" style={{ color: MUTED }}>{entry.what}</p>

                {/* The tell: the one block that carries the weight. */}
                <div
                  className="mt-3.5 px-3.5 py-3"
                  style={{
                    borderRadius: 16,
                    background: 'rgba(34,224,122,0.07)',
                    border: '1px solid rgba(34,224,122,0.28)',
                    borderInlineStart: `3px solid ${GOLD}`,
                  }}
                >
                  <p className="text-[11.5px]" style={{ color: GOLD, fontWeight: 600 }}>{labels.tell}</p>
                  <p className="mt-1.5 text-[16px] leading-[1.7]" style={{ color: TEXT }}>{entry.tell}</p>
                </div>

                <p className="mt-3.5 text-[11px]" style={{ color: FAINT }}>{labels.channel}</p>
                <p className="mt-1 text-[13px] leading-[1.55]" style={{ color: MUTED }}>{entry.channel}</p>

                <p className="mt-3.5 text-[11px]" style={{ color: FAINT }}>{labels.action}</p>
                <p className="mt-1 text-[13px] leading-[1.7]" style={{ color: TEXT }}>{entry.action}</p>

                <div className="mt-3.5 flex flex-wrap items-center gap-x-2 gap-y-1" style={{ borderTop: '1px solid rgba(255,255,255,0.09)', paddingTop: 10 }}>
                  <span className="text-[11px]" style={{ color: FAINT }}>{labels.source}</span>
                  <span className="text-[11.5px]" style={{ color: MUTED }}>{entry.sources[0]}</span>
                  {entry.sources.length > 1 && (
                    <span className="text-[11px]" style={{ color: FAINT }}>+{entry.sources.length - 1}</span>
                  )}
                </div>
              </div>
            </Panel>

            {/* one entry at a time: where you are, and the way across */}
            <div className="mt-3 flex items-center justify-between">
              <button
                type="button"
                onClick={onPrev}
                aria-label="previous"
                className="inline-flex h-8 w-8 items-center justify-center"
                style={{ borderRadius: 10, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.12)', transform: language === 'Arabic' ? undefined : 'scaleX(-1)' }}
              >
                <Glyph d={ICON.chevron} colour={MUTED} size={13} />
              </button>

              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1.5">
                  {entries.map((e, i) => (
                    <span
                      key={e.id}
                      className="inline-block rounded-full"
                      style={{ width: i === index ? 16 : 6, height: 6, background: i === index ? GOLD : 'rgba(255,255,255,0.22)' }}
                    />
                  ))}
                </div>
                <span className="text-[11.5px] tabular-nums" style={{ color: FAINT }}>{index + 1} {labels.of} {total}</span>
              </div>

              <button
                type="button"
                onClick={onNext}
                aria-label="next"
                className="inline-flex h-8 w-8 items-center justify-center"
                style={{ borderRadius: 10, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.12)', transform: language === 'Arabic' ? 'scaleX(-1)' : undefined }}
              >
                <Glyph d={ICON.chevron} colour={MUTED} size={13} />
              </button>
            </div>

            <button
              type="button"
              onClick={onCheck}
              className="mt-3 flex h-[50px] w-full items-center justify-center gap-2 text-[14.5px]"
              style={{
                borderRadius: 14,
                background: 'rgba(34,224,122,0.08)',
                border: '1px solid rgba(34,224,122,0.45)',
                color: GOLD,
                fontWeight: 600,
              }}
            >
              <Glyph d={ICON.shield} colour={GOLD} size={15} />
              {labels.checkCta}
            </button>
          </>
        )}
      </div>

      <div className="flex items-center justify-between px-2 pb-2 pt-1">
        {labels.nav.map((label, i) => (
          <div key={label} className="flex flex-1 flex-col items-center gap-1">
            <NavIcon index={i} active={i === 4} />
            <span className="text-[11px]" style={{ color: i === 4 ? GOLD : FAINT }}>{label}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
