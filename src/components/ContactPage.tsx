// /contact: the page the terms, the privacy policy and the app's own menu point
// at.
//
// It is public on purpose. A person reads the documents before making an
// account, and the same person has to be able to write to the operator from
// there - to ask a question, to say a verdict was wrong, or to ask for their
// data. So the page renders with no session at all, and the form asks a
// signed-out sender for an address to reply to because there is no account to
// take one from.
//
// Nothing here is legal copy: the documents say what the operator promises, and
// they stay «قيد الإعداد» until Yassin writes them. This page only gives the
// address those documents point at.

import { useEffect, useState } from 'react';
import { isRtl, type Language } from '../i18n';
import { CONTACT_EMAIL } from '../lib/operator';
import { ContactForm } from './ContactForm';
import { Icon } from './system/Icon';
import { CARD, LanguageRow, PublicShell } from './login-v3/page';
import { GOLD_LIGHT, INK, MUTED } from './login-v3/tokens';

const COPY: Record<Language, {
  title: string;
  lead: string;
  asks: string;
  access: string;
  correct: string;
  remove: string;
  signedIn: string;
  signedOut: string;
  back: string;
  direct: string;
  copy: string;
  copied: string;
}> = {
  Arabic: {
    title: 'تواصل معنا',
    lead: 'هذه هي الصفحة التي تحيل إليها الشروط وسياسة الخصوصية، ومنها تكتب إلينا مباشرة.',
    asks: 'ويمكنك من هذه الصفحة أن تطلب:',
    access: 'نسخة من البيانات المرتبطة بحسابك',
    correct: 'تصحيح بيانات في حسابك',
    remove: 'حذف حسابك وبياناته',
    signedIn: 'حذف الحساب متاح أيضًا من الإعدادات، في قسم الحساب.',
    signedOut: 'إن لم تكن مسجّل الدخول، فاكتب من البريد المسجّل في الحساب حتى يُطابَق الطلب معه.',
    direct: 'أو اكتب مباشرة إلى هذا العنوان:',
    copy: 'نسخ',
    copied: 'تم النسخ',
    back: 'العودة',
  },
  English: {
    title: 'Contact us',
    lead: 'This is the page the terms and the privacy policy point at, and it is where you write to us directly.',
    asks: 'From this page you can also ask for:',
    access: 'a copy of the data held about your account',
    correct: 'a correction to something in your account',
    remove: 'your account and its data to be deleted',
    signedIn: 'Deleting your account is also a button in Settings, under Account.',
    signedOut: 'If you are not signed in, write from the address on the account so the request can be matched to it.',
    direct: 'Or write directly to this address:',
    copy: 'Copy',
    copied: 'Copied',
    back: 'Back',
  },
  French: {
    title: 'Contactez-nous',
    lead: 'C’est la page vers laquelle renvoient les conditions et la politique de confidentialité, et c’est ici que vous nous écrivez directement.',
    asks: 'Depuis cette page, vous pouvez aussi demander :',
    access: 'une copie des données liées à votre compte',
    correct: 'la correction d’une information de votre compte',
    remove: 'la suppression de votre compte et de ses données',
    signedIn: 'La suppression du compte se fait aussi depuis les réglages, à la rubrique Compte.',
    signedOut: 'Si vous n’êtes pas connecté, écrivez depuis l’adresse du compte pour que la demande puisse y être rattachée.',
    direct: 'Ou écrivez directement à cette adresse :',
    copy: 'Copier',
    copied: 'Copié',
    back: 'Retour',
  },
  Spanish: {
    title: 'Escríbenos',
    lead: 'Esta es la página a la que remiten los términos y la política de privacidad, y desde aquí nos escribes directamente.',
    asks: 'Desde esta página también puedes pedir:',
    access: 'una copia de los datos de tu cuenta',
    correct: 'la corrección de un dato de tu cuenta',
    remove: 'la eliminación de tu cuenta y de sus datos',
    signedIn: 'También puedes eliminar la cuenta desde los ajustes, en la sección Cuenta.',
    signedOut: 'Si no has iniciado sesión, escribe desde la dirección de la cuenta para que la solicitud se pueda vincular.',
    direct: 'O escribe directamente a esta dirección:',
    copy: 'Copiar',
    copied: 'Copiado',
    back: 'Volver',
  },
  German: {
    title: 'Schreib uns',
    lead: 'Auf diese Seite verweisen die Nutzungsbedingungen und die Datenschutzerklärung, und hier schreibst du uns direkt.',
    asks: 'Über diese Seite kannst du auch anfragen:',
    access: 'eine Kopie der Daten zu deinem Konto',
    correct: 'die Korrektur einer Angabe in deinem Konto',
    remove: 'die Löschung deines Kontos und seiner Daten',
    signedIn: 'Das Konto lässt sich auch in den Einstellungen unter Konto löschen.',
    signedOut: 'Wenn du nicht angemeldet bist, schreib von der Adresse des Kontos, damit die Anfrage zugeordnet werden kann.',
    direct: 'Oder schreib direkt an diese Adresse:',
    copy: 'Kopieren',
    copied: 'Kopiert',
    back: 'Zurück',
  },
  Dutch: {
    title: 'Schrijf ons',
    lead: 'Deze pagina is waar de voorwaarden en het privacybeleid naar verwijzen, en hier schrijf je ons rechtstreeks.',
    asks: 'Via deze pagina kun je ook vragen om:',
    access: 'een kopie van de gegevens van je account',
    correct: 'correctie van een gegeven in je account',
    remove: 'verwijdering van je account en de gegevens ervan',
    signedIn: 'Je account verwijderen kan ook in de instellingen, onder Account.',
    signedOut: 'Ben je niet aangemeld, schrijf dan vanaf het adres van het account, zodat het verzoek eraan gekoppeld kan worden.',
    direct: 'Of schrijf rechtstreeks naar dit adres:',
    copy: 'Kopiëren',
    copied: 'Gekopieerd',
    back: 'Terug',
  },
};

export function ContactPage({
  language,
  onLanguage,
  signedIn = false,
}: {
  language: Language;
  onLanguage: (language: Language) => void;
  signedIn?: boolean;
  dark?: boolean;
}) {
  const c = COPY[language] ?? COPY.English;
  const rtl = isRtl(language);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  // Two ways to copy, because the first one needs a secure page and the page a
  // person lands on is not always one. If both fail the address is still on
  // screen and selectable, so nothing is lost.
  const copyAddress = async () => {
    try {
      await navigator.clipboard.writeText(CONTACT_EMAIL);
      setCopied(true);
      return;
    } catch {
      /* fall through to the older route */
    }
    try {
      const field = document.createElement('textarea');
      field.value = CONTACT_EMAIL;
      field.setAttribute('readonly', '');
      field.style.position = 'fixed';
      field.style.opacity = '0';
      document.body.appendChild(field);
      field.select();
      const done = document.execCommand('copy');
      document.body.removeChild(field);
      if (done) {
        setCopied(true);
        return;
      }
    } catch {
      /* fall through to selecting the address */
    }
    const shown = document.querySelector('[data-contact-address]');
    if (shown) {
      const range = document.createRange();
      range.selectNodeContents(shown);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
    }
    setCopied(false);
  };

  return (
    <PublicShell
      language={language}
      onLanguageChange={onLanguage}
      back="/"
      backLabel={c.back}
      footer={<LanguageRow language={language} onLanguage={onLanguage} />}
    >
      <section className="rounded-[18px] p-5" style={CARD}>
        <span
          className="flex h-11 w-11 items-center justify-center rounded-full"
          style={{ background: 'rgba(61,220,151,0.10)', border: '1px solid rgba(61,220,151,0.24)' }}
        >
          <Icon name="chat" size={20} color={GOLD_LIGHT} />
        </span>
        <h1 className="mt-3.5 text-[21px] font-semibold" style={{ letterSpacing: 0, color: INK }}>
          {c.title}
        </h1>
        <p className="mt-1.5 text-[13px] leading-relaxed" style={{ color: MUTED }}>
          {c.lead}
        </p>

        <div className="mt-4">
          <ContactForm language={language} signedIn={signedIn} tone="page" />
        </div>

        {/* A second way in. Some people would rather write from their own
            mailbox than fill a form, and the documents name this address, so it
            is printed here beside the form instead of behind it. Latin in an
            Arabic sentence, so it is isolated: the sentence keeps its own
            direction and the address keeps its own. */}
        <div className="mt-4 pt-3.5" style={{ borderTop: '1px solid rgba(255,255,255,0.07)' }}>
          <p className="flex items-center gap-1.5 text-[12px]" style={{ color: MUTED }}>
            <Icon name="mail" size={14} color={MUTED} />
            {c.direct}
          </p>
          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
            {/* The address is the link. On a phone this opens the mailbox the
                person already has, which is the direct route they asked for;
                the copy button beside it is the second way, and if the browser
                refuses the clipboard the text is still selectable. */}
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              data-contact-address
              dir="ltr"
              className="select-all text-[13px] font-medium underline decoration-dotted underline-offset-4"
              style={{ color: INK, unicodeBidi: 'isolate', textDecorationColor: 'rgba(61,220,151,0.55)' }}
            >
              {CONTACT_EMAIL}
            </a>
            <button
              type="button"
              onClick={copyAddress}
              aria-live="polite"
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-[12px]"
              style={{ background: 'rgba(61,220,151,0.10)', border: '1px solid rgba(61,220,151,0.26)', color: GOLD_LIGHT }}
            >
              <Icon name={copied ? 'check_circle' : 'content_copy'} size={14} color={GOLD_LIGHT} />
              {copied ? c.copied : c.copy}
            </button>
          </div>
        </div>
      </section>

      <section className="mt-3 rounded-[18px] p-5" style={CARD}>
        <h2 className="text-[13px] font-medium" style={{ color: INK }}>{c.asks}</h2>
        <ul className="mt-2.5 space-y-2">
          {[c.access, c.correct, c.remove].map((line) => (
            <li key={line} className="flex items-start gap-2 text-[13px] leading-relaxed" style={{ color: MUTED }}>
              <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: GOLD_LIGHT }} aria-hidden="true" />
              {line}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[12px] leading-relaxed" style={{ color: MUTED }}>{signedIn ? c.signedIn : c.signedOut}</p>
      </section>
    </PublicShell>
  );
}
