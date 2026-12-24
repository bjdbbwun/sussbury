// /terms and /privacy.
//
// Neither document is written yet, and a page that invents legal text is worse
// than a page that says so: it would look like something the person agreed to.
// So both routes open a real page that says, in their own language, that the
// document is being prepared, what the app collects today, and when the full
// text will appear. The routes are public: a person reads what they are asked
// to agree to before they have an account.
//
// Drawn with the sign-in screen's parts, so the pages a person reads on the way
// to an account do not look like a different product.

import { Link } from 'react-router-dom';
import { isRtl, type Language } from '../i18n';
import { Icon } from './system/Icon';
import { CARD, LanguageRow, PublicShell } from './login-v3/page';
import { PRIVACY_AR, TERMS_AR } from '../i18n/legal-docs';
import { GOLD_LIGHT, INK, MUTED } from './login-v3/tokens';

type Kind = 'terms' | 'privacy';

const COPY: Record<Language, {
  terms: string;
  privacy: string;
  pending: string;
  body: string;
  back: string;
  other: string;
  contact: string;
  /** Shown on the privacy page only: the facts that hold today, while the full
      text is being written. Not a promise about the finished document. */
  dataNote: string;
}> = {
  Arabic: {
    terms: 'شروط الاستخدام',
    privacy: 'سياسة الخصوصية',
    pending: 'المستند قيد الإعداد',
    body: 'هذا المستند قيد الإعداد ولم يُنشر بعد. التطبيق اليوم يجمع الحد الأدنى اللازم لتشغيل الحساب والفحص. وسيُنشر النص الكامل قبل أن تُفتح الخدمة للعموم.',
    back: 'العودة',
    other: 'المستند الآخر',
    contact: 'تواصل معنا',
    dataNote: 'وما دام النص الكامل قيد الإعداد، فهذا ما نفعله اليوم: يُسجَّل الفحص في سجلك بنتيجته ووقته، ولا نحفظ نص رسالتك. وقد يُرسَل نصُّ الرسالة أو نصٌّ مقروءٌ من صورة إلى خدمة تحليل خارجية (Cloudflare) لقراءته آليًا عندما لا تكفي القواعد، ولا نخزّنه عندنا.',
  },
  English: {
    terms: 'Terms of use',
    privacy: 'Privacy policy',
    pending: 'This document is being prepared',
    body: 'This document is being prepared and has not been published yet. The app currently collects only the minimum needed to run the account and the check. The full text will be published before the service opens to the public.',
    back: 'Back',
    other: 'The other document',
    contact: 'Contact us',
    dataNote: 'While the full text is being prepared, this is what happens today: each check is kept in your history with its result and time, and the text of your message is not kept. That text, or text read from a picture, may be sent to an outside analysis service (Cloudflare) to be read automatically when the rules are not enough, and we do not store it.',
  },
  French: {
    terms: 'Conditions d’utilisation',
    privacy: 'Politique de confidentialité',
    pending: 'Ce document est en préparation',
    body: 'Ce document est en préparation et n’a pas encore été publié. L’application ne collecte aujourd’hui que le minimum nécessaire au fonctionnement du compte et du contrôle. Le texte complet sera publié avant l’ouverture du service au public.',
    back: 'Retour',
    other: 'L’autre document',
    contact: 'Nous écrire',
    dataNote: 'Tant que le texte complet est en préparation, voici ce qui se passe aujourd’hui : chaque vérification reste dans votre historique avec son résultat et son heure, et le texte de votre message n’est pas conservé. Ce texte, ou un texte lu dans une image, peut être envoyé à un service d’analyse externe (Cloudflare) pour être lu automatiquement lorsque les règles ne suffisent pas, et nous ne le stockons pas.',
  },
  German: {
    terms: 'Nutzungsbedingungen',
    privacy: 'Datenschutzerklärung',
    pending: 'Dieses Dokument wird vorbereitet',
    body: 'Dieses Dokument wird vorbereitet und ist noch nicht veröffentlicht. Die App erhebt derzeit nur das Minimum, das für den Betrieb des Kontos und der Prüfung nötig ist. Der vollständige Text wird veröffentlicht, bevor der Dienst für die Öffentlichkeit öffnet.',
    back: 'Zurück',
    other: 'Das andere Dokument',
    contact: 'Schreib uns',
    dataNote: 'Solange der vollständige Text vorbereitet wird, geschieht heute Folgendes: Jede Prüfung bleibt mit Ergebnis und Uhrzeit im Verlauf, und der Text Ihrer Nachricht wird nicht gespeichert. Dieser Text oder ein aus einem Bild gelesener Text kann zur automatischen Prüfung an einen externen Analysedienst (Cloudflare) gesendet werden, wenn die Regeln nicht ausreichen; wir speichern ihn nicht.',
  },
  Spanish: {
    terms: 'Términos de uso',
    privacy: 'Política de privacidad',
    pending: 'Este documento está en preparación',
    body: 'Este documento está en preparación y todavía no se ha publicado. La aplicación recoge por ahora solo lo mínimo necesario para el funcionamiento de la cuenta y de la comprobación. El texto completo se publicará antes de que el servicio se abra al público.',
    back: 'Volver',
    other: 'El otro documento',
    contact: 'Escríbenos',
    dataNote: 'Mientras se prepara el texto completo, esto es lo que ocurre hoy: cada verificación queda en tu historial con su resultado y su hora, y el texto de tu mensaje no se guarda. Ese texto, o un texto leído de una imagen, puede enviarse a un servicio de análisis externo (Cloudflare) para leerlo automáticamente cuando las reglas no bastan, y no lo guardamos.',
  },
  Dutch: {
    terms: 'Gebruiksvoorwaarden',
    privacy: 'Privacybeleid',
    pending: 'Dit document wordt voorbereid',
    body: 'Dit document wordt nog opgesteld en is niet gepubliceerd. De app verzamelt op dit moment alleen het minimum dat nodig is om het account en de controle te laten werken. De volledige tekst wordt gepubliceerd voordat de dienst voor het publiek opengaat.',
    back: 'Terug',
    other: 'Het andere document',
    contact: 'Schrijf ons',
    dataNote: 'Zolang de volledige tekst wordt opgesteld, gebeurt dit vandaag: elke controle blijft met uitslag en tijd in je geschiedenis, en de tekst van je bericht wordt niet bewaard. Die tekst, of tekst die uit een afbeelding is gelezen, kan naar een externe analysedienst (Cloudflare) worden gestuurd om automatisch te worden gelezen wanneer de regels niet genoeg zijn, en wij bewaren die niet.',
  },
};

export function LegalPage({ kind, language, onLanguage }: { kind: Kind; language: Language; onLanguage: (language: Language) => void }) {
  const c = COPY[language] ?? COPY.English;
  const rtl = isRtl(language);
  const title = kind === 'terms' ? c.terms : c.privacy;
  const otherKind: Kind = kind === 'terms' ? 'privacy' : 'terms';
  const otherTitle = otherKind === 'terms' ? c.terms : c.privacy;

  const pill = (to: string, label: string) => (
    <Link
      key={to}
      to={to}
      className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[12px]"
      style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(61,220,151,0.20)', color: GOLD_LIGHT }}
    >
      {label}
    </Link>
  );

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
          <Icon name="description" size={20} color={GOLD_LIGHT} />
        </span>
        <h1 className="mt-3.5 text-[21px] font-semibold" style={{ letterSpacing: 0, color: INK }}>
          {title}
        </h1>
        <span
          className="mt-2 inline-flex h-6 items-center rounded-full px-2.5 text-[11px] font-medium"
          style={{ background: 'rgba(61,220,151,0.12)', border: '1px solid rgba(61,220,151,0.30)', color: GOLD_LIGHT }}
        >
          {c.pending}
        </span>
        {language === 'Arabic' ? (
          <div className="mt-3 space-y-3.5">
            {(kind === 'terms' ? TERMS_AR : PRIVACY_AR).map((section) => (
              <section key={section.heading}>
                <h2 className="text-[13.5px] font-semibold" style={{ color: INK }}>{section.heading}</h2>
                {section.body.map((paragraph) => (
                  <p key={paragraph} className="mt-1 text-[13px] leading-relaxed" style={{ color: MUTED }}>
                    {paragraph}
                  </p>
                ))}
              </section>
            ))}
          </div>
        ) : (
          <>
            <p className="mt-3 text-[13px] leading-relaxed" style={{ color: MUTED }}>
              {c.body}
            </p>
            {kind === 'privacy' ? (
              <p className="mt-2.5 text-[13px] leading-relaxed" style={{ color: MUTED }}>
                {c.dataNote}
              </p>
            ) : null}
          </>
        )}
        {/* Both documents point at the contact page; the pointer is here so a
            reader does not have to find it themselves. */}
        <div className="mt-4 flex flex-wrap gap-2">
          {pill(otherKind === 'terms' ? '/terms' : '/privacy', otherTitle)}
          <Link
            to="/contact"
            className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[12px]"
            style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(61,220,151,0.20)', color: GOLD_LIGHT }}
          >
            {c.contact}
          </Link>
        </div>
      </section>
    </PublicShell>
  );
}
