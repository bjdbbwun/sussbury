import type { CSSProperties, ReactNode } from 'react';
import type { Language } from '../i18n';

/* ---------------------------------------------------------------------------
   The verdict stage.

   A prototype, not a replacement: src/components/CheckScreen.tsx still owns the
   verdict surface in the app. This is the direction — the verdict is not a card
   wedged between two cards, it is the screen.

   Three things carry it, and none of them is decoration pretending to be data:

   1. The edge. A bar down the inline-start side of the whole surface, in the
      verdict's own colour. In Arabic it is on the right. One look from across a
      room tells you which state the screen is in, before you read a word.
   2. The field. A measuring grid behind the word, monochrome, whose spacing and
      texture come from the state: tight for danger, sparse for a check that
      cleared, dotted for one that established nothing. Nothing is invented; it
      is texture, and it never carries a number.
   3. The marks. One bar per finding the check actually recorded, in the same
      colour as the edge. The count is also written out, so the bars are never
      the only thing saying how much was found.

   Colour appears in exactly four places — edge, rule under the word, marks, and
   the word itself — and everywhere else the screen is ink, muted and line.
--------------------------------------------------------------------------- */

export type StageVerdict = 'dangerous' | 'suspicious' | 'safe' | 'unknown';

export interface VerdictStageProps {
  verdict: StageVerdict;
  /** The one word the screen is built around. The caller owns the wording. */
  headline: string;
  /** One sentence under it: why it decided that. */
  reason: string;
  /** What the check saw, one sentence each, in the reader's language. */
  findings?: string[];
  /** Small facts under the reason: the kind of check, when it ran, what cleared it. */
  meta?: string[];
  /** Shown when there are no findings at all, instead of an empty list. */
  nothingFound?: string;
  /** The count of findings as words, when the caller wants to say it its own way. */
  findingsLabel?: string;
  actions?: ReactNode;
  language: Language;
  className?: string;
}

interface Look {
  /** The fill: edge, rule and marks. */
  fill: string;
  /** The word. Measured against the surface in both themes. */
  ink: string;
  /** Grid cell in px: how dense the field reads. */
  cell: number;
  /** Whether the field is a grid of lines or a field of dots. */
  texture: 'grid' | 'dots';
}

function lookFor(verdict: StageVerdict): Look {
  switch (verdict) {
    case 'dangerous':
      return { fill: 'var(--danger)', ink: 'var(--danger-ink)', cell: 18, texture: 'grid' };
    case 'suspicious':
      return { fill: 'var(--warn)', ink: 'var(--warn-ink)', cell: 24, texture: 'grid' };
    case 'safe':
      return { fill: 'var(--safe)', ink: 'var(--safe-ink)', cell: 34, texture: 'grid' };
    default:
      // Nothing was established, so nothing is coloured: the screen stays ink.
      return { fill: 'var(--muted)', ink: 'var(--ink)', cell: 20, texture: 'dots' };
  }
}

export function VerdictStage({
  verdict,
  headline,
  reason,
  findings = [],
  meta = [],
  nothingFound,
  findingsLabel,
  actions,
  language,
  className = '',
}: VerdictStageProps) {
  const look = lookFor(verdict);
  const arabic = language === 'Arabic';
  const marks = findings.slice(0, 12);

  const field: CSSProperties =
    look.texture === 'grid'
      ? {
          backgroundImage:
            'linear-gradient(to right, var(--line) 1px, transparent 1px), linear-gradient(to bottom, var(--line) 1px, transparent 1px)',
          backgroundSize: `${look.cell}px ${look.cell}px`,
          maskImage: 'radial-gradient(130% 85% at 50% 0%, #000 20%, transparent 78%)',
          WebkitMaskImage: 'radial-gradient(130% 85% at 50% 0%, #000 20%, transparent 78%)',
        }
      : {
          backgroundImage: 'radial-gradient(var(--line-strong) 1px, transparent 1px)',
          backgroundSize: `${look.cell}px ${look.cell}px`,
          maskImage: 'radial-gradient(120% 80% at 50% 10%, #000 10%, transparent 72%)',
          WebkitMaskImage: 'radial-gradient(120% 80% at 50% 10%, #000 10%, transparent 72%)',
        };

  return (
    <section
      role="status"
      aria-live="polite"
      data-verdict={verdict}
      className={`relative isolate flex min-h-[520px] flex-col overflow-hidden border border-line bg-surface ${className}`}
    >
      {/* The edge: which state this screen is in, from across the room. */}
      <span aria-hidden="true" className="absolute inset-y-0 start-0 w-[6px]" style={{ background: look.fill }} />
      {/* The field: texture, never data. */}
      <span aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-90" style={field} />

      <div className="relative flex flex-1 flex-col p-6 ps-8 pt-10 sm:p-8 sm:ps-10 sm:pt-12">
        <div className="flex flex-1 flex-col justify-center gap-8 lg:flex-row lg:items-start lg:gap-14">
        <div className="lg:flex-1">
          <h2
            dir="auto"
            className="font-semibold text-balance"
            style={{
              color: look.ink,
              fontSize: 'clamp(46px, 15vw, 88px)',
              lineHeight: 0.98,
              letterSpacing: arabic ? undefined : '-0.035em',
            }}
          >
            {headline}
          </h2>
          <span
            aria-hidden="true"
            className="mt-5 block h-[3px] w-16 rounded-full"
            style={{ background: look.fill }}
          />
          <p dir="auto" className="mt-5 max-w-[34ch] text-[16px] leading-relaxed text-muted">
            {reason}
          </p>
          {meta.length ? (
            <p
              className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-faint"
              style={arabic ? undefined : { letterSpacing: '0.08em', textTransform: 'uppercase' }}
            >
              {meta.map((item, index) => (
                <span key={index} className="flex items-center gap-2">
                  {index > 0 ? <span aria-hidden="true">·</span> : null}
                  <span>{item}</span>
                </span>
              ))}
            </p>
          ) : null}
        </div>

        <div className="space-y-4 lg:flex-1 lg:pt-2">
          {marks.length ? (
            <div className="flex items-center gap-3">
              <span
                className="text-[11.5px] text-faint"
                style={arabic ? undefined : { letterSpacing: '0.08em', textTransform: 'uppercase' }}
              >
                {findingsLabel ?? String(findings.length)}
              </span>
              <span aria-hidden="true" className="flex items-end gap-[5px]">
                {marks.map((_, index) => (
                  <span
                    key={index}
                    className="block w-[3px] rounded-full"
                    style={{ height: 22, background: look.fill }}
                  />
                ))}
              </span>
            </div>
          ) : nothingFound ? (
            <p className="text-[12.5px] leading-relaxed text-faint">{nothingFound}</p>
          ) : null}

          {marks.length ? (
            <ul className="divide-y divide-line border-t border-line">
              {marks.slice(0, 4).map((finding, index) => (
                <li key={index} className="flex gap-3 py-2.5">
                  <span className="mt-0.5 w-6 shrink-0 text-[11px] tabular-nums text-faint">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span dir="auto" className="text-[13px] leading-relaxed text-ink">
                    {finding}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        </div>

        {actions ? <div className="mt-8 flex flex-col gap-2 sm:flex-row-reverse sm:justify-start">{actions}</div> : null}
      </div>
    </section>
  );
}
