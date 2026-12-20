import type { ReactNode } from 'react';
import type { Language } from '../i18n';
import type { OverviewCopy, OverviewNumbers } from './OverviewStage';

/* ---------------------------------------------------------------------------
   The glass world: frosted cards over a dark ground, a soft glow behind the
   key surface, gradient fills in the ring and the numbers, one accent colour
   repeated across the ring and the primary action.

   Dense and small on purpose: the reference is a board of small cards with
   small labels, not one statement. Type stays at product scale everywhere.

   ACCENT is the single variable for the palette. It is not committed yet: the
   user is choosing between the light warm reference and the dark glass one.
   Swap these three constants and the whole screen follows.

   Every figure comes from rows that exist. No score, no days protected.
--------------------------------------------------------------------------- */

const GROUND = '#07080C';
const ACCENT = '#A78BFA';
const ACCENT_DEEP = '#8B5CF6';
const ACCENT_INK = '#150B2E';
const ACCENT_GLOW = 'rgba(139, 92, 246, 0.55)';

const VERDICT = {
  danger: '#FF6B5E',
  warn: '#F0B44C',
  unknown: '#9AA3B2',
};

function Glass({ children, className = '', radius = 22, padding = '' }: {
  children: ReactNode;
  key?: string;
  className?: string;
  radius?: number;
  padding?: string;
}) {
  return (
    <div
      className={`relative ${padding} ${className}`}
      style={{
        borderRadius: radius,
        background: 'linear-gradient(158deg, rgba(255,255,255,0.10) 0%, rgba(255,255,255,0.045) 46%, rgba(255,255,255,0.025) 100%)',
        border: '1px solid rgba(255,255,255,0.12)',
        boxShadow:
          'inset 0 1px 0 rgba(255,255,255,0.20), inset 0 -1px 0 rgba(255,255,255,0.04), 0 20px 44px -26px rgba(0,0,0,0.9)',
        backdropFilter: 'blur(20px) saturate(150%)',
        WebkitBackdropFilter: 'blur(20px) saturate(150%)',
      }}
    >
      {children}
    </div>
  );
}

function Bloom({ colour, size, className = '' }: { colour: string; size: number; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute rounded-full ${className}`}
      style={{
        width: size,
        height: size,
        background: `radial-gradient(circle, ${colour} 0%, transparent 70%)`,
        filter: 'blur(24px)',
      }}
    />
  );
}

/** Seven segments, one per day. Lit only when a check ran that day. */
function WeekRing({ days, total, size = 132 }: { days: number[]; total: number; size?: number }) {
  const week = days.slice(-7);
  const radius = size / 2 - 8;
  const centre = size / 2;
  const stroke = 9;
  const gap = 10;
  const span = 360 / 7;
  const id = 'ringGrad';

  const arc = (index: number, lit: boolean) => {
    const start = index * span + gap / 2;
    const end = (index + 1) * span - gap / 2;
    const toPoint = (angle: number) => {
      const rad = ((angle - 90) * Math.PI) / 180;
      return [centre + radius * Math.cos(rad), centre + radius * Math.sin(rad)];
    };
    const [x1, y1] = toPoint(start);
    const [x2, y2] = toPoint(end);
    return (
      <path
        key={index}
        d={`M ${x1} ${y1} A ${radius} ${radius} 0 0 1 ${x2} ${y2}`}
        fill="none"
        stroke={lit ? `url(#${id})` : 'rgba(255,255,255,0.12)'}
        strokeWidth={stroke}
        strokeLinecap="round"
        style={lit ? { filter: `drop-shadow(0 0 6px ${ACCENT_GLOW})` } : undefined}
      />
    );
  };

  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} role="img" aria-label={String(total)}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#D8CCFF" />
            <stop offset="100%" stopColor={ACCENT_DEEP} />
          </linearGradient>
        </defs>
        {week.map((count, index) => arc(index, count > 0))}
      </svg>
      <span
        className="absolute font-semibold leading-none tabular-nums"
        style={{
          fontSize: 28,
          backgroundImage: 'linear-gradient(180deg, #FFFFFF 0%, #C9BCFF 100%)',
          WebkitBackgroundClip: 'text',
          backgroundClip: 'text',
          color: 'transparent',
        }}
      >
        {total}
      </span>
    </div>
  );
}

function Mark({ size = 34 }: { size?: number }) {
  return (
    <span
      className="inline-flex items-center justify-center"
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.3,
        background: `linear-gradient(158deg, ${ACCENT} 0%, ${ACCENT_DEEP} 100%)`,
        boxShadow: `0 10px 24px -10px ${ACCENT_GLOW}, inset 0 1px 0 rgba(255,255,255,0.5)`,
      }}
    >
      <svg width={size * 0.56} height={size * 0.56} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M12 2.6 4.5 5.4v6.2c0 4.6 3.1 8.4 7.5 9.8 4.4-1.4 7.5-5.2 7.5-9.8V5.4L12 2.6Z" fill={ACCENT_INK} />
        <path d="m8.6 12.1 2.4 2.4 4.4-4.6" stroke={ACCENT} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

export interface HomeGlassProps {
  numbers: OverviewNumbers;
  days: number[];
  copy: OverviewCopy;
  language: Language;
  actions?: ReactNode;
  className?: string;
}

export function HomeGlass({ numbers, days, copy, language, actions, className = '' }: HomeGlassProps) {
  const arabic = language === 'Arabic';
  const figures = [
    { value: numbers.dangerous, label: copy.dangerous, colour: VERDICT.danger },
    { value: numbers.unconfirmed, label: copy.unconfirmed, colour: VERDICT.warn },
    { value: numbers.circle, label: numbers.circle === 0 ? copy.circleEmpty : copy.circle, colour: VERDICT.unknown },
  ];

  return (
    <section
      className={`relative isolate flex min-h-[520px] flex-col overflow-hidden ${className}`}
      style={{
        background: `radial-gradient(85% 55% at 80% -6%, ${ACCENT_GLOW}, transparent 60%), radial-gradient(70% 45% at 4% 102%, rgba(56, 120, 255, 0.20), transparent 62%), ${GROUND}`,
        color: '#FFFFFF',
      }}
    >
      <Bloom colour={ACCENT_GLOW} size={300} className="-top-28 end-[-80px]" />

      <div className="relative flex flex-1 flex-col px-5 pt-5 pb-5">
        <div className="flex items-center justify-between">
          <Mark />
        </div>

        <h1
          className="mt-5 text-[20px] leading-snug"
          style={{ fontWeight: arabic ? 400 : 500, color: '#FFFFFF' }}
        >
          {copy.eyebrow}
        </h1>

        {/* The week card: ring on the inline start, the count and its unit beside it. */}
        <Glass className="mt-3 flex items-center gap-4" padding="px-4 py-5">
          <div className="relative flex shrink-0 justify-center">
            <Bloom colour={ACCENT_GLOW} size={150} className="-top-4" />
            <WeekRing days={days} total={numbers.checks} />
          </div>
          <div className="min-w-0">
            <p className="text-[11.5px]" style={{ color: 'rgba(255,255,255,0.55)' }}>
              {copy.checksUnit}
            </p>
            <p className="mt-1 text-[13px]" style={{ color: 'rgba(255,255,255,0.88)' }}>
              {numbers.checks === 0 ? copy.checksEmpty : copy.week}
            </p>
          </div>
        </Glass>

        {/* Three small cards, one figure each, verdict colour on the number only. */}
        <div className="mt-3 grid grid-cols-3 gap-2.5">
          {figures.map((figure) => (
            <Glass key={figure.label} padding="px-3 py-3.5">
              <p className="truncate text-[11px]" style={{ color: 'rgba(255,255,255,0.55)' }}>
                {figure.label}
              </p>
              <p
                className="mt-1.5 text-[22px] font-semibold leading-none tabular-nums"
                style={{ color: figure.colour }}
              >
                {figure.value}
              </p>
            </Glass>
          ))}
        </div>

        <Glass className="mt-3" padding="px-4 py-3">
          <p className="text-[11.5px] leading-relaxed" style={{ color: 'rgba(255,255,255,0.52)' }}>
            {copy.lede}
          </p>
        </Glass>

        <div className="flex-1" />

        {actions ? <div className="mt-4 flex flex-col gap-2">{actions}</div> : null}
      </div>
    </section>
  );
}
