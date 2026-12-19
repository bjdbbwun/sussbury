import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Glow, Panel, SKIN, type Skin } from './cyber';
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

const LANG_TAG: Record<string, string> = {
  Arabic: 'ar',
  English: 'en',
  French: 'fr',
  German: 'de',
  Spanish: 'es',
  Dutch: 'nl',
};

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
  /** How the count reads, with {count} where the number goes. The component
      fills it from the rows it actually renders, so the two cannot disagree. */
  countLabel?: string;
  /** What was checked, as the engine stored it. Quiet, under the facts. */
  preview?: string;
  actions?: ReactNode;
  language: Language;
  theme?: 'light' | 'dark';
  className?: string;
}

interface Look {
  /** The page behind everything. */
  ground: string;
  /** The fill: edge, rule and marks. */
  fill: string;
  /** The word, measured against the ground. */
  ink: string;
  /** Body text and the quiet facts. */
  muted: string;
  /** Hairlines and the field. */
  line: string;
  /** Grid cell in px: how dense the field reads. */
  cell: number;
  /** Whether the field is a grid of lines or a field of dots. */
  texture: 'grid' | 'dots';
}

/* Dark is the product's own ground: near-black, one accent doing the work, and
   nothing else in colour. The light theme is the same language on paper. The
   accent is the verdict's, and it is the only colour on the screen. */
const DARK = {
  ground: '#070B10',
  ink: '#F3F7FA',
  muted: '#9BA8B4',
  line: 'rgba(255, 255, 255, 0.10)',
  danger: '#FF5F57',
  warn: '#F7B955',
  safe: '#3EE08F',
  unknown: '#8C9BA8',
};

const LIGHT = {
  ground: '#FFFFFF',
  ink: '#0A1016',
  muted: '#5B6874',
  line: 'rgba(10, 16, 22, 0.12)',
  danger: '#C42A22',
  warn: '#8A5A00',
  safe: '#0B7A56',
  unknown: '#55636F',
};

function lookFor(verdict: StageVerdict, theme: 'light' | 'dark'): Look {
  const t = theme === 'dark' ? DARK : LIGHT;
  const skin = SKIN[theme];
  switch (verdict) {
    case 'dangerous':
      return { ground: skin.ground, fill: t.danger, ink: t.danger, muted: t.muted, line: t.line, cell: 18, texture: 'grid' };
    case 'suspicious':
      return { ground: skin.ground, fill: t.warn, ink: t.warn, muted: t.muted, line: t.line, cell: 24, texture: 'grid' };
    case 'safe':
      return { ground: skin.ground, fill: t.safe, ink: t.safe, muted: t.muted, line: t.line, cell: 34, texture: 'grid' };
    default:
      // Nothing was established, so nothing is coloured: the screen stays grey.
      return { ground: skin.ground, fill: t.unknown, ink: t.ink, muted: t.muted, line: t.line, cell: 20, texture: 'dots' };
  }
}

export function VerdictStage({
  verdict,
  headline,
  reason,
  findings = [],
  meta = [],
  nothingFound,
  countLabel,
  preview,
  actions,
  language,
  theme = 'dark',
  className = '',
}: VerdictStageProps) {
  const look = lookFor(verdict, theme);
  const skin: Skin = SKIN[theme];
  const arabic = language === 'Arabic';
  // The word's size is measured, not guessed from a character count. The rule:
  // the largest size at which the whole verdict sits on one line, down to a
  // floor of 40px. Below the floor the phrase cannot hold one line in this
  // language at this width, and it is set to two balanced lines at 44px rather
  // than shrinking to a whisper. Arabic is a deliberate choice here, not an
  // accident of overflow: "خطر مرتفع" holds one line at the measured size,
  // and the longer phrases take the two-line rule.
  const headlineRef = useRef<HTMLHeadingElement>(null);
  const [headlineSize, setHeadlineSize] = useState(64);

  useLayoutEffect(() => {
    const element = headlineRef.current;
    const parent = element?.parentElement;
    if (!element || !parent) return;
    let cancelled = false;

    const measure = () => {
      if (cancelled) return;
      const width = parent.clientWidth;
      if (!width) return;
      const fits = (px: number) => {
        element.style.fontSize = `${px}px`;
        element.style.whiteSpace = 'nowrap';
        const wide = element.scrollWidth;
        element.style.whiteSpace = '';
        return wide <= width;
      };
      let chosen = 0;
      for (let px = 96; px >= 40; px -= 2) {
        if (fits(px)) {
          chosen = px;
          break;
        }
      }
      if (!chosen) chosen = 44; // two lines, composed
      element.style.fontSize = `${chosen}px`;
      setHeadlineSize(chosen);
    };

    measure();
    // Inter and the Arabic face land after the first paint on a cold load.
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      void document.fonts.ready.then(measure);
    }
    return () => {
      cancelled = true;
    };
  }, [headline, language]);

  // One source of truth: the rows drawn are the rows counted. The bars stop at
  // twelve so a long list cannot overflow the edge; the number never stops.
  const rows = findings;
  const marks = rows.slice(0, 12);
  const count = countLabel ? countLabel.replace('{count}', String(rows.length)) : String(rows.length);

  const field: CSSProperties =
    look.texture === 'grid'
      ? {
          backgroundImage:
            'linear-gradient(to right, currentColor 1px, transparent 1px), linear-gradient(to bottom, currentColor 1px, transparent 1px)',
          backgroundSize: `${look.cell}px ${look.cell}px`,
          maskImage: 'radial-gradient(130% 85% at 50% 0%, #000 20%, transparent 78%)',
          WebkitMaskImage: 'radial-gradient(130% 85% at 50% 0%, #000 20%, transparent 78%)',
        }
      : {
          backgroundImage: 'radial-gradient(currentColor 1px, transparent 1px)',
          backgroundSize: `${look.cell}px ${look.cell}px`,
          maskImage: 'radial-gradient(120% 80% at 50% 10%, #000 10%, transparent 72%)',
          WebkitMaskImage: 'radial-gradient(120% 80% at 50% 10%, #000 10%, transparent 72%)',
        };

  return (
    <section
      role="status"
      aria-live="polite"
      data-verdict={verdict}
      className={`relative isolate flex min-h-[520px] flex-col overflow-hidden ${className}`}
      style={{ background: look.ground, color: skin.ink }}
    >
      {/* The edge: which state this screen is in, from across the room. */}
      <span aria-hidden="true" className="absolute inset-y-0 start-0 w-[6px]" style={{ background: look.fill }} />
      {/* The field: texture, never data. */}
      <span aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ ...field, color: look.line }} />

      <div className="relative flex flex-1 flex-col p-6 ps-8 pt-10 sm:p-8 sm:ps-10 sm:pt-12">
        {/* The screen never pushes the actions off the bottom: the middle
            scrolls, the actions stay put. */}
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain">
        <div className="flex flex-1 flex-col justify-center gap-8 lg:flex-row lg:items-center lg:gap-14">
        <div className="relative lg:flex-1">
          <Glow colour={skin.glow} size={300} className="start-4 top-2 -z-10" />
          <h2
            ref={headlineRef}
            dir="auto"
            lang={LANG_TAG[language] ?? 'en'}
            className="font-semibold text-balance"
            style={{
              color: look.ink,
              fontSize: `${headlineSize}px`,
              lineHeight: 1.04,
              // A Dutch compound ("waarschuwingssignaal") is one word and will
              // run past the column at any size. Break it rather than clip it.
              overflowWrap: 'anywhere',
              hyphens: 'auto',
              // Arabic keeps the body's own face and weight: large, never a
              // display treatment. Latin keeps its tight tracking and weight.
              fontWeight: arabic ? 400 : 600,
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
          <p dir="auto" className="mt-5 max-w-[34ch] text-[16px] leading-relaxed">
            {reason}
          </p>
          {meta.length ? (
            <p
              className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px]"
              style={{
                color: look.muted,
                ...(arabic ? {} : { letterSpacing: '0.08em', textTransform: 'uppercase' as const }),
              }}
            >
              {meta.map((item, index) => (
                <span key={index} className="flex items-center gap-2">
                  {index > 0 ? <span aria-hidden="true">·</span> : null}
                  <span>{item}</span>
                </span>
              ))}
            </p>
          ) : null}
          {preview ? (
            <p
              dir="auto"
              className="mt-5 line-clamp-3 max-w-[42ch] pt-3 text-[13px] leading-relaxed"
              style={{ color: skin.preview, borderTop: `1px solid ${look.line}` }}
            >
              {preview}
            </p>
          ) : null}
        </div>

        <div className="space-y-4 lg:flex-1 lg:pt-2">
          {marks.length ? (
            <div className="flex items-center gap-3">
              <span
                className="text-[11.5px]"
                style={{
                  color: look.muted,
                  ...(arabic ? {} : { letterSpacing: '0.08em', textTransform: 'uppercase' as const }),
                }}
              >
                {count}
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
            <p className="text-[12.5px] leading-relaxed" style={{ color: look.muted }}>{nothingFound}</p>
          ) : null}

          {marks.length ? (
            <Panel skin={skin} className="overflow-hidden px-4 py-1">
            <ul>
              {rows.map((finding, index) => (
                <li
                  key={index}
                  className="flex gap-3 py-2.5"
                  style={index > 0 ? { borderTop: `1px solid ${skin.cardBorder}` } : undefined}
                >
                  <span className="mt-0.5 w-6 shrink-0 text-[11px] tabular-nums" style={{ color: look.muted }}>
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span dir="auto" className="text-[13px] leading-relaxed" style={{ color: skin.ink }}>
                    {finding}
                  </span>
                </li>
              ))}
            </ul>
            </Panel>
          ) : null}
        </div>

        </div>
        </div>

        {actions ? (
          <div className="mt-6 flex shrink-0 flex-col gap-2 sm:flex-row sm:justify-start">{actions}</div>
        ) : null}
      </div>
    </section>
  );
}
