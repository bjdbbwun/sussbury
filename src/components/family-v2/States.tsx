// The four states a screen can be in, designed rather than left blank.
//
// Loading is a skeleton of the thing that is coming, so the page does not jump
// when the data lands. Empty says what is missing and what to do about it. Error
// keeps the last thing we know and offers one action. Offline says the check did
// not run, which is different from a check that ran and found nothing.

import type { Language } from '../../i18n';
import { Icon } from '../system/Icon';
import { familyCopy } from './copy';

const C = {
  surface: 'var(--surface)',
  ink: 'var(--ink)',
  ink2: 'var(--muted)',
  line: 'var(--line)',
  danger: 'var(--danger-ink)',
  green: 'var(--accent)',
};

/** A card-shaped placeholder, pulsing gently while the real rows are read. */
export function SkeletonCard({ lines = 2 }: { lines?: number }) {
  return (
    <section
      className="rounded-[18px] p-4"
      style={{ background: C.surface, boxShadow: 'var(--shadow-card)' }}
      aria-hidden
    >
      <div className="status-dot mb-2" data-running="true" />
      {Array.from({ length: lines }).map((_, index) => (
        <div
          key={index}
          className="mb-2 h-[12px] rounded-full"
          style={{
            background: 'var(--surface-2)',
            width: index === 0 ? '55%' : '80%',
            animation: 'dot-pulse 1600ms var(--ease-out) infinite',
          }}
        />
      ))}
    </section>
  );
}

export function EmptyState({ title, line, icon = 'shield' }: { title: string; line?: string; icon?: 'shield' | 'group' | 'description' }) {
  return (
    <section className="rounded-[18px] p-5 text-center" style={{ background: C.surface, boxShadow: 'var(--shadow-card)' }}>
      <span className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full" style={{ background: 'var(--accent-soft)' }}>
        <Icon name={icon} size={18} color={C.green} />
      </span>
      <p className="text-[14px] font-medium" style={{ color: C.ink }}>{title}</p>
      {line ? <p className="mt-1 text-[12.5px] leading-relaxed" style={{ color: C.ink2 }}>{line}</p> : null}
    </section>
  );
}

export function ErrorState({ language, line, onRetry }: { language: Language; line: string; onRetry?: () => void }) {
  const t = familyCopy(language);
  return (
    <section
      className="rounded-[18px] p-4"
      style={{ background: C.surface, boxShadow: 'var(--shadow-card)', borderInlineStart: `3px solid ${C.danger}` }}
      role="alert"
    >
      <p className="text-[13px] leading-relaxed" style={{ color: C.ink }}>{line}</p>
      {onRetry ? (
        <button type="button" onClick={onRetry} className="mt-2 text-[12.5px] font-medium" style={{ color: C.green }}>
          {t.stateRetry}
        </button>
      ) : null}
    </section>
  );
}

export function OfflineState({ language }: { language: Language }) {
  const t = familyCopy(language);
  return (
    <section className="rounded-[18px] p-4" style={{ background: 'var(--warn-soft)', boxShadow: 'var(--shadow-card)' }}>
      <p className="text-[13px] leading-relaxed" style={{ color: 'var(--warn-ink)' }}>{t.stateOffline}</p>
    </section>
  );
}

export function isOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}
