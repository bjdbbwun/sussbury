// A lab, not a screen: it renders the verdict stage in one state at a time so a
// screenshot can be taken of it. Nothing here ships to the app.
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../index.css';
import { VerdictStage, type StageVerdict } from '../components/VerdictStage';
import { renderReasons } from '../lib/reasons';
import type { Language } from '../i18n';

const params = new URLSearchParams(window.location.search);
const state = (params.get('state') || 'dangerous') as 'dangerous' | 'suspicious' | 'safe' | 'noKnownSign' | 'unsure';
const language = (params.get('lang') || 'Arabic') as Language;
const theme = params.get('theme') === 'dark' ? 'dark' : 'light';

document.documentElement.classList.toggle('dark', theme === 'dark');
document.documentElement.lang = language === 'Arabic' ? 'ar' : language.slice(0, 2).toLowerCase();
document.documentElement.dir = language === 'Arabic' ? 'rtl' : 'ltr';

const codes = {
  dangerous: ['MSG_OTP_ASK', 'MSG_CREDENTIAL_ASK', 'MSG_ACCOUNT_THREAT', 'MSG_URGENCY', 'MSG_SHORTENER', 'NO_HTTPS'],
  suspicious: ['MSG_PARCEL_NOTICE', 'MSG_URGENCY', 'MSG_SHORTENER'],
  safe: [],
  noKnownSign: [],
  unsure: [],
};

const words: Record<string, Record<string, { headline: string; reason: string; nothing?: string; meta: string[]; marks?: string }>> = {
  dangerous: {
    Arabic: {
      headline: 'خطر مرتفع',
      reason: 'الرسالة تطلب رمز التحقق الذي وصلك برسالة نصية. لا بنك ولا شركة يطلب رمزاً وصل هكذا.',
      meta: ['رسالة', '21:36'],
    },
    French: {
      headline: 'Risque élevé',
      reason: 'Le message demande le code reçu par SMS. Aucune banque ni entreprise ne demande un tel code.',
      meta: ['Message', '21:36'],
    },
    English: {
      headline: 'High risk',
      reason: 'The message asks for the code that was texted to you. No bank and no company asks for one.',
      meta: ['Message', '21:36'],
    },
  },
  suspicious: {
    Arabic: {
      headline: 'مشبوه',
      reason: 'فيها رابط مختصر وطلب عاجل، ولم نجد فيها طلب رمز ولا طلب مال.',
      meta: ['رسالة', '20:04'],
    },
    French: {
      headline: 'Suspect',
      reason: 'Il contient un lien raccourci et une demande urgente, sans demande de code ni d’argent.',
      meta: ['Message', '20:04'],
    },
    English: {
      headline: 'Suspicious',
      reason: 'It carries a shortened link and an urgent demand, with no request for a code or for money.',
      meta: ['Message', '20:04'],
    },
  },
  safe: {
    Arabic: {
      headline: 'سالم',
      reason: 'لم يجد أي فحص مشكلة.',
      nothing: 'لم يجد أي فحص مشكلة.',
      meta: ['رابط', '19:12'],
    },
    French: {
      headline: 'Sain',
      reason: 'Aucune des vérifications n’a trouvé de problème.',
      nothing: 'Aucune des vérifications n’a trouvé de problème.',
      meta: ['Lien', '19:12'],
    },
    English: {
      headline: 'Safe',
      reason: 'None of the checks found a problem.',
      nothing: 'None of the checks found a problem.',
      meta: ['Link', '19:12'],
    },
  },
  noKnownSign: {
    Arabic: {
      headline: 'لا علامات خطر',
      reason: 'قرأنا الرسالة ولم نجد أي علامة خطر معروفة. هذا ليس ضماناً: ابق حذراً من أي طلب مفاجئ.',
      nothing: 'لم نجد أي علامة خطر معروفة.',
      meta: ['رسالة', '18:47'],
    },
    French: {
      headline: 'Aucun signe de danger connu',
      reason: 'Nous avons lu le message sans trouver de signe de danger connu. Ce n’est pas une garantie.',
      nothing: 'Aucun signe de danger connu n’a été trouvé.',
      meta: ['Message', '18:47'],
    },
    English: {
      headline: 'No known sign of danger',
      reason: 'We read the message and found no known sign of danger. That is not a guarantee: stay careful with any sudden request.',
      nothing: 'No known sign of danger was found.',
      meta: ['Message', '18:47'],
    },
  },
  unsure: {
    Arabic: {
      headline: 'لم نتمكن من التأكد',
      reason: 'لم نتمكن من التأكد من هذه الرسالة. كن حذراً قبل أن تردّ، أو تفتح رابطاً، أو ترسل مالاً، وتحقّق بنفسك من الشخص أو الشركة.',
      nothing: 'لم نستطع إتمام الفحص.',
      meta: ['رسالة', '17:20'],
    },
    French: {
      headline: 'Nous n’avons pas pu confirmer',
      reason: 'Nous n’avons pas pu confirmer ce message. Soyez prudent avant de répondre, d’ouvrir un lien ou d’envoyer de l’argent.',
      nothing: 'La vérification n’a pas pu aboutir.',
      meta: ['Message', '17:20'],
    },
    English: {
      headline: 'We could not confirm',
      reason: 'We could not confirm this message. Be careful before replying, opening a link or sending money, and check the person or the company yourself.',
      nothing: 'The check could not be completed.',
      meta: ['Message', '17:20'],
    },
  },
};

const stageVerdict: Record<string, StageVerdict> = {
  dangerous: 'dangerous',
  suspicious: 'suspicious',
  safe: 'safe',
  noKnownSign: 'safe',
  unsure: 'unknown',
};

const copy = words[state][language];
const findings = renderReasons(
  (codes[state as keyof typeof codes] || []).map((code) => ({ code, severity: 'medium' as const })),
  language,
  12,
);

const marks =
  findings.length === 1
    ? language === 'Arabic'
      ? 'إشارة واحدة'
      : language === 'French'
        ? '1 constat'
        : '1 finding'
    : language === 'Arabic'
      ? `${findings.length} إشارات`
      : language === 'French'
        ? `${findings.length} constats`
        : `${findings.length} findings`;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <div className="flex min-h-[100dvh] flex-col bg-bg sm:p-8" style={{ minHeight: '100dvh' }}>
      <div className="mx-auto flex w-full flex-1 flex-col sm:max-w-[680px]">
        <VerdictStage
          verdict={stageVerdict[state]}
          language={language}
          headline={copy.headline}
          reason={copy.reason}
          findings={findings}
          findingsLabel={marks}
          meta={copy.meta}
          className="flex-1 rounded-none border-0 sm:rounded-[var(--r-xl)] sm:border"
          actions={
            <>
              <button
                type="button"
                className="inline-flex min-h-[48px] items-center justify-center rounded-[var(--r-md)] bg-ink px-5 text-[15px] font-medium text-bg"
              >
                {language === 'Arabic' ? 'افحص رسالة أخرى' : language === 'French' ? 'Vérifier un autre message' : 'Check another message'}
              </button>
              <button
                type="button"
                className="inline-flex min-h-[48px] items-center justify-center rounded-[var(--r-md)] border border-line-strong px-5 text-[15px] font-medium text-ink"
              >
                {language === 'Arabic' ? 'ما العمل الآن' : language === 'French' ? 'Que faire maintenant' : 'What to do now'}
              </button>
            </>
          }
        />
      </div>
    </div>
  </StrictMode>,
);
