import type { CSSProperties, ReactNode } from 'react';
import type { Language } from '../i18n';
import type { OverviewCopy, OverviewNumbers } from './OverviewStage';
import { HOME_LABELS } from './HomeRapport';
import type { RecentCheck } from './HomeRapport';

/* ---------------------------------------------------------------------------
   The neon security home: near-black ground, a green-to-teal glow behind the
   gauge, a gradient ring carrying the real count of checks, glass panels,
   circular verdict chips, one solid red emergency panel, and an icon rail.

   The ring never invents a score. It carries the number of checks the account
   really ran this week, and the label under the number says so.
--------------------------------------------------------------------------- */

const BG = '#050A12';
const PANEL = 'rgba(255,255,255,0.07)';
const PANEL_BORDER = 'rgba(255,255,255,0.16)';
const TEXT = '#EAF2F2';
const MUTED = 'rgba(234,242,242,0.72)';
const FAINT = 'rgba(234,242,242,0.32)';
const GREEN = '#22E07A';
const TEAL = '#17C7C7';
const BLUE = '#3E8BFF';
const RED = '#E11D2E';
const AMBER = '#F0B23C';

const VERDICT_GLOW = {
  dangerous: RED,
  suspicious: AMBER,
  safe: GREEN,
  unknown: 'rgba(234,242,242,0.5)',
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
  nav: string[];
}

const LABELS: Record<string, NeonLabels> = {
  Arabic: {
    title: 'سسبري', week: 'آخر سبعة أيام', checks: 'فحوصات', last: 'آخر فحص',
    sosEyebrow: 'طوارئ', sosTitle: 'زر الاستغاثة', sosFoot: 'يُرسل تنبيهاً إلى دائرتك',
    family: 'دائرة العائلة', add: 'أضف شخصاً', seeAll: 'عرض الكل', alerts: 'سجل التنبيهات',
    nav: ['الرئيسية', 'افحص', 'العائلة', 'السجل', 'الإعدادات'],
  },
  English: {
    title: 'Sussbury', week: 'The last seven days', checks: 'checks', last: 'Last check',
    sosEyebrow: 'Emergency', sosTitle: 'SOS', sosFoot: 'Alerts your circle',
    family: 'Family circle', add: 'Add someone', seeAll: 'See all', alerts: 'Alerts log',
    nav: ['Home', 'Check', 'Family', 'History', 'Settings'],
  },
  French: {
    title: 'Sussbury', week: 'Les sept derniers jours', checks: 'vérifications', last: 'Dernière',
    sosEyebrow: 'Urgence', sosTitle: 'SOS', sosFoot: 'Alerte votre cercle',
    family: 'Cercle familial', add: 'Ajouter', seeAll: 'Tout voir', alerts: 'Journal',
    nav: ['Accueil', 'Vérifier', 'Famille', 'Historique', 'Réglages'],
  },
  German: {
    title: 'Sussbury', week: 'Die letzten sieben Tage', checks: 'Prüfungen', last: 'Letzte',
    sosEyebrow: 'Notfall', sosTitle: 'SOS', sosFoot: 'Warnt deinen Kreis',
    family: 'Familienkreis', add: 'Hinzufügen', seeAll: 'Alle', alerts: 'Protokoll',
    nav: ['Start', 'Prüfen', 'Familie', 'Verlauf', 'Einstellungen'],
  },
  Spanish: {
    title: 'Sussbury', week: 'Los últimos siete días', checks: 'comprobaciones', last: 'Última',
    sosEyebrow: 'Emergencia', sosTitle: 'SOS', sosFoot: 'Avisa a tu círculo',
    family: 'Círculo familiar', add: 'Añadir', seeAll: 'Ver todo', alerts: 'Registro',
    nav: ['Inicio', 'Comprobar', 'Familia', 'Historial', 'Ajustes'],
  },
  Dutch: {
    title: 'Sussbury', week: 'De laatste zeven dagen', checks: 'controles', last: 'Laatste',
    sosEyebrow: 'Noodgeval', sosTitle: 'SOS', sosFoot: 'Waarschuwt je kring',
    family: 'Familiekring', add: 'Toevoegen', seeAll: 'Alles', alerts: 'Logboek',
    nav: ['Start', 'Controle', 'Familie', 'Logboek', 'Instellingen'],
  },
};

function Shield({ size = 20, colour = GREEN }: { size?: number; colour?: string }) {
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
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.12), inset 0 0 34px -18px rgba(34,224,122,0.55), 0 18px 34px -28px rgba(0,0,0,0.9)',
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
            <stop offset="0%" stopColor="#5AA8FF" />
            <stop offset="42%" stopColor="#14E8C8" />
            <stop offset="100%" stopColor="#3DF08C" />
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
        <span className="text-[12px]" style={{ color: 'rgba(234,242,242,0.55)' }}>{innerLabel}</span>
        <span className="tabular-nums leading-none" style={{ fontSize: 46, color: '#FFFFFF', fontWeight: 600 }}>
          {total}
        </span>
        <span className="text-[11.5px]" style={{ color: 'rgba(234,242,242,0.42)' }}>{innerFoot}</span>
      </div>
    </div>
  );
}

export function NavIcon({ index, active }: { index: number; active: boolean }) {
  const colour = active ? GREEN : 'rgba(234,242,242,0.42)';
  const paths = [
    'M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1v-8Z',
    'M12 3.5 5 6.2v5.9c0 4.3 2.9 7.8 7 9.1 4.1-1.3 7-4.8 7-9.1V6.2L12 3.5Z',
    'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm8.5 1a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM3.5 19c0-2.8 2.5-4.6 5.5-4.6s5.5 1.8 5.5 4.6M16 14.6c2.6 0 4.5 1.6 4.5 4.4',
    'M12 4.5a7.5 7.5 0 1 1 0 15 7.5 7.5 0 0 1 0-15Zm0 3.6V12l3 2',
    'M12 9.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6ZM4.6 12a7.4 7.4 0 0 1 .2-1.6l2 .3a5.6 5.6 0 0 0 0 2.6l-2 .3a7.4 7.4 0 0 1-.2-1.6Zm14.8 0a7.4 7.4 0 0 1-.2 1.6l-2-.3a5.6 5.6 0 0 0 0-2.6l2-.3a7.4 7.4 0 0 1 .2 1.6Z',
  ];
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true" style={active ? { filter: `drop-shadow(0 0 6px ${GREEN})` } : undefined}>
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
  actions?: ReactNode;
  className?: string;
}

export function HomeNeon({ numbers, days, recent, copy, language, lastCheck = '', onSos, actions, className = '' }: HomeNeonProps) {
  const labels = LABELS[language] ?? LABELS.English;
  const chips = [
    { value: numbers.dangerous, label: copy.dangerous, colour: RED },
    { value: numbers.unconfirmed, label: copy.unconfirmed, colour: AMBER },
    { value: Math.max(0, numbers.checks - numbers.dangerous - numbers.unconfirmed), label: HOME_LABELS[language]?.safeWord ?? 'Safe', colour: GREEN },
  ];

  return (
    <section
      className={`relative isolate flex min-h-[520px] flex-col overflow-hidden ${className}`}
      style={{ background: BG, color: TEXT }}
    >
      {/* The glow: one soft green bloom behind the gauge. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0"
        style={{ height: 460, background: `radial-gradient(62% 58% at 50% 32%, rgba(34,224,122,0.46), rgba(23,199,199,0.20) 46%, transparent 76%)` }}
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
      <div className="relative flex flex-1 flex-col gap-2.5 px-3.5 pt-3 pb-2">
        {/* 1. Top bar. */}
        <div className="flex items-center justify-between">
          <span
            className="inline-flex items-center justify-center"
            style={{ width: 32, height: 32, borderRadius: 11, background: 'rgba(34,224,122,0.10)', border: '1px solid rgba(34,224,122,0.35)', boxShadow: '0 0 18px rgba(34,224,122,0.35)' }}
          >
            <Shield size={18} />
          </span>
          <h1 className="text-[18px]" style={{ color: TEXT, fontWeight: 600 }}>{labels.title}</h1>
          <span className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11.5px]" style={{ background: 'rgba(255,255,255,0.06)', border: `1px solid ${PANEL_BORDER}`, color: MUTED }}>
            <span className="inline-block rounded-full" style={{ width: 5, height: 5, background: GREEN }} />
            {labels.last} {lastCheck}
          </span>
        </div>

        {/* 2. The gauge: the ring carries the real count. */}
        <div className="relative flex flex-col items-center pt-1">
          <NeonRing days={days} total={numbers.checks} innerLabel={labels.checks} innerFoot={labels.week} />
        </div>

        {/* 3. Three verdict chips. */}
        <div className="grid grid-cols-3 gap-2">
          {chips.map((chip) => (
            <div key={chip.label} className="flex flex-col items-center gap-1">
              <span
                className="inline-flex items-center justify-center"
                style={{ width: 44, height: 44, borderRadius: 22, background: 'rgba(255,255,255,0.05)', border: `1px solid ${chip.colour}44`, boxShadow: `0 0 20px ${chip.colour}33` }}
              >
                <span className="tabular-nums text-[18px]" style={{ color: chip.colour, fontWeight: 600 }}>{chip.value}</span>
              </span>
              <span className="text-[12px]" style={{ color: MUTED }}>{chip.label}</span>
            </div>
          ))}
        </div>

        {/* 4. The one red panel. */}
        <div
          className="relative flex items-center justify-between px-4 py-3.5"
          style={{
            borderRadius: 20,
            background: 'linear-gradient(145deg, rgba(225,29,46,0.22), rgba(120,10,20,0.35))',
            border: '1px solid rgba(225,29,46,0.45)',
            boxShadow: '0 0 34px -6px rgba(225,29,46,0.55), inset 0 1px 0 rgba(255,255,255,0.10)',
          }}
        >
          <div className="min-w-0">
            <p className="text-[11.5px] uppercase" style={{ color: 'rgba(255,255,255,0.6)', letterSpacing: 0 }}>{labels.sosEyebrow}</p>
            <p className="mt-0.5 text-[16px]" style={{ color: '#FFFFFF', fontWeight: 600 }}>{labels.sosTitle}</p>
            <p className="mt-1 text-[12px]" style={{ color: 'rgba(255,255,255,0.62)' }}>{labels.sosFoot}</p>
          </div>
          <button
            type="button"
            onClick={onSos}
            className="inline-flex shrink-0 items-center justify-center rounded-full text-[15.5px]"
            style={{ width: 76, height: 76, background: `radial-gradient(circle at 50% 40%, ${RED}, #9E0C1B)`, color: '#FFFFFF', fontWeight: 600, boxShadow: '0 0 26px rgba(225,29,46,0.85), inset 0 1px 0 rgba(255,255,255,0.35)' }}
          >
            SOS
          </button>
        </div>

        {/* 5. One quiet line pointing at the family screen, not a card. */}
        <button type="button" className="flex items-center justify-between px-1 py-1 text-start">
          <span className="flex items-center gap-2 text-[13.5px]" style={{ color: MUTED }}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M12 2.6 4.6 5.3v6.3c0 4.6 3.1 8.4 7.4 9.8 4.3-1.4 7.4-5.2 7.4-9.8V5.3L12 2.6Z" stroke="rgba(234,242,242,0.5)" strokeWidth="1.7" strokeLinejoin="round" />
            </svg>
            {labels.family}
          </span>
          <span className="flex items-center gap-1.5 text-[12px]" style={{ color: FAINT }}>
            <span className="tabular-nums">{numbers.circle}</span>
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M14.5 5.5 8 12l6.5 6.5" stroke="rgba(234,242,242,0.34)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
        </button>

        {/* 6. Alerts log: the real rows. */}
        <Panel className="px-3.5 py-3">
          <div className="flex items-baseline justify-between">
            <p className="text-[14px]" style={{ color: TEXT }}>{labels.alerts}</p>
            <p className="text-[12px]" style={{ color: FAINT }}>{labels.seeAll}</p>
          </div>
          <ul className="mt-1 space-y-0.5">
            {recent.slice(0, 5).map((row, index) => (
              <li key={`${row.label}-${index}`} className="flex items-center gap-2 py-[2px]">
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
                <span dir="auto" className="min-w-0 flex-1 truncate text-[13.5px]" style={{ color: 'rgba(234,242,242,0.86)' }}>{row.label}</span>
                <span className="shrink-0 text-[11.5px]" style={{ color: VERDICT_GLOW[row.verdict] }}>{row.word}</span>
                <span className="shrink-0 text-[11.5px] tabular-nums" style={{ color: FAINT }}>{row.time}</span>
              </li>
            ))}
          </ul>
        </Panel>

        <div className="flex-1" />
        {actions ? <div className="flex flex-col gap-2">{actions}</div> : null}

        {/* 7. The icon rail. */}
        <div className="flex items-center justify-between px-2 pt-1">
          {labels.nav.map((label, index) => (
            <div key={label} className="flex flex-1 flex-col items-center gap-1">
              <NavIcon index={index} active={index === 0} />
              <span className="text-[11.5px]" style={{ color: index === 0 ? GREEN : FAINT }}>{label}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
