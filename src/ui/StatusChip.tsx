export type ChipTone = 'safe' | 'suspicious' | 'danger' | 'unknown' | 'neutral';

/* The fill carries the tone and the word carries the meaning, so the colour is
   never the only thing that says which verdict this is. Near-black on the fill
   measures 8.44:1, 10.32:1 and 5.30:1, in both themes. */
const TONES: Record<ChipTone, string> = {
  safe: 'bg-safe text-on-verdict',
  suspicious: 'bg-warn text-on-verdict',
  danger: 'bg-danger text-on-verdict',
  unknown: 'bg-bg-soft text-ink border border-line-strong',
  neutral: 'bg-surface-2 text-muted border border-line',
};

export function StatusChip({
  tone,
  children,
  icon,
  size = 'md',
}: {
  tone: ChipTone;
  children: any;
  icon?: any;
  size?: 'sm' | 'md';
}) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-[var(--r-full)] font-semibold ${
        size === 'sm' ? 'px-2.5 py-1 text-[11.5px]' : 'px-3 py-1.5 text-[13px]'
      } ${TONES[tone]}`}
    >
      {icon}
      {children}
    </span>
  );
}
