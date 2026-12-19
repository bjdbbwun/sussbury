import type { ReactNode } from 'react';
import type { Language } from '../i18n';
import type { OverviewCopy, OverviewNumbers } from './OverviewStage';

/* ---------------------------------------------------------------------------
   The warm light world, from the reference's lighter product: an off-white
   warm ground, glass cards, a coral-to-red gradient in the ring and the bars,
   one mint highlight card, ink text, dense small blocks at normal type scale.

   Every block is filled from rows that exist. Where a block has no rows it
   keeps its place and says so, so the screen reads finished without inventing
   anything: the circle is empty on this account and says so.

   Verdict colour appears only on a verdict: the word in the last-checks rows,
   the marks, and the three figure numbers.
--------------------------------------------------------------------------- */

const GROUND = '#F5F0E7';
const INK = '#1C1A17';
const MUTED = '#6F675B';
const CARD = 'rgba(255, 255, 255, 0.74)';
const CARD_BORDER = 'rgba(255, 255, 255, 0.95)';
const CARD_SHADOW = '0 12px 28px -20px rgba(80, 55, 30, 0.55), inset 0 1px 0 rgba(255,255,255,0.9)';
const MINT = '#CFE8D3';
const MINT_INK = '#1E3D26';
const CORAL = '#FF7A59';
const RED = '#E23B22';

const VERDICT = {
  dangerous: '#C42A22',
  suspicious: '#B26A00',
  safe: '#1F7A4D',
  unknown: '#6B6B6B',
} as const;

export interface RecentCheck {
  /** What was checked, as the row stored it. */
  label: string;
  verdict: keyof typeof VERDICT;
  /** The word the app uses for that verdict. */
  word: string;
  time: string;
}

function Card({ children, className = '', padding = 'px-4 py-3.5', mint = false }: {
  children: ReactNode;
  key?: string;
  className?: string;
  padding?: string;
  mint?: boolean;
}) {
  return (
    <div
      className={`relative ${padding} ${className}`}
      style={{
        borderRadius: 20,
        background: mint ? MINT : CARD,
        border: `1px solid ${mint ? 'rgba(255,255,255,0.75)' : CARD_BORDER}`,
        boxShadow: CARD_SHADOW,
        backdropFilter: 'blur(14px)',
        WebkitBackdropFilter: 'blur(14px)',
      }}
    >
      {children}
    </div>
  );
}

/** Seven segments, one per day. Lit only when a check ran that day. */
function WeekRing({ days, total, size = 108 }: { days: number[]; total: number; size?: number }) {
  const week = days.slice(-7);
  const radius = size / 2 - 8;
  const centre = size / 2;
  const stroke = 10;
  const gap = 11;
  const span = 360 / 7;
  const id = 'weekRing';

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
        stroke={lit ? `url(#${id})` : 'rgba(28,26,23,0.10)'}
        strokeWidth={stroke}
        strokeLinecap="round"
      />
    );
  };

  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} role="img" aria-label={String(total)}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={CORAL} />
            <stop offset="100%" stopColor={RED} />
          </linearGradient>
        </defs>
        {week.map((count, index) => arc(index, count > 0))}
      </svg>
      <span className="absolute font-semibold leading-none tabular-nums" style={{ fontSize: 26, color: INK }}>
        {total}
      </span>
    </div>
  );
}

export interface HomeRapportProps {
  numbers: OverviewNumbers;
  days: number[];
  recent: RecentCheck[];
  /** Heading for the last-checks card, in the reader's language. */
  recentTitle?: string;
  /** Said when there are no scan rows at all. */
  recentEmpty?: string;
  copy: OverviewCopy;
  language: Language;
  actions?: ReactNode;
  className?: string;
}

export function HomeRapport({ numbers, days, recent, recentTitle, recentEmpty, copy, language, actions, className = '' }: HomeRapportProps) {
  const arabic = language === 'Arabic';
  const week = days.slice(-7);
  const peak = Math.max(1, ...week);
  const figures = [
    { value: numbers.dangerous, label: copy.dangerous, colour: VERDICT.dangerous },
    { value: numbers.unconfirmed, label: copy.unconfirmed, colour: VERDICT.suspicious },
    { value: numbers.circle, label: copy.circle, colour: VERDICT.unknown },
  ];

  return (
    <section
      className={`relative isolate flex min-h-[520px] flex-col overflow-hidden ${className}`}
      style={{ background: GROUND, color: INK }}
    >
      <div className="relative flex flex-1 flex-col gap-3 px-4 pt-4 pb-4">
        {/* Header */}
        <div className="flex items-center justify-between">
          <span
            className="inline-flex items-center justify-center"
            style={{ width: 34, height: 34, borderRadius: 11, background: `linear-gradient(150deg, ${CORAL}, ${RED})` }}
          >
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M12 2.6 4.5 5.4v6.2c0 4.6 3.1 8.4 7.5 9.8 4.4-1.4 7.5-5.2 7.5-9.8V5.4L12 2.6Z" fill="#FFFFFF" />
              <path d="m8.6 12.1 2.4 2.4 4.4-4.6" stroke={RED} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <h1 className="text-[19px]" style={{ color: INK, fontWeight: arabic ? 500 : 600 }}>
            {copy.eyebrow}
          </h1>
        </div>

        {/* Week ring, with the count from the rows */}
        <Card className="flex items-center gap-3" padding="px-4 py-3.5">
          <WeekRing days={days} total={numbers.checks} />
          <div className="min-w-0">
            <p className="text-[11.5px]" style={{ color: MUTED }}>
              {copy.week}
            </p>
            <p className="mt-1 text-[12.5px]" style={{ color: INK }}>
              {numbers.checks === 0 ? copy.checksEmpty : copy.checksUnit}
            </p>
          </div>
        </Card>

        {/* The three figures */}
        <div className="grid grid-cols-3 gap-2.5">
          {figures.map((figure) => (
            <Card key={figure.label} padding="px-3 py-2.5">
              <p className="truncate text-[10.5px]" style={{ color: MUTED }}>
                {figure.label}
              </p>
              <p className="mt-1 text-[20px] font-semibold leading-none tabular-nums" style={{ color: figure.colour }}>
                {figure.value}
              </p>
            </Card>
          ))}
        </div>

        {/* Last checks */}
        <Card padding="px-4 py-3">
          <div className="flex items-baseline justify-between">
            <p className="text-[11.5px]" style={{ color: MUTED }}>
              {recentTitle ?? copy.week}
            </p>
            <p className="text-[10.5px] tabular-nums" style={{ color: MUTED, opacity: 0.8 }}>
              {recent.length}
            </p>
          </div>
          <ul className="mt-1.5">
            {recent.length ? (
              recent.map((row, index) => (
                <li
                  key={`${row.label}-${index}`}
                  className="flex items-center gap-2 py-1.5"
                  style={index > 0 ? { borderTop: '1px solid rgba(28,26,23,0.07)' } : undefined}
                >
                  <span aria-hidden="true" className="block h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: VERDICT[row.verdict] }} />
                  <span dir="auto" className="min-w-0 flex-1 truncate text-[12px]" style={{ color: INK }}>
                    {row.label}
                  </span>
                  <span className="shrink-0 text-[11px]" style={{ color: VERDICT[row.verdict] }}>
                    {row.word}
                  </span>
                  <span className="shrink-0 text-[10.5px] tabular-nums" style={{ color: MUTED }}>
                    {row.time}
                  </span>
                </li>
              ))
            ) : (
              <li className="py-2 text-[12px]" style={{ color: MUTED }}>
                {recentEmpty ?? copy.checksEmpty}
              </li>
            )}
          </ul>
        </Card>

        {/* The week, as bars */}
        <Card padding="px-4 py-3">
          <div className="flex items-end justify-between gap-1.5" style={{ height: 48 }}>
            {week.map((count, index) => (
              <div key={index} className="flex flex-1 flex-col items-center justify-end gap-1.5">
                <span
                  className="block w-[26px] rounded-[9px]"
                  style={{
                    height: count > 0 ? Math.max(10, Math.round((count / peak) * 32)) : 6,
                    background: count > 0 ? `linear-gradient(180deg, ${CORAL}, ${RED})` : 'rgba(28,26,23,0.12)',
                  }}
                />
                <span className="text-[9.5px]" style={{ color: MUTED }}>
                  {copy.days[index] ?? ''}
                </span>
              </div>
            ))}
          </div>
        </Card>

        {/* The family circle: the one highlight card, and it says the truth */}
        <Card mint padding="px-4 py-3.5">
          <div className="flex items-center justify-between">
            <p className="text-[11.5px]" style={{ color: MINT_INK, opacity: 0.8 }}>
              {copy.circle}
            </p>
            <p className="text-[10.5px] tabular-nums" style={{ color: MINT_INK, opacity: 0.7 }}>
              {numbers.circle}
            </p>
          </div>
          <p className="mt-1.5 text-[12.5px]" style={{ color: MINT_INK }}>
            {numbers.circle === 0 ? copy.circleEmpty : copy.circle}
          </p>
        </Card>

        <div className="flex-1" />

        {actions ? <div className="flex flex-col gap-2">{actions}</div> : null}
      </div>
    </section>
  );
}
