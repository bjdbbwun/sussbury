// The result screen, in the dark design.
//
// One verdict, said once, in the colour it earned: the shield, the word, the
// sentence that explains it, then the reasons and what to do next. Nothing here
// claims more than the check found, and the wording of the verdict itself comes
// from the presentation layer - this file only places it.

import type { ReactNode } from 'react';

const C = {
  bg: '#0E1211',
  surface: '#202423',
  line: '#2B2E2D',
  ink: '#F2F5F3',
  ink2: '#AEB7B3',
  ink3: '#939C98',
  green: '#3DDC97',
  safe: '#4FDDA0',
  warn: '#F0B24A',
  danger: '#FF7A6B',
};

type Tone = 'safe' | 'suspicious' | 'dangerous' | 'unknown';

const TONE: Record<Tone, { ink: string; soft: string; border: string }> = {
  safe: { ink: C.safe, soft: 'rgba(79,221,160,0.10)', border: 'rgba(79,221,160,0.28)' },
  suspicious: { ink: C.warn, soft: 'rgba(240,178,74,0.10)', border: 'rgba(240,178,74,0.28)' },
  dangerous: { ink: C.danger, soft: 'rgba(255,122,107,0.10)', border: 'rgba(255,122,107,0.28)' },
  unknown: { ink: C.ink2, soft: 'rgba(174,183,179,0.08)', border: 'rgba(174,183,179,0.24)' },
};

const WORD: Record<string, { title: string; reasons: string; actions: string; again: string; save: string; saved: string }> = {
  ar: { title: 'نتيجة الفحص', reasons: 'الأسباب الرئيسية', actions: 'ماذا تفعل الآن', again: 'فحص آخر', save: 'حفظ النتيجة', saved: 'محفوظة ✓' },
  en: { title: 'Check result', reasons: 'Main reasons', actions: 'What to do now', again: 'Check something else', save: 'Save result', saved: 'Saved ✓' },
  fr: { title: 'Résultat', reasons: 'Raisons principales', actions: 'Que faire maintenant', again: 'Vérifier autre chose', save: 'Enregistrer', saved: 'Enregistré ✓' },
  es: { title: 'Resultado', reasons: 'Motivos principales', actions: 'Qué hacer ahora', again: 'Comprobar otra cosa', save: 'Guardar resultado', saved: 'Guardado ✓' },
  de: { title: 'Ergebnis', reasons: 'Hauptgründe', actions: 'Was jetzt zu tun ist', again: 'Etwas anderes prüfen', save: 'Ergebnis speichern', saved: 'Gespeichert ✓' },
  nl: { title: 'Resultaat', reasons: 'Belangrijkste redenen', actions: 'Wat nu te doen', again: 'Iets anders controleren', save: 'Resultaat bewaren', saved: 'Bewaard ✓' },
};

// What to do next follows the thing that was checked, from the same kind the
// server recorded. A message read as a link told its reader «لا تفتح الرابط»
// about a text that had no link in it.
type Kind = 'url' | 'message' | 'wallet' | 'image';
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
  onBack?: () => void;
  onAgain?: () => void;
  onShare?: () => void;
  saved?: boolean;
  canSave?: boolean;
  onToggleSaved?: () => void;
  children?: ReactNode;
}

export function ResultScreen({
  language, kind = 'url', tone, label, line, reasonLine, headline, reasons = [], notes = [], meta = [], preview,
  onBack, onAgain, onShare, saved = false, canSave = false, onToggleSaved,
}: ResultScreenProps) {
  const t = WORD[LANG[language] ?? 'ar'];
  const skin = TONE[(tone as Tone) ?? 'unknown'] ?? TONE.unknown;
  const lang = LANG[language] ?? 'ar';
  const table = ACTIONS[kind === 'message' ? 'message' : 'url'];
  const steps = notes.length > 0 ? notes : (table[lang] ?? table.en)[(tone as Tone) ?? 'unknown'] ?? [];

  return (
    <div className="flex min-h-[70vh] w-full flex-col px-5 pb-8 pt-2" style={{ background: C.bg, color: C.ink }}>
      <div className="mb-2 flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          aria-label={t.title}
          className="grid h-10 w-10 place-items-center rounded-full"
          style={{ background: C.surface, border: `1px solid ${C.line}`, color: C.ink2 }}
        >
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 6l6 6-6 6" /></svg>
        </button>
        <span className="text-[17px] font-semibold">{t.title}</span>
        {onShare ? (
          <button
            type="button"
            onClick={onShare}
            aria-label={t.title}
            className="grid h-10 w-10 place-items-center rounded-full"
            style={{ background: C.surface, border: `1px solid ${C.line}`, color: C.ink2 }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M12 16V4" /><path d="M8 8l4-4 4 4" /><path d="M5 14v5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-5" /></svg>
          </button>
        ) : <span className="h-10 w-10" />}
      </div>

      <div className="mt-2 flex flex-col items-center">
        <div
          className="grid h-[132px] w-[132px] place-items-center rounded-full"
          style={{ background: skin.soft, border: `1.5px solid ${skin.border}` }}
        >
          <svg width="60" height="60" viewBox="0 0 24 24" fill="none" stroke={skin.ink} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 3l7 3v6c0 4.2-2.9 7.6-7 9-4.1-1.4-7-4.8-7-9V6l7-3z" />
            {tone === 'dangerous'
              ? <><path d="M12 8v5" /><circle cx="12" cy="16.4" r="0.9" fill={skin.ink} stroke="none" /></>
              : tone === 'suspicious'
                ? <><path d="M12 8v4.6" /><circle cx="12" cy="16.2" r="0.9" fill={skin.ink} stroke="none" /></>
                : <path d="M8.6 12.2l2.4 2.4 4.4-4.6" />}
          </svg>
        </div>

        <p className="mt-4 text-center text-[32px] font-semibold leading-[1.3]" style={{ color: skin.ink }}>{label}</p>
        {line ? <p className="mt-2 text-center text-[16px] leading-[1.75]" style={{ color: C.ink2 }}>{line}</p> : null}
        {reasonLine ? (
          <p
            className="mt-3 max-w-full rounded-[14px] px-3.5 py-2.5 text-center text-[13px] leading-[1.75]"
            style={{ background: C.surface, border: `1px solid ${C.line}`, color: C.ink2 }}
          >
            {reasonLine}
          </p>
        ) : null}
        {preview ? (
          <p className="mt-3 max-w-full text-center text-[13px] leading-[1.6]" style={{ color: C.ink3, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }} dir="ltr">{preview}</p>
        ) : null}
      </div>

      {reasons.length > 0 ? (
        <section className="mt-6 rounded-[20px] p-4" style={{ background: C.surface, border: `1px solid ${C.line}` }}>
          <h2 className="mb-3 text-[15px] font-semibold" style={{ color: C.ink }}>{t.reasons}</h2>
          <ul className="space-y-2">
            {reasons.slice(0, 5).map((reason, index) => (
              <li key={index} className="flex items-start gap-2 text-[14px] leading-[1.7]" style={{ color: C.ink2 }}>
                <span aria-hidden className="mt-[7px] h-[5px] w-[5px] shrink-0 rounded-full" style={{ background: skin.ink }} />
                <span>{reason}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {steps.length > 0 ? (
        <section className="mt-3 rounded-[20px] p-4" style={{ background: skin.soft, border: `1px solid ${skin.border}` }}>
          <h2 className="mb-2 text-[15px] font-semibold" style={{ color: skin.ink }}>{t.actions}</h2>
          <ul className="space-y-2">
            {steps.slice(0, 5).map((note, index) => (
              <li key={index} className="text-[14px] leading-[1.7]" style={{ color: C.ink2 }}>{note}</li>
            ))}
          </ul>
        </section>
      ) : null}

      {headline ? (
        <p className="mt-4 text-[13px] leading-[1.7]" style={{ color: C.ink3 }}>{headline}</p>
      ) : null}

      {meta.length > 0 ? (
        <p className="mt-2 text-[12px]" style={{ color: C.ink3 }}>{meta.filter(Boolean).join(' · ')}</p>
      ) : null}

      {canSave && onToggleSaved ? (
        <button
          type="button"
          onClick={onToggleSaved}
          className="mt-6 w-full rounded-[20px] py-3.5 text-[17px] font-semibold"
          style={{ background: saved ? skin.soft : C.green, border: saved ? `1px solid ${skin.border}` : 'none', color: saved ? skin.ink : C.bg }}
        >
          {saved ? t.saved : t.save}
        </button>
      ) : null}

      <button
        type="button"
        onClick={onAgain}
        className="mt-3 w-full rounded-[20px] py-3.5 text-[16px] font-semibold"
        style={{ background: 'transparent', border: `1px solid ${C.line}`, color: C.ink }}
      >
        {t.again}
      </button>
    </div>
  );
}
