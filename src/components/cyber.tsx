import type { ReactNode } from 'react';

/* ---------------------------------------------------------------------------
   The skin the reference asks for: a deep ground with a wash and a glow, real
   cards with depth, and one saturated accent.

   Everything here is React and Tailwind plus inline CSS. No new dependency, no
   build tooling, and no invented figure: the ring is seven segments, one per
   day, and a segment is lit only when a check ran that day.
--------------------------------------------------------------------------- */

export interface Skin {
  ground: string;
  card: string;
  cardBorder: string;
  cardShadow: string;
  ink: string;
  muted: string;
  /** The text that was checked: readable, never louder than the verdict. */
  preview: string;
  line: string;
  accent: string;
  accentInk: string;
  danger: string;
  warn: string;
  unknown: string;
  glow: string;
  ringTrack: string;
}

export const SKIN: Record<'dark' | 'light', Skin> = {
  dark: {
    ground:
      'radial-gradient(120% 78% at 50% -12%, rgba(62, 224, 143, 0.20), transparent 62%), radial-gradient(90% 60% at 104% 4%, rgba(56, 189, 248, 0.16), transparent 58%), linear-gradient(180deg, #05090D 0%, #060B10 100%)',
    card: 'linear-gradient(180deg, rgba(255,255,255,0.055), rgba(255,255,255,0.02))',
    cardBorder: 'rgba(255, 255, 255, 0.09)',
    cardShadow: '0 24px 48px -28px rgba(0, 0, 0, 0.95), inset 0 1px 0 rgba(255, 255, 255, 0.06)',
    ink: '#F2F7FA',
    muted: '#93A3B0',
    preview: '#C9D4DC',
    line: 'rgba(255, 255, 255, 0.10)',
    accent: '#3EE08F',
    accentInk: '#04211A',
    danger: '#FF5F57',
    warn: '#F7B955',
    unknown: '#93A3B0',
    glow: 'rgba(62, 224, 143, 0.45)',
    ringTrack: 'rgba(255, 255, 255, 0.10)',
  },
  light: {
    ground:
      'radial-gradient(110% 70% at 50% -14%, rgba(34, 199, 138, 0.16), transparent 60%), radial-gradient(80% 55% at 106% 2%, rgba(56, 189, 248, 0.12), transparent 55%), linear-gradient(180deg, #FBFDFC 0%, #F4F7F9 100%)',
    card: 'linear-gradient(180deg, #FFFFFF, #FBFCFD)',
    cardBorder: 'rgba(10, 16, 22, 0.08)',
    cardShadow: '0 18px 36px -26px rgba(10, 16, 22, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.9)',
    ink: '#0A1016',
    muted: '#5A6672',
    preview: '#3A4652',
    line: 'rgba(10, 16, 22, 0.10)',
    accent: '#0B8F63',
    accentInk: '#FFFFFF',
    danger: '#C42A22',
    warn: '#8A5A00',
    unknown: '#5A6672',
    glow: 'rgba(34, 199, 138, 0.28)',
    ringTrack: 'rgba(10, 16, 22, 0.10)',
  },
};

/** A raised card with the reference's depth. */
export function Panel({
  skin,
  className = '',
  children,
}: {
  skin: Skin;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={`rounded-[22px] ${className}`}
      style={{
        background: skin.card,
        border: `1px solid ${skin.cardBorder}`,
        boxShadow: skin.cardShadow,
      }}
    >
      {children}
    </div>
  );
}

/** The soft light behind the focal element. */
export function Glow({ colour, size = 260, className = '' }: { colour: string; size?: number; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute rounded-full ${className}`}
      style={{
        width: size,
        height: size,
        background: `radial-gradient(circle, ${colour} 0%, transparent 70%)`,
        filter: 'blur(18px)',
      }}
    />
  );
}

/**
 * Seven segments, one per day of the week. A segment is lit only when a check
 * ran that day, and the number in the middle is the number of checks. There is
 * no score, no percentage and no "days protected" anywhere in it.
 */
export function WeekRing({
  days,
  total,
  skin,
  label,
  caption,
  size = 184,
}: {
  days: number[];
  total: number;
  skin: Skin;
  label: string;
  caption: string;
  size?: number;
}) {
  const week = days.slice(-7);
  const radius = size / 2 - 12;
  const centre = size / 2;
  const stroke = 10;
  const gap = 10; // degrees between segments
  const span = 360 / 7;

  const arc = (index: number, lit: boolean) => {
    const start = index * span + gap / 2;
    const end = (index + 1) * span - gap / 2;
    const toPoint = (angle: number) => {
      const rad = ((angle - 90) * Math.PI) / 180;
      return [centre + radius * Math.cos(rad), centre + radius * Math.sin(rad)];
    };
    const [x1, y1] = toPoint(start);
    const [x2, y2] = toPoint(end);
    return (
      <path
        key={index}
        d={`M ${x1} ${y1} A ${radius} ${radius} 0 0 1 ${x2} ${y2}`}
        fill="none"
        stroke={lit ? skin.accent : skin.ringTrack}
        strokeWidth={stroke}
        strokeLinecap="round"
        style={lit ? { filter: `drop-shadow(0 0 6px ${skin.glow})` } : undefined}
      />
    );
  };

  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} role="img" aria-label={`${label}: ${total}`}>
        {week.map((count, index) => arc(index, count > 0))}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-semibold leading-none tabular-nums" style={{ color: skin.ink, fontSize: size / 4.2 }}>
          {total}
        </span>
        <span className="mt-1 max-w-[76%] text-center text-[11.5px]" style={{ color: skin.muted }}>
          {caption}
        </span>
      </div>
    </div>
  );
}

/** The mark at the top of the home screen. */
export function ShieldMark({ skin, size = 64 }: { skin: Skin; size?: number }) {
  return (
    <span
      className="inline-flex items-center justify-center rounded-[20px]"
      style={{
        width: size,
        height: size,
        background: `linear-gradient(160deg, ${skin.accent}, rgba(56, 189, 248, 0.9))`,
        boxShadow: `0 18px 40px -18px ${skin.glow}, inset 0 1px 0 rgba(255,255,255,0.35)`,
      }}
    >
      <svg width={size * 0.5} height={size * 0.5} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M12 2.6 4.5 5.4v6.2c0 4.6 3.1 8.4 7.5 9.8 4.4-1.4 7.5-5.2 7.5-9.8V5.4L12 2.6Z"
          fill={skin.accentInk}
          fillOpacity="0.92"
        />
        <path d="m8.6 12.1 2.4 2.4 4.4-4.6" stroke={skin.accent} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}
