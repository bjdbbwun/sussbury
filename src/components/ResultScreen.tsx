// The result screen, in the dark design.
//
// One verdict, said once, in the colour it earned: the shield, the word, the
// sentence that explains it, then the reasons and what to do next. Nothing here
// claims more than the check found, and the wording of the verdict itself comes
// from the presentation layer - this file only places it.

import type { ReactNode } from 'react';
import { Icon } from './system/Icon';
import { FourLayers } from './FourLayers';
import { linkForDisplay, looksLikeAddress } from '../lib/host-display';
import { OfficialLine } from './OfficialLine';
import type { OfficialNumber } from '../lib/money-card';

const C = {
  bg: '#0E1211',
  surface: 'var(--surface)',
  line: 'var(--line)',
  ink: 'var(--ink)',
  ink2: 'var(--muted)',
  ink3: 'var(--faint)',
  green: 'var(--accent)',
  safe: 'var(--safe-ink)',
  warn: 'var(--warn-ink)',
  danger: 'var(--danger-ink)',
};

type Tone = 'safe' | 'suspicious' | 'dangerous' | 'unknown';

const TONE: Record<Tone, { ink: string; soft: string; border: string }> = {
  safe: { ink: C.safe, soft: 'rgba(79,221,160,0.10)', border: 'rgba(79,221,160,0.28)' },
  suspicious: { ink: C.warn, soft: 'rgba(240,178,74,0.10)', border: 'rgba(240,178,74,0.28)' },
  dangerous: { ink: C.danger, soft: 'rgba(255,122,107,0.10)', border: 'rgba(255,122,107,0.28)' },
  unknown: { ink: C.ink2, soft: 'rgba(174,183,179,0.08)', border: 'rgba(174,183,179,0.24)' },
};

import { nextLabels } from '../i18n/layers';
import type { ActionCode } from '../lib/explain/layers';

const WORD: Record<string, { title: string; reasons: string; actions: string; again: string; save: string; saved: string; share: string }> = {
  ar: { title: 'نتيجة الفحص', reasons: 'الأسباب الرئيسية', actions: 'ماذا تفعل الآن', again: 'فحص آخر', save: 'حفظ النتيجة', saved: 'محفوظة ✓', share: 'مشاركة النتيجة' },
  en: { title: 'Check result', reasons: 'Main reasons', actions: 'What to do now', again: 'Check something else', save: 'Save result', saved: 'Saved ✓', share: 'Share the result' },
  fr: { title: 'Résultat', reasons: 'Raisons principales', actions: 'Que faire maintenant', again: 'Vérifier autre chose', save: 'Enregistrer', saved: 'Enregistré ✓', share: 'Partager le résultat' },
  es: { title: 'Resultado', reasons: 'Motivos principales', actions: 'Qué hacer ahora', again: 'Comprobar otra cosa', save: 'Guardar resultado', saved: 'Guardado ✓', share: 'Compartir el resultado' },
  de: { title: 'Ergebnis', reasons: 'Hauptgründe', actions: 'Was jetzt zu tun ist', again: 'Etwas anderes prüfen', save: 'Ergebnis speichern', saved: 'Gespeichert ✓', share: 'Ergebnis teilen' },
  nl: { title: 'Resultaat', reasons: 'Belangrijkste redenen', actions: 'Wat nu te doen', again: 'Iets anders controleren', save: 'Resultaat bewaren', saved: 'Bewaard ✓', share: 'Resultaat delen' },
};

// What to do next follows the thing that was checked, from the same kind the
// server recorded. A message read as a link told its reader «لا تفتح الرابط»
// about a text that had no link in it.
type Kind = 'url' | 'message' | 'wallet' | 'image' | 'phone';
const ACTIONS: Record<'url' | 'message', Record<string, Record<Tone, string[]>>> = {
  url: {
    ar: {
      dangerous: ['لا تفتح الرابط.', 'لا تُدخل معلوماتك.', 'لا ترسل مالًا.'],
      suspicious: ['لا تفتح الرابط قبل أن تتأكد.', 'تحقق من المرسل بطريقة أخرى.'],
      safe: ['لم نجد ما يدين هذا. ابقَ حذرًا: لا تعطِ معلومات ولا مالًا.'],
      unknown: ['لا نعرف هذا. تعامله كأنه مشبوه.'],
    },
    en: {
      dangerous: ['Do not open the link.', 'Do not enter your information.', 'Do not send money.'],
      suspicious: ['Do not open the link until you are sure.', 'Check the sender another way.'],
      safe: ['We found nothing against this. Stay careful: give no information and no money.'],
      unknown: ['We do not know this. Treat it as suspicious.'],
    },
    fr: {
      dangerous: ['N’ouvrez pas le lien.', 'Ne saisissez pas vos informations.', 'N’envoyez pas d’argent.'],
      suspicious: ['N’ouvrez pas le lien avant d’être sûr.', 'Vérifiez l’expéditeur autrement.'],
      safe: ['Nous n’avons rien trouvé contre ceci. Restez prudent : ni informations ni argent.'],
      unknown: ['Nous ne connaissons pas ceci. Traitez-le comme suspect.'],
    },
    es: {
      dangerous: ['No abras el enlace.', 'No introduzcas tus datos.', 'No envíes dinero.'],
      suspicious: ['No abras el enlace hasta estar seguro.', 'Comprueba al remitente por otra vía.'],
      safe: ['No encontramos nada en contra. Mantén la cautela: ni datos ni dinero.'],
      unknown: ['No conocemos esto. Trátalo como sospechoso.'],
    },
    de: {
      dangerous: ['Öffne den Link nicht.', 'Gib keine Daten ein.', 'Sende kein Geld.'],
      suspicious: ['Öffne den Link erst, wenn du sicher bist.', 'Prüfe den Absender auf einem anderen Weg.'],
      safe: ['Wir haben nichts dagegen gefunden. Bleib vorsichtig: keine Daten, kein Geld.'],
      unknown: ['Das kennen wir nicht. Behandle es als verdächtig.'],
    },
    nl: {
      dangerous: ['Open de link niet.', 'Vul je gegevens niet in.', 'Stuur geen geld.'],
      suspicious: ['Open de link pas als je zeker bent.', 'Controleer de afzender via een andere weg.'],
      safe: ['We vonden niets tegen dit. Blijf voorzichtig: geen gegevens, geen geld.'],
      unknown: ['Dit kennen we niet. Behandel het als verdacht.'],
    },
  },
  message: {
    ar: {
      dangerous: ['لا تُجب.', 'لا ترسل مالًا.', 'لا تشارك أي رمز.', 'امسح الرسالة.'],
      suspicious: ['لا تُجب قبل أن تتأكد.', 'تحقق من المرسل بطريقة أخرى.'],
      safe: ['لم نجد ما يدين هذه الرسالة. ابقَ حذرًا: لا تعطِ معلومات ولا مالًا.'],
      unknown: ['لا نعرف هذا المرسل. تعامل مع الرسالة كأنها مشبوهة.'],
    },
    en: {
      dangerous: ['Do not reply.', 'Do not send money.', 'Do not share any code.', 'Delete the message.'],
      suspicious: ['Do not reply until you are sure.', 'Check the sender another way.'],
      safe: ['We found nothing against this message. Stay careful: give no information and no money.'],
      unknown: ['We do not know this sender. Treat the message as suspicious.'],
    },
    fr: {
      dangerous: ['Ne répondez pas.', 'N’envoyez pas d’argent.', 'Ne partagez aucun code.', 'Supprimez le message.'],
      suspicious: ['Ne répondez pas avant d’être sûr.', 'Vérifiez l’expéditeur autrement.'],
      safe: ['Nous n’avons rien trouvé contre ce message. Restez prudent : ni informations ni argent.'],
      unknown: ['Nous ne connaissons pas cet expéditeur. Traitez le message comme suspect.'],
    },
    es: {
      dangerous: ['No respondas.', 'No envíes dinero.', 'No compartas ningún código.', 'Borra el mensaje.'],
      suspicious: ['No respondas hasta estar seguro.', 'Comprueba al remitente por otra vía.'],
      safe: ['No encontramos nada contra este mensaje. Mantén la cautela: ni datos ni dinero.'],
      unknown: ['No conocemos a este remitente. Trata el mensaje como sospechoso.'],
    },
    de: {
      dangerous: ['Antworte nicht.', 'Sende kein Geld.', 'Teile keinen Code.', 'Lösche die Nachricht.'],
      suspicious: ['Antworte erst, wenn du sicher bist.', 'Prüfe den Absender auf einem anderen Weg.'],
      safe: ['Wir haben nichts gegen diese Nachricht gefunden. Bleib vorsichtig: keine Daten, kein Geld.'],
      unknown: ['Dieser Absender ist uns unbekannt. Behandle die Nachricht als verdächtig.'],
    },
    nl: {
      dangerous: ['Antwoord niet.', 'Stuur geen geld.', 'Deel geen code.', 'Verwijder het bericht.'],
      suspicious: ['Antwoord pas als je zeker bent.', 'Controleer de afzender via een andere weg.'],
      safe: ['We vonden niets tegen dit bericht. Blijf voorzichtig: geen gegevens, geen geld.'],
      unknown: ['Deze afzender kennen we niet. Behandel het bericht als verdacht.'],
    },
  },
};

const LANG: Record<string, string> = {
  Arabic: 'ar', English: 'en', French: 'fr', Spanish: 'es', German: 'de', Dutch: 'nl',
};

export interface ResultScreenProps {
  language: string;
  /** What was checked, as the server recorded it: the next steps follow it. */
  kind?: Kind;
  /** The server's own next steps, as codes, so the words come from one table. */
  nextCodes?: ActionCode[] | null;
  tone: Tone | string | null;
  label: string;
  line?: string;
  /** Why the check has no verdict, when the server recorded a reason for it. */
  reasonLine?: string | null;
  headline?: string;
  reasons?: string[];
  notes?: string[];
  meta?: string[];
  preview?: string;
  /** A number an institution publishes for its customers, when the check found one. */
  official?: OfficialNumber | null;
  /** Steps that replace the verdict's default ones, when the card knows more. */
  steps?: string[] | null;
  onBack?: () => void;
  onAgain?: () => void;
  onShare?: () => void;
  saved?: boolean;
  canSave?: boolean;
  onToggleSaved?: () => void;
  /** The signals the engine fired, so the playbook and the outcome can be read. */
  signals?: Array<string | { code: string; severity?: string; params?: Record<string, string | number> }>;
  children?: ReactNode;
}

export function ResultScreen({
  language, kind = 'url', tone, label, line, reasonLine, headline, reasons = [], notes = [], meta = [], preview, official = null, steps: knownSteps = null, nextCodes = null,
  onBack, onAgain, onShare, saved = false, canSave = false, onToggleSaved, signals = [], children,
}: ResultScreenProps) {
  const t = WORD[LANG[language] ?? 'ar'];
  const skin = TONE[(tone as Tone) ?? 'unknown'] ?? TONE.unknown;
  const lang = LANG[language] ?? 'ar';
  const table = ACTIONS[kind === 'message' ? 'message' : 'url'];
  // The actions section carries things a person can do. The engine's notes are
  // what it could and could not check, which is a reason, not an instruction:
  // they are read with the reasons and never replace the steps.
  // The server sends the next steps as codes; this table is the only place the
  // words live, so the web and the app read the same sentence for the same code.
  // A code with no label shows as the code in brackets: a gap must look like a
  // gap, never like advice that silently disappeared.
  const labelFor = (code: ActionCode): string => nextLabels[language]?.[code] ?? nextLabels.English?.[code] ?? `[${code}]`;
  const steps = Array.isArray(knownSteps) && knownSteps.length > 0
    ? knownSteps
    : Array.isArray(nextCodes) && nextCodes.length > 0
      ? nextCodes.map(labelFor)
      : (table[lang] ?? table.en)[(tone as Tone) ?? 'unknown'] ?? [];
  const reasonsWithNotes = [...reasons, ...notes.filter((note) => note.trim().length > 0)];

  return (
    <div className="flex min-h-[70vh] w-full flex-col pb-8">
      {/* One card holds the whole verdict: the word, what it means, and the one
          sentence that says why. Everything under it is the proof, in the order
          a person reads it. */}
      <div
        style={{
          background: skin.soft,
          border: `1px solid ${skin.border}`,
          borderRadius: 'var(--r-card)',
          padding: 'var(--sp-4)',
        }}
      >
        <div className="flex items-start gap-3">
          <span
            className="sys-avatar shrink-0"
            style={{ background: skin.soft, border: `1px solid ${skin.border}`, color: skin.ink }}
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={skin.ink} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 3l7 3v6c0 4.2-2.9 7.6-7 9-4.1-1.4-7-4.8-7-9V6l7-3z" />
              {tone === 'dangerous' || tone === 'suspicious'
                ? <><path d="M12 8v4.6" /><circle cx="12" cy="16.2" r="0.9" fill={skin.ink} stroke="none" /></>
                : tone === 'safe'
                  ? <path d="M8.6 12.2l2.4 2.4 4.4-4.6" />
                  : <><path d="M12 8v4.6" /><circle cx="12" cy="16.2" r="0.9" fill={skin.ink} stroke="none" /></>}
            </svg>
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[24px] font-semibold leading-tight" style={{ color: skin.ink }}>{label}</p>
            {line ? <p className="mt-1 text-[13px] leading-[1.7]" style={{ color: 'var(--nb-muted)' }}>{line}</p> : null}
          </div>
        </div>

        {headline || reasonLine || preview ? (
          <div className="mt-4" style={{ borderTop: `1px solid ${skin.border}`, paddingTop: 'var(--sp-3)' }}>
            {headline ? <p className="text-[15px] leading-[1.8]" style={{ color: 'var(--nb-text)' }}>{headline}</p> : null}
            {reasonLine ? (
              <p className="text-[13.5px] leading-[1.8]" style={{ color: 'var(--nb-muted)' }}>{reasonLine}</p>
            ) : null}
            {preview ? (
              <p className="mt-2 text-[12.5px] leading-[1.6]" dir="ltr" style={{ color: 'var(--nb-faint)', wordBreak: 'normal', overflowWrap: 'normal' }}>
                {looksLikeAddress(preview) ? linkForDisplay(preview) : preview}
              </p>
            ) : null}
            {/* Whose number this is, before anything about reports: the registry
                answers "is this really my bank?" and no count can. */}
            <OfficialLine language={language} official={official} />
            {/* Two facts, two elements: a middle dot between a type word and a
                clock is a neutral character, and it lands on either side
                depending on the paragraph. */}
            {meta.length > 0 ? (
              <p className="mt-1.5 flex flex-wrap gap-2 text-[12px]" style={{ color: 'var(--nb-faint)' }}>
                {meta.filter(Boolean).map((item, index) => (
                  <span key={index}>{item}</span>
                ))}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* The section opens for a note as well as a reason: a measured fact that
          did not decide the verdict is still the thing the person came for, and
          a family the host belongs to is exactly that kind of fact. */}
      {reasonsWithNotes.length > 0 ? (
        <section className="mt-5">
          <h2 className="sys-section">{t.reasons}</h2>
          <div style={{ background: 'var(--nb-panel)', border: '1px solid var(--nb-border)', borderRadius: 'var(--r-card)', overflow: 'hidden' }}>
            {reasonsWithNotes.slice(0, 8).map((reason, index) => (
              <div
                key={index}
                className="sys-row"
                style={index > 0 ? { borderTop: '1px solid var(--nb-border)', alignItems: 'flex-start', paddingTop: 'var(--sp-3)', paddingBottom: 'var(--sp-3)' } : { alignItems: 'flex-start', paddingTop: 'var(--sp-3)', paddingBottom: 'var(--sp-3)' }}
              >
                <span className="sys-avatar" style={{ background: skin.soft, color: skin.ink, width: 36, height: 36 }}>
                  <Icon name="warning" size={18} />
                </span>
                <span className="sys-row-text">
                  <span className="text-[14px] leading-[1.75]" style={{ color: 'var(--nb-text)', display: 'block' }}>{reason}</span>
                </span>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {signals.length > 0 ? (
        <FourLayers language={language} verdict={String(tone ?? 'unknown')} signals={signals} />
      ) : null}

      {steps.length > 0 ? (
        <section className="mt-5">
          <h2 className="sys-section">{t.actions}</h2>
          <div style={{ background: skin.soft, border: `1px solid ${skin.border}`, borderRadius: 'var(--r-card)', padding: 'var(--sp-4)' }}>
            <ul className="space-y-2">
              {steps.slice(0, 5).map((note, index) => (
                <li key={index} className="flex items-start gap-2 text-[14px] leading-[1.75]" style={{ color: 'var(--nb-text)' }}>
                  <span aria-hidden className="mt-[8px] h-[5px] w-[5px] shrink-0 rounded-full" style={{ background: skin.ink }} />
                  <span>{note}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      {children ? <div className="mt-5">{children}</div> : null}

      <div className="mt-auto pt-6">
        {canSave && onToggleSaved ? (
          <button
            type="button"
            onClick={onToggleSaved}
            className="w-full text-[16px] font-semibold"
            style={{
              background: saved ? skin.soft : 'var(--nb-accent)',
              border: saved ? `1px solid ${skin.border}` : '1px solid transparent',
              color: saved ? skin.ink : '#062018',
              height: 54,
              borderRadius: 'var(--r-field)',
            }}
          >
            {saved ? t.saved : t.save}
          </button>
        ) : null}
        <button
          type="button"
          onClick={onAgain}
          className="mt-2.5 w-full text-[15px] font-medium"
          style={{ background: 'transparent', border: '1px solid var(--nb-border)', color: 'var(--nb-text)', height: 52, borderRadius: 'var(--r-field)' }}
        >
          {t.again}
        </button>
        {onShare ? (
          <button
            type="button"
            onClick={onShare}
            className="mt-2.5 w-full text-[13px] font-medium"
            style={{ background: 'transparent', border: '1px solid var(--nb-border)', color: 'var(--nb-text)', height: 44, borderRadius: 'var(--r-field)' }}
          >
            {t.share}
          </button>
        ) : null}
      </div>
    </div>
  );
}
