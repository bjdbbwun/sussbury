// The words the two explanation layers use, in one table.
//
// These sentences belong to the product, not to one component: the web card and
// the Android app show the same playbook, the same consequence and the same next
// step, so they read from the same place. The web renders them exactly as it did
// when they lived inside FourLayers.tsx; this is a move, not a rewrite.

import type { ConsequenceCode, PlaybookStage } from '../lib/explain/layers';

export interface LayerCopy {
  playbook: string;
  stageLabel: string;
  stages: Record<PlaybookStage, string>;
  consequence: string;
  outcomes: Record<ConsequenceCode, string>;
  noEvidence: string;
}

export const layerCopy: Record<string, LayerCopy> = {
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
