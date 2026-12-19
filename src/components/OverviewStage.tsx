import type { ReactNode } from 'react';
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

const GROUND = {
  dark: { bg: '#070B10', ink: '#F3F7FA', muted: '#9BA8B4', line: 'rgba(255,255,255,0.10)', accent: '#3EE08F', danger: '#FF5F57', unknown: '#8C9BA8' },
  light: { bg: '#FFFFFF', ink: '#0A1016', muted: '#5B6874', line: 'rgba(10,16,22,0.12)', accent: '#0B7A56', danger: '#C42A22', unknown: '#55636F' },
};

export function OverviewStage({
  numbers,
  days,
  copy,
  language,
  theme = 'dark',
  actions,
  className = '',
}: OverviewStageProps) {
  const t = theme === 'dark' ? GROUND.dark : GROUND.light;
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
      style={{ background: t.bg, color: t.ink }}
    >
      <span aria-hidden="true" className="absolute inset-y-0 start-0 w-[6px]" style={{ background: t.accent }} />

      <div className="relative flex flex-1 flex-col p-6 ps-8 pt-10 sm:p-8 sm:ps-10 sm:pt-12">
        <div className="flex flex-1 flex-col justify-center gap-10">
          <div>
            <p className="text-[11.5px]" style={{ ...tracked, color: t.muted }}>
              {copy.eyebrow}
            </p>
            <p className="mt-2 flex items-end gap-3">
              <span className="font-semibold leading-none" style={{ fontSize: 'clamp(64px, 22vw, 96px)', letterSpacing: '-0.04em' }}>
                {numbers.checks}
              </span>
              <span className="pb-2 text-[15px]" style={{ color: t.muted }}>
                {numbers.checks === 0 ? copy.checksEmpty : copy.checksUnit}
              </span>
            </p>
            <p className="mt-3 max-w-[38ch] text-[13.5px] leading-relaxed" style={{ color: t.muted }}>
              {copy.lede}
            </p>
          </div>

          <dl className="grid grid-cols-3 gap-4" style={{ borderTop: `1px solid ${t.line}`, paddingTop: '20px' }}>
            {figures.map((figure) => (
              <div key={figure.label} className="min-w-0">
                <dt className="flex items-center gap-2 text-[11.5px]" style={{ color: t.muted }}>
                  <span aria-hidden="true" className="block h-[8px] w-[8px] rounded-full" style={{ background: figure.colour }} />
                  <span className="truncate">{figure.label}</span>
                </dt>
                <dd className="mt-1.5 text-[26px] font-semibold leading-none tabular-nums" style={{ color: t.ink }}>
                  {figure.value}
                </dd>
              </div>
            ))}
          </dl>

          <div>
            <p className="text-[11.5px]" style={{ ...tracked, color: t.muted }}>
              {copy.week}
            </p>
            <div className="mt-3 flex items-end gap-2" aria-hidden="true">
              {week.map((count, index) => (
                <span key={index} className="flex flex-1 flex-col items-center gap-2">
                  <span
                    className="w-full rounded-[3px]"
                    style={{
                      height: `${Math.max(6, Math.round((count / peak) * 56))}px`,
                      background: count === 0 ? t.line : t.accent,
                      opacity: count === 0 ? 1 : 0.9,
                    }}
                  />
                  <span className="text-[10px]" style={{ color: t.muted }}>
                    {copy.days[index]}
                  </span>
                </span>
              ))}
            </div>
          </div>
        </div>

        {actions ? <div className="mt-8 flex flex-col gap-2 sm:flex-row-reverse sm:justify-start">{actions}</div> : null}
      </div>
    </section>
  );
}
