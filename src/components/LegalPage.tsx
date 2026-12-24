// /terms and /privacy.
//
// Both documents are written, in all six languages, from the same sections:
// what the service is, what it collects, what it does not, how long it keeps
// it, and who to write to. The «قيد الإعداد» line stays above the text until
// the operator confirms publication; that is the operator's call, not the
// page's. The routes are public: a person reads what they are asked to agree to
// before they have an account.
//
// Drawn with the sign-in screen's parts, so the pages a person reads on the way
// to an account do not look like a different product.

import { Link } from 'react-router-dom';
import { isRtl, type Language } from '../i18n';
import { Icon } from './system/Icon';
import { CARD, LanguageRow, PublicShell } from './login-v3/page';
import { PRIVACY_AR, TERMS_AR, type LegalSection } from '../i18n/legal-docs';
import {
  PRIVACY_DE, PRIVACY_EN, PRIVACY_ES, PRIVACY_FR, PRIVACY_NL,
  TERMS_DE, TERMS_EN, TERMS_ES, TERMS_FR, TERMS_NL,
} from '../i18n/legal-docs-i18n';
import { GOLD_LIGHT, INK, MUTED } from './login-v3/tokens';

type Kind = 'terms' | 'privacy';

// One document per language, section for section. The Arabic is the original;
// the other five are written from it and carry the same claims, so a reader in
// any of the six languages reads the same document.
const DOCS: Record<Language, { terms: LegalSection[]; privacy: LegalSection[] }> = {
  Arabic: { terms: TERMS_AR, privacy: PRIVACY_AR },
  English: { terms: TERMS_EN, privacy: PRIVACY_EN },
  French: { terms: TERMS_FR, privacy: PRIVACY_FR },
  Spanish: { terms: TERMS_ES, privacy: PRIVACY_ES },
  German: { terms: TERMS_DE, privacy: PRIVACY_DE },
  Dutch: { terms: TERMS_NL, privacy: PRIVACY_NL },
};

const COPY: Record<Language, {
  terms: string;
  privacy: string;
  pending: string;
  back: string;
  other: string;
  contact: string;
}> = {
  Arabic: {
    terms: 'شروط الاستخدام',
    privacy: 'سياسة الخصوصية',
    pending: 'المستند قيد الإعداد',
    back: 'العودة',
    other: 'المستند الآخر',
    contact: 'تواصل معنا',
  },
  English: {
    terms: 'Terms of use',
    privacy: 'Privacy policy',
    pending: 'This document is being prepared',
    back: 'Back',
    other: 'The other document',
    contact: 'Contact us',
  },
  French: {
    terms: 'Conditions d’utilisation',
    privacy: 'Politique de confidentialité',
    pending: 'Ce document est en préparation',
    back: 'Retour',
    other: 'L’autre document',
    contact: 'Nous écrire',
  },
  German: {
    terms: 'Nutzungsbedingungen',
    privacy: 'Datenschutzerklärung',
    pending: 'Dieses Dokument wird vorbereitet',
    back: 'Zurück',
    other: 'Das andere Dokument',
    contact: 'Schreib uns',
  },
  Spanish: {
    terms: 'Términos de uso',
    privacy: 'Política de privacidad',
    pending: 'Este documento está en preparación',
    back: 'Volver',
    other: 'El otro documento',
    contact: 'Escríbenos',
  },
  Dutch: {
    terms: 'Gebruiksvoorwaarden',
    privacy: 'Privacybeleid',
    pending: 'Dit document wordt voorbereid',
    back: 'Terug',
    other: 'Het andere document',
    contact: 'Schrijf ons',
  },
};

export function LegalPage({ kind, language, onLanguage }: { kind: Kind; language: Language; onLanguage: (language: Language) => void }) {
  const c = COPY[language] ?? COPY.English;
  const docs = DOCS[language] ?? DOCS.English;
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
        <div className="mt-3 space-y-3.5">
          {(kind === 'terms' ? docs.terms : docs.privacy).map((section) => (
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
