import type { ReactNode } from 'react';
import type { Language } from '../i18n';
import type { OverviewCopy, OverviewNumbers } from './OverviewStage';

/* ---------------------------------------------------------------------------
   The editorial world: a warm cream ground, one saturated brand colour used
   for the type itself, very round corners, big scale and a lot of air.

   The brand colour is International Klein Blue (#002FA7). It is chosen against
   the four verdict colours on purpose: it cannot be mistaken for the danger
   red, the suspicious amber, the safe green or the unknown grey, so a screen
   made only of brand colour can never read as a verdict. Verdict colours are
   used in exactly one place here, the three figures.

   Every figure comes from rows that exist. No score, no days protected.
--------------------------------------------------------------------------- */

const CREAM = '#F4F2E7';
const PAPER = '#FFFDF6';
const BRAND = '#002FA7';
const BRAND_SOFT = 'rgba(0, 47, 167, 0.18)';
const BRAND_LINE = 'rgba(0, 47, 167, 0.22)';

const VERDICT = {
  danger: '#C42A22',
  warn: '#B26A00',
  unknown: '#6B6B6B',
};

/** Seven segments, one per day. Lit only when a check ran that day. */
function WeekRing({
  days,
  total,
  caption,
  size = 236,
}: {
  days: number[];
  total: number;
  caption: string;
  size?: number;
}) {
  const week = days.slice(-7);
  const radius = size / 2 - 14;
  const centre = size / 2;
  const stroke = 18;
  const gap = 8;
  const span = 360 / 7;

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
        stroke={lit ? BRAND : BRAND_SOFT}
        strokeWidth={stroke}
        strokeLinecap="round"
      />
    );
  };

  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} role="img" aria-label={`${caption}: ${total}`}>
        {week.map((count, index) => arc(index, count > 0))}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-semibold leading-none tabular-nums" style={{ color: BRAND, fontSize: size / 3.1 }}>
          {total}
        </span>
        <span className="mt-2 text-[14px]" style={{ color: BRAND }}>
          {caption}
        </span>
      </div>
    </div>
  );
}

function Mark({ size = 46 }: { size?: number }) {
  return (
    <span
      className="inline-flex items-center justify-center"
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.34,
        background: BRAND,
      }}
    >
      <svg width={size * 0.56} height={size * 0.56} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M12 2.6 4.5 5.4v6.2c0 4.6 3.1 8.4 7.5 9.8 4.4-1.4 7.5-5.2 7.5-9.8V5.4L12 2.6Z"
          fill={CREAM}
        />
        <path d="m8.6 12.1 2.4 2.4 4.4-4.6" stroke={BRAND} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

export interface HomeEditorialProps {
  numbers: OverviewNumbers;
  days: number[];
  copy: OverviewCopy;
  language: Language;
  actions?: ReactNode;
  className?: string;
}

export function HomeEditorial({ numbers, days, copy, language, actions, className = '' }: HomeEditorialProps) {
  const arabic = language === 'Arabic';
  const figures = [
    { value: numbers.dangerous, label: copy.dangerous, colour: VERDICT.danger },
    { value: numbers.unconfirmed, label: copy.unconfirmed, colour: VERDICT.warn },
    { value: numbers.circle, label: numbers.circle === 0 ? copy.circleEmpty : copy.circle, colour: VERDICT.unknown },
  ];

  return (
    <section
      className={`relative isolate flex min-h-[520px] flex-col overflow-hidden ${className}`}
      style={{ background: CREAM, color: BRAND }}
    >
      <div className="relative flex flex-1 flex-col px-7 pt-8 pb-7">
        <div className="flex items-start justify-between">
          <Mark />
          <p className="text-[13px] font-medium" style={{ color: BRAND }}>
            {copy.week}
          </p>
        </div>

        <h1
          className="mt-6 font-semibold"
          style={{
            color: BRAND,
            fontSize: arabic ? 66 : 68,
            lineHeight: 1.02,
            letterSpacing: arabic ? undefined : '-0.03em',
            fontWeight: arabic ? 400 : 600,
          }}
        >
          {copy.eyebrow}
        </h1>

        <div className="mt-6 flex justify-center">
          <WeekRing
            days={days}
            total={numbers.checks}
            caption={numbers.checks === 0 ? copy.checksEmpty : copy.checksUnit}
          />
        </div>

        <div
          className="mt-7 px-6 py-5"
          style={{ background: PAPER, border: `1px solid ${BRAND_LINE}`, borderRadius: 32 }}
        >
          <dl className="grid grid-cols-3 gap-4">
            {figures.map((figure) => (
              <div key={figure.label} className="min-w-0">
                <dt className="text-[13px]" style={{ color: BRAND }}>
                  {figure.label}
                </dt>
                <dd
                  className="mt-2 text-[38px] font-semibold leading-none tabular-nums"
                  style={{ color: figure.colour }}
                >
                  {figure.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="flex-1" />

        <p className="text-[13.5px] leading-relaxed" style={{ color: BRAND, opacity: 0.8 }}>
          {copy.lede}
        </p>

        {actions ? <div className="mt-4 flex flex-col gap-2.5">{actions}</div> : null}
      </div>
    </section>
  );
}
