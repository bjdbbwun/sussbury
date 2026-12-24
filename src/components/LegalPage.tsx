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
}> = {
  Arabic: {
    terms: 'شروط الاستخدام',
    privacy: 'سياسة الخصوصية',
    pending: 'المستند قيد الإعداد',
    body: 'هذا المستند قيد الإعداد ولم يُنشر بعد. التطبيق اليوم يجمع الحد الأدنى اللازم لتشغيل الحساب والفحص. وسيُنشر النص الكامل قبل أن تُفتح الخدمة للعموم.',
    back: 'العودة',
    other: 'المستند الآخر',
    contact: 'تواصل معنا',
  },
  English: {
    terms: 'Terms of use',
    privacy: 'Privacy policy',
    pending: 'This document is being prepared',
    body: 'This document is being prepared and has not been published yet. The app currently collects only the minimum needed to run the account and the check. The full text will be published before the service opens to the public.',
    back: 'Back',
    other: 'The other document',
    contact: 'Contact us',
  },
  French: {
    terms: 'Conditions d’utilisation',
    privacy: 'Politique de confidentialité',
    pending: 'Ce document est en préparation',
    body: 'Ce document est en préparation et n’a pas encore été publié. L’application ne collecte aujourd’hui que le minimum nécessaire au fonctionnement du compte et du contrôle. Le texte complet sera publié avant l’ouverture du service au public.',
    back: 'Retour',
    other: 'L’autre document',
    contact: 'Nous écrire',
  },
  German: {
    terms: 'Nutzungsbedingungen',
    privacy: 'Datenschutzerklärung',
    pending: 'Dieses Dokument wird vorbereitet',
    body: 'Dieses Dokument wird vorbereitet und ist noch nicht veröffentlicht. Die App erhebt derzeit nur das Minimum, das für den Betrieb des Kontos und der Prüfung nötig ist. Der vollständige Text wird veröffentlicht, bevor der Dienst für die Öffentlichkeit öffnet.',
    back: 'Zurück',
    other: 'Das andere Dokument',
    contact: 'Schreib uns',
  },
  Spanish: {
    terms: 'Términos de uso',
    privacy: 'Política de privacidad',
    pending: 'Este documento está en preparación',
    body: 'Este documento está en preparación y todavía no se ha publicado. La aplicación recoge por ahora solo lo mínimo necesario para el funcionamiento de la cuenta y de la comprobación. El texto completo se publicará antes de que el servicio se abra al público.',
    back: 'Volver',
    other: 'El otro documento',
    contact: 'Escríbenos',
  },
  Dutch: {
    terms: 'Gebruiksvoorwaarden',
    privacy: 'Privacybeleid',
    pending: 'Dit document wordt voorbereid',
    body: 'Dit document wordt nog opgesteld en is niet gepubliceerd. De app verzamelt op dit moment alleen het minimum dat nodig is om het account en de controle te laten werken. De volledige tekst wordt gepubliceerd voordat de dienst voor het publiek opengaat.',
    back: 'Terug',
    other: 'Het andere document',
    contact: 'Schrijf ons',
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
        <p className="mt-3 text-[13px] leading-relaxed" style={{ color: MUTED }}>
          {c.body}
        </p>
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
