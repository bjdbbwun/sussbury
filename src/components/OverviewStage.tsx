import type { ReactNode } from 'react';
import { Glow, Panel, ShieldMark, SKIN, WeekRing } from './cyber';
import type { Language } from '../i18n';

/* ---------------------------------------------------------------------------
   The overview, in the same language as the verdict stage.

   A prototype. Every figure here is computed from rows that exist, and the
   screen shows nothing it cannot compute: no protection score, no days
   protected, no rows for features we do not run. When a count is zero, it says
   zero, and when the circle is empty it says so.
--------------------------------------------------------------------------- */

export interface OverviewNumbers {
  /** Checks in the last seven days. */
  checks: number;
  dangerous: number;
  unconfirmed: number;
  /** People in the circle. */
  circle: number;
}

export interface OverviewCopy {
  eyebrow: string;
  checksUnit: string;
  checksEmpty: string;
  dangerous: string;
  unconfirmed: string;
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
  const peak = Math.max(1, ...days);
  const week = days.slice(-7);
  const tracked = arabic ? undefined : { letterSpacing: '0.08em', textTransform: 'uppercase' as const };

  const figures = [
    { value: numbers.dangerous, label: copy.dangerous, colour: t.danger },
    { value: numbers.unconfirmed, label: copy.unconfirmed, colour: t.unknown },
    { value: numbers.circle, label: numbers.circle === 0 ? copy.circleEmpty : copy.circle, colour: t.accent },
  ];

  return (
    <section
      className={`relative isolate flex min-h-[520px] flex-col overflow-hidden ${className}`}
      style={{ background: t.ground, color: t.ink }}
    >
      {/* No verdict lives on this screen, so the edge is neutral: a green edge
          here would read as "safe", which is a claim we are not making. */}
      <span aria-hidden="true" className="absolute inset-y-0 start-0 w-[6px]" style={{ background: t.line }} />

      <div className="relative flex flex-1 flex-col p-6 ps-8 pt-10 sm:p-8 sm:ps-10 sm:pt-12">
        <div className="flex flex-1 flex-col justify-center gap-7">
          <div className="flex items-start justify-between gap-4">
            <ShieldMark skin={t} />
            <div className="min-w-0 text-end">
              <p className="text-[11.5px]" style={{ ...tracked, color: t.muted }}>
                {copy.eyebrow}
              </p>
              <p className="mt-2 max-w-[30ch] text-[13.5px] leading-relaxed" style={{ color: t.muted }}>
                {copy.lede}
              </p>
            </div>
          </div>

          <div className="relative flex items-center justify-center py-2">
            <Glow colour={t.glow} size={300} className="-z-10" />
            <WeekRing
              days={days}
              total={numbers.checks}
              skin={t}
              label={copy.week}
              caption={numbers.checks === 0 ? copy.checksEmpty : copy.checksUnit}
            />
          </div>

          <Panel skin={t} className="px-4 py-3.5">
            <dl className="grid grid-cols-3 gap-3">
              {figures.map((figure) => (
                <div key={figure.label} className="min-w-0">
                  <dt className="flex items-center gap-1.5 text-[11px]" style={{ color: t.muted }}>
                    <span aria-hidden="true" className="block h-[7px] w-[7px] shrink-0 rounded-full" style={{ background: figure.colour }} />
                    <span className="truncate">{figure.label}</span>
                  </dt>
                  <dd className="mt-1.5 text-[24px] font-semibold leading-none tabular-nums" style={{ color: t.ink }}>
                    {figure.value}
                  </dd>
                </div>
              ))}
            </dl>
          </Panel>
        </div>

        {actions ? <div className="mt-8 flex flex-col gap-2 sm:flex-row-reverse sm:justify-start">{actions}</div> : null}
      </div>
    </section>
  );
}
