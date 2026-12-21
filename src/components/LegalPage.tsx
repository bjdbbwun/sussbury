// /terms and /privacy.
//
// Neither document exists yet, and a page that invents legal text is worse than
// a page that says it has none: it would look like something the person agreed
// to. So both routes open a real page that says, in their own language, that
// the document is being written. The routes are public: a person reads what
// they are asked to agree to before they have an account.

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
}> = {
  Arabic: {
    terms: 'شروط الاستخدام',
    privacy: 'سياسة الخصوصية',
    pending: 'المستند قيد الإعداد',
    body: 'لم يُكتب هذا المستند بعد. لن ننشر نصاً مؤقتاً يشبه النص القانوني وهو ليس كذلك. إلى أن يُكتب، تقول هذه الصفحة الحقيقة: لا شيء هنا بعد.',
    back: 'العودة',
    other: 'المستند الآخر',
  },
  English: {
    terms: 'Terms of use',
    privacy: 'Privacy policy',
    pending: 'This document is being written',
    body: 'It does not exist yet. We will not publish placeholder text that looks legal and is not. Until it is written, this page says the true thing: there is nothing here yet.',
    back: 'Back',
    other: 'The other document',
  },
  French: {
    terms: 'Conditions d’utilisation',
    privacy: 'Politique de confidentialité',
    pending: 'Ce document est en préparation',
    body: 'Il n’existe pas encore. Nous ne publierons pas un texte provisoire qui ressemble à du droit sans en être. En attendant, cette page dit la vérité : il n’y a rien ici pour l’instant.',
    back: 'Retour',
    other: 'L’autre document',
  },
  German: {
    terms: 'Nutzungsbedingungen',
    privacy: 'Datenschutzerklärung',
    pending: 'Dieses Dokument wird geschrieben',
    body: 'Es gibt es noch nicht. Wir veröffentlichen keinen Platzhaltertext, der wie Recht aussieht und keines ist. Bis dahin sagt diese Seite die Wahrheit: hier ist noch nichts.',
    back: 'Zurück',
    other: 'Das andere Dokument',
  },
  Spanish: {
    terms: 'Términos de uso',
    privacy: 'Política de privacidad',
    pending: 'Este documento se está redactando',
    body: 'Todavía no existe. No publicaremos un texto provisional que parezca legal sin serlo. Mientras tanto, esta página dice la verdad: aquí no hay nada todavía.',
    back: 'Volver',
    other: 'El otro documento',
  },
  Dutch: {
    terms: 'Gebruiksvoorwaarden',
    privacy: 'Privacybeleid',
    pending: 'Dit document wordt geschreven',
    body: 'Het bestaat nog niet. We publiceren geen plaatsvervangende tekst die op recht lijkt maar het niet is. Tot die tijd zegt deze pagina de waarheid: hier staat nog niets.',
    back: 'Terug',
    other: 'Het andere document',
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
        fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, -apple-system, 'Segoe UI', 'Noto Sans Arabic', Tahoma, sans-serif",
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
            <span className="text-[14px] font-semibold">{language === 'Arabic' ? 'سسبري' : 'Sussbury'}</span>
          </div>
        </header>

        <main
          className="mt-6 rounded-[24px] p-6"
          style={{
            background: 'linear-gradient(180deg, rgba(16,27,45,0.94) 0%, rgba(16,27,45,0.78) 100%)',
            border: '1px solid rgba(126,196,255,0.18)',
            boxShadow: '0 30px 70px -40px rgba(0,0,0,0.95), inset 0 1px 0 rgba(255,255,255,0.07)',
          }}
        >
          <span
            className="inline-flex h-11 w-11 items-center justify-center rounded-full"
            style={{ background: 'rgba(126,196,255,0.10)', border: '1px solid rgba(126,196,255,0.22)' }}
          >
            <FileText size={18} color="#F2C96B" aria-hidden="true" />
          </span>
          <h1 className="mt-4 text-[22px] font-semibold" style={{ letterSpacing: 0 }}>
            {title}
          </h1>
          <p className="mt-1.5 text-[13px] font-medium" style={{ color: '#F2C96B' }}>
            {c.pending}
          </p>
          <p className="mt-3 text-[13px] leading-relaxed" style={{ color: '#8FA3B8' }}>
            {c.body}
          </p>

          <Link
            to={otherKind === 'terms' ? '/terms' : '/privacy'}
            className="mt-5 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px]"
            style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(126,196,255,0.18)', color: '#F2C96B' }}
          >
            {otherKind === 'terms' ? c.terms : c.privacy}
          </Link>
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
                color: entry.id === language ? '#F2C96B' : '#8FA3B8',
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
