// Home: the state of the week, the one action the app is for, and what happened
// last. Every figure comes from rows that exist; with no rows the screen says
// so instead of drawing a zero that looks like a score.

import { isRtl, type Language } from '../../i18n';
import { Icon } from '../system/Icon';
import { linkForDisplay, looksLikeAddress } from '../../lib/host-display';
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

const KIND_ICON = { url: 'link', message: 'chat', image: 'image' } as const;

// The four doors out of the home screen. Each one goes somewhere that exists.
const GRID = [
  { id: 'family' as const, icon: 'group' },
  { id: 'reports' as const, icon: 'trending_up' },
  { id: 'academy' as const, icon: 'description' },
  { id: 'engine' as const, icon: 'radar' },
] as const;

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

export function HomeScreen({ language, words, week, lastCheck, recent, onCheck, onSeeAll, ready = true }: HomeProps) {
  const copy = shellCopy(language);
  const key = LANG_KEY[language] ?? 'en';
  const rtl = isRtl(language);
  const chevron = rtl ? 'chevron_left' : 'arrow_forward';

  const state =
    !ready
      ? { title: copy.home.stateLoading ?? 'جارٍ التحميل…', tone: 'neutral' as Tone }
      : week.checks === 0
        ? { title: copy.home.stateEmpty, tone: 'neutral' as Tone }
        : week.dangerous > 0
          ? { title: copy.home.stateDanger, tone: 'dangerous' as Tone }
          : week.suspicious > 0
            ? { title: copy.home.stateUnsure, tone: 'suspicious' as Tone }
            : { title: copy.home.stateCalm, tone: 'safe' as Tone };

  const skin = TONE_SKIN[state.tone] ?? TONE_SKIN.neutral;
  const unknown = Math.max(0, week.checks - week.safe - week.suspicious - week.dangerous);
  const toneOf = (t: Tone) => (TONE_SKIN[t] ?? TONE_SKIN.neutral).ink;

  return (
    <div className="pb-6">
      {/* One field, one action. The screen is a list of what was checked, not a
          dashboard: a big number at the top was the thing that made the old home
          read as a report rather than an app you open to check a link. */}
      <button
        type="button"
        onClick={onCheck}
        className="sys-row mx-4 mb-2 w-[calc(100%-32px)]"
        style={{ background: 'var(--nb-panel)', border: '1px solid var(--nb-border)', borderRadius: 'var(--r-field)' }}
      >
        <span className="sys-avatar" style={{ background: 'var(--nb-accent-soft)', color: 'var(--nb-accent)' }}>
          <Icon name="search" size={22} />
        </span>
        <span className="sys-row-text">
          <span className="sys-row-title">{copy.home.checkTitle}</span>
          <span className="sys-row-sub">{copy.home.checkSub}</span>
        </span>
      </button>

      {/* The week, as one quiet line under the field. It is a fact, not a score. */}
      <p className="px-5 pb-1 pt-2 text-[12.5px]" style={{ color: 'var(--nb-muted)' }}>
        <span style={{ color: skin.ink }}>●</span>{' '}
        {ready ? `${week.checks} ${countLabel(week.checks, language, 'checks')} · ` : ''}
        {state.title}
        {lastCheck ? ` · ${copy.home.lastCheck} ${lastCheck}` : ''}
        {unknown > 0 ? ` · ${unverifiedLine(unknown, language)}` : ''}
      </p>

      <div className="flex items-center justify-between px-5 pb-1 pt-4">
        <h2 className="text-[12.5px] font-semibold" style={{ color: 'var(--nb-faint)' }}>
          {copy.history.title}
        </h2>
        <button type="button" onClick={onSeeAll} className="inline-flex items-center gap-1 text-[12.5px]" style={{ color: 'var(--nb-accent)' }}>
          {copy.history.all}
          <Icon name={chevron} size={14} aria-hidden="true" />
        </button>
      </div>

      {recent.length === 0 ? (
        <div className="px-5 py-10 text-center">
          <p className="text-[15px] font-semibold">{copy.history.empty}</p>
          <p className="mx-auto mt-1.5 max-w-[280px] text-[12.5px] leading-relaxed" style={{ color: 'var(--nb-muted)' }}>
            {copy.history.emptyBody}
          </p>
        </div>
      ) : (
        <ul>
          {recent.map((item) => {
            const tone = (item.tone ?? 'neutral') as Tone;
            return (
              <li key={item.id} className="sys-row">
                <span className="sys-avatar" style={{ background: (TONE_SKIN[tone] ?? TONE_SKIN.neutral).soft, color: toneOf(tone) }}>
                  <Icon name={KIND_ICON[item.kind] ?? 'chat'} size={22} />
                </span>
                <span className="sys-row-text">
                  <span
                    className="sys-row-title"
                    dir="auto"
                    style={looksLikeAddress(item.preview) ? { whiteSpace: 'normal', wordBreak: 'normal', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', fontSize: 'var(--fs-lead)', lineHeight: 1.3 } : undefined}
                  >
                    {looksLikeAddress(item.preview) ? linkForDisplay(item.preview) : item.preview}
                  </span>
                  {/* The verdict is the pill; the line under the title carries the
                      time alone, like every other row in the app. */}
                  <span className="sys-row-sub">{item.time}</span>
                </span>
                <span className="sys-pill" style={{ color: toneOf(tone), borderColor: (TONE_SKIN[tone] ?? TONE_SKIN.neutral).border }}>
                  {words[tone === 'dangerous' ? 'dangerous' : tone === 'suspicious' ? 'suspicious' : tone === 'safe' ? 'safe' : 'unknown']}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
