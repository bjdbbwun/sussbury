// Home: the state of the week, the one action the app is for, and what happened
// last. Every figure comes from rows that exist; with no rows the screen says
// so instead of drawing a zero that looks like a score.

import { BarChart3, Bell, ChevronLeft, ChevronRight, GraduationCap, Image as ImageIcon, Link2, MessageSquare, ScanSearch, ShieldCheck, Users } from 'lucide-react';
import { isRtl, type Language } from '../../i18n';
import { Card, SectionTitle, VerdictChip, dotColour } from './AppFrame';
import { countLabel, shellCopy, withCount, type Tone } from './copy';

export interface RecentItem {
  id: string;
  preview: string;
  tone: Tone;
  label: string;
  time: string;
  kind: 'url' | 'message' | 'image';
}

export interface HomeProps {
  language: Language;
  /** The four verdict words, taken from the one table the engine writes them in. */
  words: { safe: string; suspicious: string; dangerous: string; unknown: string };
  week: { checks: number; safe: number; suspicious: number; dangerous: number };
  lastCheck: string;
  recent: RecentItem[];
  alerts: number;
  onCheck: () => void;
  onSeeAll: () => void;
  onOpenFamily: () => void;
  onOpenReports: () => void;
  onOpenAcademy: () => void;
  /** False until the first read of the history comes back. */
  ready?: boolean;
}

const KIND_ICON = { url: Link2, message: MessageSquare, image: ImageIcon };

// The four doors out of the home screen. Each one goes somewhere that exists.
const GRID = [
  { id: 'family' as const, icon: Users, ink: '#4FDDA0', soft: 'rgba(79,221,160,0.12)', border: 'rgba(79,221,160,0.28)' },
  { id: 'reports' as const, icon: BarChart3, ink: '#8AB4FF', soft: 'rgba(138,180,255,0.12)', border: 'rgba(138,180,255,0.28)' },
  { id: 'academy' as const, icon: GraduationCap, ink: '#F0B24A', soft: 'rgba(240,178,74,0.12)', border: 'rgba(240,178,74,0.28)' },
  { id: 'engine' as const, icon: ScanSearch, ink: '#FF7A6B', soft: 'rgba(255,122,107,0.12)', border: 'rgba(255,122,107,0.28)' },
];

const TILE_COPY: Record<string, Record<string, { title: string; sub: string }>> = {
  ar: {
    family: { title: 'العائلة', sub: 'إدارة وحماية' },
    reports: { title: 'التقارير', sub: 'رؤى وإحصاءات' },
    academy: { title: 'الأكاديمية', sub: 'تعلّم وحماية' },
    engine: { title: 'محرك الفحص', sub: 'تحليل المخاطر' },
  },
  en: {
    family: { title: 'Family', sub: 'Manage and protect' },
    reports: { title: 'Reports', sub: 'Insights and numbers' },
    academy: { title: 'Academy', sub: 'Learn and protect' },
    engine: { title: 'The engine', sub: 'Risk analysis' },
  },
};

// The colour of a state, in the same three tones the rest of the app uses.
const TONE_SKIN: Record<string, { ink: string; soft: string; border: string }> = {
  dangerous: { ink: '#FF7A6B', soft: 'rgba(255,122,107,0.12)', border: 'rgba(255,122,107,0.30)' },
  suspicious: { ink: '#F0B24A', soft: 'rgba(240,178,74,0.12)', border: 'rgba(240,178,74,0.30)' },
  safe: { ink: '#4FDDA0', soft: 'rgba(79,221,160,0.12)', border: 'rgba(79,221,160,0.30)' },
  neutral: { ink: '#AEB7B3', soft: 'rgba(174,183,179,0.10)', border: 'rgba(174,183,179,0.26)' },
};

const UNVERIFIED: Record<string, (n: number) => string> = {
  ar: (n) => (n === 1 ? 'تعذّر التحقق من فحص واحد' : n === 2 ? 'تعذّر التحقق من فحصين' : n <= 10 ? `تعذّر التحقق من ${n} فحوصات` : `تعذّر التحقق من ${n} فحصًا`),
  en: (n) => `Could not verify ${n} check${n === 1 ? '' : 's'}`,
  fr: (n) => `${n} vérification${n === 1 ? '' : 's'} impossible${n === 1 ? '' : 's'} à confirmer`,
  es: (n) => `No se pudo verificar ${n} comprobación${n === 1 ? '' : 'es'}`,
  de: (n) => `${n} Prüfung${n === 1 ? '' : 'en'} nicht bestätigt`,
  nl: (n) => `${n} controle${n === 1 ? '' : 's'} niet te verifiëren`,
};

const LANG_KEY: Record<string, string> = { Arabic: 'ar', English: 'en' };

const unverifiedLine = (n: number, language: string) => {
  const key = ({ Arabic: 'ar', English: 'en', French: 'fr', Spanish: 'es', German: 'de', Dutch: 'nl' } as Record<string, string>)[language] ?? 'en';
  return (UNVERIFIED[key] ?? UNVERIFIED.en)(n);
};

export function HomeScreen({ language, words, week, lastCheck, recent, alerts, onCheck, onSeeAll, onOpenFamily, onOpenReports, onOpenAcademy, ready = true }: HomeProps) {
  const copy = shellCopy(language);
  const key = LANG_KEY[language] ?? 'en';
  const tileCopy = TILE_COPY[key] ?? TILE_COPY.en;
  const rtl = isRtl(language);
  const Chevron = rtl ? ChevronLeft : ChevronRight;

  const state =
    !ready
      ? { title: copy.home.stateLoading ?? 'جارٍ التحميل…', sub: '', tone: 'neutral' }
      : week.checks === 0
      ? { title: copy.home.stateEmpty, sub: copy.home.stateEmptySub, tone: 'neutral' }
      : week.dangerous > 0
        ? { title: copy.home.stateDanger, sub: copy.home.stateDangerSub, tone: 'dangerous' }
        : week.suspicious > 0
          ? { title: copy.home.stateUnsure, sub: copy.home.stateUnsureSub, tone: 'suspicious' }
          : { title: copy.home.stateCalm, sub: copy.home.stateCalmSub, tone: 'safe' };

  // A check that could not be verified is neither safe nor suspicious, and it is
  // counted here instead of being folded into one of them.
  const unknown = Math.max(0, week.checks - week.safe - week.suspicious - week.dangerous);

  const chips = [
    { value: week.dangerous, label: words.dangerous, tone: 'dangerous' },
    { value: week.suspicious, label: words.suspicious, tone: 'suspicious' },
    { value: week.safe, label: words.safe, tone: 'safe' },
  ];

  return (
    <div className="space-y-5">
      <Card glow>
        <div className="relative p-5">
          <div className="flex items-start justify-between gap-3">
            <span
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
              style={{ background: TONE_SKIN[state.tone].soft, border: `1px solid ${TONE_SKIN[state.tone].border}` }}
            >
              <ShieldCheck size={20} strokeWidth={1.9} color={TONE_SKIN[state.tone].ink} aria-hidden="true" />
            </span>
            <span
              className="rounded-full px-2.5 py-1 text-[11px]"
              style={{ background: 'var(--nb-panel)', color: 'var(--nb-muted)', border: '1px solid var(--nb-border)' }}
            >
              {copy.home.week}
            </span>
          </div>

          <div className="mt-3.5 flex items-center gap-2">
            <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: TONE_SKIN[state.tone].ink }} aria-hidden="true" />
            <h2 className="text-[20px] font-semibold leading-snug" style={{ letterSpacing: 0 }}>
              {state.title}
            </h2>
          </div>
          <p className="mt-1 text-[13px] leading-relaxed" style={{ color: 'var(--nb-muted)' }}>
            {state.sub}
          </p>

          <div className="mt-4 flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <span className="text-[38px] font-semibold leading-none tabular-nums">{ready ? week.checks : '—'}</span>
            <span className="text-[12.5px]" style={{ color: 'var(--nb-muted)' }}>
              {countLabel(week.checks, language, 'checks')}
            </span>
            <span className="text-[12px]" style={{ color: lastCheck ? 'var(--nb-text)' : 'var(--nb-faint)' }}>
              · {copy.home.lastCheck} {lastCheck || copy.home.noCheck}
            </span>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2">
            {chips.map((chip) => (
              <div
                key={chip.label}
                className="rounded-[14px] px-2.5 py-2"
                style={{ background: 'var(--nb-panel)', border: '1px solid var(--nb-border)' }}
              >
                <div className="flex items-center gap-1.5">
                  <span className="inline-block h-1.5 w-1.5 rounded-full" style={{ background: dotColour(chip.tone) }} aria-hidden="true" />
                  <span className="text-[16px] font-semibold leading-none tabular-nums">{chip.value}</span>
                </div>
                <span className="mt-1 block text-[11px]" style={{ color: 'var(--nb-muted)' }}>
                  {chip.label}
                </span>
              </div>
            ))}
          </div>

          {unknown > 0 ? (
            <p className="mt-2.5 flex items-center gap-1.5 text-[11.5px]" style={{ color: 'var(--nb-faint)' }}>
              <span className="inline-block h-1.5 w-1.5 rounded-full" style={{ background: 'var(--faint)' }} aria-hidden="true" />
              {unverifiedLine(unknown, language)}
            </p>
          ) : null}
        </div>
      </Card>

      {/* The one action the app exists for. It is the loudest thing on the
          screen on purpose: a shield you can press, then the words, then a
          button that is a button. */}
      <button type="button" onClick={onCheck} className="block w-full text-start">
        <Card>
          <div className="p-4">
            <div className="flex items-start gap-3">
              <span
                className="inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-[18px]"
                style={{
                  background: 'var(--nb-accent)',
                  boxShadow: '0 14px 30px -14px var(--nb-accent)',
                }}
              >
                <ShieldCheck size={26} strokeWidth={2} color="#0E1211" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[19px] font-semibold leading-snug tracking-[-0.01em]">{copy.home.checkTitle}</p>
                <p className="mt-1 text-[13px] leading-[1.5]" style={{ color: 'var(--nb-muted)' }}>
                  {copy.home.checkSub}
                </p>
              </div>
            </div>
            <div
              className="mt-3.5 flex h-11 w-full items-center justify-center gap-2 rounded-[13px] text-[14.5px] font-semibold"
              style={{
                background: 'var(--nb-accent)',
                color: '#0A1526',
                boxShadow: '0 14px 30px -18px var(--nb-accent)',
              }}
            >
              {copy.nav.check}
              <Chevron size={16} color="#0E1211" aria-hidden="true" />
            </div>
          </div>
        </Card>
      </button>

      <section className="grid grid-cols-2 gap-3">
        {GRID.map((tile) => {
          const Icon = tile.icon;
          const onClick = tile.id === 'family' ? onOpenFamily : tile.id === 'reports' ? onOpenReports : tile.id === 'academy' ? onOpenAcademy : onCheck;
          const words = tileCopy[tile.id];
          return (
            <button key={tile.id} type="button" onClick={onClick} className="text-start">
              <Card>
                <div className="flex items-start gap-2.5 p-3.5">
                  <span
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px]"
                    style={{ background: tile.soft, border: `1px solid ${tile.border}` }}
                  >
                    <Icon size={16} strokeWidth={1.9} color={tile.ink} aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[13.5px] font-semibold leading-tight">{words.title}</span>
                    <span className="mt-1 block text-[11px] leading-snug" style={{ color: 'var(--nb-muted)' }}>{words.sub}</span>
                  </span>
                </div>
              </Card>
            </button>
          );
        })}
      </section>

      {alerts > 0 ? (
        <button type="button" onClick={onSeeAll} className="block w-full text-start">
          <div
            className="flex items-center gap-2.5 rounded-[16px] px-3.5 py-2.5"
            style={{ background: 'var(--warn-soft)', border: '1px solid var(--nb-border)' }}
          >
            <Bell size={15} color="var(--warn-ink)" aria-hidden="true" />
            <span className="text-[12.5px]" style={{ color: 'var(--warn-ink)' }}>
              {withCount(alerts, language, 'alerts')}
            </span>
            <Chevron size={15} color="var(--warn-ink)" aria-hidden="true" className="ms-auto" />
          </div>
        </button>
      ) : null}

      <section>
        <SectionTitle
          title={copy.home.recent}
          action={
            recent.length > 0 ? (
              <button type="button" onClick={onSeeAll} className="text-[12.5px] font-medium" style={{ color: 'var(--nb-accent)' }}>
                {copy.home.seeAll}
              </button>
            ) : null
          }
        />
        <Card>
          {recent.length === 0 ? (
            <p className="px-4 py-6 text-center text-[12.5px]" style={{ color: 'var(--nb-faint)' }}>
              {copy.home.recentEmpty}
            </p>
          ) : (
            <ul>
              {recent.slice(0, 3).map((item, index) => {
                const Icon = KIND_ICON[item.kind] ?? MessageSquare;
                return (
                  <li
                    key={item.id}
                    className="flex items-center gap-3 px-4 py-3"
                    style={index > 0 ? { borderTop: '1px solid var(--nb-border)' } : undefined}
                  >
                    <span
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[11px]"
                      style={{ background: TONE_SKIN[item.tone]?.soft ?? TONE_SKIN.neutral.soft }}
                    >
                      <Icon size={15} strokeWidth={1.8} color={TONE_SKIN[item.tone]?.ink ?? TONE_SKIN.neutral.ink} aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px]" style={{ color: 'var(--nb-text)' }}>
                        {item.preview || '—'}
                      </p>
                      <p className="mt-0.5 text-[11px] tabular-nums" style={{ color: 'var(--nb-faint)' }}>
                        {item.time}
                      </p>
                    </div>
                    <VerdictChip tone={item.tone} label={item.label} />
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </section>
    </div>
  );
}
