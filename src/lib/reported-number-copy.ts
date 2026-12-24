import type { Language } from '../i18n/copy.js';
import type { PhonePatternContextCode } from './number-pattern.js';

export interface ReportedNumberCopy {
  spamLabel: string;
  spamCount: (count: number) => string;
  categoryLabel: (category: string) => string;
  noCurrentReports: string;
  spamCaveat: string;
  sharedReportNotice: string;
  sharedReportThanks: string;
  multipleReports: string;
  spoofRisk: string;
  phonePatternContext: (pattern: PhonePatternContextCode) => string;
}

const LOCALE: Record<Language, string> = {
  English: 'en', Arabic: 'ar', French: 'fr', Spanish: 'es', German: 'de', Dutch: 'nl',
};

const COPY: Record<Language, {
  one: string;
  many: string;
  noCurrentReports: string;
  spamCaveat: string;
  sharedReportNotice: string;
  sharedReportThanks: string;
  multipleReports: string;
  spoofRisk: string;
  patternContext: Record<PhonePatternContextCode, string>;
  categories: Record<string, string>;
}> = {
  English: {
    one: 'report', many: 'reports',
    noCurrentReports: 'No current shared reports meet the spam threshold. That does not mean the number is safe.',
    spamCaveat: 'Reports are not proof of who called. Numbers can be reassigned or spoofed.',
    sharedReportNotice: 'Submitting adds the number and category to a shared registry. Other users see the number, category and report count, but not your name or message. Each report loses half its weight every 30 days; the number is labelled SPAM while the combined score is at least 0.25. Two independent reports at least 24 hours apart show as multiple reports. If all reports arrive within 48 hours and none follow for 30 days, the number may be marked as possible caller-ID spoofing. Your report is linked internally to an existing record so duplicates are not counted. Deleting your account removes its linked report and lowers the shared score.',
    sharedReportThanks: 'Your report was saved. The shared registry shows the number, category and current report count, not your name or message.',
    multipleReports: 'Multiple independent reports',
    spoofRisk: 'The caller ID may be spoofed.',
    patternContext: {
      non_geographic_block: 'This is an ANRT-listed non-geographic block (08081/08082).',
      repeated_digits: 'The subscriber digits repeat.',
      sequential_digits: 'The number contains a long ascending or descending digit sequence.',
      foreign_number: 'The sender number is international and outside Morocco.',
    },
    categories: {
      bank_information: 'request for bank information', asked_money: 'asked for money', fake_seller: 'fake seller',
      fake_buyer: 'fake buyer', fake_job: 'fake job offer', family_emergency: 'fake family emergency',
      other: 'other report', multiple: 'multiple report categories',
    },
  },
  Arabic: {
    one: 'بلاغ', many: 'بلاغات',
    noCurrentReports: 'لا توجد بلاغات مشتركة تبلغ عتبة السبام حالياً. وهذا لا يعني أن الرقم آمن.',
    spamCaveat: 'البلاغات لا تثبت هوية المتصل. فقد يُعاد تخصيص الرقم أو يُنتحل.',
    sharedReportNotice: 'عند الإبلاغ عن رقم هاتف، نضيف الرقم والفئة إلى سجل مشترك. يرى المستخدمون الرقم والفئة وعدد البلاغات، ولا يرون اسمك أو نص رسالتك. ينخفض وزن كل بلاغ إلى النصف كل 30 يوماً؛ ويظهر وسم سبام عندما يبلغ مجموع الأوزان 0.25 أو أكثر. يظهر تعدد البلاغات عند وجود بلاغين مستقلين يفصل بينهما 24 ساعة على الأقل. إذا وردت كل البلاغات خلال 48 ساعة ولم يرد بلاغ جديد خلال 30 يوماً، فقد يظهر تنبيه بأن رقم المتصل ربما يكون مزوراً. يحتفظ النظام بمرجع داخلي لبلاغك لمنع احتسابه مرتين. عند حذف حسابك يُحذف البلاغ المرتبط به وينخفض المجموع.',
    sharedReportThanks: 'حُفظ بلاغك. يعرض السجل المشترك الرقم والفئة والعدد الحالي، دون اسمك أو نص رسالتك.',
    multipleReports: 'بلاغات مستقلة متعددة',
    spoofRisk: 'قد يكون رقم المتصل مزوراً.',
    patternContext: {
      non_geographic_block: 'هذا من نطاق غير جغرافي حدده ANRT (08081/08082).',
      repeated_digits: 'أرقام المشترك متكررة.',
      sequential_digits: 'يحتوي الرقم على سلسلة طويلة من الأرقام المتتابعة صعوداً أو نزولاً.',
      foreign_number: 'رقم المرسل دولي ومن خارج المغرب.',
    },
    categories: {
      bank_information: 'طلب معلومات بنكية', asked_money: 'طلب مالاً', fake_seller: 'بائع مزيف',
      fake_buyer: 'مشترٍ مزيف', fake_job: 'عرض عمل مزيف', family_emergency: 'حالة طوارئ عائلية مزيفة',
      other: 'بلاغ آخر', multiple: 'فئات بلاغات متعددة',
    },
  },
  French: {
    one: 'signalement', many: 'signalements',
    noCurrentReports: 'Aucun signalement partagé n’atteint actuellement le seuil spam. Cela ne signifie pas que le numéro est sûr.',
    spamCaveat: 'Les signalements ne prouvent pas l’identité de l’appelant. Un numéro peut être réattribué ou usurpé.',
    sharedReportNotice: 'Signaler un numéro ajoute le numéro et sa catégorie à un registre partagé. Les autres utilisateurs voient le numéro, la catégorie et le nombre de signalements, mais pas votre nom ni le texte de votre message. Le poids de chaque signalement est divisé par deux tous les 30 jours ; le numéro est étiqueté spam si le score total atteint 0,25. Deux signalements indépendants espacés d’au moins 24 heures sont présentés comme multiples. Si tous les signalements arrivent en 48 heures et qu’aucun ne suit pendant 30 jours, le numéro peut être signalé comme usurpation possible de l’identifiant d’appelant. Le service conserve une référence interne pour éviter les doublons. La suppression de votre compte retire le signalement lié et réduit le score partagé.',
    sharedReportThanks: 'Votre signalement a été enregistré. Le registre partagé affiche le numéro, la catégorie et le nombre actuel, pas votre nom ni votre message.',
    multipleReports: 'Plusieurs signalements indépendants',
    spoofRisk: 'Le numéro affiché pourrait être usurpé.',
    patternContext: {
      non_geographic_block: 'Ce numéro appartient à un bloc non géographique répertorié par l’ANRT (08081/08082).',
      repeated_digits: 'Les chiffres du numéro se répètent.',
      sequential_digits: 'Le numéro contient une longue suite de chiffres croissants ou décroissants.',
      foreign_number: 'Le numéro de l’expéditeur est international et hors du Maroc.',
    },
    categories: {
      bank_information: 'demande de renseignements bancaires', asked_money: 'demande d’argent', fake_seller: 'faux vendeur',
      fake_buyer: 'faux acheteur', fake_job: 'fausse offre d’emploi', family_emergency: 'fausse urgence familiale',
      other: 'autre signalement', multiple: 'plusieurs catégories de signalement',
    },
  },
  Spanish: {
    one: 'denuncia', many: 'denuncias',
    noCurrentReports: 'Ninguna denuncia compartida alcanza ahora el umbral de spam. Eso no significa que el número sea seguro.',
    spamCaveat: 'Las denuncias no prueban quién llamó. Un número puede reasignarse o suplantarse.',
    sharedReportNotice: 'Al denunciar un número, añadimos el número y la categoría a un registro compartido. Otros usuarios ven el número, la categoría y el recuento de denuncias, pero no tu nombre ni el texto de tu mensaje. El peso de cada denuncia se reduce a la mitad cada 30 días; el número se etiqueta como spam cuando la puntuación total es de 0,25 o más. Dos denuncias independientes separadas por al menos 24 horas aparecen como varias denuncias. Si todas llegan en 48 horas y no llega ninguna más durante 30 días, el número puede marcarse como posible suplantación del identificador de llamada. El servicio conserva una referencia interna para evitar duplicados. Si eliminas tu cuenta, se borra el aviso vinculado y baja la puntuación compartida.',
    sharedReportThanks: 'Tu denuncia se ha guardado. El registro compartido muestra el número, la categoría y el recuento actual, no tu nombre ni tu mensaje.',
    multipleReports: 'Varias denuncias independientes',
    spoofRisk: 'El identificador de llamada podría estar suplantado.',
    patternContext: {
      non_geographic_block: 'Este número pertenece a un bloque no geográfico indicado por la ANRT (08081/08082).',
      repeated_digits: 'Los dígitos del número se repiten.',
      sequential_digits: 'El número contiene una secuencia larga de dígitos ascendentes o descendentes.',
      foreign_number: 'El número del remitente es internacional y de fuera de Marruecos.',
    },
    categories: {
      bank_information: 'solicitud de datos bancarios', asked_money: 'pidió dinero', fake_seller: 'vendedor falso',
      fake_buyer: 'comprador falso', fake_job: 'oferta de trabajo falsa', family_emergency: 'falsa emergencia familiar',
      other: 'otra denuncia', multiple: 'varias categorías de denuncia',
    },
  },
  German: {
    one: 'Meldung', many: 'Meldungen',
    noCurrentReports: 'Keine geteilte Meldung erreicht derzeit die Spam-Schwelle. Das bedeutet nicht, dass die Nummer sicher ist.',
    spamCaveat: 'Meldungen beweisen nicht, wer angerufen hat. Nummern können neu vergeben oder gefälscht werden.',
    sharedReportNotice: 'Eine Nummernmeldung fügt Nummer und Kategorie einem gemeinsamen Register hinzu. Andere Nutzer sehen Nummer, Kategorie und Meldezahl, aber nicht deinen Namen oder Nachrichtentext. Das Gewicht jeder Meldung halbiert sich alle 30 Tage; ab einem Gesamtwert von 0,25 wird die Nummer als Spam markiert. Zwei unabhängige Meldungen mit mindestens 24 Stunden Abstand werden als mehrere Meldungen angezeigt. Wenn alle Meldungen innerhalb von 48 Stunden eingehen und 30 Tage lang keine weitere folgt, kann die Nummer als mögliche Caller-ID-Fälschung markiert werden. Der Dienst behält eine interne Referenz, um doppelte Zählungen zu verhindern. Wenn du dein Konto löschst, wird die verknüpfte Meldung entfernt und der gemeinsame Wert sinkt.',
    sharedReportThanks: 'Deine Meldung wurde gespeichert. Das gemeinsame Register zeigt Nummer, Kategorie und aktuelle Meldezahl, nicht deinen Namen oder Nachrichtentext.',
    multipleReports: 'Mehrere unabhängige Meldungen',
    spoofRisk: 'Die angezeigte Anrufernummer könnte gefälscht sein.',
    patternContext: {
      non_geographic_block: 'Diese Nummer gehört zu einem von der ANRT aufgeführten nicht-geografischen Nummernblock (08081/08082).',
      repeated_digits: 'Die Ziffern der Teilnehmerrufnummer wiederholen sich.',
      sequential_digits: 'Die Nummer enthält eine lange auf- oder absteigende Ziffernfolge.',
      foreign_number: 'Die Absendernummer ist international und stammt nicht aus Marokko.',
    },
    categories: {
      bank_information: 'Anfrage nach Bankdaten', asked_money: 'bat um Geld', fake_seller: 'falscher Verkäufer',
      fake_buyer: 'falscher Käufer', fake_job: 'falsches Jobangebot', family_emergency: 'vorgetäuschter Familiennotfall',
      other: 'andere Meldung', multiple: 'mehrere Meldekategorien',
    },
  },
  Dutch: {
    one: 'melding', many: 'meldingen',
    noCurrentReports: 'Geen gedeelde meldingen bereiken nu de spamdrempel. Dat betekent niet dat het nummer veilig is.',
    spamCaveat: 'Meldingen bewijzen niet wie er heeft gebeld. Nummers kunnen opnieuw worden uitgegeven of vervalst.',
    sharedReportNotice: 'Een melding van een telefoonnummer voegt het nummer en de categorie toe aan een gedeeld register. Andere gebruikers zien het nummer, de categorie en het aantal meldingen, maar niet je naam of berichttekst. Het gewicht van elke melding halveert elke 30 dagen; vanaf een totaalscore van 0,25 krijgt het nummer het label spam. Twee onafhankelijke meldingen met minstens 24 uur ertussen worden als meerdere meldingen getoond. Als alle meldingen binnen 48 uur binnenkomen en er 30 dagen geen nieuwe volgt, kan het nummer als mogelijke nummervervalsing worden gemarkeerd. De dienst bewaart een interne verwijzing om dubbeltelling te voorkomen. Als je je account verwijdert, wordt de gekoppelde melding verwijderd en daalt de gedeelde score.',
    sharedReportThanks: 'Je melding is opgeslagen. Het gedeelde register toont het nummer, de categorie en het actuele aantal, niet je naam of bericht.',
    multipleReports: 'Meerdere onafhankelijke meldingen',
    spoofRisk: 'Het weergegeven telefoonnummer kan zijn vervalst.',
    patternContext: {
      non_geographic_block: 'Dit nummer valt binnen een door ANRT vermeld niet-geografisch blok (08081/08082).',
      repeated_digits: 'De abonnee-cijfers herhalen zich.',
      sequential_digits: 'Het nummer bevat een lange oplopende of aflopende cijferreeks.',
      foreign_number: 'Het afzendernummer is internationaal en komt van buiten Marokko.',
    },
    categories: {
      bank_information: 'verzoek om bankgegevens', asked_money: 'vroeg om geld', fake_seller: 'nepverkoper',
      fake_buyer: 'nepkoper', fake_job: 'nepaanbod voor werk', family_emergency: 'nepnoodgeval in de familie',
      other: 'andere melding', multiple: 'meerdere meldcategorieën',
    },
  },
};

const CODE_TO_LANGUAGE: Record<string, Language> = {
  en: 'English', ar: 'Arabic', fr: 'French', es: 'Spanish', de: 'German', nl: 'Dutch',
};

export function reportedNumberCopyForCode(code: string): ReportedNumberCopy {
  return reportedNumberCopy(CODE_TO_LANGUAGE[code] ?? 'English');
}

export function reportedNumberCopy(language: Language): ReportedNumberCopy {
  const copy = COPY[language];
  const locale = LOCALE[language];
  return {
    spamLabel: 'SPAM',
    spamCount(count) {
      const formatted = new Intl.NumberFormat(locale).format(count);
      const unit = count === 1 ? copy.one : copy.many;
      return `${formatted} ${unit}`;
    },
    categoryLabel(category) {
      return copy.categories[category] ?? copy.categories.other;
    },
    noCurrentReports: copy.noCurrentReports,
    spamCaveat: copy.spamCaveat,
    sharedReportNotice: copy.sharedReportNotice,
    sharedReportThanks: copy.sharedReportThanks,
    multipleReports: copy.multipleReports,
    spoofRisk: copy.spoofRisk,
    phonePatternContext(pattern) {
      return copy.patternContext[pattern];
    },
  };
}
