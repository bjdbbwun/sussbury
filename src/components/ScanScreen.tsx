// The check screen, in the dark design.
//
// One field, one button. Nothing else competes with the thing the person came to
// do: paste what worried them and find out. The two lines at the bottom are the
// promise the app can actually keep - what we compare against, and what we never
// ask for - and they are the reason the screen has no other decoration.
//
// Colours come from the design sheet and from nowhere else.

import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Loader2 } from 'lucide-react';
import { Icon } from './system/Icon';

const C = {
  bg: '#0E1211',
  surface: 'var(--surface)',
  line: 'var(--line)',
  ink: 'var(--ink)',
  ink2: 'var(--muted)',
  ink3: 'var(--faint)',
  green: 'var(--accent)',
  greenSoft: 'rgba(61,220,151,0.14)',
};

type Lang = 'ar' | 'en' | 'fr' | 'es' | 'de' | 'nl';

const COPY: Record<Lang, {
  title: string;
  lead: string;
  placeholder: string;
  cta: string;
  lock: string;
  foot1: string;
  foot2: string;
  modes: { link: string; message: string; image: string; phone: string };
  ph: { link: string; message: string; phone: string };
  shortcuts: string;
  pasteTitle: string;
  pasteSub: string;
  galleryTitle: string;
  gallerySub: string;
}> = {
  ar: {
    title: 'افحص قبل أن تثق',
    lead: 'الصق رابطًا أو رقم هاتف أو نص رسالة، وسنخبرك بما نعرفه عنه.',
    placeholder: 'الصق رابطًا أو رسالة، أو اكتب رقمًا…',
    cta: 'افحص الآن',
    lock: 'يُسجَّل الفحص في سجلك بنتيجته ووقته، ولا يُحفظ نص رسالتك.',
    foot1: 'نقارن ما تلصقه بقوائم نصب معروفة وأرقام رسمية معلنة، ونعرض ما نجده فقط.',
    foot2: 'لا نطلب كلمة المرور ولا رمز التحقق، أبدًا.',
    modes: { link: 'رابط', message: 'رسالة', image: 'صورة', phone: 'رقم' },
    ph: {
      link: 'الصق الرابط هنا…',
      message: 'الصق نص الرسالة هنا…',
      phone: 'اكتب رقم الهاتف هنا…',
    },
    shortcuts: 'اختصارات',
    pasteTitle: 'الصق من الحافظة',
    pasteSub: 'رابط أو رسالة أو رقم نسخته للتو',
    galleryTitle: 'صورة من المعرض',
    gallerySub: 'نقرأ النص من الصورة ونفحصه',
  },
  en: {
    title: 'Check before you trust',
    lead: 'Paste a link, a phone number or a message, and we will tell you what we know about it.',
    placeholder: 'Paste a link or a message, or type a number…',
    cta: 'Check now',
    lock: 'Each check is kept in your history with its result and time. The text of your message is not kept.',
    foot1: 'We compare what you paste against known scam lists and published official numbers, and show only what we find.',
    foot2: 'We never ask for a password or a verification code.',
    modes: { link: 'Link', message: 'Message', image: 'Picture', phone: 'Number' },
    ph: {
      link: 'Paste the link here…',
      message: 'Paste the message text here…',
      phone: 'Type the phone number here…',
    },
    shortcuts: 'Shortcuts',
    pasteTitle: 'Paste from clipboard',
    pasteSub: 'A link, a message or a number you just copied',
    galleryTitle: 'Picture from the gallery',
    gallerySub: 'We read the text in the picture and check it',
  },
  fr: {
    title: 'Vérifiez avant de faire confiance',
    lead: 'Collez un lien, un numéro ou un message, et nous vous dirons ce que nous en savons.',
    placeholder: 'Collez un lien ou un message, ou saisissez un numéro…',
    cta: 'Vérifier',
    lock: 'Chaque vérification reste dans votre historique avec son résultat et son heure. Le texte de votre message n’est pas conservé.',
    foot1: 'Nous comparons ce que vous collez aux listes d’arnaques connues et aux numéros officiels publiés, et nous n’affichons que ce que nous trouvons.',
    foot2: 'Nous ne demandons jamais de mot de passe ni de code de vérification.',
    modes: { link: 'Lien', message: 'Message', image: 'Image', phone: 'Numéro' },
    ph: {
      link: 'Collez le lien ici…',
      message: 'Collez le texte du message ici…',
      phone: 'Saisissez le numéro ici…',
    },
    shortcuts: 'Raccourcis',
    pasteTitle: 'Coller depuis le presse-papiers',
    pasteSub: 'Un lien, un message ou un numéro que vous venez de copier',
    galleryTitle: 'Image de la galerie',
    gallerySub: 'Nous lisons le texte de l’image et le vérifions',
  },
  es: {
    title: 'Comprueba antes de confiar',
    lead: 'Pega un enlace, un número de teléfono o un mensaje, y te diremos lo que sabemos de él.',
    placeholder: 'Pega un enlace o un mensaje, o escribe un número…',
    cta: 'Comprobar',
    lock: 'Cada verificación queda en tu historial con su resultado y su hora. El texto de tu mensaje no se guarda.',
    foot1: 'Comparamos lo que pegas con listas de estafas conocidas y números oficiales publicados, y mostramos solo lo que encontramos.',
    foot2: 'Nunca pedimos una contraseña ni un código de verificación.',
    modes: { link: 'Enlace', message: 'Mensaje', image: 'Imagen', phone: 'Número' },
    ph: {
      link: 'Pega el enlace aquí…',
      message: 'Pega el texto del mensaje aquí…',
      phone: 'Escribe el número aquí…',
    },
    shortcuts: 'Atajos',
    pasteTitle: 'Pegar del portapapeles',
    pasteSub: 'Un enlace, un mensaje o un número que acabas de copiar',
    galleryTitle: 'Imagen de la galería',
    gallerySub: 'Leemos el texto de la imagen y lo comprobamos',
  },
  de: {
    title: 'Prüfen, bevor du vertraust',
    lead: 'Füge einen Link, eine Telefonnummer oder eine Nachricht ein, und wir sagen dir, was wir darüber wissen.',
    placeholder: 'Link oder Nachricht einfügen oder eine Nummer eingeben…',
    cta: 'Jetzt prüfen',
    lock: 'Jede Prüfung bleibt mit Ergebnis und Uhrzeit im Verlauf. Der Text deiner Nachricht wird nicht gespeichert.',
    foot1: 'Wir vergleichen, was du einfügst, mit bekannten Betrugslisten und veröffentlichten offiziellen Nummern und zeigen nur, was wir finden.',
    foot2: 'Wir fragen niemals nach einem Passwort oder einem Bestätigungscode.',
    modes: { link: 'Link', message: 'Nachricht', image: 'Bild', phone: 'Nummer' },
    ph: {
      link: 'Link hier einfügen…',
      message: 'Nachrichtentext hier einfügen…',
      phone: 'Telefonnummer hier eingeben…',
    },
    shortcuts: 'Abkürzungen',
    pasteTitle: 'Aus der Zwischenablage einfügen',
    pasteSub: 'Ein Link, eine Nachricht oder eine Nummer, die du gerade kopiert hast',
    galleryTitle: 'Bild aus der Galerie',
    gallerySub: 'Wir lesen den Text im Bild und prüfen ihn',
  },
  nl: {
    title: 'Controleer voordat je vertrouwt',
    lead: 'Plak een link, een telefoonnummer of een bericht, en we vertellen je wat we erover weten.',
    placeholder: 'Plak een link of bericht, of typ een nummer…',
    cta: 'Nu controleren',
    lock: 'Elke controle blijft met uitslag en tijd in je geschiedenis. De tekst van je bericht wordt niet bewaard.',
    foot1: 'We vergelijken wat je plakt met bekende scam-lijsten en gepubliceerde officiële nummers, en tonen alleen wat we vinden.',
    foot2: 'We vragen nooit om een wachtwoord of een verificatiecode.',
    modes: { link: 'Link', message: 'Bericht', image: 'Afbeelding', phone: 'Nummer' },
    ph: {
      link: 'Plak de link hier…',
      message: 'Plak de berichttekst hier…',
      phone: 'Typ het telefoonnummer hier…',
    },
    shortcuts: 'Snelkoppelingen',
    pasteTitle: 'Plakken uit klembord',
    pasteSub: 'Een link, een bericht of een nummer dat je net hebt gekopieerd',
    galleryTitle: 'Afbeelding uit de galerij',
    gallerySub: 'We lezen de tekst in de afbeelding en controleren die',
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

type Mode = 'link' | 'message' | 'phone';

const MODE_ICON = { link: 'link', message: 'chat', image: 'image', phone: 'call' } as const;

export function ScanScreen({
  language, value, onValue, onSubmit, busy, error, onPaste, onPick,
}: ScanScreenProps) {
  const t = COPY[LANG[language] ?? 'ar'];
  // Which field the person is filling. It changes the hint and the keyboard,
  // nothing else: one check runs whichever of the four they pick.
  const [mode, setMode] = useState<Mode>('link');
  const fileRef = useRef<HTMLInputElement | null>(null);
  const fieldRef = useRef<HTMLTextAreaElement | null>(null);

  const chips: { id: 'link' | 'message' | 'image' | 'phone'; label: string }[] = [
    { id: 'link', label: t.modes.link },
    { id: 'message', label: t.modes.message },
    { id: 'image', label: t.modes.image },
    { id: 'phone', label: t.modes.phone },
  ];

  return (
    <div className="flex min-h-[70vh] w-full flex-col px-4 pt-1 pb-6">
      <form onSubmit={(event: FormEvent) => { event.preventDefault(); onSubmit(); }}>
        <div
          className="overflow-hidden"
          style={{ background: 'var(--nb-panel)', border: '1px solid var(--nb-border)', borderRadius: 'var(--r-card)' }}
        >
          <textarea
            ref={fieldRef}
            value={value}
            onChange={(event: ChangeEvent<HTMLTextAreaElement>) => onValue(event.target.value)}
            placeholder={t.ph[mode]}
            rows={4}
            dir="auto"
            inputMode={mode === 'phone' ? 'tel' : 'text'}
            className="w-full resize-none bg-transparent px-4 pt-4 text-[17px] leading-[1.75] outline-none placeholder:opacity-100"
            style={{ color: 'var(--nb-ink)', minHeight: 148, background: 'transparent' }}
          />
        </div>

        {/* The four types, in one row: the chip that is on is the field that is
            open. A picture opens the picker instead of a field, because there is
            nothing to type. */}
        <div className="mt-3 flex gap-2">
          {chips.map((chip) => {
            const on = chip.id !== 'image' && mode === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => {
                  if (chip.id === 'image') fileRef.current?.click();
                  else setMode(chip.id);
                }}
                className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 text-[13.5px] font-medium transition-colors"
                style={{
                  borderRadius: 'var(--r-chip)',
                  background: on ? 'var(--nb-accent-soft)' : 'var(--nb-panel)',
                  border: `1px solid ${on ? 'var(--nb-accent)' : 'var(--nb-border)'}`,
                  color: on ? 'var(--nb-accent)' : 'var(--nb-muted)',
                }}
              >
                {chip.id === 'phone' ? (
                  // A handset at 18px reads as a letter next to the word. A hash
                  // says "number" in every language and cannot be misread.
                  <span aria-hidden style={{ fontSize: 16, lineHeight: 1, fontWeight: 600 }}>#</span>
                ) : (
                  <Icon name={MODE_ICON[chip.id]} size={18} />
                )}
                {chip.label}
              </button>
            );
          })}
        </div>

        <button
          type="submit"
          onClick={(event) => {
            // An empty field is not a dead button: it takes the cursor to the
            // place the check needs before anything is sent.
            if (!value.trim()) {
              event.preventDefault();
              fieldRef.current?.focus();
            }
          }}
          disabled={busy}
          className="mt-4 flex w-full items-center justify-center gap-2 text-[16px] font-semibold disabled:opacity-50"
          style={{ background: 'var(--nb-accent)', color: '#062018', height: 54, borderRadius: 'var(--r-field)' }}
        >
          {busy ? (
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
          ) : null}
          {t.cta}
        </button>
      </form>

      {error ? (
        <p role="alert" className="mt-3 text-[13px] leading-relaxed" style={{ color: 'var(--danger-ink)' }}>{error}</p>
      ) : null}

      <p className="sys-section mt-6">{t.shortcuts}</p>
      <div style={{ background: 'var(--nb-panel)', border: '1px solid var(--nb-border)', borderRadius: 'var(--r-card)', overflow: 'hidden' }}>
        <button
          type="button"
          onClick={onPaste}
          disabled={!onPaste}
          className="sys-row w-full disabled:opacity-40"
          style={{ background: 'transparent' }}
        >
          <span className="sys-avatar" style={{ background: 'rgba(255,255,255,0.05)', color: 'var(--nb-muted)' }}>
            <Icon name="content_paste" size={22} />
          </span>
          <span className="sys-row-text">
            <span className="sys-row-title">{t.pasteTitle}</span>
            <span className="sys-row-sub">{t.pasteSub}</span>
          </span>
          <Icon name="chevron_left" size={20} style={{ color: 'var(--nb-faint)' }} />
        </button>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={!onPick}
          className="sys-row w-full disabled:opacity-40"
          style={{ background: 'transparent', borderTop: '1px solid var(--nb-border)' }}
        >
          <span className="sys-avatar" style={{ background: 'rgba(255,255,255,0.05)', color: 'var(--nb-muted)' }}>
            <Icon name="image" size={22} />
          </span>
          <span className="sys-row-text">
            <span className="sys-row-title">{t.galleryTitle}</span>
            <span className="sys-row-sub">{t.gallerySub}</span>
          </span>
          <Icon name="chevron_left" size={20} style={{ color: 'var(--nb-faint)' }} />
        </button>
      </div>

      <p className="mt-4 flex items-start justify-center gap-2 text-center text-[12px] leading-relaxed" style={{ color: 'var(--nb-faint)' }}>
        <Icon name="lock" size={15} style={{ marginTop: 1 }} />
        <span>{t.lock}</span>
      </p>

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onPick?.(file);
          event.target.value = '';
        }}
      />
    </div>
  );
}
