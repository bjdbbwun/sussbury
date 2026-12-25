// The two layers of the explanation that a verdict card does not carry.
//
// The card already says what fired (the reasons) and what to do (the steps).
// What it never said is where the message sits in the scammer's own script and
// what happens if the reader follows it. Both come from `explain()`, which reads
// the signals that fired; nothing here is written per message, so the screen
// cannot claim a playbook the engine did not recognise.
//
// The category sentence is the product's existing taxonomy line, seeded from the
// IC3 report and already translated six ways, so the words a person reads about
// the scam are the same words the rest of the app uses.

import type { MessageReport, MessageSignalCode } from '../lib/message-check';
import { explain, type ConsequenceCode, type PlaybookStage } from '../lib/explain/layers';
import { matchScam, scamLine } from '../lib/scam-taxonomy';

const C = {
  ink: 'var(--ink)',
  ink2: 'var(--muted)',
  ink3: 'var(--faint)',
  line: 'var(--line)',
};

interface LayerCopy {
  playbook: string;
  stageLabel: string;
  stages: Record<PlaybookStage, string>;
  consequence: string;
  outcomes: Record<ConsequenceCode, string>;
  noEvidence: string;
}

const COPY: Record<string, LayerCopy> = {
  Arabic: {
    playbook: 'كيف يعمل هذا النصاب',
    stageLabel: 'المرحلة التي وصلت إليها الرسالة',
    stages: {
      hook: 'الانتحال، إذ يدّعي أنه جهة تعرفها',
      fear: 'التهديد، إذ يخيفك بخسارة أو بمهلة',
      ask: 'الطلب، إذ يطلب خطوة واحدة بسيطة',
      take: 'الأخذ، إذ يأخذ المال أو الحساب',
    },
    consequence: 'ما سيحدث إن فعلت ما تطلبه',
    outcomes: {
      money_taken: 'سيأخذ المال، ولن يعود.',
      account_taken: 'سيدخل إلى حسابك، وقد يغيّر كلمة السر.',
      link_harvest: 'ستصل إلى صفحة تسرق ما تكتبه فيها.',
      nothing_found: 'لم نجد ما يهددك في هذه الرسالة.',
    },
    noEvidence: 'لم نجد دليلًا على نصب في هذه الرسالة.',
  },
  English: {
    playbook: 'How this scam runs',
    stageLabel: 'Where this message sits',
    stages: {
      hook: 'The claim, saying it is someone you know',
      fear: 'The threat, through a loss or a deadline',
      ask: 'The ask, one simple step',
      take: 'The take, the money or the account',
    },
    consequence: 'What happens if you do what it asks',
    outcomes: {
      money_taken: 'The money goes, and it does not come back.',
      account_taken: 'They get into your account and may change the password.',
      link_harvest: 'You land on a page that takes what you type into it.',
      nothing_found: 'We found nothing in this message that threatens you.',
    },
    noEvidence: 'We found no sign of a scam in this message.',
  },
  French: {
    playbook: 'Comment fonctionne cette arnaque',
    stageLabel: 'Où en est ce message',
    stages: {
      hook: 'L’usurpation, en se faisant passer pour quelqu’un que vous connaissez',
      fear: 'La menace, par une perte ou une échéance',
      ask: 'La demande, une seule étape simple',
      take: 'La prise, l’argent ou le compte',
    },
    consequence: 'Ce qui arrive si vous faites ce qu’il demande',
    outcomes: {
      money_taken: 'L’argent part, et il ne revient pas.',
      account_taken: 'Ils entrent dans votre compte et peuvent changer le mot de passe.',
      link_harvest: 'Vous arrivez sur une page qui prend ce que vous y écrivez.',
      nothing_found: 'Nous n’avons rien trouvé de menaçant dans ce message.',
    },
    noEvidence: 'Nous n’avons trouvé aucun signe d’arnaque dans ce message.',
  },
  Spanish: {
    playbook: 'Cómo funciona esta estafa',
    stageLabel: 'En qué punto está este mensaje',
    stages: {
      hook: 'La suplantación, diciendo ser alguien que conoces',
      fear: 'La amenaza, con una pérdida o un plazo',
      ask: 'La petición, un solo paso sencillo',
      take: 'El cobro, el dinero o la cuenta',
    },
    consequence: 'Qué pasa si haces lo que pide',
    outcomes: {
      money_taken: 'El dinero se va y no vuelve.',
      account_taken: 'Entran en tu cuenta y pueden cambiar la contraseña.',
      link_harvest: 'Llegas a una página que se queda con lo que escribes.',
      nothing_found: 'No encontramos nada amenazante en este mensaje.',
    },
    noEvidence: 'No encontramos ninguna señal de estafa en este mensaje.',
  },
  German: {
    playbook: 'So läuft dieser Betrug',
    stageLabel: 'Wo diese Nachricht steht',
    stages: {
      hook: 'Die Behauptung, es gebe sich als jemand aus, den du kennst',
      fear: 'Die Drohung, durch einen Verlust oder eine Frist',
      ask: 'Die Forderung, ein einziger einfacher Schritt',
      take: 'Die Beute, das Geld oder das Konto',
    },
    consequence: 'Was passiert, wenn du tust, was verlangt wird',
    outcomes: {
      money_taken: 'Das Geld ist weg und kommt nicht zurück.',
      account_taken: 'Sie kommen in dein Konto und können das Passwort ändern.',
      link_harvest: 'Du landest auf einer Seite, die nimmt, was du eingibst.',
      nothing_found: 'Wir haben nichts Bedrohliches in dieser Nachricht gefunden.',
    },
    noEvidence: 'Wir haben kein Anzeichen für Betrug in dieser Nachricht gefunden.',
  },
  Dutch: {
    playbook: 'Zo werkt deze oplichting',
    stageLabel: 'Waar dit bericht staat',
    stages: {
      hook: 'De claim, dat het iemand is die je kent',
      fear: 'De dreiging, met verlies of een termijn',
      ask: 'De vraag, één eenvoudige stap',
      take: 'De buit, het geld of het account',
    },
    consequence: 'Wat er gebeurt als je doet wat er gevraagd wordt',
    outcomes: {
      money_taken: 'Het geld is weg en komt niet terug.',
      account_taken: 'Ze komen in je account en kunnen het wachtwoord wijzigen.',
      link_harvest: 'Je komt op een pagina die neemt wat je daar typt.',
      nothing_found: 'We vonden niets bedreigends in dit bericht.',
    },
    noEvidence: 'We vonden geen teken van oplichting in dit bericht.',
  },
};

export interface FourLayersProps {
  language: string;
  verdict: string;
  /** Either the codes alone, or the signals with their severity and params. */
  signals: Array<string | { code: string; severity?: string; params?: Record<string, string | number> }>;
}

export function FourLayers({ language, verdict, signals }: FourLayersProps) {
  const copy = COPY[language] ?? COPY.English;
  // The card passes the codes it was given; a caller that has the whole signal
  // passes the whole signal. Both are read the same way, so a code can never be
  // silently dropped as `undefined` and leave the layers empty.
  const rows = signals.map((signal) =>
    typeof signal === 'string'
      ? { code: signal, severity: 'medium' as const, params: undefined }
      : { code: signal.code, severity: (signal.severity as MessageReport['signals'][number]['severity']) ?? 'medium', params: signal.params },
  ).filter((row) => Boolean(row.code));

  const report: MessageReport = {
    verdict: verdict === 'suspicious' ? 'suspicious' : verdict === 'dangerous' ? 'dangerous' : 'clean',
    riskScore: null,
    signals: rows.map((row) => ({
      code: row.code as MessageSignalCode,
      severity: row.severity,
      params: row.params,
    })),
    link: null,
    language: 'en',
    phone: null,
  };

  const explained = explain({ report });
  const category = matchScam(rows.map((row) => ({ code: row.code, severity: row.severity, params: row.params })));

  const playbookKnown = Boolean(category) || Boolean(explained.playbook.stage);
  // The outcome is only stated when a signal named one. A dangerous link whose
  // codes are about a domain says nothing about the money, and silence is
  // better than a sentence the engine did not support.
  const outcomeKnown = explained.consequence !== 'nothing_found';

  // A clean message, or one where nothing fired, gets one honest line and no
  // invented playbook: there is no script to describe if no script was found.
  if (explained.noEvidence || explained.logic.length === 0) {
    return (
      <section className="mt-5">
        <p className="text-[13px] leading-[1.75]" style={{ color: C.ink2 }}>{copy.noEvidence}</p>
      </section>
    );
  }

  return (
    <>
      {playbookKnown ? (
      <section className="mt-5">
        <h2 className="sys-section">{copy.playbook}</h2>
        <div style={{ border: `1px solid ${C.line}`, borderRadius: 'var(--r-card)', padding: 'var(--sp-4)' }}>
          {category ? (
            <p className="text-[13.5px] leading-[1.75]" style={{ color: C.ink }}>{scamLine(category, language)}</p>
          ) : null}
          {explained.playbook.stage ? (
            <p className="mt-1 text-[13px] leading-[1.75]" style={{ color: C.ink2 }}>
              {copy.stageLabel}: {copy.stages[explained.playbook.stage]}
            </p>
          ) : null}
        </div>
      </section>
      ) : null}

      {outcomeKnown ? (
        <section className="mt-5">
          <h2 className="sys-section">{copy.consequence}</h2>
          <p className="text-[13.5px] leading-[1.75]" style={{ color: C.ink }}>
            {copy.outcomes[explained.consequence]}
          </p>
        </section>
      ) : null}
    </>
  );
}
