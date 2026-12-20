import type { ReactNode } from 'react';
import { Glow, Panel, ShieldMark, SKIN, WeekRing } from './cyber';
import type { Language } from '../i18n';

/* ---------------------------------------------------------------------------
   The overview, in the same language as the verdict stage, drawn the way the
   reference draws it: one gradient behind the whole screen, a large glowing
   mark at the top, a lit card that sits above the background, and a ring that
   carries the week.

   A prototype. Every figure here is computed from rows that exist, and the
   screen shows nothing it cannot compute: no protection score, no days
   protected, no rows for features we do not run. When a count is zero, it says
   zero, and when the circle is empty it says so.
--------------------------------------------------------------------------- */

export interface OverviewNumbers {
  /** Checks in the last seven days. */
  checks: number;
  dangerous: number;
  /** Suspicious checks: the engine found something it does not trust. */
  unconfirmed: number;
  /** Checks that could not be verified at all. Not the same state as suspicious. */
  unverified?: number;
  /** People in the circle. */
  circle: number;
}

export interface OverviewCopy {
  eyebrow: string;
  checksUnit: string;
  checksEmpty: string;
  dangerous: string;
  unconfirmed: string;
  /** The word for a check that could not be verified. */
  unverified?: string;
  circle: string;
  circleEmpty: string;
  week: string;
  days: string[];
  primary: string;
  secondary: string;
  lede: string;
}

export interface OverviewStageProps {
  numbers: OverviewNumbers;
  /** Checks per day, oldest first, exactly seven entries. */
  days: number[];
  copy: OverviewCopy;
  language: Language;
  theme?: 'light' | 'dark';
  actions?: ReactNode;
  className?: string;
}

export function OverviewStage({
  numbers,
  days,
  copy,
  language,
  theme = 'dark',
  actions,
  className = '',
}: OverviewStageProps) {
  const t = SKIN[theme];
  const arabic = language === 'Arabic';
  const tracked = arabic ? undefined : { letterSpacing: '0.14em', textTransform: 'uppercase' as const };

  const figures = [
    { value: numbers.dangerous, label: copy.dangerous, colour: t.danger },
    { value: numbers.unconfirmed, label: copy.unconfirmed, colour: t.warn },
    { value: numbers.circle, label: numbers.circle === 0 ? copy.circleEmpty : copy.circle, colour: t.accent },
  ];

  return (
    <section
      className={`relative isolate flex min-h-[520px] flex-col overflow-hidden ${className}`}
      style={{ background: t.groundHome, color: t.ink }}
    >
      {/* The gradient is the surface. No edge bar: nothing on this screen is a
          verdict, and a coloured edge would read as one. */}
      <div className="relative flex flex-1 flex-col px-7 pt-12 pb-7">
        <div className="flex flex-col items-center text-center">
          <div className="relative flex justify-center">
            <Glow colour={t.glow} size={330} className="-top-24 -z-10" />
            <ShieldMark skin={t} size={118} />
          </div>

          <p className="mt-6 text-[12px]" style={{ ...tracked, color: 'rgba(240, 255, 250, 0.82)' }}>
            {copy.eyebrow}
          </p>

          <div className="relative mt-7 flex justify-center">
            <Glow colour="rgba(59, 255, 166, 0.42)" size={300} className="-top-12 -z-10" />
            <WeekRing
              days={days}
              total={numbers.checks}
              skin={t}
              label={copy.week}
              caption={numbers.checks === 0 ? copy.checksEmpty : copy.checksUnit}
              captionColour="rgba(240, 255, 250, 0.86)"
              size={236}
            />
          </div>
        </div>

        <Panel skin={t} className="mt-8 px-5 py-5">
          <dl className="grid grid-cols-3 gap-4">
            {figures.map((figure) => (
              <div key={figure.label} className="min-w-0">
                <dt className="flex items-center gap-1.5 text-[11.5px]" style={{ color: 'rgba(240, 255, 250, 0.88)' }}>
                  <span
                    aria-hidden="true"
                    className="block h-[8px] w-[8px] shrink-0 rounded-full"
                    style={{ background: figure.colour, boxShadow: `0 0 10px ${figure.colour}` }}
                  />
                  <span className="truncate">{figure.label}</span>
                </dt>
                <dd className="mt-2 text-[30px] font-semibold leading-none tabular-nums" style={{ color: t.ink }}>
                  {figure.value}
                </dd>
              </div>
            ))}
          </dl>
        </Panel>

        <div className="flex-1" />

        <p className="mx-auto max-w-[34ch] text-center text-[12.5px] leading-relaxed" style={{ color: 'rgba(240, 255, 250, 0.78)' }}>
          {copy.lede}
        </p>

        {actions ? <div className="mt-5 flex flex-col gap-2.5">{actions}</div> : null}
      </div>
    </section>
  );
}
