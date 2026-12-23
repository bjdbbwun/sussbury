// The check screen, in the dark design.
//
// One field, one button. Nothing else competes with the thing the person came to
// do: paste what worried them and find out. The two lines at the bottom are the
// promise the app can actually keep - what we compare against, and what we never
// ask for - and they are the reason the screen has no other decoration.
//
// Colours come from the design sheet and from nowhere else.

import type { ChangeEvent, FormEvent } from 'react';

const C = {
  bg: '#0E1211',
  surface: '#202423',
  line: '#2B2E2D',
  ink: '#F2F5F3',
  ink2: '#AEB7B3',
  ink3: '#939C98',
  green: '#3DDC97',
  greenSoft: 'rgba(61,220,151,0.14)',
};

type Lang = 'ar' | 'en' | 'fr' | 'es' | 'de' | 'nl';

const COPY: Record<Lang, {
  title: string;
  lead: string;
  placeholder: string;
  paste: string;
  hint: string;
  cta: string;
  lock: string;
  foot1: string;
  foot2: string;
}> = {
  ar: {
    title: 'افحص قبل أن تثق',
    lead: 'الصق رابطًا أو رقم هاتف أو نص رسالة، وسنخبرك بما نعرفه عنه.',
    placeholder: 'الصق هنا...',
    paste: 'لصق',
    hint: 'رابط أو رقم أو رسالة',
    cta: 'افحص الآن',
    lock: 'يُسجَّل الفحص في سجلك بنتيجته ووقته، ولا يُحفظ نص رسالتك.',
    foot1: 'نقارن ما تلصقه بقوائم نصب معروفة وأرقام رسمية معلنة، ونعرض ما نجده فقط.',
    foot2: 'لا نطلب كلمة المرور ولا رمز التحقق، أبدًا.',
  },
  en: {
    title: 'Check before you trust',
    lead: 'Paste a link, a phone number or a message, and we will tell you what we know about it.',
    placeholder: 'Paste here…',
    paste: 'Paste',
    hint: 'A link, a number or a message',
    cta: 'Check now',
    lock: 'Each check is kept in your history with its result and time. The text of your message is not kept.',
    foot1: 'We compare what you paste against known scam lists and published official numbers, and show only what we find.',
    foot2: 'We never ask for a password or a verification code.',
  },
  fr: {
    title: 'Vérifiez avant de faire confiance',
    lead: 'Collez un lien, un numéro ou un message, et nous vous dirons ce que nous en savons.',
    placeholder: 'Collez ici…',
    paste: 'Coller',
    hint: 'Un lien, un numéro ou un message',
    cta: 'Vérifier',
    lock: 'Chaque vérification reste dans votre historique avec son résultat et son heure. Le texte de votre message n’est pas conservé.',
    foot1: 'Nous comparons ce que vous collez aux listes d’arnaques connues et aux numéros officiels publiés, et nous n’affichons que ce que nous trouvons.',
    foot2: 'Nous ne demandons jamais de mot de passe ni de code de vérification.',
  },
  es: {
    title: 'Comprueba antes de confiar',
    lead: 'Pega un enlace, un número de teléfono o un mensaje, y te diremos lo que sabemos de él.',
    placeholder: 'Pega aquí…',
    paste: 'Pegar',
    hint: 'Un enlace, un número o un mensaje',
    cta: 'Comprobar',
    lock: 'Cada verificación queda en tu historial con su resultado y su hora. El texto de tu mensaje no se guarda.',
    foot1: 'Comparamos lo que pegas con listas de estafas conocidas y números oficiales publicados, y mostramos solo lo que encontramos.',
    foot2: 'Nunca pedimos una contraseña ni un código de verificación.',
  },
  de: {
    title: 'Prüfen, bevor du vertraust',
    lead: 'Füge einen Link, eine Telefonnummer oder eine Nachricht ein, und wir sagen dir, was wir darüber wissen.',
    placeholder: 'Hier einfügen…',
    paste: 'Einfügen',
    hint: 'Ein Link, eine Nummer oder eine Nachricht',
    cta: 'Jetzt prüfen',
    lock: 'Jede Prüfung bleibt mit Ergebnis und Uhrzeit im Verlauf. Der Text deiner Nachricht wird nicht gespeichert.',
    foot1: 'Wir vergleichen, was du einfügst, mit bekannten Betrugslisten und veröffentlichten offiziellen Nummern und zeigen nur, was wir finden.',
    foot2: 'Wir fragen niemals nach einem Passwort oder einem Bestätigungscode.',
  },
  nl: {
    title: 'Controleer voordat je vertrouwt',
    lead: 'Plak een link, een telefoonnummer of een bericht, en we vertellen je wat we erover weten.',
    placeholder: 'Plak hier…',
    paste: 'Plakken',
    hint: 'Een link, een nummer of een bericht',
    cta: 'Nu controleren',
    lock: 'Elke controle blijft met uitslag en tijd in je geschiedenis. De tekst van je bericht wordt niet bewaard.',
    foot1: 'We vergelijken wat je plakt met bekende scam-lijsten en gepubliceerde officiële nummers, en tonen alleen wat we vinden.',
    foot2: 'We vragen nooit om een wachtwoord of een verificatiecode.',
  },
};

const LANG: Record<string, Lang> = {
  Arabic: 'ar', English: 'en', French: 'fr', Spanish: 'es', German: 'de', Dutch: 'nl',
};

export interface ScanScreenProps {
  language: string;
  value: string;
  onValue: (next: string) => void;
  onSubmit: () => void;
  busy: boolean;
  error?: string | null;
  onPaste?: () => void;
  onPick?: (file: File) => void;
}

export function ScanScreen({
  language, value, onValue, onSubmit, busy, error, onPaste, onPick,
}: ScanScreenProps) {
  const t = COPY[LANG[language] ?? 'ar'];

  return (
    <div className="flex min-h-[70vh] w-full flex-col px-5 pt-4" style={{ background: C.bg, color: C.ink }}>
      <h1 className="text-[30px] font-extrabold leading-[1.42]">{t.title}</h1>
      <p className="mt-2 text-[17px] leading-[1.85]" style={{ color: C.ink2 }}>{t.lead}</p>

      <form
        className="mt-6"
        onSubmit={(event: FormEvent) => { event.preventDefault(); onSubmit(); }}
      >
        <div
          className="overflow-hidden rounded-[22px]"
          style={{ background: C.surface, border: `1px solid ${C.line}` }}
        >
          <textarea
            value={value}
            onChange={(event: ChangeEvent<HTMLTextAreaElement>) => onValue(event.target.value)}
            placeholder={t.placeholder}
            rows={5}
            dir="auto"
            className="w-full resize-none bg-transparent px-4 pt-4 text-[17px] leading-[1.75] outline-none placeholder:opacity-100"
            style={{ color: C.ink, minHeight: 132 }}
          />
          <div className="flex items-center justify-between gap-3 px-3 pb-3 pt-1">
            <span className="text-[13px]" style={{ color: C.ink3 }}>{t.hint}</span>
            <div className="flex items-center gap-2">
              {onPaste ? (
                <button
                  type="button"
                  onClick={onPaste}
                  className="rounded-full px-4 py-2 text-[15px] font-semibold"
                  style={{ background: C.greenSoft, color: C.green }}
                >
                  {t.paste}
                </button>
              ) : null}
              {onPick ? (
                <label
                  className="cursor-pointer rounded-full px-3 py-2 text-[13px]"
                  style={{ border: `1px solid ${C.line}`, color: C.ink2 }}
                >
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (file) onPick(file);
                      event.target.value = '';
                    }}
                  />
                  <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8.5" cy="9" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>
                </label>
              ) : null}
            </div>
          </div>
        </div>

        {error ? (
          <p role="alert" className="mt-3 text-[13px]" style={{ color: '#FF7A6B' }}>{error}</p>
        ) : null}

        <button
          type="submit"
          disabled={busy}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-[22px] py-4 text-[19px] font-extrabold disabled:opacity-70"
          style={{ background: C.green, color: C.bg }}
        >
          <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 6l-6 6 6 6"/></svg>
          {t.cta}
        </button>
      </form>

      <p className="mt-4 flex items-center justify-center gap-2 text-[13px]" style={{ color: C.ink3 }}>
        <svg aria-hidden width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="10" width="16" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>
        {t.lock}
      </p>

      <div className="mt-auto space-y-3 pb-6 pt-10 text-center text-[13px] leading-[1.7]" style={{ color: C.ink3 }}>
        <p>{t.foot1}</p>
        <p>{t.foot2}</p>
      </div>
    </div>
  );
}
