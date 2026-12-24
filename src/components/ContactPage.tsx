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

import { isRtl, type Language } from '../i18n';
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
