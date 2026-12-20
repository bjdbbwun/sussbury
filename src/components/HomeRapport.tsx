import type { ReactNode } from 'react';
import type { Language } from '../i18n';
import type { OverviewCopy, OverviewNumbers } from './OverviewStage';

/* ---------------------------------------------------------------------------
   The warm dashboard, built to the reference's structure rather than its
   palette alone: a top strip, one full-colour hero carrying the ring and its
   number, a row of tinted KPI tiles, a chart block with an axis, a mix block,
   a list with colour down its start edge, one solid mint card with its action,
   and the two actions at the foot. Eight blocks, four of them carrying colour.

   Every figure comes from rows that exist. A block with no rows keeps its shape
   and says so: the circle is empty on this account and states it.

   Verdict colour appears only on a verdict: the tiles, the chart, the mix bar,
   and the list.
--------------------------------------------------------------------------- */

const GROUND = '#F5F0E7';
const INK = '#1C1A17';
const MUTED = '#6F675B';
const CARD = 'rgba(255, 255, 255, 0.78)';
const CARD_BORDER = 'rgba(255, 255, 255, 0.95)';
const CARD_SHADOW = '0 10px 24px -20px rgba(80, 55, 30, 0.5), inset 0 1px 0 rgba(255,255,255,0.9)';
const MINT = '#CFE8D3';
const MINT_INK = '#1E3D26';
const CORAL = '#FF7A59';
const RED = '#E23B22';

const DARK = '#1B1917';
const DARK_TEXT = '#F3EFE8';
const VERDICT_ON_DARK = {
  dangerous: '#FF8B78',
  suspicious: '#F3B75E',
  safe: '#74D6A1',
  unknown: '#BEB7AB',
} as const;

const VERDICT = {
  dangerous: '#C42A22',
  suspicious: '#B26A00',
  safe: '#1F7A4D',
  unknown: '#6B6B6B',
} as const;

/** The three labels this frame adds, in every language the app ships. */
export const HOME_LABELS: Record<string, { recentTitle: string; circleAdd: string; safeWord: string; perDay: string }> = {
  Arabic: { recentTitle: 'آخر الفحوصات', circleAdd: 'أضف شخصاً', safeWord: 'سالم', perDay: 'فحوصات لكل يوم' },
  English: { recentTitle: 'Last checks', circleAdd: 'Add someone', safeWord: 'Safe', perDay: 'checks per day' },
  French: { recentTitle: 'Dernières vérifications', circleAdd: 'Ajouter quelqu’un', safeWord: 'Sûr', perDay: 'vérifications par jour' },
  German: { recentTitle: 'Letzte Prüfungen', circleAdd: 'Person hinzufügen', safeWord: 'Sicher', perDay: 'Prüfungen pro Tag' },
  Spanish: { recentTitle: 'Últimas comprobaciones', circleAdd: 'Añadir a alguien', safeWord: 'Segura', perDay: 'comprobaciones por día' },
  Dutch: { recentTitle: 'Laatste controles', circleAdd: 'Iemand toevoegen', safeWord: 'Veilig', perDay: 'controles per dag' },
};

export interface RecentCheck {
  label: string;
  verdict: keyof typeof VERDICT;
  word: string;
  time: string;
}

function Card({ children, className = '', padding = 'px-3.5 py-3', mint = false, dark = false }: {
  children: ReactNode;
  key?: string;
  className?: string;
  padding?: string;
  mint?: boolean;
  dark?: boolean;
}) {
  return (
    <div
      className={`relative ${padding} ${className}`}
      style={{
        borderRadius: 18,
        background: dark ? DARK : mint ? MINT : CARD,
        border: `1px solid ${dark ? 'rgba(255,255,255,0.09)' : mint ? 'rgba(255,255,255,0.8)' : CARD_BORDER}`,
        boxShadow: dark
          ? '0 20px 34px -24px rgba(30,18,8,0.85), inset 0 1px 0 rgba(255,255,255,0.07)'
          : CARD_SHADOW,
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
      }}
    >
      {children}
    </div>
  );
}

/** Seven segments, one per day. Lit only when a check ran that day. */
function WeekRing({ days, total, size = 96, onColour = false }: {
  days: number[];
  total: number;
  size?: number;
  onColour?: boolean;
}) {
  const week = days.slice(-7);
  const radius = size / 2 - 7;
  const centre = size / 2;
  const stroke = 9;
  const gap = 11;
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
        stroke={lit ? '#FFFFFF' : 'rgba(255,255,255,0.20)'}
        strokeWidth={lit ? stroke + 1 : stroke}
        strokeLinecap="round"
      />
    );
  };

  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} role="img" aria-label={String(total)}>
        {week.map((count, index) => arc(index, count > 0))}
      </svg>
      <span className="absolute font-semibold leading-none tabular-nums" style={{ fontSize: 24, color: '#FFFFFF' }}>
        {total}
      </span>
    </div>
  );
}

export interface HomeRapportProps {
  numbers: OverviewNumbers;
  days: number[];
  recent: RecentCheck[];
  recentTitle?: string;
  recentEmpty?: string;
  circleAdd?: string;
  /** The word for a check that came back clear, for the mix legend. */
  safeWord?: string;
  /** Days this week that came back clear, from the same rows as the figures. */
  clear?: number;
  copy: OverviewCopy;
  language: Language;
  actions?: ReactNode;
  className?: string;
}

export function HomeRapport({
  numbers,
  days,
  recent,
  recentTitle,
  recentEmpty,
  circleAdd,
  safeWord = '',
  clear = 0,
  copy,
  language,
  actions,
  className = '',
}: HomeRapportProps) {
  const arabic = language === 'Arabic';
  const labels = HOME_LABELS[language] ?? HOME_LABELS.English;
  const week = days.slice(-7);
  const peak = Math.max(1, ...week);
  const total = numbers.dangerous + numbers.unconfirmed + clear || 1;

  const tiles = [
    { value: numbers.dangerous, label: copy.dangerous, bg: '#FBE1DC', border: 'rgba(196,42,34,0.18)', ink: '#8E1E14' },
    { value: numbers.unconfirmed, label: copy.unconfirmed, bg: '#FBEFD2', border: 'rgba(178,106,0,0.20)', ink: '#7A4E00' },
    { value: numbers.circle, label: copy.circle, bg: MINT, border: 'rgba(31,122,77,0.18)', ink: MINT_INK },
  ];

  return (
    <section
      className={`relative isolate flex min-h-[520px] flex-col overflow-hidden ${className}`}
      style={{ background: GROUND, color: INK }}
    >
      <div className="relative flex flex-1 flex-col gap-2.5 px-3.5 pt-3.5 pb-3.5">
        {/* 1. Top strip: it anchors the screen as an app. */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span
              className="inline-flex items-center justify-center"
              style={{ width: 30, height: 30, borderRadius: 10, background: `linear-gradient(150deg, ${CORAL}, ${RED})` }}
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M12 2.6 4.5 5.4v6.2c0 4.6 3.1 8.4 7.5 9.8 4.4-1.4 7.5-5.2 7.5-9.8V5.4L12 2.6Z" fill="#FFFFFF" />
                <path d="m8.6 12.1 2.4 2.4 4.4-4.6" stroke={RED} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <h1 className="text-[17px]" style={{ color: INK, fontWeight: arabic ? 500 : 600 }}>
              {copy.eyebrow}
            </h1>
          </div>
        </div>

        {/* 2. Hero: the one full-colour panel, ring and number on the colour. */}
        <div
          className="relative flex items-center justify-between overflow-hidden px-4 py-3.5"
          style={{
            borderRadius: 20,
            background: `linear-gradient(145deg, ${CORAL} 0%, ${RED} 100%)`,
            boxShadow: '0 16px 30px -18px rgba(226,59,34,0.8), inset 0 1px 0 rgba(255,255,255,0.3)',
          }}
        >
          <WeekRing days={days} total={numbers.checks} onColour />
          <div className="min-w-0 text-end">
            <p className="text-[11px]" style={{ color: 'rgba(255,255,255,0.94)' }}>
              {copy.week}
            </p>
            <p className="mt-1 text-[14.5px]" style={{ color: '#FFFFFF', fontWeight: 500 }}>
              {numbers.checks === 0 ? copy.checksEmpty : `${numbers.checks} ${copy.checksUnit}`}
            </p>
          </div>
        </div>

        {/* 3. KPI tiles, each on its own tint. */}
        <div className="grid grid-cols-3 gap-2">
          {tiles.map((tile) => (
            <div
              key={tile.label}
              className="px-2.5 py-2"
              style={{ borderRadius: 15, background: tile.bg, border: `1px solid ${tile.border}`, boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.65)' }}
            >
              <p className="truncate text-[10px]" style={{ color: tile.ink, opacity: 0.85 }}>
                {tile.label}
              </p>
              <p className="mt-0.5 text-[19px] font-semibold leading-none tabular-nums" style={{ color: tile.ink }}>
                {tile.value}
              </p>
            </div>
          ))}
        </div>

        {/* 4. The week as an area chart, with its axis, in the coral sweep. */}
        <Card padding="px-3.5 py-2.5">
          <div className="flex items-baseline justify-between">
            <p className="text-[10.5px]" style={{ color: MUTED }}>
              {labels.perDay}
            </p>
          </div>
          <div className="mt-1">
            <svg viewBox="0 0 320 54" width="100%" height="54" role="img" aria-label={copy.week} preserveAspectRatio="none">
              <defs>
                <linearGradient id="weekFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={RED} stopOpacity="0.34" />
                  <stop offset="100%" stopColor={CORAL} stopOpacity="0.02" />
                </linearGradient>
              </defs>
              <line x1="0" y1="48" x2="320" y2="48" stroke="rgba(28,26,23,0.10)" strokeWidth="1" />
              {(() => {
                const step = 320 / Math.max(1, week.length - 1);
                /* Time runs right to left, the way the page reads. */
                const pts = week.map((count, index) => {
                  const x = 320 - index * step;
                  const y = 42 - (count / peak) * 32;
                  return [x, y] as const;
                });
                const line = pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
                const area = `${line} L 0 42 L 320 42 Z`;
                return (
                  <>
                    <path d={area} fill="url(#weekFill)" />
                    <path d={line} fill="none" stroke={RED} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
                    {pts.map(([x, y], index) => (
                      <circle
                        key={index}
                        cx={x}
                        cy={y}
                        r={week[index] > 0 ? 3.6 : 2.1}
                        fill={week[index] > 0 ? RED : '#FFFFFF'}
                        stroke={week[index] > 0 ? '#FFFFFF' : 'rgba(28,26,23,0.18)'}
                        strokeWidth={week[index] > 0 ? 1.6 : 1.2}
                      />
                    ))}
                  </>
                );
              })()}
            </svg>
          </div>
          <div className="mt-1 flex justify-between">
            {week.map((_, index) => (
              <span key={index} className="flex-1 text-center text-[9px]" style={{ color: MUTED }}>
                {copy.days[index] ?? ''}
              </span>
            ))}
          </div>
        </Card>

        {/* 5. What the week was made of, as one stacked bar. */}
        <Card padding="px-3.5 py-2.5">
          <div className="flex items-baseline justify-between">
            <p className="text-[10.5px]" style={{ color: MUTED }}>
              {copy.dangerous} · {copy.unconfirmed}{` · ${safeWord || labels.safeWord}`}
            </p>
            <p className="text-[10px] tabular-nums" style={{ color: MUTED, opacity: 0.8 }}>
              {numbers.dangerous + numbers.unconfirmed + clear}
            </p>
          </div>
          <div className="mt-2 flex h-2.5 w-full overflow-hidden rounded-full" style={{ background: 'rgba(28,26,23,0.07)' }}>
            {numbers.dangerous > 0 ? (
              <span style={{ width: `${(numbers.dangerous / total) * 100}%`, background: VERDICT.dangerous }} />
            ) : null}
            {numbers.unconfirmed > 0 ? (
              <span style={{ width: `${(numbers.unconfirmed / total) * 100}%`, background: VERDICT.suspicious }} />
            ) : null}
            {clear > 0 ? <span style={{ width: `${(clear / total) * 100}%`, background: VERDICT.safe }} /> : null}
          </div>
        </Card>

        {/* 6. Last checks, on the one dark block: the screen's deep note. */}
        <Card dark padding="px-3.5 py-2.5">
          <div className="flex items-baseline justify-between">
            <p className="text-[10.5px]" style={{ color: 'rgba(255,255,255,0.62)' }}>
              {recentTitle ?? labels.recentTitle}
            </p>
            <p className="text-[10px] tabular-nums" style={{ color: 'rgba(255,255,255,0.45)' }}>
              {recent.length}
            </p>
          </div>
          <ul className="mt-1">
            {recent.length ? (
              recent.map((row, index) => (
                <li
                  key={`${row.label}-${index}`}
                  className="flex items-center gap-2 py-[5px]"
                  style={index > 0 ? { borderTop: '1px solid rgba(255,255,255,0.08)' } : undefined}
                >
                  <span
                    aria-hidden="true"
                    className="block w-[3px] shrink-0 rounded-full"
                    style={{ height: 17, background: VERDICT_ON_DARK[row.verdict] }}
                  />
                  <span dir="auto" className="min-w-0 flex-1 truncate text-[11.5px]" style={{ color: DARK_TEXT }}>
                    {row.label}
                  </span>
                  <span className="shrink-0 text-[10.5px]" style={{ color: VERDICT_ON_DARK[row.verdict] }}>
                    {row.word}
                  </span>
                  <span className="shrink-0 text-[10px] tabular-nums" style={{ color: 'rgba(255,255,255,0.42)' }}>
                    {row.time}
                  </span>
                </li>
              ))
            ) : (
              <li className="py-2 text-[11.5px]" style={{ color: 'rgba(255,255,255,0.6)' }}>
                {recentEmpty ?? copy.checksEmpty}
              </li>
            )}
          </ul>
        </Card>

        {/* 7. The family circle: solid mint, with its action. */}
        <Card mint padding="px-3.5 py-2.5">
          <div className="flex items-center justify-between">
            <p className="text-[12px] font-medium" style={{ color: MINT_INK }}>
              {numbers.circle === 0 ? copy.circleEmpty : copy.circle}
            </p>
            <button type="button" className="inline-flex items-center gap-1 text-[11px] font-medium" style={{ color: MINT_INK }}>
              <span
                className="inline-flex items-center justify-center text-[13px] leading-none"
                style={{ width: 17, height: 17, borderRadius: 6, background: 'rgba(255,255,255,0.75)' }}
                aria-hidden="true"
              >
                +
              </span>
              {circleAdd ?? labels.circleAdd}
            </button>
          </div>
        </Card>

        <div className="flex-1" />

        {/* 8. The two actions. */}
        {actions ? <div className="flex flex-col gap-2">{actions}</div> : null}
      </div>
    </section>
  );
}
