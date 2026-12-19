export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon?: any;
  title: any;
  body?: any;
  action?: any;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-[var(--r-lg)] border border-dashed border-line-strong px-6 py-10 text-center">
      {icon ? <div className="text-faint" aria-hidden="true">{icon}</div> : null}
      <p className="text-[15px] font-medium text-ink">{title}</p>
      {body ? <p className="max-w-[46ch] text-[13px] leading-relaxed text-muted">{body}</p> : null}
      {action ? <div className="pt-1">{action}</div> : null}
    </div>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded-[var(--r-sm)] bg-bg-soft ${className}`} aria-hidden="true" />;
}
