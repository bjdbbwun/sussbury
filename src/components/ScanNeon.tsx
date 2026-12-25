import { useRef, useState } from 'react';
import { ChevronDown, Copy, Share2 } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import { NavIcon } from './HomeNeon';
import { DANGER_TEXT } from '../lib/neon-colors';
import { verdictWord as wordForVerdict } from '../lib/verdict-words';
import { EXPLANATION_LABELS, type EvidenceItem, type ExplainLanguage } from '../lib/verdict-explanation';
import { resolveLanguage } from '../lib/reasons';
import { nextStepsFor } from '../lib/next-steps';
import { copyText, copyWords, shareLineFor } from '../lib/copy-text';
import { renderVerdictCard, shareOrSaveCard } from '../lib/verdict-card-image';

/* ---------------------------------------------------------------------------
   The scan screen: the field with the globe, the result card with its own
   illustration panel, the coloured verdict banner, the reasons the engine
   returned, and one full-width action.

   Nothing here is invented: the verdict word, the risk word, the preview and
   the reasons all arrive as props from the same engine payload the check
   screen uses. With no result yet the card keeps its shape and says so.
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

export type ScanVerdict = 'dangerous' | 'suspicious' | 'safe' | 'unknown';

interface Labels {
  title: string;
  hero: string;
  heroMsg: string;
  placeholder: string;
  placeholderMsg: string;
  scan: string;
  reasons: string;
  riskLabel: string;
  riskLow: string;
  riskMedium: string;
  riskHigh: string;
  riskCritical: string;
  details: string;
  hideDetails: string;
  empty: string;
  entryLink: string;
  entryLinkSub: string;
  entryMsg: string;
  entryMsgSub: string;
  entryMedia: string;
  entryMediaSub: string;
  lastCheck: string;
  action: string;
  checking: string;
  nav: string[];
}

const LABELS: Record<string, Labels> = {
  Arabic: {
    entryLink: 'رابط',
    entryLinkSub: 'الصق رابطاً أو عنوان موقع',
    entryMsg: 'رسالة',
    entryMsgSub: 'الصق الرسالة كاملة كما وصلت',
    entryMedia: 'صورة أو محفظة',
    entryMediaSub: 'اختر لقطة شاشة أو ملف محفظة',
    lastCheck: 'آخر فحص',
    hero: 'افحص رابطاً قبل أن تفتحه',
    heroMsg: 'افحص رسالة قبل أن تثق بها',
    title: 'افحص',
    placeholder: 'الصق الرابط هنا',
    placeholderMsg: 'الصق الرسالة هنا',
    scan: 'افحص',
    reasons: 'الأسباب',
    riskLabel: 'مستوى الخطر', riskLow: 'منخفض', riskMedium: 'متوسط', riskHigh: 'عالٍ', riskCritical: 'حرج',
    details: 'التفاصيل', hideDetails: 'إخفاء التفاصيل',
    empty: 'لا نتيجة بعد. الصق رابطاً أو رسالة لنفحصها.',
    action: 'ما العمل الآن',
  checking: 'نجري الفحوص…',
    nav: ['الرئيسية', 'افحص', 'السجل', 'العائلة', 'الإعدادات'],
  },
  English: {
    entryLink: 'Link',
    entryLinkSub: 'Paste a link or a site address',
    entryMsg: 'Message',
    entryMsgSub: 'Paste the whole message as it arrived',
    entryMedia: 'Picture or wallet',
    entryMediaSub: 'Choose a screenshot or a wallet file',
    lastCheck: 'Last check',
    hero: 'Check a link before you open it',
    heroMsg: 'Check a message before you trust it',
    title: 'Check',
    placeholder: 'Paste the link here',
    placeholderMsg: 'Paste the message here',
    scan: 'Check',
    reasons: 'Why',
    riskLabel: 'Risk level', riskLow: 'Low', riskMedium: 'Medium', riskHigh: 'High', riskCritical: 'Critical',
    details: 'Details', hideDetails: 'Hide details',
    empty: 'No result yet. Paste a link or a message and we will check it.',
    action: 'What to do now',
    checking: 'Running the checks…',
    nav: ['Home', 'Check', 'Family', 'History', 'Settings'],
  },
  French: {
    entryLink: 'Lien',
    entryLinkSub: 'Collez un lien ou une adresse de site',
    entryMsg: 'Message',
    entryMsgSub: 'Collez le message entier tel qu’il est arrivé',
    entryMedia: 'Image ou portefeuille',
    entryMediaSub: 'Choisissez une capture ou un fichier de portefeuille',
    lastCheck: 'Dernière vérification',
    hero: 'Vérifiez un lien avant de l’ouvrir',
    heroMsg: 'Vérifiez un message avant de lui faire confiance',
    title: 'Vérifier',
    placeholder: 'Collez le lien ici',
    placeholderMsg: 'Collez le message ici',
    scan: 'Vérifier',
    reasons: 'Pourquoi',
    riskLabel: 'Niveau de risque', riskLow: 'Faible', riskMedium: 'Moyen', riskHigh: 'Élevé', riskCritical: 'Critique',
    details: 'Détails', hideDetails: 'Masquer les détails',
    empty: 'Pas encore de résultat. Collez un lien ou un message.',
    action: 'Que faire maintenant',
    checking: 'Les vérifications sont en cours…',
    nav: ['Accueil', 'Vérifier', 'Famille', 'Historique', 'Réglages'],
  },
  German: {
    entryLink: 'Link',
    entryLinkSub: 'Link oder Website-Adresse einfügen',
    entryMsg: 'Nachricht',
    entryMsgSub: 'Die ganze Nachricht so einfügen, wie sie kam',
    entryMedia: 'Bild oder Wallet',
    entryMediaSub: 'Screenshot oder Wallet-Datei wählen',
    lastCheck: 'Letzte Prüfung',
    hero: 'Prüfe einen Link, bevor du ihn öffnest',
    heroMsg: 'Prüfe eine Nachricht, bevor du ihr vertraust',
    title: 'Prüfen',
    placeholder: 'Link hier einfügen',
    placeholderMsg: 'Nachricht hier einfügen',
    scan: 'Prüfen',
    reasons: 'Warum',
    riskLabel: 'Risikostufe', riskLow: 'Niedrig', riskMedium: 'Mittel', riskHigh: 'Hoch', riskCritical: 'Kritisch',
    details: 'Details', hideDetails: 'Details ausblenden',
    empty: 'Noch kein Ergebnis. Link oder Nachricht einfügen.',
    action: 'Was jetzt zu tun ist',
    checking: 'Die Prüfungen laufen…',
    nav: ['Start', 'Prüfen', 'Familie', 'Verlauf', 'Einstellungen'],
  },
  Spanish: {
    entryLink: 'Enlace',
    entryLinkSub: 'Pega un enlace o una dirección de sitio',
    entryMsg: 'Mensaje',
    entryMsgSub: 'Pega el mensaje completo tal como llegó',
    entryMedia: 'Imagen o cartera',
    entryMediaSub: 'Elige una captura o un archivo de cartera',
    lastCheck: 'Última revisión',
    hero: 'Revisa un enlace antes de abrirlo',
    heroMsg: 'Comprueba un mensaje antes de confiar en él',
    title: 'Revisar',
    placeholder: 'Pega el enlace aquí',
    placeholderMsg: 'Pega el mensaje aquí',
    scan: 'Revisar',
    reasons: 'Por qué',
    riskLabel: 'Nivel de riesgo', riskLow: 'Bajo', riskMedium: 'Medio', riskHigh: 'Alto', riskCritical: 'Crítico',
    details: 'Detalles', hideDetails: 'Ocultar detalles',
    empty: 'Aún no hay resultado. Pega un enlace o un mensaje.',
    action: 'Qué hacer ahora',
    checking: 'Ejecutando las comprobaciones…',
    nav: ['Inicio', 'Revisar', 'Familia', 'Historial', 'Ajustes'],
  },
  Dutch: {
    entryLink: 'Link',
    entryLinkSub: 'Plak een link of een siteadres',
    entryMsg: 'Bericht',
    entryMsgSub: 'Plak het hele bericht zoals het aankwam',
    entryMedia: 'Foto of wallet',
    entryMediaSub: 'Kies een schermafbeelding of wallet-bestand',
    lastCheck: 'Laatste controle',
    hero: 'Controleer een link voordat je hem opent',
    heroMsg: 'Controleer een bericht voordat je het vertrouwt',
    title: 'Controleren',
    placeholder: 'Plak de link hier',
    placeholderMsg: 'Plak hier het bericht',
    scan: 'Controleren',
    reasons: 'Waarom',
    riskLabel: 'Risiconiveau', riskLow: 'Laag', riskMedium: 'Midden', riskHigh: 'Hoog', riskCritical: 'Kritiek',
    details: 'Details', hideDetails: 'Details verbergen',
    empty: 'Nog geen resultaat. Plak een link of een bericht.',
    action: 'Wat nu te doen',
    checking: 'De controles lopen…',
    nav: ['Start', 'Controleren', 'Gezin', 'Geschiedenis', 'Instellingen'],
  },
};


const DARK = { bg: BG, panel: PANEL, border: PANEL_BORDER, text: TEXT, muted: MUTED, faint: FAINT, chip: 'rgba(255,255,255,0.05)', chipLine: 'rgba(255,255,255,0.09)', grid: 'rgba(255,255,255,0.04)', edge: 'rgba(6,12,20,0)', streak: 'linear-gradient(100deg, transparent 32%, rgba(150,255,220,0.07) 44%, rgba(170,255,230,0.16) 50%, rgba(150,255,220,0.05) 57%, transparent 70%)' };
const LIGHT = { bg: '#F4F7F6', panel: 'rgba(10,22,28,0.05)', border: 'rgba(10,22,28,0.14)', text: '#0A161C', muted: 'rgba(10,22,28,0.72)', faint: 'rgba(10,22,28,0.52)', chip: 'rgba(10,22,28,0.05)', chipLine: 'rgba(10,22,28,0.12)', grid: 'rgba(10,22,28,0.05)', edge: 'rgba(244,247,246,0)', streak: 'linear-gradient(100deg, transparent 32%, rgba(23,199,199,0.05) 44%, rgba(126,196,255,0.12) 50%, rgba(23,199,199,0.04) 57%, transparent 70%)' };

// The four words come from lib/verdict-words, the one table the card, the
// history and the share screen all read. They used to be written out here as
// well, and the two copies disagreed: an Arabic suspicious result read "خطر"
// here and "لم نتأكد" in the history, and a green card said "سالم" for a message
// nothing had actually cleared.

const ICON = {
  back: 'M14.5 5.5 8 12l6.5 6.5',
  globe: 'M12 3.4a8.6 8.6 0 1 0 0 17.2 8.6 8.6 0 0 0 0-17.2Zm0 0c2.4 2 3.6 5 3.6 8.6s-1.2 6.6-3.6 8.6c-2.4-2-3.6-5-3.6-8.6S9.6 5.4 12 3.4ZM4 12h16',
  arrow: 'M9.5 6.5 15 12l-5.5 5.5',
  shield: 'M12 3.6 5.4 6v5.4c0 3.6 2.7 6.6 6.6 7.9 3.9-1.3 6.6-4.3 6.6-7.9V6L12 3.6Z',
  link: 'M10 14.2a3.6 3.6 0 0 1 0-5.1l2-2a3.6 3.6 0 0 1 5.1 5.1l-1 1M14 9.8a3.6 3.6 0 0 1 0 5.1l-2 2a3.6 3.6 0 0 1-5.1-5.1l1-1',
  message: 'M4.6 6.4h14.8v9.2H9.8L5.8 19v-3.4H4.6V6.4Z',
  media: 'M4.6 6.6h14.8v10.8H4.6V6.6Zm2.6 7.6 3-3 2.4 2.4 2-2 2.2 2.2M8.6 10a1.1 1.1 0 1 0 0-2.2 1.1 1.1 0 0 0 0 2.2Z',
  chevron: 'M9.5 6.5 15 12l-5.5 5.5',
};

function verdictColour(v: ScanVerdict) {
  return v === 'dangerous' ? RED : v === 'suspicious' ? AMBER : v === 'safe' ? GREEN : UNVERIFIED;
}

function Panel({ children, className = '', style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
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

function Glyph({ d, colour = MUTED, size = 13, width = 1.6 }: { d: string; colour?: string; size?: number; width?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d={d} stroke={colour} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export interface ScanNeonProps {
  language: string;
  /** null until a check has run */
  verdict: ScanVerdict | null;
  verdictWord?: string;
  /** True when the engine proved the domain belongs to the name it carries. */
  verified?: boolean;
  riskWord?: string;
  preview?: string;
  /** The whole value that was checked, so a long message can be copied entire. */
  copyValue?: string;
  meta?: string[];
  /** The other findings, one sentence each, after the headline. */
  reasons?: string[];
  /** The one sentence that says why, in the reader's words. */
  headline?: string;
  /** The facts behind it: the domain, the brand, the age, the number. */
  evidence?: EvidenceItem[];
  /** What the check could not establish, kept out of the reasons. */
  notes?: string[];
  /** How many findings the explanation carries, headline included. */
  findingCount?: number;
  /** The engine's risk level, so two dangerous checks with different weight do not look alike. */
  riskLevel?: 'low' | 'medium' | 'high' | 'critical' | null;
  /** The engine's 0-100 risk score, shown next to the risk level when it exists. */
  score?: number | null;
  lastCheck?: { label: string; verdict: ScanVerdict; time: string };
  theme?: 'dark' | 'light';
  /** A wide screen: the rail moves to the side and the screen goes two panes. */
  wide?: boolean;
  className?: string;
  /** What is typed in the field. */
  fieldValue?: string;
  onFieldChange?: (value: string) => void;
  /** Where the message came from: optional, and never stored. */
  senderValue?: string;
  onSenderChange?: (value: string) => void;
  senderLabel?: string;
  senderHint?: string;
  onFieldSubmit?: () => void;
  /** The three entries are buttons: link and message switch the field's shape, media opens the picker. */
  onPick?: (kind: 'link' | 'message' | 'media') => void;
  /** A check is in flight. */
  busy?: boolean;
  /** The rail is the navigation, so each item knows where it goes. */
  onNav?: (index: number) => void;
  /** The top bar's back control. Without it the control is not drawn at all. */
  onBack?: () => void;
  /** Sits under the result card, inside the scroller, so the rail cannot cover it. */
  footer?: ReactNode;
  /** Drawn inside the app frame: no top bar and no rail of its own. */
  bare?: boolean;
}

export function ScanNeon({ language, verdict, verified = false, verdictWord = '', riskWord = '', preview = '', copyValue = '', meta = [], reasons = [], headline = '', evidence = [], notes = [], findingCount = 0, riskLevel = null, score = null, lastCheck, theme = 'dark', wide = false, className = '', fieldValue = '', onFieldChange, senderValue = '', onSenderChange, senderLabel = '', senderHint = '', onFieldSubmit, onPick, busy = false, onNav, onBack, footer, bare = false }: ScanNeonProps) {
  const P = theme === 'light' ? LIGHT : DARK;
  const labels = LABELS[language] ?? LABELS.English;
  // The labels are keyed by language code; the app passes the language name.
  const why = EXPLANATION_LABELS[resolveLanguage(language) as ExplainLanguage];
  // What to do now: numbered steps per verdict, in the reader's language. A
  // cleared check gets none, and then the button is not drawn at all.
  const steps = verdict ? nextStepsFor(verdict, resolveLanguage(language)) : [];
  const [mode, setMode] = useState<'link' | 'message'>('link');
  const [stepsOpen, setStepsOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [shareState, setShareState] = useState<'idle' | 'working' | 'failed'>('idle');
  const copyLabels = copyWords(resolveLanguage(language));
  const valueToCopy = (copyValue || preview || '').trim();
  // The verdict as a clean picture: no tabs, no phone chrome, and nothing about
  // the person. The value that was checked is the thing to warn about.
  const doShare = async () => {
    if (!verdict) return;
    setShareState('working');
    const tone = verdict === 'dangerous' || verdict === 'safe' || verdict === 'unknown' ? verdict : 'suspicious';
    const blob = await renderVerdictCard({
      verdictWord: verdictWord || '',
      tone,
      headline,
      value: valueToCopy,
      score,
      kindWord: meta[0] ?? '',
      shareLine: shareLineFor(tone, resolveLanguage(language)),
      date: new Date().toLocaleDateString('en-GB'),
      appName: copyLabels.appName,
      language: resolveLanguage(language),
    });
    if (!blob) {
      setShareState('failed');
      return;
    }
    const result = await shareOrSaveCard(blob, `sussbury-${tone}.png`, shareLineFor(tone, resolveLanguage(language)));
    setShareState(result === 'failed' ? 'failed' : 'idle');
  };

  const doCopy = async (text: string) => {
    const ok = await copyText(text);
    if (!ok) return;
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };
  const [showAllReasons, setShowAllReasons] = useState(true);
  const fieldRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);

  const pickEntry = (kind: 'link' | 'message' | 'media') => {
    onPick?.(kind);
    if (kind === 'media') return;
    setMode(kind);
    requestAnimationFrame(() => fieldRef.current?.focus());
  };
  // Green is a claim, not a mood: it belongs to a domain proven to be the
  // brand's own. A quiet scan is neutral, so the card cannot be mistaken for a
  // clearance at a glance.
  const colour = verdict ? (verdict === 'safe' && !verified ? UNVERIFIED : verdictColour(verdict)) : GOLD;
  // The table decides the word, not the caller: a card that took its word
  // from somewhere else is how the same check ended up with two of them.
  const word = verdict ? wordForVerdict(verdict, language, verified) : '';

  const railItems = labels.nav.map((label, index) => ({ label, index }));

  const topBar = (
    <div className="relative flex items-center justify-between">
      {wide ? (
        <p className="text-[20px]" style={{ fontWeight: 500 }}>{labels.title}</p>
      ) : (
        onBack ? (
          <button type="button" onClick={onBack} className="inline-flex h-9 w-9 items-center justify-center" style={{ borderRadius: 12, background: P.panel, border: `1px solid ${P.border}` }} aria-label={copyLabels.back}>
            <Glyph d={ICON.back} colour={P.text} size={15} />
          </button>
        ) : <span />
      )}
      {!wide && <p className="text-[20px]" style={{ fontWeight: 500 }}>{labels.title}</p>}
      <span className="inline-flex h-9 w-9 items-center justify-center" style={{ borderRadius: 12, background: P.chip, border: `1px solid ${P.chipLine}` }}>
        <Glyph d={ICON.shield} colour={P.muted} size={14} />
      </span>
    </div>
  );

  const hero = (
    <Panel className="relative mt-3.5 overflow-hidden">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[150px]"
        style={{ background: `radial-gradient(120% 90% at 50% -20%, rgba(126,196,255,0.26), rgba(5,10,18,0) 70%)` }}
      />
      <div className="relative px-4 pb-4 pt-5">
        <div className="flex items-center gap-3">
          <span
            className="inline-flex h-11 w-11 items-center justify-center rounded-full"
            style={{ background: 'rgba(126,196,255,0.16)', border: '1px solid rgba(126,196,255,0.55)', boxShadow: '0 0 26px -6px rgba(126,196,255,0.55)' }}
          >
            <Glyph d={ICON.shield} colour={GOLD} size={19} />
          </span>
          <p className="text-[18px] leading-tight" style={{ fontWeight: 600, letterSpacing: '-0.2px' }}>{mode === 'message' ? labels.heroMsg : labels.hero}</p>
        </div>

        {mode === 'message' ? (
          <div className="mt-3 px-3 pb-2.5 pt-2.5" style={{ borderRadius: 14, background: P.chip, border: `1px solid ${P.border}` }}>
            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 shrink-0"><Glyph d={ICON.message} colour={P.muted} size={16} width={1.4} /></span>
              <textarea
                ref={(node) => { fieldRef.current = node; }}
                value={fieldValue}
                onChange={(event) => onFieldChange?.(event.target.value)}
                placeholder={labels.placeholderMsg}
                aria-label={labels.entryMsg}
                rows={4}
                className="min-h-[92px] w-full min-w-0 flex-1 resize-none bg-transparent text-[14px] leading-[1.55] outline-none placeholder:text-[12.5px]"
                style={{ color: P.text }}
              />
            </div>
            <div className="mt-1.5 flex items-center gap-2">
              <input
                value={senderValue}
                onChange={(event) => onSenderChange?.(event.target.value)}
                placeholder={senderLabel}
                aria-label={senderLabel}
                inputMode="tel"
                autoComplete="off"
                className="h-8 min-w-0 flex-1 bg-transparent px-2.5 text-[12.5px] outline-none placeholder:text-[11.5px]"
                style={{ borderRadius: 9, border: `1px dashed ${P.border}`, color: P.text }}
              />
            </div>
            {senderHint ? (
              <p className="mt-1 px-1 text-[10.5px] leading-[1.5]" style={{ color: P.muted }}>{senderHint}</p>
            ) : null}
            <div className="mt-2 flex justify-end">
              <button
                type="button"
                onClick={onFieldSubmit}
                disabled={busy}
                className="inline-flex h-8 items-center justify-center px-3 text-[13px] disabled:opacity-60"
                style={{ borderRadius: 10, background: `linear-gradient(180deg, ${GOLD_BRIGHT}, ${GOLD_DEEP})`, color: '#0A1526', fontWeight: 600 }}
              >
                {busy ? '…' : labels.scan}
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-3 flex h-[48px] items-center gap-2.5 px-3" style={{ borderRadius: 14, background: P.chip, border: `1px solid ${P.border}` }}>
            <Glyph d={ICON.globe} colour={P.muted} size={16} width={1.4} />
            <input
              ref={(node) => { fieldRef.current = node; }}
              value={fieldValue}
              onChange={(event) => onFieldChange?.(event.target.value)}
              onKeyDown={(event) => { if (event.key === 'Enter') onFieldSubmit?.(); }}
              placeholder={labels.placeholder}
              aria-label={labels.entryLink}
              className="min-w-0 flex-1 bg-transparent text-[14px] outline-none"
              style={{ color: P.text }}
            />
            <button
              type="button"
              onClick={onFieldSubmit}
              disabled={busy}
              className="inline-flex h-8 items-center justify-center px-3 text-[13px] disabled:opacity-60"
              style={{ borderRadius: 10, background: `linear-gradient(180deg, ${GOLD_BRIGHT}, ${GOLD_DEEP})`, color: '#0A1526', fontWeight: 600 }}
            >
              {busy ? '…' : labels.scan}
            </button>
          </div>
        )}
      </div>
    </Panel>
  );

  const entries = (
    <Panel className="mt-4 overflow-hidden">
      {[
        { key: 'link', icon: ICON.link, title: labels.entryLink, sub: labels.entryLinkSub },
        { key: 'message', icon: ICON.message, title: labels.entryMsg, sub: labels.entryMsgSub },
        { key: 'media', icon: ICON.media, title: labels.entryMedia, sub: labels.entryMediaSub },
      ].map((entry, index) => (
        <button
          key={entry.key}
          type="button"
          onClick={() => pickEntry(entry.key as 'link' | 'message' | 'media')}
          aria-pressed={entry.key === 'media' ? undefined : entry.key === mode}
          className="flex w-full items-center gap-3 px-4 py-4 text-start"
          style={{ borderTop: index === 0 ? 'none' : `1px solid ${P.chipLine}`, background: entry.key === mode ? 'rgba(23,199,199,0.07)' : 'transparent' }}
        >
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center" style={{ borderRadius: 12, background: P.chip, border: `1px solid ${entry.key === mode ? 'rgba(126,196,255,0.45)' : P.chipLine}` }}>
            <Glyph d={entry.icon} colour={GOLD} size={15} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[15px]" style={{ color: P.text, fontWeight: 500 }}>{entry.title}</p>
            <p className="mt-1 text-[12.5px] leading-[1.35]" style={{ color: P.faint }}>{entry.sub}</p>
          </div>
          <Glyph d={ICON.chevron} colour={P.faint} size={13} />
        </button>
      ))}
    </Panel>
  );

  const lastCheckBlock = lastCheck ? (
    <>
      <p className="mt-6 px-1 text-[12px]" style={{ color: P.faint }}>{labels.lastCheck}</p>
      <Panel className="mt-2 flex items-center gap-3 px-4 py-3.5">
        <span className="inline-block shrink-0 rounded-full" style={{ width: 8, height: 8, background: verdictColour(lastCheck.verdict), boxShadow: `0 0 10px ${verdictColour(lastCheck.verdict)}` }} />
        <span
          className="min-w-0 flex-1 truncate text-[13.5px]"
          dir={/[\u0600-\u06FF]/.test(lastCheck.label) ? 'rtl' : 'ltr'}
          style={{
            color: P.text,
            textAlign: 'start',
            fontFamily: /[\u0600-\u06FF]/.test(lastCheck.label) ? 'inherit' : 'ui-monospace, SFMono-Regular, Menlo, monospace',
          }}
        >{lastCheck.label}</span>
        <span className="text-[11.5px]" style={{ color: P.faint }}>{lastCheck.time}</span>
        <Glyph d={ICON.chevron} colour={P.faint} size={13} />
      </Panel>
    </>
  ) : null;

  const emptyPanel = (
    <Panel className="mt-3.5 px-4 py-10 text-center">
      <p className="text-[13.5px]" style={{ color: P.muted }}>{labels.empty}</p>
    </Panel>
  );

  const riskWordOf = (level: 'low' | 'medium' | 'high' | 'critical') =>
    level === 'critical' ? labels.riskCritical : level === 'high' ? labels.riskHigh : level === 'medium' ? labels.riskMedium : labels.riskLow;
  // A risk level only means something on a check that found something. On an
  // unverified card the word would read as a claim the engine never made.
  const riskChip = verdict && verdict !== 'unknown' && riskLevel ? riskWordOf(riskLevel) : riskWord;
  // The score is the engine's own number and only exists when it scored.
  const showScore = typeof score === 'number' && (verdict === 'dangerous' || verdict === 'suspicious');

  const resultPanel = (
    <Panel className="mt-3.5 overflow-hidden">
      {/* its own illustration, then the verdict inside the same card */}
      <div
        className={`relative overflow-hidden ${wide ? 'px-4 pb-4 pt-2' : 'p-3.5'}`}
        style={{ background: `radial-gradient(90% 120% at 50% 0%, ${colour}26, ${P.edge} 70%)` }}
      >
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{ backgroundImage: `linear-gradient(${P.grid} 1px, transparent 1px), linear-gradient(90deg, ${P.grid} 1px, transparent 1px)`, backgroundSize: '24px 24px' }}
        />
        <div className="relative flex justify-center">
          <svg width={wide ? 156 : 188} height={wide ? 104 : 120} viewBox="0 0 180 130" aria-hidden="true" style={{ filter: `drop-shadow(0 0 18px ${colour}55)` }}>
            {[56, 44, 32].map((r, i) => (
              <circle key={r} cx="90" cy="66" r={r} fill="none" stroke={colour} strokeOpacity={0.26 + i * 0.14} strokeWidth={i === 2 ? 1.8 : 1.3} />
            ))}
            <circle cx="90" cy="66" r="22" fill={`${colour}2E`} stroke={colour} strokeOpacity="0.85" strokeWidth="1.6" />
            <path d={ICON.shield} fill="none" stroke={colour} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" transform="translate(78 54) scale(1.05)" />
          </svg>
        </div>
        {busy ? (
          <p role="status" aria-live="polite" className="mt-3 text-[12.5px]" style={{ color: P.muted }}>
            {labels.checking}
          </p>
        ) : null}
        {preview && (
          <div className="relative mt-3">
            <p
              dir="auto"
              onContextMenu={(event) => {
                // A long press on the value copies it, the way a phone copies
                // text everywhere else.
                event.preventDefault();
                void doCopy(valueToCopy);
              }}
              className={`${/[\u0600-\u06FF]/.test(preview) ? (wide ? 'text-[15px] leading-[1.8]' : 'text-[13.5px] leading-[1.75]') : (wide ? 'text-[14px] leading-[1.65]' : 'text-[13.5px] leading-[1.6]')}`}
              style={{
                color: P.text,
                wordBreak: 'break-word',
                textAlign: 'start',
                fontFamily: /[\u0600-\u06FF]/.test(preview) ? 'inherit' : 'ui-monospace, SFMono-Regular, Menlo, monospace',
              }}
            >
              {preview}
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void doCopy(valueToCopy)}
                aria-label={copyLabels.copy}
                className="inline-flex items-center gap-1 rounded-full px-2 py-[3px] text-[11px]"
                style={{ background: P.chip, border: `1px solid ${P.chipLine}`, color: P.muted }}
              >
                <Copy size={11} aria-hidden="true" />
                {copyLabels.copy}
              </button>
              {valueToCopy.length > preview.length + 8 ? (
                <button
                  type="button"
                  onClick={() => void doCopy(valueToCopy)}
                  className="inline-flex items-center gap-1 rounded-full px-2 py-[3px] text-[11px]"
                  style={{ background: P.chip, border: `1px solid ${P.chipLine}`, color: P.muted }}
                >
                  {copyLabels.copyFull}
                </button>
              ) : null}
              {verdict ? (
                <button
                  type="button"
                  onClick={() => void doShare()}
                  disabled={shareState === 'working'}
                  className="inline-flex items-center gap-1 rounded-full px-2 py-[3px] text-[11px]"
                  style={{ background: P.chip, border: `1px solid ${P.chipLine}`, color: P.muted }}
                >
                  <Share2 size={11} aria-hidden="true" />
                  {shareState === 'working' ? copyLabels.sharing : copyLabels.share}
                </button>
              ) : null}
              <span
                role="status"
                aria-live="polite"
                className="text-[11px]"
                style={{ color: GOLD, opacity: copied ? 1 : 0, transition: 'opacity 160ms ease' }}
              >
                {copied ? copyLabels.copied : ''}
              </span>
              {shareState === 'failed' ? (
                <span role="alert" className="text-[11px]" style={{ color: '#E4637C' }}>
                  {copyLabels.shareFailed}
                </span>
              ) : null}
            </div>
          </div>
        )}
      </div>

      <div className={wide ? 'px-5 pb-5 pt-4' : 'px-3.5 pb-3.5 pt-3'}>
        <div className="flex items-center gap-2">
          <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full" style={{ background: `${colour}22`, border: `1px solid ${colour}66` }}>
            <Glyph d={ICON.shield} colour={colour} size={13} />
          </span>
          <span className="text-[15px]" style={{ color: colour, fontWeight: 600 }}>{word || verdictWord}</span>
          {riskChip && (
            <span className="px-2 py-[3px] text-[11.5px]" style={{ borderRadius: 999, background: P.chip, border: `1px solid ${P.border}`, color: P.muted }}>
              {labels.riskLabel}: {riskChip}
            </span>
          )}
          {showScore && (
            <span className="ms-auto text-[12px] tabular-nums" style={{ color: P.muted }}>{score}/100</span>
          )}
        </div>

        {/* The one sentence that says why. Everything else is underneath it,
            closed, because a person who has just been told a message is a scam
            wants the reason in their own words, not seven of them at once. */}
        {headline ? (
          <div className="mt-3.5 flex items-start gap-2.5">
            <span
              aria-hidden="true"
              className="mt-1 w-[3px] shrink-0 self-stretch rounded-full"
              style={{ background: colour, opacity: 0.85 }}
            />
            <p
              dir="auto"
              className={wide ? 'text-[16.5px] leading-[1.7]' : 'text-[15px] leading-[1.75]'}
              style={{ color: P.text, fontWeight: 500 }}
            >
              {headline}
            </p>
          </div>
        ) : null}

        {/* The evidence: the facts the person can check for themselves. */}
        {evidence.length > 0 ? (
          <dl
            className="mt-3 grid gap-x-4 gap-y-1.5"
            style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}
          >
            {evidence.map((item) => (
              <div key={`${item.kind}:${item.value}`} className="flex min-w-0 items-baseline gap-2">
                <dt className="shrink-0 text-[11px]" style={{ color: P.faint }}>
                  {why[item.kind]}
                </dt>
                <dd
                  dir="auto"
                  // A domain breaks where it was written to break: at its
                  // hyphens. Breaking inside a word ("veri / fication.com")
                  // reads like a typo, so a name with no hyphen is cut with an
                  // ellipsis instead, and the full value stays in the title.
                  className={`min-w-0 text-[12.5px] ${
                    item.kind === 'domain' && item.value.includes('-') ? 'break-normal' : 'truncate'
                  }`}
                  style={{
                    color: P.muted,
                    fontFamily:
                      item.kind === 'domain' || item.kind === 'number' || item.kind === 'chain'
                        ? 'ui-monospace, SFMono-Regular, Menlo, monospace'
                        : 'inherit',
                  }}
                  title={item.value}
                >
                  {item.value}
                </dd>
              </div>
            ))}
          </dl>
        ) : null}

        {reasons.length > 0 ? (
          <button
            type="button"
            onClick={() => setShowAllReasons((current) => !current)}
            aria-expanded={showAllReasons}
            className="mt-3.5 inline-flex items-center gap-1.5 text-[12.5px]"
            style={{ color: P.muted, background: 'transparent' }}
          >
            <span
              style={{
                display: 'inline-block',
                transform: showAllReasons ? 'rotate(-90deg)' : 'rotate(90deg)',
                transition: 'transform 160ms ease',
              }}
              aria-hidden="true"
            >
              <Glyph d={ICON.chevron} colour={P.muted} size={11} />
            </span>
            {showAllReasons
              ? why.less
              : why.more.replace('{count}', String(findingCount > 1 ? findingCount - 1 : reasons.length))}
          </button>
        ) : null}

        {showAllReasons && reasons.length > 0 ? (
          <>
            <p className="mt-3 text-[11.5px] uppercase tracking-wide" style={{ color: P.faint }}>{labels.reasons}</p>
            <ol className="mt-1.5 space-y-1.5">
            {reasons.map((reason, index) => (
              <li key={index} className="flex items-start gap-2">
                <span className="mt-[3px] w-5 shrink-0 text-[11px] tabular-nums" style={{ color: P.faint }}>
                  {String(index + 1).padStart(2, '0')}
                </span>
                <span
                  dir="auto"
                  className={wide ? 'text-[13.5px] leading-[1.6]' : 'text-[13px] leading-[1.6]'}
                  style={{ color: P.text }}
                >
                  {reason}
                </span>
              </li>
            ))}
            </ol>
          </>
        ) : null}

        {showAllReasons && notes.length > 0 ? (
          <div className="mt-3 pt-2.5" style={{ borderTop: `1px solid ${P.chipLine}` }}>
            <p className="text-[11.5px]" style={{ color: P.faint }}>{why.notChecked}</p>
            <ul className="mt-1.5 space-y-1">
              {notes.map((note, index) => (
                <li key={index} dir="auto" className="text-[12px] leading-[1.55]" style={{ color: P.muted }}>
                  {note}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {meta.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {meta.slice(0, 4).map((m) => (
              <span key={m} className="px-2 py-0.5 text-[11px]" style={{ borderRadius: 7, background: P.chip, border: `1px solid ${P.chipLine}`, color: P.muted }}>{m}</span>
            ))}
          </div>
        )}

        {steps.length > 0 ? (
          <>
            <button
              type="button"
              onClick={() => setStepsOpen((open) => !open)}
              aria-expanded={stepsOpen}
              aria-controls="what-to-do-now"
              className="mt-3.5 flex h-[50px] w-full items-center justify-center gap-2 text-[15px]"
              style={{
                borderRadius: 14,
                background: `linear-gradient(180deg, ${GOLD_BRIGHT} 0%, ${GOLD} 55%, ${GOLD_DEEP} 100%)`,
                color: '#0A1526',
                fontWeight: 600,
                boxShadow: '0 0 26px -8px rgba(126,196,255,0.55), inset 0 1px 0 rgba(255,255,255,0.45)',
              }}
            >
              {labels.action}
              <ChevronDown
                size={16}
                aria-hidden="true"
                style={{ transform: stepsOpen ? 'rotate(180deg)' : 'none', transition: 'transform 180ms ease' }}
              />
            </button>
            <div
              id="what-to-do-now"
              className="grid overflow-hidden"
              style={{
                gridTemplateRows: stepsOpen ? '1fr' : '0fr',
                opacity: stepsOpen ? 1 : 0,
                transition: 'grid-template-rows 220ms ease, opacity 180ms ease',
              }}
            >
              <ol className="min-h-0 space-y-2 pt-3">
                {steps.map((step, index) => (
                  <li key={step} className="flex items-start gap-2.5">
                    <span
                      className="mt-[1px] inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] tabular-nums"
                      style={{ background: P.chip, border: `1px solid ${P.chipLine}`, color: GOLD }}
                    >
                      {index + 1}
                    </span>
                    <span dir="auto" className="text-[13px] leading-[1.6]" style={{ color: P.muted }}>
                      {step}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          </>
        ) : null}
      </div>
    </Panel>
  );

  const bottomRail = (
    <div className="flex items-center justify-between px-2 pb-2 pt-1 lg:mx-auto lg:w-full lg:max-w-[900px]">
      {railItems.map(({ label, index }) => (
        <button key={label} type="button" onClick={() => onNav?.(index)} className="flex flex-1 flex-col items-center gap-1" style={{ background: 'transparent' }}>
          <NavIcon index={index} active={index === 1} />
          <span className="text-[11.5px]" style={{ color: index === 1 ? GOLD : P.faint }}>{label}</span>
        </button>
      ))}
    </div>
  );

  const sideRail = (
    <aside
      className="flex shrink-0 flex-col items-center py-4"
      style={{ width: 96, borderInlineEnd: `1px solid ${P.chipLine}`, background: 'rgba(255,255,255,0.02)' }}
    >
      <span
        className="inline-flex items-center justify-center"
        style={{ width: 40, height: 40, borderRadius: 14, background: 'rgba(126,196,255,0.12)', border: '1px solid rgba(126,196,255,0.38)', boxShadow: '0 0 18px rgba(126,196,255,0.38)' }}
      >
        <Glyph d={ICON.shield} colour={GOLD} size={19} />
      </span>
      <div className="mt-6 flex w-full flex-col items-center gap-1">
        {railItems.map(({ label, index }) => (
          <button
            key={label}
            type="button"
            className="flex w-full flex-col items-center gap-1.5 py-2.5"
            style={{ background: 'transparent' }}
            onClick={() => onNav?.(index)}
          >
            <span
              className="inline-flex items-center justify-center"
              style={{
                width: 40,
                height: 40,
                borderRadius: 13,
                background: index === 1 ? 'rgba(126,196,255,0.16)' : 'transparent',
                border: `1px solid ${index === 1 ? 'rgba(34,224,122,0.45)' : 'transparent'}`,
              }}
            >
              <NavIcon index={index} active={index === 1} />
            </span>
            <span className="text-[11px]" style={{ color: index === 1 ? GOLD : P.faint }}>{label}</span>
          </button>
        ))}
      </div>
    </aside>
  );

  return (
    <section
      dir={language === 'Arabic' ? 'rtl' : 'ltr'}
      className={`flex w-full ${wide ? 'flex-row' : 'flex-col'} ${className}`}
      style={{
        background: bare ? 'transparent' : P.bg,
        color: P.text,
        height: bare ? undefined : '100%',
        minHeight: bare ? undefined : wide ? undefined : 844,
        fontFamily: '-apple-system, "Segoe UI", "Noto Sans Arabic", "Noto Sans", system-ui, Roboto, Tahoma, sans-serif',
      }}
    >
      {wide && !bare && sideRail}

      <div className={`relative flex-1 ${wide ? 'overflow-y-auto' : 'overflow-x-hidden overflow-y-auto lg:mx-auto lg:w-full lg:max-w-[900px]'} ${bare ? 'px-0 pb-0 pt-0' : 'px-3.5 pb-24 pt-3'}`}>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-[-25%] top-[64px] h-[210px]"
          style={{ transform: 'rotate(-11deg)', background: P.streak }}
        />

        {wide ? (
          <div className="relative mx-auto flex w-full flex-col" style={{ maxWidth: 1180, minHeight: '100%', padding: '28px 32px 32px' }}>
            {bare ? null : topBar}
            <div className="flex flex-1 items-center">
              <div className="grid w-full items-start" style={{ gridTemplateColumns: 'minmax(0, 440px) minmax(0, 1fr)', gap: 26 }}>
                <div>
                  {hero}
                  {entries}
                  {lastCheckBlock}
                </div>
                <div>
                  {verdict ? resultPanel : emptyPanel}
                  {verdict ? footer : null}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="relative flex min-h-full flex-col">
            {bare ? null : topBar}
            {hero}
            {verdict ? (
              <>
                {resultPanel}
                {footer}
              </>
            ) : (
              <>
                {entries}
                <div className="mt-auto">{lastCheckBlock}</div>
              </>
            )}
          </div>
        )}
      </div>

      {!wide && !bare && bottomRail}
    </section>
  );
}
