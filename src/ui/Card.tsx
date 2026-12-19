export interface CardProps {
  padded?: boolean;
  tone?: 'plain' | 'raised';
  className?: string;
  children?: any;
  id?: string;
  key?: any;
}

export function Card({ padded = true, tone = 'plain', className = '', children, ...rest }: CardProps) {
  return (
    <div
      className={`rounded-[var(--r-lg)] border border-line bg-surface ${
        tone === 'raised' ? 'shadow-[var(--shadow-card)]' : ''
      } ${padded ? 'p-5 sm:p-6' : ''} ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}

export function CardHeader({ title, hint, action }: { title: any; hint?: any; action?: any }) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="text-[15px] font-semibold leading-tight text-ink">{title}</h2>
        {hint ? <p className="mt-1 text-[13px] leading-relaxed text-muted">{hint}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export function Section({ title, hint, action, children }: { title: any; hint?: any; action?: any; children?: any }) {
  return (
    <section className="space-y-3">
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[13px] font-semibold uppercase tracking-[0.06em] text-faint">{title}</h2>
          {hint ? <p className="mt-1 text-[13px] text-muted">{hint}</p> : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      {children}
    </section>
  );
}
