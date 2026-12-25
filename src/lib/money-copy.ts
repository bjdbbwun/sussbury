// ---------------------------------------------------------------------------
// The words for a money check, in the six languages the app speaks.
//
// They are kept apart from the app's main copy because the rule they carry is
// stricter than the rest: nothing here may call a person a scammer. The screen
// counts reports and gives their dates, and says plainly that no reports is not
// the same as safe.
// ---------------------------------------------------------------------------

export type MoneyLang = 'en' | 'ar' | 'fr' | 'es' | 'de' | 'nl';

export interface MoneyCopy {
  tab: string;
  phoneLabel: string;
  accountLabel: string;
  checkPhone: string;
  checkAccount: string;
  checkNeutral: string;
  placeholder: string;
  check: string;
  checking: string;
  reports: string;      // {n}
  oneReport: string;
  noReports: string;
  /** This person's own report on this value, which is the only one shown. */
  yourReport: string;
  yourReportNone: string;
  officialLine: string;
  noReportsNote: string;
  noReportsNotePhone: string;
  noReportsNoteAccount: string;
  disputePhone: string;
  disputeAccount: string;
  dates: string;        // {first} {last}
  reasons: string;      // {list}
  reportButton: string;
  reasonPrompt: string;
  thanks: string;
  linkLabel: string;
  reportsAreNotVerdict: string;
  dispute: string;
  invalid: string;
  failed: string;
  reasons_: Record<string, string>;
}

const REASON_EN: Record<string, string> = {
  asked_money: 'asked me for money',
  fake_seller: 'took money, sent nothing',
  fake_buyer: 'fake buyer',
  fake_job: 'fake job offer',
  family_emergency: 'fake family emergency',
  other: 'something else',
};

export const MONEY_COPY: Record<MoneyLang, Omit<MoneyCopy, 'linkLabel' | 'reportsAreNotVerdict'>> = {
  en: {
    phoneLabel: 'PHONE NUMBER',
    accountLabel: 'BANK ACCOUNT',
    checkPhone: 'Check number',
    checkAccount: 'Check account',
    checkNeutral: 'Check',
    tab: 'Phone or account',
    placeholder: '06 12 34 56 78 or a 24-digit account number',
    check: 'Check number',
    checking: 'Checking…',
    reports: '{n} reports',
    oneReport: '1 report',
    noReports: 'No reports found',
    yourReport: 'You reported this number',
    yourReportNone: 'You have not reported this number',
    officialLine: 'A number {institution} publishes for its customers: {purpose}. A published number is not proof a call is genuine: if the caller asks for a code, a transfer or your card, hang up and call it yourself.',
    noReportsNote: 'Nobody has reported this number or account yet. That is not the same as safe.',
    noReportsNotePhone: 'Nobody has reported this number yet. That is not the same as safe.',
    noReportsNoteAccount: 'Nobody has reported this account yet. That is not the same as safe.',
    disputePhone: 'If this is your number, contact us and we will review it.',
    disputeAccount: 'If this is your account, contact us and we will review it.',
    dates: 'First {first} · last {last}',
    reasons: 'Most reported: {list}',
    reportButton: 'Add a report',
    reasonPrompt: 'What happened?',
    thanks: 'Your report was saved. It is anonymous.',
    dispute: 'If this is your number or account, contact us and we will review it.',
    invalid: 'Enter a Moroccan phone number or a 24-digit account number.',
    failed: 'The check could not run. Try again in a moment.',
    reasons_: REASON_EN,
  },
  ar: {
    phoneLabel: 'رقم الهاتف',
    accountLabel: 'الحساب البنكي',
    checkPhone: 'تحقق من الرقم',
    checkAccount: 'تحقق من الحساب',
    checkNeutral: 'تحقق',
    tab: 'هاتف أو حساب',
    placeholder: '06 12 34 56 78 أو رقم حساب من 24 رقماً',
    check: 'تحقق من الرقم',
    checking: 'جارٍ التحقق…',
    reports: '{n} تبليغات',
    oneReport: 'تبليغ واحد',
    noReports: 'لا يوجد أي تبليغ',
    yourReport: 'أنت من بلّغ عن هذا الرقم',
    yourReportNone: 'لم تبلّغ أنت عن هذا الرقم',
    officialLine: 'رقم تنشره ⁨{institution}⁩ لعملائها: ⁨{purpose}⁩. كون الرقم منشورًا لا يعني أن المتصل صادق: إن طلب منك رمزًا أو تحويلًا أو معطيات بطاقتك، أغلق واتصل بالرقم بنفسك.',
    noReportsNote: 'لم يبلّغ أحد عن هذا الرقم أو الحساب بعد. وهذا لا يعني أنه آمن.',
    noReportsNotePhone: 'لم يبلّغ أحد عن هذا الرقم بعد. وهذا لا يعني أنه آمن.',
    noReportsNoteAccount: 'لم يبلّغ أحد عن هذا الحساب بعد. وهذا لا يعني أنه آمن.',
    disputePhone: 'إذا كان هذا الرقم لك، تواصل معنا ونراجعه.',
    disputeAccount: 'إذا كان هذا الحساب لك، تواصل معنا ونراجعه.',
    dates: 'الأول {first} · الآخر {last}',
    reasons: 'أكثر تبليغ: {list}',
    reportButton: 'أضف تبليغاً',
    reasonPrompt: 'ماذا حدث؟',
    thanks: 'سُجّل تبليغك، دون اسم.',
    dispute: 'إذا كان هذا الرقم أو الحساب لك، تواصل معنا ونراجعه.',
    invalid: 'أدخل رقم هاتف مغربي أو رقم حساب من 24 رقماً.',
    failed: 'تعذر إجراء الفحص. أعد المحاولة بعد قليل.',
    reasons_: {
      asked_money: 'طلب مني مالاً',
      fake_seller: 'أخذ المال ولم يرسل شيئاً',
      fake_buyer: 'مشترٍ مزيف',
      fake_job: 'عرض عمل مزيف',
      family_emergency: 'حالة طوارئ عائلية مزيفة',
      other: 'شيء آخر',
    },
  },
  fr: {
    phoneLabel: 'NUMÉRO DE TÉLÉPHONE',
    accountLabel: 'COMPTE BANCAIRE',
    checkPhone: 'Vérifier le numéro',
    checkAccount: 'Vérifier le compte',
    checkNeutral: 'Vérifier',
    tab: 'Téléphone ou compte',
    placeholder: '06 12 34 56 78 ou un numéro de compte à 24 chiffres',
    check: 'Vérifier le numéro',
    checking: 'Vérification…',
    reports: '{n} signalements',
    oneReport: '1 signalement',
    noReports: 'Aucun signalement',
    yourReport: 'Vous avez signalé ce numéro',
    yourReportNone: 'Vous n’avez pas signalé ce numéro',
    officialLine: 'Un numéro que {institution} publie pour ses clients : {purpose}. Un numéro publié ne prouve pas que l’appel est authentique : si l’appelant demande un code, un virement ou votre carte, raccrochez et rappelez vous-même.',
    noReportsNote: "Personne n'a encore signalé ce numéro ni ce compte. Ce n'est pas la même chose que sûr.",
    noReportsNotePhone: "Personne n'a encore signalé ce numéro. Ce n'est pas la même chose que sûr.",
    noReportsNoteAccount: "Personne n'a encore signalé ce compte. Ce n'est pas la même chose que sûr.",
    disputePhone: "S'il s'agit de votre numéro, contactez-nous et nous examinerons le dossier.",
    disputeAccount: "S'il s'agit de votre compte, contactez-nous et nous examinerons le dossier.",
    dates: 'Premier {first} · dernier {last}',
    reasons: 'Le plus signalé : {list}',
    reportButton: 'Ajouter un signalement',
    reasonPrompt: "Que s'est-il passé ?",
    thanks: 'Votre signalement est enregistré. Il est anonyme.',
    dispute: "S'il s'agit de votre numéro ou de votre compte, contactez-nous et nous examinerons le dossier.",
    invalid: 'Saisissez un numéro marocain ou un numéro de compte à 24 chiffres.',
    failed: "La vérification n'a pas pu être lancée. Réessayez dans un instant.",
    reasons_: {
      asked_money: "m'a demandé de l'argent",
      fake_seller: 'a pris l’argent sans rien envoyer',
      fake_buyer: 'faux acheteur',
      fake_job: 'fausse offre d’emploi',
      family_emergency: 'fausse urgence familiale',
      other: 'autre chose',
    },
  },
  es: {
    phoneLabel: 'NÚMERO DE TELÉFONO',
    accountLabel: 'CUENTA BANCARIA',
    checkPhone: 'Comprobar el número',
    checkAccount: 'Comprobar la cuenta',
    checkNeutral: 'Comprobar',
    tab: 'Teléfono o cuenta',
    placeholder: '06 12 34 56 78 o un número de cuenta de 24 dígitos',
    check: 'Comprobar el número',
    checking: 'Comprobando…',
    reports: '{n} denuncias',
    oneReport: '1 denuncia',
    noReports: 'No hay denuncias',
    yourReport: 'Tú denunciaste este número',
    yourReportNone: 'No has denunciado este número',
    officialLine: 'Un número que {institution} publica para sus clientes: {purpose}. Que el número sea publicado no prueba que la llamada sea auténtica: si piden un código, una transferencia o tu tarjeta, cuelga y llama tú.',
    noReportsNote: 'Nadie ha denunciado todavía este número ni esta cuenta. Eso no significa que sea seguro.',
    noReportsNotePhone: 'Nadie ha denunciado todavía este número. Eso no significa que sea seguro.',
    noReportsNoteAccount: 'Nadie ha denunciado todavía esta cuenta. Eso no significa que sea seguro.',
    disputePhone: 'Si este es tu número, escríbenos y lo revisaremos.',
    disputeAccount: 'Si esta es tu cuenta, escríbenos y lo revisaremos.',
    dates: 'Primera {first} · última {last}',
    reasons: 'Lo más denunciado: {list}',
    reportButton: 'Añadir una denuncia',
    reasonPrompt: '¿Qué pasó?',
    thanks: 'Tu denuncia se ha guardado. Es anónima.',
    dispute: 'Si este es tu número o tu cuenta, escríbenos y lo revisaremos.',
    invalid: 'Introduce un número marroquí o un número de cuenta de 24 dígitos.',
    failed: 'La comprobación no pudo ejecutarse. Inténtalo en un momento.',
    reasons_: {
      asked_money: 'me pidió dinero',
      fake_seller: 'cobró y no envió nada',
      fake_buyer: 'comprador falso',
      fake_job: 'oferta de trabajo falsa',
      family_emergency: 'emergencia familiar falsa',
      other: 'otra cosa',
    },
  },
  de: {
    phoneLabel: 'TELEFONNUMMER',
    accountLabel: 'BANKVERBINDUNG',
    checkPhone: 'Nummer prüfen',
    checkAccount: 'Konto prüfen',
    checkNeutral: 'Prüfen',
    tab: 'Telefon oder Konto',
    placeholder: '06 12 34 56 78 oder eine 24-stellige Kontonummer',
    check: 'Nummer prüfen',
    checking: 'Wird geprüft…',
    reports: '{n} Meldungen',
    oneReport: '1 Meldung',
    noReports: 'Keine Meldungen',
    yourReport: 'Du hast diese Nummer gemeldet',
    yourReportNone: 'Du hast diese Nummer nicht gemeldet',
    officialLine: 'Eine Nummer, die {institution} für ihre Kunden veröffentlicht: {purpose}. Eine veröffentlichte Nummer beweist nicht, dass der Anruf echt ist: Wenn nach einem Code, einer Überweisung oder deiner Karte gefragt wird, leg auf und ruf selbst an.',
    noReportsNote: 'Niemand hat diese Nummer oder dieses Konto bisher gemeldet. Das ist nicht dasselbe wie sicher.',
    noReportsNotePhone: 'Niemand hat diese Nummer bisher gemeldet. Das ist nicht dasselbe wie sicher.',
    noReportsNoteAccount: 'Niemand hat dieses Konto bisher gemeldet. Das ist nicht dasselbe wie sicher.',
    disputePhone: 'Wenn das deine Nummer ist, melde dich, wir prüfen es.',
    disputeAccount: 'Wenn das dein Konto ist, melde dich, wir prüfen es.',
    dates: 'Erste {first} · letzte {last}',
    reasons: 'Am häufigsten gemeldet: {list}',
    reportButton: 'Meldung hinzufügen',
    reasonPrompt: 'Was ist passiert?',
    thanks: 'Deine Meldung wurde gespeichert. Sie ist anonym.',
    dispute: 'Wenn das deine Nummer oder dein Konto ist, melde dich, wir prüfen es.',
    invalid: 'Gib eine marokkanische Telefonnummer oder eine 24-stellige Kontonummer ein.',
    failed: 'Die Prüfung konnte nicht laufen. Versuche es gleich noch einmal.',
    reasons_: {
      asked_money: 'hat mich um Geld gebeten',
      fake_seller: 'nahm Geld, schickte nichts',
      fake_buyer: 'falscher Käufer',
      fake_job: 'falsches Jobangebot',
      family_emergency: 'falscher Familiennotfall',
      other: 'etwas anderes',
    },
  },
  nl: {
    phoneLabel: 'TELEFOONNUMMER',
    accountLabel: 'BANKREKENING',
    checkPhone: 'Nummer controleren',
    checkAccount: 'Rekening controleren',
    checkNeutral: 'Controleren',
    tab: 'Telefoon of rekening',
    placeholder: '06 12 34 56 78 of een rekeningnummer van 24 cijfers',
    check: 'Nummer controleren',
    checking: 'Bezig met controleren…',
    reports: '{n} meldingen',
    oneReport: '1 melding',
    noReports: 'Geen meldingen',
    yourReport: 'Jij hebt dit nummer gemeldet',
    yourReportNone: 'Jij hebt dit nummer niet gemeld',
    officialLine: 'Een nummer dat {institution} voor zijn klanten publiceert: {purpose}. Een gepubliceerd nummer bewijst niet dat het gesprek echt is: vraagt de beller om een code, een overboeking of je kaart, hang op en bel zelf.',
    noReportsNote: 'Niemand heeft dit nummer of deze rekening gemeld. Dat is niet hetzelfde als veilig.',
    noReportsNotePhone: 'Niemand heeft dit nummer gemeld. Dat is niet hetzelfde als veilig.',
    noReportsNoteAccount: 'Niemand heeft deze rekening gemeld. Dat is niet hetzelfde als veilig.',
    disputePhone: 'Is dit jouw nummer, neem contact op dan bekijken we het.',
    disputeAccount: 'Is dit jouw rekening, neem contact op dan bekijken we het.',
    dates: 'Eerste {first} · laatste {last}',
    reasons: 'Meest gemeld: {list}',
    reportButton: 'Melding toevoegen',
    reasonPrompt: 'Wat is er gebeurd?',
    thanks: 'Je melding is opgeslagen. Hij is anoniem.',
    dispute: 'Is dit jouw nummer of rekening, neem contact op dan bekijken we het.',
    invalid: 'Voer een Marokkaans telefoonnummer of een rekeningnummer van 24 cijfers in.',
    failed: 'De controle kon niet worden uitgevoerd. Probeer het zo opnieuw.',
    reasons_: {
      asked_money: 'vroeg me om geld',
      fake_seller: 'nam geld, stuurde niets',
      fake_buyer: 'nepkoper',
      fake_job: 'nepvacature',
      family_emergency: 'nep familienoodgeval',
      other: 'iets anders',
    },
  },
};

const LINK_COPY: Record<MoneyLang, { linkLabel: string; reportsAreNotVerdict: string }> = {
  en: {
    linkLabel: 'Link',
    reportsAreNotVerdict: 'Reports are not a verdict. Do not open a link from a number you do not know.',
  },
  ar: {
    linkLabel: 'رابط',
    reportsAreNotVerdict: 'البلاغات ليست حكماً. لا تفتح رابطاً وصلك من رقم لا تعرفه.',
  },
  fr: {
    linkLabel: 'Lien',
    reportsAreNotVerdict: "Les signalements ne sont pas un verdict. N'ouvrez pas un lien reçu d'un numéro que vous ne connaissez pas.",
  },
  es: {
    linkLabel: 'Enlace',
    reportsAreNotVerdict: 'Los avisos no son un veredicto. No abras un enlace que te llegue de un número que no conoces.',
  },
  de: {
    linkLabel: 'Link',
    reportsAreNotVerdict: 'Meldungen sind kein Urteil. Öffne keinen Link von einer Nummer, die du nicht kennst.',
  },
  nl: {
    linkLabel: 'Link',
    reportsAreNotVerdict: 'Meldingen zijn geen oordeel. Open geen link van een nummer dat je niet kent.',
  },
};

export function moneyCopy(language: string): MoneyCopy {
  const key = (language || '').toLowerCase();
  const code: MoneyLang = key.startsWith('ar') || key === 'arabic'
    ? 'ar'
    : key.startsWith('fr') || key === 'french'
      ? 'fr'
      : key.startsWith('es') || key === 'spanish'
        ? 'es'
        : key.startsWith('de') || key === 'german'
          ? 'de'
          : key.startsWith('nl') || key === 'dutch'
            ? 'nl'
            : 'en';
  return { ...MONEY_COPY[code], ...LINK_COPY[code] };
}
