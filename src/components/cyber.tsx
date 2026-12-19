import type { ReactNode } from 'react';

/* ---------------------------------------------------------------------------
   The skin the reference asks for: a deep ground with a wash and a glow, real
   cards with depth, and one saturated accent.

   Everything here is React and Tailwind plus inline CSS. No new dependency, no
   build tooling, and no invented figure: the ring is seven segments, one per
   day, and a segment is lit only when a check ran that day.
--------------------------------------------------------------------------- */

export interface Skin {
  /** The verdict screen's ground. */
  ground: string;
  /** The home screen's ground: the reference's whole-screen gradient. */
  groundHome: string;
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
    // Green at the top right, teal through the middle, a deep blue corner at
    // the bottom: the gradient covers the whole screen and stays behind
    // everything, the way the reference draws it.
    groundHome:
      'radial-gradient(85% 55% at 84% -4%, rgba(52, 240, 158, 0.46), transparent 62%), radial-gradient(95% 65% at 6% 104%, rgba(41, 98, 255, 0.46), transparent 66%), radial-gradient(70% 45% at 50% 46%, rgba(16, 150, 138, 0.16), transparent 70%), linear-gradient(168deg, #041C16 0%, #05231F 34%, #05203A 64%, #05152B 100%)',
    card: 'linear-gradient(158deg, rgba(80, 255, 190, 0.20) 0%, rgba(24, 120, 140, 0.22) 48%, rgba(12, 40, 66, 0.42) 100%)',
    cardBorder: 'rgba(180, 255, 226, 0.26)',
    cardShadow:
      '0 30px 60px -26px rgba(0, 12, 20, 0.92), 0 2px 0 rgba(255, 255, 255, 0.10) inset, 0 -18px 40px -30px rgba(52, 240, 158, 0.55) inset',
    ink: '#F2F7FA',
    muted: '#93A3B0',
    preview: '#C9D4DC',
    line: 'rgba(255, 255, 255, 0.10)',
    accent: '#3BFFA6',
    accentInk: '#04211A',
    danger: '#FF5F57',
    warn: '#F7B955',
    unknown: '#93A3B0',
    glow: 'rgba(59, 255, 166, 0.65)',
    ringTrack: 'rgba(205, 255, 240, 0.14)',
  },
  light: {
    groundHome:
      'radial-gradient(85% 55% at 84% -4%, rgba(34, 199, 138, 0.30), transparent 62%), radial-gradient(95% 65% at 6% 104%, rgba(41, 98, 255, 0.22), transparent 66%), linear-gradient(168deg, #F3FBF7 0%, #EAF7F4 40%, #E8F2FB 100%)',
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
  captionColour,
}: {
  days: number[];
  total: number;
  skin: Skin;
  label: string;
  caption: string;
  size?: number;
  captionColour?: string;
}) {
  const week = days.slice(-7);
  const radius = size / 2 - 12;
  const centre = size / 2;
  const stroke = 16;
  const gap = 9; // degrees between segments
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
        style={lit ? { filter: `drop-shadow(0 0 10px ${skin.glow}) drop-shadow(0 0 22px ${skin.glow})` } : undefined}
      />
    );
  };

  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} role="img" aria-label={`${label}: ${total}`}>
        {week.map((count, index) => arc(index, count > 0))}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-semibold leading-none tabular-nums" style={{ color: skin.ink, fontSize: size / 3.6 }}>
          {total}
        </span>
        <span className="mt-2 max-w-[80%] text-center text-[13px]" style={{ color: captionColour ?? skin.muted }}>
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
      className="inline-flex items-center justify-center"
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.30,
        background: `linear-gradient(158deg, ${skin.accent} 0%, #2FE0C0 46%, #3FA0FF 100%)`,
        boxShadow: `0 34px 70px -22px ${skin.glow}, 0 0 0 1px rgba(255,255,255,0.18) inset, 0 2px 0 rgba(255,255,255,0.45) inset`,
      }}
    >
      <svg width={size * 0.54} height={size * 0.54} viewBox="0 0 24 24" fill="none" aria-hidden="true">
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
