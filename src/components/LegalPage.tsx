// /terms and /privacy.
//
// Neither document is written yet, and a page that invents legal text is worse
// than a page that says so: it would look like something the person agreed to.
// So both routes open a real page that says, in their own language, that the
// document is being prepared, what the app collects today, and when the full
// text will appear. The routes are public: a person reads what they are asked
// to agree to before they have an account.

import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, FileText } from 'lucide-react';
import { LANGUAGES, isRtl, type Language } from '../i18n';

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
  const Back = rtl ? ArrowRight : ArrowLeft;
  const title = kind === 'terms' ? c.terms : c.privacy;
  const otherKind: Kind = kind === 'terms' ? 'privacy' : 'terms';

  return (
    <div
      dir={rtl ? 'rtl' : 'ltr'}
      className="min-h-[100dvh] w-full"
      style={{
        background:
          'radial-gradient(72% 44% at 50% -6%, rgba(126,196,255,0.14) 0%, rgba(126,196,255,0) 70%), linear-gradient(180deg, #070D18 0%, #0C1626 58%, #070D18 100%)',
        color: '#F8FAFC',
        fontFamily: "-apple-system, 'Segoe UI', 'Noto Sans Arabic', 'Noto Sans', system-ui, Roboto, Tahoma, sans-serif",
      }}
    >
      <div className="mx-auto w-full max-w-[720px] px-5 pb-10 pt-4">
        <header className="flex items-center justify-between gap-3">
          <Link to="/" className="inline-flex items-center gap-1.5 text-[12.5px]" style={{ color: '#8FA3B8' }}>
            <Back size={14} aria-hidden="true" />
            {c.back}
          </Link>
          <div className="flex items-center gap-2">
            <img src="/brand/v2/mark-light.png" alt="" className="h-6 w-auto select-none" />
            <span className="text-[14px] font-semibold">{language === 'Arabic' ? 'سوسبري' : 'Sussbury'}</span>
          </div>
        </header>

        <main
          className="mt-6 rounded-[24px] p-6"
          style={{
            background: 'linear-gradient(180deg, rgba(16,27,45,0.94) 0%, rgba(16,27,45,0.78) 100%)',
            border: '1px solid rgba(123,240,196,0.18)',
            boxShadow: '0 30px 70px -40px rgba(0,0,0,0.95), inset 0 1px 0 rgba(255,255,255,0.07)',
          }}
        >
          <span
            className="inline-flex h-11 w-11 items-center justify-center rounded-full"
            style={{ background: 'rgba(126,196,255,0.10)', border: '1px solid rgba(126,196,255,0.22)' }}
          >
            <FileText size={18} color="#7BF0C4" aria-hidden="true" />
          </span>
          <h1 className="mt-4 text-[22px] font-semibold" style={{ letterSpacing: 0 }}>
            {title}
          </h1>
          <p className="mt-1.5 text-[13px] font-medium" style={{ color: '#7BF0C4' }}>
            {c.pending}
          </p>
          <p className="mt-3 text-[13px] leading-relaxed" style={{ color: '#8FA3B8' }}>
            {c.body}
          </p>

          <div className="mt-5 flex flex-wrap gap-2">
            <Link
              to={otherKind === 'terms' ? '/terms' : '/privacy'}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px]"
              style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(123,240,196,0.18)', color: '#7BF0C4' }}
            >
              {otherKind === 'terms' ? c.terms : c.privacy}
            </Link>
            {/* Both documents point at the contact page; the pointer is here so a
                reader does not have to find it themselves. */}
            <Link
              to="/contact"
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px]"
              style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(123,240,196,0.18)', color: '#7BF0C4' }}
            >
              {c.contact}
            </Link>
          </div>
        </main>

        <div className="mt-5 flex flex-wrap justify-center gap-1.5">
          {LANGUAGES.map((entry) => (
            <button
              key={entry.id}
              type="button"
              onClick={() => onLanguage(entry.id)}
              className="rounded-full px-2.5 py-1 text-[11.5px]"
              style={{
                background: entry.id === language ? 'rgba(126,196,255,0.14)' : 'transparent',
                border: `1px solid ${entry.id === language ? 'rgba(126,196,255,0.4)' : 'transparent'}`,
                color: entry.id === language ? '#7BF0C4' : '#8FA3B8',
              }}
            >
              {entry.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
