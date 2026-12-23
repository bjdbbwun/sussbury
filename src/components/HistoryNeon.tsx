import { useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import type { Language } from '../i18n';
import { NavIcon } from './HomeNeon';
import { DANGER_TEXT } from '../lib/neon-colors';
import { verdictWord as wordFor } from '../lib/verdict-words';

/* ---------------------------------------------------------------------------
   The history screen: the summary donut with its source chips, the severity
   strip, the gauge, and one card per stored check.

   Every figure is counted from the rows handed in. The gauge is not a risk
   score: it is the share of dangerous checks out of the total for the rows
   shown, and it says so. With no rows it keeps its shape and reads empty.
   The radar diagram from the reference is not here: it would be invented
   vertices, so the cards get the space instead.
--------------------------------------------------------------------------- */

const BG = 'var(--nb-bg)';
const PANEL = 'var(--nb-panel)';
const PANEL_BORDER = 'var(--nb-border)';
const TEXT = 'var(--nb-text)';
const MUTED = 'var(--nb-muted)';
const FAINT = 'var(--nb-faint)';
// The identity is navy and gold; green stays the word for safe. Gold is the
// action colour (buttons, the active rail item, the rings) and the hairline
// accent. It is deliberately far from the orange that means suspicious.
const GOLD = 'var(--nb-accent)';
const GOLD_BRIGHT = 'var(--nb-accent-bright)';
const GOLD_DEEP = 'var(--nb-accent-deep)';
const GOLD_SOFT = 'var(--nb-accent-soft)';
const UNVERIFIED = '#8FA6BC';
const GREEN = '#22E07A';
const AMBER = '#FF8A3D';
const RED = DANGER_TEXT;

export type HistorySource = 'url' | 'message' | 'media';

export interface HistoryRow {
  id: string;
  time: string;
  source: HistorySource;
  verdict: 'dangerous' | 'suspicious' | 'unknown' | 'safe';
  risk: 'low' | 'medium' | 'high' | 'critical';
  threat: string;
  preview: string;
  /** HH:MM:SS, used only when two checks land in the same minute */
  timeSec?: string;
}

interface Labels {
  title: string;
  today: string;
  checks: string;
  srcUrl: string;
  srcMessage: string;
  srcMedia: string;
  bandDanger: string;
  bandSuspicious: string;
  bandUnknown: string;
  bandSafe: string;
  gaugePill: string;
  gaugeEmptyPill: string;
  lastUpdate: string;
  details: string;
  events: string;
  typeLabel: string;
  riskLabel: string;
  threatLabel: string;
  timeLabel: string;
  noneThreat: string;
  riskLow: string;
  riskMedium: string;
  riskHigh: string;
  riskCritical: string;
  empty: string;
  nav: string[];
  exportCsv: string;
  clearHistory: string;
  clearAsk: string;
  clearBody: string;
  cancel: string;
  clearConfirm: string;
  copied: string;
  copy: string;
}

const LABELS: Record<string, Labels> = {
  Arabic: {
    title: 'السجل', today: 'اليوم', checks: 'فحوصات',
    srcUrl: 'رابط', srcMessage: 'رسالة', srcMedia: 'صورة/محفظة',
    bandDanger: wordFor('dangerous', 'Arabic'), bandSuspicious: wordFor('suspicious', 'Arabic'), bandUnknown: wordFor('unknown', 'Arabic'), bandSafe: wordFor('safe', 'Arabic'),
    gaugePill: 'نسبة الفحوصات الخطرة', gaugeEmptyPill: 'لا شيء بعد',
    lastUpdate: 'آخر تحديث', details: 'التفاصيل', events: 'الفحوصات',
    typeLabel: 'النوع', riskLabel: 'مستوى الخطر', threatLabel: 'النوع المكتشف', timeLabel: 'الوقت',
    noneThreat: 'لا شيء معروف',
    riskLow: 'منخفض', riskMedium: 'متوسط', riskHigh: 'عالٍ', riskCritical: 'حرج',
    empty: 'لا فحوصات في هذه الفترة',
    clearAsk: 'مسح السجل؟', clearBody: 'سيُحذف كل سجل الفحوصات من هذا الحساب. لا يمكن الرجوع.', cancel: 'إلغاء', clearConfirm: 'امسح', copied: 'تم النسخ', copy: 'نسخ',
    exportCsv: 'تصدير CSV', clearHistory: 'مسح السجل',
    nav: ['الرئيسية', 'افحص', 'السجل', 'العائلة', 'الإعدادات'],
  },
  English: {
    title: 'History', today: 'Today', checks: 'checks',
    srcUrl: 'Link', srcMessage: 'Message', srcMedia: 'Image/wallet',
    bandDanger: wordFor('dangerous', 'English'), bandSuspicious: wordFor('suspicious', 'English'), bandUnknown: wordFor('unknown', 'English'), bandSafe: wordFor('safe', 'English'),
    gaugePill: 'Share of dangerous checks', gaugeEmptyPill: 'nothing yet',
    lastUpdate: 'Last update', details: 'Details', events: 'Checks',
    typeLabel: 'Type', riskLabel: 'Risk level', threatLabel: 'Threat type', timeLabel: 'Time',
    noneThreat: 'none known',
    riskLow: 'Low', riskMedium: 'Medium', riskHigh: 'High', riskCritical: 'Critical',
    empty: 'No checks in this period',
    clearAsk: 'Clear history?', clearBody: 'Every check in this account will be deleted. This cannot be undone.', cancel: 'Cancel', clearConfirm: 'Clear', copied: 'Copied', copy: 'Copy',
    exportCsv: 'Export CSV', clearHistory: 'Clear history',
    nav: ['Home', 'Check', 'Family', 'History', 'Settings'],
  },
  French: {
    title: 'Historique', today: "Aujourd'hui", checks: 'contrôles',
    srcUrl: 'Lien', srcMessage: 'Message', srcMedia: 'Image/portefeuille',
    bandDanger: wordFor('dangerous', 'French'), bandSuspicious: wordFor('suspicious', 'French'), bandUnknown: wordFor('unknown', 'French'), bandSafe: wordFor('safe', 'French'),
    gaugePill: 'Part des contrôles dangereux', gaugeEmptyPill: 'rien encore',
    lastUpdate: 'Dernière mise à jour', details: 'Détails', events: 'Contrôles',
    typeLabel: 'Type', riskLabel: 'Niveau de risque', threatLabel: 'Type de menace', timeLabel: 'Heure',
    noneThreat: 'aucun connu',
    riskLow: 'Faible', riskMedium: 'Moyen', riskHigh: 'Élevé', riskCritical: 'Critique',
    empty: 'Aucun contrôle sur cette période',
    clearAsk: 'Effacer l’historique ?', clearBody: 'Toutes les vérifications de ce compte seront supprimées. Irréversible.', cancel: 'Annuler', clearConfirm: 'Effacer', copied: 'Copié', copy: 'Copier',
    exportCsv: 'Exporter CSV', clearHistory: 'Effacer l’historique',
    nav: ['Accueil', 'Vérifier', 'Famille', 'Historique', 'Réglages'],
  },
  German: {
    title: 'Verlauf', today: 'Heute', checks: 'Prüfungen',
    srcUrl: 'Link', srcMessage: 'Nachricht', srcMedia: 'Bild/Wallet',
    bandDanger: wordFor('dangerous', 'German'), bandSuspicious: wordFor('suspicious', 'German'), bandUnknown: wordFor('unknown', 'German'), bandSafe: wordFor('safe', 'German'),
    gaugePill: 'Anteil gefährlicher Prüfungen', gaugeEmptyPill: 'noch nichts',
    lastUpdate: 'Letzte Aktualisierung', details: 'Details', events: 'Prüfungen',
    typeLabel: 'Art', riskLabel: 'Risikostufe', threatLabel: 'Bedrohungsart', timeLabel: 'Zeit',
    noneThreat: 'keine bekannt',
    riskLow: 'Niedrig', riskMedium: 'Mittel', riskHigh: 'Hoch', riskCritical: 'Kritisch',
    empty: 'Keine Prüfungen in diesem Zeitraum',
    clearAsk: 'Verlauf löschen?', clearBody: 'Jede Prüfung dieses Kontos wird gelöscht. Das lässt sich nicht zurücknehmen.', cancel: 'Abbrechen', clearConfirm: 'Löschen', copied: 'Kopiert', copy: 'Kopieren',
    exportCsv: 'CSV exportieren', clearHistory: 'Verlauf löschen',
    nav: ['Start', 'Prüfen', 'Familie', 'Verlauf', 'Einstellungen'],
  },
  Spanish: {
    title: 'Historial', today: 'Hoy', checks: 'análisis',
    srcUrl: 'Enlace', srcMessage: 'Mensaje', srcMedia: 'Imagen/cartera',
    bandDanger: wordFor('dangerous', 'Spanish'), bandSuspicious: wordFor('suspicious', 'Spanish'), bandUnknown: wordFor('unknown', 'Spanish'), bandSafe: wordFor('safe', 'Spanish'),
    gaugePill: 'Proporción de análisis peligrosos', gaugeEmptyPill: 'nada todavía',
    lastUpdate: 'Última actualización', details: 'Detalles', events: 'Análisis',
    typeLabel: 'Tipo', riskLabel: 'Nivel de riesgo', threatLabel: 'Tipo de amenaza', timeLabel: 'Hora',
    noneThreat: 'ninguno conocido',
    riskLow: 'Bajo', riskMedium: 'Medio', riskHigh: 'Alto', riskCritical: 'Crítico',
    empty: 'No hay análisis en este periodo',
    clearAsk: '¿Borrar el historial?', clearBody: 'Se borrarán todas las comprobaciones de esta cuenta. No se puede deshacer.', cancel: 'Cancelar', clearConfirm: 'Borrar', copied: 'Copiado', copy: 'Copiar',
    exportCsv: 'Exportar CSV', clearHistory: 'Borrar historial',
    nav: ['Inicio', 'Comprobar', 'Familia', 'Historial', 'Ajustes'],
  },
  Dutch: {
    title: 'Logboek', today: 'Vandaag', checks: 'controles',
    srcUrl: 'Link', srcMessage: 'Bericht', srcMedia: 'Foto/wallet',
    bandDanger: wordFor('dangerous', 'Dutch'), bandSuspicious: wordFor('suspicious', 'Dutch'), bandUnknown: wordFor('unknown', 'Dutch'), bandSafe: wordFor('safe', 'Dutch'),
    gaugePill: 'Aandeel gevaarlijke controles', gaugeEmptyPill: 'nog niets',
    lastUpdate: 'Laatste update', details: 'Details', events: 'Controles',
    typeLabel: 'Soort', riskLabel: 'Risiconiveau', threatLabel: 'Soort dreiging', timeLabel: 'Tijd',
    noneThreat: 'geen bekend',
    riskLow: 'Laag', riskMedium: 'Midden', riskHigh: 'Hoog', riskCritical: 'Kritiek',
    empty: 'Geen controles in deze periode',
    clearAsk: 'Logboek wissen?', clearBody: 'Elke controle van dit account wordt verwijderd. Dit kan niet ongedaan worden gemaakt.', cancel: 'Annuleren', clearConfirm: 'Wissen', copied: 'Gekopieerd', copy: 'Kopiëren',
    exportCsv: 'CSV exporteren', clearHistory: 'Logboek wissen',
    nav: ['Start', 'Controle', 'Familie', 'Logboek', 'Instellingen'],
  },
};

const ICON = {
  back: 'M14.5 5.5 8 12l6.5 6.5',
  link: 'M10 14.2a3.6 3.6 0 0 1 0-5.1l2-2a3.6 3.6 0 0 1 5.1 5.1l-1 1M14 9.8a3.6 3.6 0 0 1 0 5.1l-2 2a3.6 3.6 0 0 1-5.1-5.1l1-1',
  message: 'M4.6 6.4h14.8v9.2H9.8L5.8 19v-3.4H4.6V6.4Z',
  media: 'M4.6 6.6h14.8v10.8H4.6V6.6Zm2.6 7.6 3-3 2.4 2.4 2-2 2.2 2.2M8.6 10a1.1 1.1 0 1 0 0-2.2 1.1 1.1 0 0 0 0 2.2Z',
  filter: 'M5 7.4h14M7.6 12h8.8M10.4 16.6h3.2',
  download: 'M12 4.6v9.2M8.2 10.6 12 14.4l3.8-3.8M5.4 18.6h13.2',
  trash: 'M5.5 7.5h13M9.5 7.5V5.6h5v1.9M7 7.5l.8 11.2h8.4L17 7.5M10.4 10.6v5.2M13.6 10.6v5.2',
  copy: 'M9 9.4h9.6v9.6H9zM6.4 14.6V5h9.6',
  check: 'm5.6 12.4 4 4 8.8-9.4',
};

function Panel({ children, className = '', style }: { children: ReactNode; className?: string; style?: CSSProperties; key?: string | number }) {
  return (
    <div
      className={`relative ${className}`}
      style={{
        borderRadius: 20,
        background: PANEL,
        border: `1px solid ${PANEL_BORDER}`,
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.12), inset 0 0 34px -18px rgba(126,196,255,0.45), 0 18px 34px -28px rgba(0,0,0,0.9)',
        ...style,
      }}
    >
      {children}
    </div>
  );
}

function Glyph({ d, colour = MUTED, size = 12 }: { d: string; colour?: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d={d} stroke={colour} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export interface HistoryNeonProps {
  language: Language;
  rows: HistoryRow[];
  lastUpdate?: string;
  className?: string;
  /** The rail is the navigation, so each item knows where it goes. */
  onNav?: (index: number) => void;
  /** The two controls the old history screen had, kept on this one. */
  onExport?: () => void;
  onClear?: () => void;
}

export function HistoryNeon({ language, rows, lastUpdate = '', className = '', onNav, onExport, onClear }: HistoryNeonProps) {
  const labels = LABELS[language] ?? LABELS.English;
  const rtl = language === 'Arabic';
  const [filter, setFilter] = useState<'all' | HistorySource>('all');
  const [confirmingClear, setConfirmingClear] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const looksLikeHash = (value: string) => /^0x[0-9a-f]/i.test(value.trim()) || /^[a-z0-9]{28,}$/i.test(value.trim());
  const copyRow = async (row: HistoryRow) => {
    try {
      await navigator.clipboard.writeText(row.preview);
      setCopiedId(row.id);
      window.setTimeout(() => setCopiedId((current) => (current === row.id ? null : current)), 1600);
    } catch {
      /* a browser that refuses the clipboard leaves the text selectable */
    }
  };

  const total = rows.length;
  const dangerous = rows.filter((r) => r.verdict === 'dangerous').length;
  const suspicious = rows.filter((r) => r.verdict === 'suspicious').length;
  const unknown = rows.filter((r) => r.verdict === 'unknown').length;
  const safe = rows.filter((r) => r.verdict === 'safe').length;
  const share = total > 0 ? Math.round((dangerous / total) * 100) : 0;
  // The colour follows the number: a low dangerous share is green, a middling
  // one amber, a high one red. A green arc under "43% dangerous" said the
  // opposite of the sentence above it.
  const shareColour = share >= 30 ? RED : share >= 10 ? AMBER : GREEN;

  const sources: { key: HistorySource; label: string; icon: string; count: number }[] = [
    { key: 'url', label: labels.srcUrl, icon: ICON.link, count: rows.filter((r) => r.source === 'url').length },
    { key: 'message', label: labels.srcMessage, icon: ICON.message, count: rows.filter((r) => r.source === 'message').length },
    { key: 'media', label: labels.srcMedia, icon: ICON.media, count: rows.filter((r) => r.source === 'media').length },
  ];

  const bands: { label: string; count: number; colour: string }[] = [
    { label: labels.bandDanger, count: dangerous, colour: RED },
    { label: labels.bandSuspicious, count: suspicious, colour: AMBER },
    { label: labels.bandUnknown, count: unknown, colour: UNVERIFIED },
    { label: labels.bandSafe, count: safe, colour: GREEN },
  ];

  const verdictColour = (v: HistoryRow['verdict']) =>
    v === 'dangerous' ? RED : v === 'suspicious' || v === 'unknown' ? AMBER : GREEN;
  // A row shows the same word the card showed for the same check: both come
  // from lib/verdict-words, so a suspicious check cannot read "خطر" on the card
  // and "لم نتأكد" here.
  const verdictWord = (v: HistoryRow['verdict']) =>
    v === 'dangerous' ? labels.bandDanger : v === 'suspicious' ? labels.bandSuspicious : v === 'unknown' ? labels.bandUnknown : labels.bandSafe;
  const riskWord = (r: HistoryRow['risk']) =>
    r === 'critical' ? labels.riskCritical : r === 'high' ? labels.riskHigh : r === 'medium' ? labels.riskMedium : labels.riskLow;
  const sourceWord = (s: HistorySource) => (s === 'url' ? labels.srcUrl : s === 'message' ? labels.srcMessage : labels.srcMedia);
  const sourceIcon = (s: HistorySource) => (s === 'url' ? ICON.link : s === 'message' ? ICON.message : ICON.media);

  const shown = filter === 'all' ? rows : rows.filter((r) => r.source === filter);

  // The half ring: 200 wide, 110 tall, one arc from the left end to the right end.
  const R = 78;
  const CX = 100;
  const CY = 100;
  const arc = `M ${CX - R} ${CY} A ${R} ${R} 0 0 1 ${CX + R} ${CY}`;
  const len = Math.PI * R;
  const filled = (share / 100) * len;

  return (
    <section
      dir={rtl ? 'rtl' : 'ltr'}
      className={`flex w-full flex-col ${className}`}
      style={{ background: BG, color: TEXT, height: '100%', minHeight: 844, fontFamily: '-apple-system, "Segoe UI", "Noto Sans Arabic", "Noto Sans", system-ui, Roboto, Tahoma, sans-serif' }}
    >
      <div className="relative flex-1 overflow-y-auto px-3 pb-24 pt-3 lg:mx-auto lg:w-full lg:max-w-[900px]">
        {/* the bloom behind the summary, as on the other two screens */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-[320px]"
          style={{ background: `radial-gradient(120% 70% at 50% -10%, rgba(126,196,255,0.18), rgba(5,10,18,0) 62%)` }}
        />

        {/* one light streak across the field, as on home and family */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-[-25%] top-[64px] h-[210px]"
          style={{
            transform: 'rotate(-11deg)',
            background: 'linear-gradient(100deg, transparent 32%, rgba(150,255,220,0.07) 44%, rgba(170,255,230,0.16) 50%, rgba(150,255,220,0.05) 57%, transparent 70%)',
          }}
        />

        {/* 1. Header */}
        <div className="relative flex items-center justify-between">
          <button type="button" className="inline-flex h-9 w-9 items-center justify-center" style={{ borderRadius: 12, background: PANEL, border: `1px solid ${PANEL_BORDER}` }} aria-label="back">
            <Glyph d={ICON.back} colour={TEXT} size={15} />
          </button>
          <p className="text-[20px]" style={{ fontWeight: 500 }}>{labels.title}</p>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11.5px]" style={{ borderRadius: 999, background: 'rgba(255,255,255,0.06)', border: `1px solid ${PANEL_BORDER}`, color: MUTED }}>
            <span className="inline-block h-1 w-1 rounded-full" style={{ background: GOLD }} />
            {labels.today}
          </span>
        </div>

        <div className="mt-2 flex gap-2">
          <button type="button" onClick={onExport} disabled={rows.length === 0} className="inline-flex flex-1 items-center justify-center gap-1.5 py-2 text-[12.5px] disabled:opacity-45" style={{ borderRadius: 12, background: PANEL, border: `1px solid ${PANEL_BORDER}`, color: TEXT }}>
            <Glyph d={ICON.download} colour={TEXT} size={12} />
            {labels.exportCsv}
          </button>
          <button type="button" onClick={() => setConfirmingClear(true)} disabled={rows.length === 0} className="inline-flex flex-1 items-center justify-center gap-1.5 py-2 text-[12.5px] disabled:opacity-45" style={{ borderRadius: 12, background: 'rgba(194,58,78,0.10)', border: `1px solid ${DANGER_TEXT}55`, color: DANGER_TEXT }}>
            <Glyph d={ICON.trash} colour={DANGER_TEXT} size={12} />
            {labels.clearHistory}
          </button>
        </div>

        {/* 2. Summary: the donut with the total, then the source chips */}
        <Panel className="mt-3.5 p-3.5">
          <div className="flex items-center gap-3">
            <div className="relative h-[52px] w-[52px] shrink-0">
              <svg width="52" height="52" viewBox="0 0 52 52" aria-hidden="true">
                <circle cx="26" cy="26" r="21" fill="none" stroke="rgba(255,255,255,0.10)" strokeWidth="5" />
                <circle
                  cx="26" cy="26" r="21" fill="none" stroke="url(#histRing)" strokeWidth="5" strokeLinecap="round"
                  strokeDasharray={`${(total > 0 ? Math.max(total / Math.max(total, 1), 0.02) : 0) * 2 * Math.PI * 21} ${2 * Math.PI * 21}`}
                  transform="rotate(-90 26 26)"
                />
                <defs>
                  <linearGradient id="histRing" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor={GOLD} />
                    <stop offset="100%" stopColor={GOLD_BRIGHT} />
                  </linearGradient>
                </defs>
              </svg>
              <span className="absolute inset-0 flex items-center justify-center text-[15.5px]" style={{ fontWeight: 600 }}>{total}</span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[15.5px]" style={{ fontWeight: 500 }}>{total} {labels.checks}</p>
              <p className="mt-0.5 text-[11.5px]" style={{ color: FAINT }}>{labels.gaugePill} · {share}%</p>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-1.5">
            {sources.map((s) => (
              <button
                key={s.key}
                type="button"
                onClick={() => setFilter(filter === s.key ? 'all' : s.key)}
                className="flex h-[30px] items-center gap-1.5 px-2 text-start"
                style={{
                  borderRadius: 11,
                  background: filter === s.key ? 'rgba(126,196,255,0.12)' : 'rgba(255,255,255,0.035)',
                  border: `1px solid ${filter === s.key ? 'rgba(34,224,122,0.45)' : 'rgba(255,255,255,0.09)'}`,
                }}
              >
                <Glyph d={s.icon} colour={filter === s.key ? GOLD : MUTED} size={11} />
                <span className="flex-1 whitespace-nowrap text-[11px]" style={{ color: TEXT }}>{s.label}</span>
                <span className="text-[11.5px]" style={{ color: MUTED }}>{s.count}</span>
              </button>
            ))}
          </div>
        </Panel>

        {/* 3. Severity strip: the four verdicts, with real counts. Two columns,
            not three: four words on one row pushed the last one into a clipped
            second row as soon as the words stopped being one syllable each. */}
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          {bands.map((b) => (
            <div
              key={b.label}
              className="px-2.5 py-2"
              style={{ borderRadius: 14, background: 'rgba(255,255,255,0.04)', border: `1px solid ${PANEL_BORDER}` }}
            >
              <div className="flex items-center gap-1.5">
                <span className="inline-block h-1.5 w-1.5 rounded-full" style={{ background: b.colour, boxShadow: `0 0 8px ${b.colour}` }} />
                <span className="truncate text-[11.5px]" style={{ color: MUTED }}>{b.label}</span>
              </div>
              <p className="mt-1 text-[20px]" style={{ color: b.colour, fontWeight: 600 }}>{b.count}</p>
            </div>
          ))}
        </div>

        {/* 4. The gauge: the real share, named for what it is */}
        <Panel className="mt-3 px-3.5 pb-3 pt-3.5">
          <div className="flex items-center justify-between">
            <p className="text-[12px]" style={{ color: MUTED }}>{labels.gaugePill}</p>
            <span dir="ltr" className="text-[11.5px]" style={{ color: FAINT }}>{total > 0 ? `${dangerous} / ${total}` : labels.empty}</span>
          </div>
          <div className="relative mt-1 flex justify-center">
            <svg width="200" height="112" viewBox="0 0 200 112" aria-hidden="true">
              <defs>
                <linearGradient id="histGauge" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor={GOLD} />
                  <stop offset="45%" stopColor={GREEN} />
                  <stop offset="75%" stopColor={AMBER} />
                  <stop offset="100%" stopColor={RED} />
                </linearGradient>
              </defs>
              <path d={arc} fill="none" stroke="rgba(255,255,255,0.09)" strokeWidth="13" strokeLinecap="round" />
              {total > 0 && (
                <path
                  d={arc} fill="none" stroke={shareColour} strokeWidth="13" strokeLinecap="round"
                  strokeDasharray={`${filled} ${len}`}
                  style={{ filter: `drop-shadow(0 0 10px ${shareColour}66)` }}
                />
              )}
              <text x="100" y="88" textAnchor="middle" fontSize="30" fontWeight="600" fill={TEXT}>
                {total > 0 ? `${share}%` : '—'}
              </text>
            </svg>
          </div>
          <div className="mt-0.5 flex justify-center">
            <span dir="ltr" className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11.5px]" style={{ borderRadius: 999, background: total > 0 ? `${shareColour}1F` : 'rgba(255,255,255,0.05)', border: `1px solid ${total > 0 ? `${shareColour}66` : PANEL_BORDER}`, color: total > 0 ? shareColour : MUTED }}>
              <span className="inline-block h-1 w-1 rounded-full" style={{ background: total > 0 ? shareColour : MUTED }} />
              {total > 0 ? `${dangerous} / ${total}` : labels.gaugeEmptyPill}
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between border-t pt-2" style={{ borderColor: 'rgba(255,255,255,0.07)' }}>
            <span className="text-[11.5px]" style={{ color: MUTED }}>{labels.lastUpdate} {lastUpdate || '—'}</span>
            <button type="button" className="inline-flex items-center gap-1 text-[11.5px]" style={{ color: MUTED }}>
              <Glyph d={ICON.filter} colour={MUTED} size={11} />
              {labels.details}
            </button>
          </div>
        </Panel>

        {/* 5. The events, one card each */}
        <div className="mt-3.5 flex items-center justify-between">
          <p className="text-[13.5px]" style={{ fontWeight: 500 }}>{labels.events}</p>
          <p className="text-[11.5px]" style={{ color: MUTED }}>{filter === 'all' ? `${shown.length}` : `${sourceWord(filter as HistorySource)} · ${shown.length}`}</p>
        </div>

        <div className="mt-2.5 flex flex-col gap-2.5">
          {shown.length === 0 && (
            <Panel className="px-3 py-5 text-center">
              <p className="text-[13px]" style={{ color: MUTED }}>{labels.empty}</p>
            </Panel>
          )}
          {shown.map((row) => {
            const colour = verdictColour(row.verdict);
            const minuteCount: Record<string, number> = shown.reduce((acc, r) => ({ ...acc, [r.time]: (acc[r.time] || 0) + 1 }), {} as Record<string, number>);
            return (
              <Panel key={row.id} className="px-3.5 py-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 text-[11.5px]" style={{ borderRadius: 999, background: `${colour}1F`, border: `1px solid ${colour}66`, color: colour }}>
                    <span className="inline-block h-1 w-1 rounded-full" style={{ background: colour }} />
                    {verdictWord(row.verdict)}
                  </span>
                  <span className="text-[11.5px]" style={{ color: MUTED }}>{minuteCount[row.time] > 1 && row.timeSec ? row.timeSec : row.time}</span>
                </div>

                {/* The address, in the face that makes a hash readable, with one
                    button that copies it whole instead of asking the person to
                    select it with a thumb. */}
                <div className="mt-1.5 flex items-center gap-1.5">
                  <p dir="ltr" className="min-w-0 flex-1 truncate text-[13px]" style={{ color: TEXT, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', textAlign: 'start' }}>{row.preview}</p>
                  {looksLikeHash(row.preview) ? (
                    <button
                      type="button"
                      onClick={() => { void copyRow(row); }}
                      aria-label={labels.copy}
                      className="inline-flex shrink-0 items-center gap-1 px-1.5 py-0.5 text-[10.5px]"
                      style={{ borderRadius: 7, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.10)', color: copiedId === row.id ? GOLD : MUTED }}
                    >
                      <Glyph d={copiedId === row.id ? ICON.check : ICON.copy} colour={copiedId === row.id ? GOLD : MUTED} size={10} />
                      {copiedId === row.id ? labels.copied : labels.copy}
                    </button>
                  ) : null}
                </div>

                {/* One chip for the kind of check, one for the risk level, and
                    the threat underneath. The same two facts used to be printed
                    twice on the same card. */}
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px]" style={{ borderRadius: 7, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.10)', color: MUTED }}>
                    <Glyph d={sourceIcon(row.source)} colour={MUTED} size={9} />
                    {sourceWord(row.source)}
                  </span>
                  <span className="px-1.5 py-0.5 text-[11px]" style={{ borderRadius: 7, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.10)', color: MUTED }}>
                    {labels.riskLabel}: {riskWord(row.risk)}
                  </span>
                  <span className="px-1.5 py-0.5 text-[11px]" style={{ borderRadius: 7, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', color: MUTED }}>
                    {labels.threatLabel}: {row.threat && row.threat !== 'none' ? row.threat : labels.noneThreat}
                  </span>
                </div>
              </Panel>
            );
          })}
        </div>

      </div>

      {confirmingClear ? (
        <div className="fixed inset-0 z-30 flex items-end justify-center" style={{ background: 'rgba(2,6,12,0.72)' }} onClick={() => setConfirmingClear(false)}>
          <div
            dir={language === 'Arabic' ? 'rtl' : 'ltr'}
            onClick={(event) => event.stopPropagation()}
            className="w-full max-w-[420px] px-4 pb-6 pt-5"
            style={{ borderRadius: '22px 22px 0 0', background: '#0B1520', borderTop: '1px solid rgba(255,255,255,0.12)' }}
          >
            <p className="text-[16px]" style={{ color: TEXT, fontWeight: 600 }}>{labels.clearAsk}</p>
            <p className="mt-2 text-[13px] leading-[1.6]" style={{ color: MUTED }}>{labels.clearBody}</p>
            <div className="mt-4 flex gap-2">
              <button type="button" onClick={() => setConfirmingClear(false)} className="flex-1 py-3 text-[14px]" style={{ borderRadius: 14, border: '1px solid rgba(255,255,255,0.16)', color: TEXT }}>
                {labels.cancel}
              </button>
              <button
                type="button"
                onClick={() => { setConfirmingClear(false); onClear?.(); }}
                className="flex-1 py-3 text-[14px]"
                style={{ borderRadius: 14, background: DANGER_TEXT, color: '#1A0509', fontWeight: 600 }}
              >
                {labels.clearConfirm}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Rail */}
      <div className="fixed inset-x-0 bottom-0 z-20 flex items-center justify-between px-2 pb-2 pt-1 lg:mx-auto lg:w-full lg:max-w-[900px]" style={{ background: 'rgba(5,10,18,0.92)' }}>
        {labels.nav.map((label, index) => (
          <button key={label} type="button" onClick={() => onNav?.(index)} className="flex flex-1 flex-col items-center gap-1" style={{ background: 'transparent' }}>
            <NavIcon index={index} active={index === 3} />
            <span className="text-[11.5px]" style={{ color: index === 3 ? GOLD : FAINT }}>{label}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
