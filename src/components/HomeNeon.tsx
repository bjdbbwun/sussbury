import type { CSSProperties, ReactNode } from 'react';
import type { Language } from '../i18n';
import type { OverviewCopy, OverviewNumbers } from './OverviewStage';
import { HOME_LABELS } from './HomeRapport';
import { verdictWord } from '../lib/verdict-words';
import type { RecentCheck } from './HomeRapport';
import { DANGER, DANGER_TEXT } from '../lib/neon-colors';

/* ---------------------------------------------------------------------------
   The neon security home: near-black ground, a green-to-teal glow behind the
   gauge, a gradient ring carrying the real count of checks, glass panels,
   circular verdict chips, one solid red emergency panel, and an icon rail.

   The ring never invents a score. It carries the number of checks the account
   really ran this week, and the label under the number says so.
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
const BLUE = '#3E8BFF';
const RED = DANGER;
const RED_TEXT = DANGER_TEXT;
const AMBER = '#FF8A3D';
// Neither green nor red: a check that never reached a verdict has no risk colour.
const UNVERIFIED = '#8FA6BC';

const VERDICT_GLOW = {
  dangerous: RED_TEXT,
  suspicious: AMBER,
  safe: GREEN,
  unknown: 'var(--nb-faint)',
} as const;

interface NeonLabels {
  title: string;
  week: string;
  checks: string;
  last: string;
  sosEyebrow: string;
  sosTitle: string;
  sosFoot: string;
  family: string;
  add: string;
  seeAll: string;
  alerts: string;
  radar: string;
  nav: string[];
}

const LABELS: Record<string, NeonLabels> = {
  Arabic: {
    title: 'سوسبري', week: 'آخر سبعة أيام', checks: 'فحوصات', last: 'آخر فحص',
    sosEyebrow: 'طوارئ', sosTitle: 'زر الاستغاثة', sosFoot: 'يُرسل تنبيهاً إلى دائرتك',
    family: 'دائرة العائلة', add: 'أضف شخصاً', seeAll: 'عرض الكل', alerts: 'سجل التنبيهات', radar: 'رادار النصب',
    nav: ['الرئيسية', 'افحص', 'السجل', 'العائلة', 'الإعدادات'],
  },
  English: {
    title: 'Sussbury', week: 'The last seven days', checks: 'checks', last: 'Last check',
    sosEyebrow: 'Emergency', sosTitle: 'SOS', sosFoot: 'Alerts your circle',
    family: 'Family circle', add: 'Add someone', seeAll: 'See all', alerts: 'Alerts log', radar: 'Scam radar',
    nav: ['Home', 'Check', 'Family', 'History', 'Settings'],
  },
  French: {
    title: 'Sussbury', week: 'Les sept derniers jours', checks: 'vérifications', last: 'Dernière',
    sosEyebrow: 'Urgence', sosTitle: 'SOS', sosFoot: 'Alerte votre cercle',
    family: 'Cercle familial', add: 'Ajouter', seeAll: 'Tout voir', alerts: 'Journal', radar: 'Radar des arnaques',
    nav: ['Accueil', 'Vérifier', 'Famille', 'Historique', 'Réglages'],
  },
  German: {
    title: 'Sussbury', week: 'Die letzten sieben Tage', checks: 'Prüfungen', last: 'Letzte',
    sosEyebrow: 'Notfall', sosTitle: 'SOS', sosFoot: 'Warnt deinen Kreis',
    family: 'Familienkreis', add: 'Hinzufügen', seeAll: 'Alle', alerts: 'Protokoll', radar: 'Betrugsradar',
    nav: ['Start', 'Prüfen', 'Familie', 'Verlauf', 'Einstellungen'],
  },
  Spanish: {
    title: 'Sussbury', week: 'Los últimos siete días', checks: 'comprobaciones', last: 'Última',
    sosEyebrow: 'Emergencia', sosTitle: 'SOS', sosFoot: 'Avisa a tu círculo',
    family: 'Círculo familiar', add: 'Añadir', seeAll: 'Ver todo', alerts: 'Registro', radar: 'Radar de estafas',
    nav: ['Inicio', 'Comprobar', 'Familia', 'Historial', 'Ajustes'],
  },
  Dutch: {
    title: 'Sussbury', week: 'De laatste zeven dagen', checks: 'controles', last: 'Laatste',
    sosEyebrow: 'Noodgeval', sosTitle: 'SOS', sosFoot: 'Waarschuwt je kring',
    family: 'Familiekring', add: 'Toevoegen', seeAll: 'Alles', alerts: 'Logboek', radar: 'Oplichtingsradar',
    nav: ['Start', 'Controle', 'Familie', 'Logboek', 'Instellingen'],
  },
};

function Shield({ size = 20, colour = GOLD }: { size?: number; colour?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 2.6 4.6 5.3v6.3c0 4.6 3.1 8.4 7.4 9.8 4.3-1.4 7.4-5.2 7.4-9.8V5.3L12 2.6Z" stroke={colour} strokeWidth="1.7" strokeLinejoin="round" />
      <path d="m8.7 12.1 2.3 2.3 4.3-4.5" stroke={colour} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Panel({ children, className = '', style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <div
      className={`relative ${className}`}
      style={{
        borderRadius: 20,
        background: PANEL,
        border: `1px solid ${PANEL_BORDER}`,
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.12), inset 0 0 34px -18px rgba(126,196,255,0.45), 0 18px 34px -28px rgba(0,0,0,0.9)',
        ...style,
      }}
    >
      {children}
    </div>
  );
}

/** Seven arcs, one per day, in the green-to-teal-to-blue sweep. */
function NeonRing({ days, total, size = 200, innerLabel = '', innerFoot = '' }: { days: number[]; total: number; size?: number; innerLabel?: string; innerFoot?: string }) {
  const week = days.slice(-7);
  const stroke = 14;
  const radius = size / 2 - stroke / 2 - 6;
  const centre = size / 2;
  const span = 360 / 7;
  const gap = 9;
  const toPoint = (angle: number) => {
    const rad = ((angle - 90) * Math.PI) / 180;
    return [centre + radius * Math.cos(rad), centre + radius * Math.sin(rad)];
  };
  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} role="img" aria-label={String(total)}>
        <defs>
          <linearGradient id="neonArc" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={GOLD_BRIGHT} />
            <stop offset="42%" stopColor={GOLD} />
            <stop offset="100%" stopColor={GOLD_DEEP} />
          </linearGradient>
        </defs>
        {Array.from({ length: 28 }).map((_, i) => {
          const angle = (i * 360) / 28;
          const [x1, y1] = toPoint(angle);
          const r2 = radius - 14;
          const rad = ((angle - 90) * Math.PI) / 180;
          return (
            <line
              key={i}
              x1={x1}
              y1={y1}
              x2={centre + r2 * Math.cos(rad)}
              y2={centre + r2 * Math.sin(rad)}
              stroke="rgba(255,255,255,0.12)"
              strokeWidth="1"
            />
          );
        })}
        <circle cx={centre} cy={centre} r={radius} fill="none" stroke="rgba(255,255,255,0.09)" strokeWidth={stroke} />
        {week.map((count, index) => {
          const start = index * span + gap / 2;
          const end = (index + 1) * span - gap / 2;
          const [x1, y1] = toPoint(start);
          const [x2, y2] = toPoint(end);
          return (
            <path
              key={index}
              d={`M ${x1} ${y1} A ${radius} ${radius} 0 0 1 ${x2} ${y2}`}
              fill="none"
              stroke="url(#neonArc)"
              strokeWidth={count > 0 ? stroke + 3 : stroke}
              strokeOpacity={count > 0 ? 1 : 0.6}
              strokeLinecap="round"
            />
          );
        })}
        {(() => {
          const [dx, dy] = toPoint(360 - gap / 2);
          return <circle cx={dx} cy={dy} r={5} fill="#FFFFFF" />;
        })()}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-1">
        <span className="text-[12px]" style={{ color: 'var(--nb-muted)' }}>{innerLabel}</span>
        <span className="tabular-nums leading-none" style={{ fontSize: 46, color: '#FFFFFF', fontWeight: 600 }}>
          {total}
        </span>
        <span className="text-[11.5px]" style={{ color: 'var(--nb-faint)' }}>{innerFoot}</span>
      </div>
    </div>
  );
}

export function NavIcon({ index, active }: { index: number; active: boolean }) {
  const colour = active ? GOLD : 'var(--nb-faint)';
  const paths = [
    'M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1v-8Z',
    'M12 3.5 5 6.2v5.9c0 4.3 2.9 7.8 7 9.1 4.1-1.3 7-4.8 7-9.1V6.2L12 3.5Z',
    'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm8.5 1a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM3.5 19c0-2.8 2.5-4.6 5.5-4.6s5.5 1.8 5.5 4.6M16 14.6c2.6 0 4.5 1.6 4.5 4.4',
    'M12 4.5a7.5 7.5 0 1 1 0 15 7.5 7.5 0 0 1 0-15Zm0 3.6V12l3 2',
    'M12 15.4a3.4 3.4 0 1 0 0-6.8 3.4 3.4 0 0 0 0 6.8Zm7.43-2.46c.04-.31.07-.62.07-.94s-.03-.63-.08-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.49.49 0 0 0-.59-.22l-2.39.96a7.03 7.03 0 0 0-1.62-.94l-.36-2.54a.48.48 0 0 0-.48-.41h-3.84a.48.48 0 0 0-.48.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96a.48.48 0 0 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.31-.09.63-.09.94s.02.64.07.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.48-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32a.49.49 0 0 0-.12-.61l-2.01-1.58Z',
  ];
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true" style={active ? { filter: `drop-shadow(0 0 6px ${GOLD})` } : undefined}>
      <path d={paths[index] ?? paths[0]} stroke={colour} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export interface HomeNeonProps {
  numbers: OverviewNumbers;
  days: number[];
  recent: RecentCheck[];
  copy: OverviewCopy;
  language: Language;
  lastCheck?: string;
  onSos?: () => void;
  radarItems?: { id: string; title: string; meta: string }[];
  /** Opens the alerts screen: the strip's "see all" is the way in, now that
   *  alerts no longer take a tab of their own. */
  onOpenAlerts?: () => void;
  actions?: ReactNode;
  /** A wide screen: the rail moves to the side and the dashboard goes two columns. */
  wide?: boolean;
  /** The rail is the navigation, so each item knows where it goes. */
  onNav?: (index: number) => void;
  className?: string;
}

export function HomeNeon({ numbers, days, recent, copy, language, lastCheck = '', onSos, actions, radarItems = [], onOpenAlerts, wide = false, className = '', onNav }: HomeNeonProps) {
  const labels = LABELS[language] ?? LABELS.English;
  const unverified = numbers.unverified ?? 0;
  const chips = [
    { value: numbers.dangerous, label: copy.dangerous, colour: RED },
    { value: numbers.unconfirmed, label: copy.unconfirmed, colour: UNVERIFIED },
    // A check that could not be verified is its own state: folding it into
    // "suspicious" says the engine found something when it found nothing.
    ...(unverified > 0 ? [{ value: unverified, label: copy.unverified ?? verdictWord('unknown', language), colour: UNVERIFIED }] : []),
    { value: Math.max(0, numbers.checks - numbers.dangerous - numbers.unconfirmed - unverified), label: HOME_LABELS[language]?.safeWord ?? 'Safe', colour: GREEN },
  ];

  const topBar = (
    <div className="flex items-center justify-between">
      {/* The mark and the name are one sign, at the start of the bar, not a mark
          at one end and a title in the middle. The mark alone, no plate: the
          logo's navy would vanish on this ground, so the dark theme uses the
          knockout of the same artwork. */}
      <div className="flex items-center gap-2">
        <span className="inline-flex items-center justify-center" style={{ width: 30, height: 30 }}>
          <img src="/brand/v2/mark.png" alt="" width={24} height={25} className="select-none dark:hidden" style={{ width: 24, height: 'auto' }} />
          <img src="/brand/v2/mark-light.png" alt="" width={24} height={25} className="hidden select-none dark:block" style={{ width: 24, height: 'auto' }} />
        </span>
        <h1 className="text-[19px]" style={{ color: TEXT, fontWeight: 600, letterSpacing: 0 }}>{labels.title}</h1>
      </div>
      <span className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11.5px]" style={{ background: 'rgba(255,255,255,0.06)', border: `1px solid ${PANEL_BORDER}`, color: MUTED }}>
        <span className="inline-block rounded-full" style={{ width: 5, height: 5, background: GOLD }} />
        {labels.last} {lastCheck}
      </span>
    </div>
  );

  const gauge = (
    <div className="relative flex flex-col items-center pt-1">
      <NeonRing days={days} total={numbers.checks} innerLabel={labels.checks} innerFoot={labels.week} size={wide ? 320 : 188} />
    </div>
  );

  const chipRow = (
    // Four states need four cells, so the row is a grid that follows the count
    // instead of a fixed three: a long label wraps inside its own cell rather
    // than pushing the row onto a second line.
    <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${chips.length}, minmax(0, 1fr))` }}>
      {chips.map((chip) => (
        <div key={chip.label} className="flex min-w-0 flex-col items-center gap-1">
          <span
            className="inline-flex items-center justify-center"
            style={{ width: 44, height: 44, borderRadius: 22, background: 'rgba(255,255,255,0.05)', border: `1px solid ${chip.colour}44`, boxShadow: `0 0 20px ${chip.colour}33` }}
          >
            <span className="tabular-nums text-[18px]" style={{ color: chip.colour, fontWeight: 600 }}>{chip.value}</span>
          </span>
          <span className="text-center text-[11.5px] leading-[1.25]" style={{ color: MUTED }}>{chip.label}</span>
        </div>
      ))}
    </div>
  );

  const familyLine = (
    <button type="button" className="flex items-center justify-between px-1 py-1 text-start">
      <span className="flex items-center gap-2 text-[13px]" style={{ color: MUTED }}>
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M12 2.6 4.6 5.3v6.3c0 4.6 3.1 8.4 7.4 9.8 4.3-1.4 7.4-5.2 7.4-9.8V5.3L12 2.6Z" stroke="var(--nb-faint)" strokeWidth="1.7" strokeLinejoin="round" />
        </svg>
        {labels.family}
      </span>
      <span className="flex items-center gap-1.5 text-[12px]" style={{ color: FAINT }}>
        <span className="tabular-nums">{numbers.circle}</span>
        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M14.5 5.5 8 12l6.5 6.5" stroke="var(--nb-faint)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    </button>
  );

  const radarStrip = radarItems.length > 0 ? (
    <Panel className="px-3.5 py-3">
      <div className="flex items-baseline justify-between">
        <p className="text-[14px]" style={{ color: TEXT }}>{labels.radar}</p>
        <button type="button" onClick={onOpenAlerts} className="text-[12px] underline-offset-2 hover:underline" style={{ color: FAINT, background: 'transparent' }}>{labels.seeAll}</button>
      </div>
      <ul className="mt-2 space-y-1.5">
        {radarItems.slice(0, 2).map((item) => (
          <li key={item.id} className="flex items-center gap-2">
            <span className="inline-block shrink-0 rounded-full" style={{ width: 5, height: 5, background: GOLD }} />
            <span dir="auto" className="min-w-0 flex-1 truncate text-[13px]" style={{ color: 'var(--nb-text)' }}>{item.title}</span>
            <span className="shrink-0 text-[11px]" style={{ color: FAINT }}>{item.meta}</span>
          </li>
        ))}
      </ul>
    </Panel>
  ) : null;

  const alertsBlock = (stretch: boolean) => (
    <Panel className={stretch ? 'flex flex-1 flex-col px-3.5 py-3' : 'px-3.5 py-3'}>
      <div className="flex items-baseline justify-between">
        <p className="text-[14px]" style={{ color: TEXT }}>{labels.alerts}</p>
        <button type="button" onClick={onOpenAlerts} className="text-[12px] underline-offset-2 hover:underline" style={{ color: FAINT, background: 'transparent' }}>{labels.seeAll}</button>
      </div>
      <ul className={stretch ? 'mt-2 flex flex-1 flex-col justify-between gap-1' : 'mt-2 space-y-1.5'}>
        {recent.slice(0, 5).map((row, index) => (
          <li key={`${row.label}-${index}`} className={stretch ? 'flex flex-1 items-center gap-2 py-2' : 'flex items-center gap-2 py-1.5'}>
            <span className="inline-flex shrink-0 items-center justify-center rounded-[9px]" style={{ width: 26, height: 26, background: `${VERDICT_GLOW[row.verdict]}1F`, border: `1px solid ${VERDICT_GLOW[row.verdict]}55` }}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d={row.verdict === 'safe'
                    ? 'm6.4 12.4 3.4 3.4 7.8-8'
                    : row.verdict === 'dangerous'
                      ? 'M12 4.8 21 20H3L12 4.8Zm0 4.6v5.2m0 2.8v.6'
                      : 'M12 4.8 21 20H3L12 4.8Zm0 4.6v5.2m0 2.8v.6'}
                  stroke={VERDICT_GLOW[row.verdict]} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"
                />
              </svg>
            </span>
            <span
              dir="auto"
              className="min-w-0 flex-1 text-[13px] leading-[1.45]"
              style={{ color: 'var(--nb-text)', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}
            >{row.label}</span>
            <span className="shrink-0 text-[11.5px]" style={{ color: VERDICT_GLOW[row.verdict] }}>{row.word}</span>
            <span className="shrink-0 text-[11.5px] tabular-nums" style={{ color: FAINT }}>{row.time}</span>
          </li>
        ))}
      </ul>
    </Panel>
  );

  const bottomRail = (
    <div className="flex items-center justify-between px-2 pt-1 lg:mx-auto lg:w-full lg:max-w-[900px]">
      {labels.nav.map((label, index) => (
        <button key={label} type="button" onClick={() => onNav?.(index)} className="flex flex-1 flex-col items-center gap-1" style={{ background: 'transparent' }}>
          <NavIcon index={index} active={index === 0} />
          <span className="text-[11.5px]" style={{ color: index === 0 ? GOLD : FAINT }}>{label}</span>
        </button>
      ))}
    </div>
  );

  const sideRail = (
    <aside
      className="flex shrink-0 flex-col items-center py-4"
      style={{ width: 96, borderInlineEnd: `1px solid ${PANEL_BORDER}`, background: 'rgba(255,255,255,0.02)' }}
    >
      <span
        className="inline-flex items-center justify-center"
        style={{ width: 40, height: 40, borderRadius: 14, background: 'rgba(126,196,255,0.12)', border: '1px solid rgba(126,196,255,0.38)', boxShadow: '0 0 18px rgba(126,196,255,0.38)' }}
      >
        <Shield size={20} />
      </span>
      <div className="mt-6 flex w-full flex-col items-center gap-1">
        {labels.nav.map((label, index) => (
          <button key={label} type="button" onClick={() => onNav?.(index)} className="flex w-full flex-col items-center gap-1.5 py-2.5" style={{ background: 'transparent' }}>
            <span
              className="inline-flex items-center justify-center"
              style={{
                width: 40,
                height: 40,
                borderRadius: 13,
                background: index === 0 ? 'rgba(126,196,255,0.16)' : 'transparent',
                border: `1px solid ${index === 0 ? 'rgba(34,224,122,0.45)' : 'transparent'}`,
              }}
            >
              <NavIcon index={index} active={index === 0} />
            </span>
            <span className="text-[11px]" style={{ color: index === 0 ? GOLD : FAINT }}>{label}</span>
          </button>
        ))}
      </div>
    </aside>
  );

  return (
    <section
      className={`relative isolate flex min-h-[520px] overflow-hidden ${wide ? 'flex-row' : 'flex-col'} ${className}`}
      style={{ background: BG, color: TEXT }}
    >
      {/* The glow: one soft green bloom behind the gauge. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0"
        style={{ height: 460, background: `radial-gradient(62% 58% at 50% 32%, rgba(126,196,255,0.40), rgba(126,196,255,0.18) 46%, transparent 76%)` }}
      />
      {/* One light streak across the field, the way his splash carries it. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-[-25%] top-[96px] h-[210px]"
        style={{
          transform: 'rotate(-11deg)',
          background: 'linear-gradient(100deg, transparent 32%, rgba(150,255,220,0.07) 44%, rgba(170,255,230,0.16) 50%, rgba(150,255,220,0.05) 57%, transparent 70%)',
          filter: 'blur(12px)',
        }}
      />

      {wide && sideRail}

      {wide ? (
        <div className="relative flex-1 overflow-y-auto">
          <div className="mx-auto flex w-full flex-col" style={{ maxWidth: 1180, minHeight: '100%', padding: '28px 32px 32px' }}>
            {topBar}
            <div className="mt-6 grid flex-1 items-stretch" style={{ gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 26 }}>
              <div className="flex flex-col justify-center gap-5">
                {gauge}
                {chipRow}
                {familyLine}
                {radarStrip}
                {actions ? <div className="mt-2 flex flex-col gap-2">{actions}</div> : null}
              </div>
              <div className="flex flex-col">
                {alertsBlock(true)}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="relative flex min-h-0 flex-1 flex-col">
          <div className="flex flex-1 flex-col gap-2 overflow-y-auto px-3.5 pt-3 pb-2 lg:mx-auto lg:w-full lg:max-w-[900px]">
            {topBar}
            {gauge}
            {chipRow}
            {familyLine}
            {radarStrip}
            {alertsBlock(false)}
            {actions ? <div className="flex flex-col gap-2">{actions}</div> : null}
          </div>
          <div className="px-2 pb-1 pt-1">{bottomRail}</div>
        </div>
      )}
    </section>
  );
}
