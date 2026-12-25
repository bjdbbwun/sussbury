// The shell every tab lives in: one header, one rail, one rhythm.
//
// The screens used to draw their own top bar and their own rail, so the same
// app had five different navigations. Here the frame owns both, and a screen
// only draws its content. Colours come from the identity tokens (navy ground,
// gold action, verdict colours only for verdicts), and the motion is CSS.

import type { ReactNode } from 'react';
import { Icon, type IconName } from '../system/Icon';
import { isRtl, type Language } from '../../i18n';
import { shellCopy } from './copy';

export type TabIndex = 0 | 1 | 2 | 3 | 4;

// Same order as the labels below: home, check, history, family, account.
// One icon family for the whole app (src/components/system/Icon.tsx), filled
// on the tab that is open and outlined on the rest.
const ICONS: IconName[] = ['home', 'shield', 'history', 'group', 'person'];

export function AppFrame({
  language,
  title,
  active,
  onNav,
  action,
  onBack,
  backLabel,
  children,
}: {
  language: Language;
  title: string;
  active: TabIndex;
  onNav: (index: TabIndex) => void;
  action?: ReactNode;
  /** A screen opened over the tabs: the header carries the way back to them. */
  onBack?: () => void;
  backLabel?: string;
  children: ReactNode;
}) {
  const copy = shellCopy(language);
  // The rail reads right to left: home, check, then the history, then the circle.
  const labels = [copy.nav.home, copy.nav.check, copy.nav.history, copy.nav.family, copy.nav.settings];

  return (
    <div dir={isRtl(language) ? 'rtl' : 'ltr'} className="min-h-[100dvh]" style={{ background: 'var(--nb-bg)', color: 'var(--nb-text)' }}>
      <div className="mx-auto flex min-h-[100dvh] w-full lg:max-w-[1120px]">
        {/* A wide screen keeps the rail at the side, where it does not cover content. */}
        <aside
          className="sticky top-0 hidden h-[100dvh] w-[92px] shrink-0 flex-col items-center gap-1 py-6 lg:flex"
          style={{ borderInlineEnd: '1px solid var(--nb-border)' }}
        >
          <img src="/brand/v2/mark.png" alt="" className="mb-6 h-7 w-auto select-none dark:hidden" />
          <img src="/brand/v2/mark-light.png" alt="" className="mb-6 hidden h-7 w-auto select-none dark:block" />
          {labels.map((label, index) => (
            <RailItem key={label} label={label} index={index as TabIndex} active={active} onNav={onNav} side />
          ))}
        </aside>

        <div className="flex min-h-[100dvh] min-w-0 flex-1 flex-col">
          {/* Solid, not a fade: a sticky header with a transparent bottom edge let
              the screen underneath show through, and on the scan screen a line of
              the hero was half visible under the title (23 Dec 2026). */}
          <header
            className="sticky top-0 z-30 flex items-center justify-between gap-3 px-4 pb-3 pt-4 lg:px-8 lg:pt-6"
            style={{ background: 'var(--nb-bg)' }}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              {onBack ? (
                <button
                  type="button"
                  onClick={onBack}
                  aria-label={backLabel}
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center"
                  style={{ borderRadius: 12, background: 'var(--surface)', border: '1px solid var(--nb-border)', color: 'var(--nb-text)' }}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" style={{ transform: isRtl(language) ? 'scaleX(-1)' : undefined }}>
                    <path d="M14.5 5.5 8 12l6.5 6.5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              ) : null}
              <img src="/brand/v2/mark.png" alt="" className="h-6 w-auto select-none dark:hidden" />
              <img src="/brand/v2/mark-light.png" alt="" className="hidden h-6 w-auto select-none dark:block" />
              <h1 className="truncate text-[17px] font-semibold leading-tight" style={{ letterSpacing: 0 }}>
                {title}
              </h1>
            </div>
            {action}
          </header>

          <main className="min-w-0 flex-1 px-4 pb-32 lg:px-8 lg:pb-12">{children}</main>

          <nav
            className="fixed inset-x-0 bottom-0 z-30 lg:hidden"
            style={{ background: 'var(--nb-bg)', borderTop: '1px solid var(--nb-border)' }}
          >
            <div className="mx-auto flex w-full max-w-[560px] items-stretch px-2 pb-[max(6px,env(safe-area-inset-bottom))] pt-1.5">
              {labels.map((label, index) => (
                <RailItem key={label} label={label} index={index as TabIndex} active={active} onNav={onNav} />
              ))}
            </div>
          </nav>
        </div>
      </div>
    </div>
  );
}

function RailItem({
  label,
  index,
  active,
  onNav,
  side = false,
}: {
  label: string;
  index: TabIndex;
  active: TabIndex;
  onNav: (index: TabIndex) => void;
  side?: boolean;
  key?: string | number;
}) {
  const iconName = ICONS[index];
  const on = active === index;
  return (
    <button
      type="button"
      onClick={() => onNav(index)}
      aria-current={on ? 'page' : undefined}
      className={`group flex flex-1 flex-col items-center justify-center gap-1 rounded-[14px] py-1.5 ${side ? 'w-full' : ''}`}
      style={{ background: 'transparent' }}
    >
      <span
        className="inline-flex items-center justify-center transition-all duration-200"
        style={{
          width: 34,
          height: 26,
          borderRadius: 9,
          background: on ? 'var(--nb-accent-soft)' : 'transparent',
          transform: on ? 'translateY(-1px)' : 'none',
        }}
      >
        <Icon
          name={iconName}
          size={24}
          fill={on}
          style={{ color: on ? 'var(--nb-accent)' : 'var(--nb-faint)' }}
        />
      </span>
      <span
        className="text-[11px] leading-none transition-colors duration-200"
        style={{ color: on ? 'var(--nb-accent)' : 'var(--nb-faint)', fontWeight: 500, letterSpacing: 0 }}
      >
        {label}
      </span>
    </button>
  );
}

/** A surface: one radius, one hairline, no stacked borders. */
export function Card({ children, className = '', glow = false }: { children: ReactNode; className?: string; glow?: boolean }) {
  return (
    <div
      className={`relative overflow-hidden rounded-[22px] ${className}`}
      style={{
        background: 'var(--surface)',
        border: '1px solid var(--nb-border)',
        boxShadow: 'var(--shadow-card)',
      }}
    >
      {glow ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[150px]"
          style={{ background: 'radial-gradient(120% 100% at 50% -30%, var(--nb-accent-soft), transparent 72%)' }}
        />
      ) : null}
      {children}
    </div>
  );
}

export function SectionTitle({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="mb-2.5 flex items-baseline justify-between gap-3">
      <h2 className="text-[14px] font-semibold" style={{ color: 'var(--nb-text)' }}>
        {title}
      </h2>
      {action}
    </div>
  );
}

const TONE_INK: Record<string, string> = {
  safe: 'var(--safe-ink)',
  suspicious: 'var(--warn-ink)',
  dangerous: 'var(--danger-ink)',
  unknown: 'var(--muted)',
};
const TONE_BG: Record<string, string> = {
  safe: 'var(--safe-soft)',
  suspicious: 'var(--warn-soft)',
  dangerous: 'var(--danger-soft)',
  unknown: 'var(--nb-panel)',
};

/** The verdict keeps its word and its colour; nothing else in the app uses them. */
export function VerdictChip({ tone, label }: { tone: string; label: string }) {
  return (
    <span
      className="inline-flex shrink-0 items-center rounded-full px-2.5 py-[3px] text-[11.5px] font-medium"
      style={{ color: TONE_INK[tone] ?? TONE_INK.unknown, background: TONE_BG[tone] ?? TONE_BG.unknown }}
    >
      {label}
    </span>
  );
}

export function dotColour(tone: string): string {
  if (tone === 'safe') return 'var(--safe)';
  if (tone === 'suspicious') return 'var(--warn)';
  if (tone === 'dangerous') return 'var(--danger)';
  return 'var(--faint)';
}
