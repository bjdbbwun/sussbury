// The family centre's words, in the six languages the app speaks.
//
// Every line here is a claim the screen can back with a row: a count from
// scan_history, a reason from the scan that raised the alert, a number two
// members really received. Nothing says "protected".

import type { Language } from '../../i18n';

export interface FamilyCopy {
  title: string;
  sub: string;
  membersOf: string;        // «{count} من {max}»
  memberSince: string;
  you: string;
  guardianBadge: string;
  weeklyTitle: string;
  weeklyLine: string;       // «{suspicious} مشبوهة، {dangerous} خطيرة هذا الأسبوع»
  weeklyEmpty: string;
  alertsTitle: string;
  alertsEmpty: string;
  reasonLabel: string;
  reasonMissing: string;
  sharedTitle: string;
  sharedSub: string;
  sharedEmpty: string;
  sharedTimes: string;      // «{count} مرات داخل العائلة»
  templatesTitle: string;
  trustLine: string;        // «بلاغ فرد من عائلتك يُحسب {weight} بلاغًا»
  checkWithMeTitle: string;
  checkWithMeSub: string;
  checkWithMePick: string;
  checkWithMeSend: string;
  checkWithMeSent: string;
  checkWithMeWaiting: string;
  checkWithMeEmpty: string;
  levelTitle: string;
  levelChecks: string;
  levelAlerts: string;
  levelLocation: string;
  levelSaved: string;
  levelFailed: string;
  invite: string;
  loading: string;
  failed: string;
  verdictDangerous: string;
  verdictSuspicious: string;
  verdictSafe: string;
  lastCheck: string;
  never: string;
}

export const FAMILY_COPY: Record<Language, FamilyCopy> = {
  Arabic: {
    templatesTitle: 'القالب نفسه عند فرد آخر',
    trustLine: 'بلاغ فرد من عائلتك يُحسب {weight} بلاغًا.',
    title: 'العائلة',
    sub: 'دائرة تطمئن على بعضها',
    membersOf: '{count} من {max}',
    memberSince: 'في الحلقة منذ',
    you: 'أنت',
    guardianBadge: 'وصي',
    weeklyTitle: 'هذا الأسبوع',
    weeklyLine: '{suspicious} رسالة مشبوهة، {dangerous} رسالة خطيرة',
    weeklyEmpty: 'لا شيء هذا الأسبوع',
    alertsTitle: 'تنبيهات بسبب مكتوب',
    alertsEmpty: 'لا تنبيهات بعد',
    reasonLabel: 'السبب',
    reasonMissing: 'التنبيه لا يحمل سببًا مكتوبًا.',
    sharedTitle: 'تعلّم العائلة',
    sharedSub: 'ما وصل لواحد وصل للجميع',
    sharedEmpty: 'لا شيء مشترك بعد',
    sharedTimes: 'ظهر عند {count} أفراد',
    checkWithMeTitle: 'تحقّق معي',
    checkWithMeSub: 'أرسل ما شككت فيه إلى وصيّك، فيرى الحكم والسبب',
    checkWithMePick: 'اختر ما شككت فيه',
    checkWithMeSend: 'أرسله إلى الوصي',
    checkWithMeSent: 'أُرسل. سيراه الوصي مع الحكم والسبب.',
    checkWithMeWaiting: 'في انتظار ردّ الوصي',
    checkWithMeEmpty: 'لا يوجد فحص مشبوه ترسله',
    levelTitle: 'مستوى الحماية',
    levelChecks: 'الفحص فقط',
    levelAlerts: 'الفحص والتنبيهات',
    levelLocation: 'الفحص والموقع في الطوارئ',
    levelSaved: 'حُفظ المستوى.',
    levelFailed: 'لم يُحفظ المستوى.',
    invite: 'دعوة فرد',
    loading: 'جارٍ التحميل…',
    failed: 'لم تكتمل القراءة. أعد المحاولة.',
    verdictDangerous: 'خطير',
    verdictSuspicious: 'مشبوه',
    verdictSafe: 'لم نجد دليلًا',
    lastCheck: 'آخر فحص',
    never: 'لم يُفحص بعد',
  },
  English: {
    templatesTitle: 'The same template on another member',
    trustLine: 'A report from your family counts as {weight} reports.',
    title: 'Family',
    sub: 'A circle that looks out for each other',
    membersOf: '{count} of {max}',
    memberSince: 'In the circle since',
    you: 'You',
    guardianBadge: 'Guardian',
    weeklyTitle: 'This week',
    weeklyLine: '{suspicious} suspicious messages, {dangerous} dangerous',
    weeklyEmpty: 'Nothing this week',
    alertsTitle: 'Alerts with a written reason',
    alertsEmpty: 'No alerts yet',
    reasonLabel: 'Reason',
    reasonMissing: 'This alert carries no written reason.',
    sharedTitle: 'The family learns',
    sharedSub: 'What reached one reached all',
    sharedEmpty: 'Nothing shared yet',
    sharedTimes: 'Seen by {count} members',
    checkWithMeTitle: 'Check with me',
    checkWithMeSub: 'Send what you doubted to your guardian, who sees the verdict and the reason',
    checkWithMePick: 'Choose what you doubted',
    checkWithMeSend: 'Send it to the guardian',
    checkWithMeSent: 'Sent. The guardian sees it with the verdict and the reason.',
    checkWithMeWaiting: 'Waiting for the guardian',
    checkWithMeEmpty: 'No suspicious check to send',
    levelTitle: 'Level of protection',
    levelChecks: 'Checks only',
    levelAlerts: 'Checks and alerts',
    levelLocation: 'Checks and location in an emergency',
    levelSaved: 'Level saved.',
    levelFailed: 'The level was not saved.',
    invite: 'Invite someone',
    loading: 'Loading…',
    failed: 'Could not read the circle. Try again.',
    verdictDangerous: 'Dangerous',
    verdictSuspicious: 'Suspicious',
    verdictSafe: 'No evidence found',
    lastCheck: 'Last check',
    never: 'Not checked yet',
  },
  French: {
    templatesTitle: 'Le même modèle chez un autre membre',
    trustLine: 'Un signalement venu de votre famille compte pour {weight} signalements.',
    title: 'Famille',
    sub: 'Un cercle qui veille les uns sur les autres',
    membersOf: '{count} sur {max}',
    memberSince: 'Dans le cercle depuis',
    you: 'Vous',
    guardianBadge: 'Tuteur',
    weeklyTitle: 'Cette semaine',
    weeklyLine: '{suspicious} messages suspects, {dangerous} dangereux',
    weeklyEmpty: 'Rien cette semaine',
    alertsTitle: 'Alertes avec motif écrit',
    alertsEmpty: 'Aucune alerte pour le moment',
    reasonLabel: 'Motif',
    reasonMissing: 'Cette alerte ne porte pas de motif écrit.',
    sharedTitle: 'La famille apprend',
    sharedSub: 'Ce qui est arrivé à un est arrivé à tous',
    sharedEmpty: 'Rien de partagé pour le moment',
    sharedTimes: 'Vu chez {count} membres',
    checkWithMeTitle: 'Vérifiez avec moi',
    checkWithMeSub: 'Envoyez ce dont vous doutez à votre tuteur, qui voit le verdict et le motif',
    checkWithMePick: 'Choisissez ce dont vous doutez',
    checkWithMeSend: 'Envoyer au tuteur',
    checkWithMeSent: 'Envoyé. Le tuteur le voit avec le verdict et le motif.',
    checkWithMeWaiting: 'En attente du tuteur',
    checkWithMeEmpty: 'Aucune vérification suspecte à envoyer',
    levelTitle: 'Niveau de protection',
    levelChecks: 'Vérifications seulement',
    levelAlerts: 'Vérifications et alertes',
    levelLocation: 'Vérifications et position en cas d’urgence',
    levelSaved: 'Niveau enregistré.',
    levelFailed: 'Le niveau n’a pas été enregistré.',
    invite: 'Inviter quelqu’un',
    loading: 'Chargement…',
    failed: 'Lecture du cercle impossible. Réessayez.',
    verdictDangerous: 'Dangereux',
    verdictSuspicious: 'Suspect',
    verdictSafe: 'Aucune preuve trouvée',
    lastCheck: 'Dernière vérification',
    never: 'Pas encore vérifié',
  },
  Spanish: {
    templatesTitle: 'La misma plantilla en otro miembro',
    trustLine: 'Una denuncia de tu familia cuenta como {weight} denuncias.',
    title: 'Familia',
    sub: 'Un círculo que se cuida',
    membersOf: '{count} de {max}',
    memberSince: 'En el círculo desde',
    you: 'Tú',
    guardianBadge: 'Tutor',
    weeklyTitle: 'Esta semana',
    weeklyLine: '{suspicious} mensajes sospechosos, {dangerous} peligrosos',
    weeklyEmpty: 'Nada esta semana',
    alertsTitle: 'Avisos con motivo escrito',
    alertsEmpty: 'Aún no hay avisos',
    reasonLabel: 'Motivo',
    reasonMissing: 'Este aviso no lleva motivo escrito.',
    sharedTitle: 'La familia aprende',
    sharedSub: 'Lo que llegó a uno llegó a todos',
    sharedEmpty: 'Nada compartido todavía',
    sharedTimes: 'Visto en {count} miembros',
    checkWithMeTitle: 'Compruébalo conmigo',
    checkWithMeSub: 'Envía lo que dudaste a tu tutor, que ve el veredicto y el motivo',
    checkWithMePick: 'Elige lo que dudaste',
    checkWithMeSend: 'Enviar al tutor',
    checkWithMeSent: 'Enviado. El tutor lo ve con el veredicto y el motivo.',
    checkWithMeWaiting: 'Esperando al tutor',
    checkWithMeEmpty: 'No hay comprobación sospechosa que enviar',
    levelTitle: 'Nivel de protección',
    levelChecks: 'Solo comprobaciones',
    levelAlerts: 'Comprobaciones y avisos',
    levelLocation: 'Comprobaciones y ubicación en una emergencia',
    levelSaved: 'Nivel guardado.',
    levelFailed: 'El nivel no se guardó.',
    invite: 'Invitar a alguien',
    loading: 'Cargando…',
    failed: 'No se pudo leer el círculo. Inténtalo otra vez.',
    verdictDangerous: 'Peligroso',
    verdictSuspicious: 'Sospechoso',
    verdictSafe: 'Sin pruebas',
    lastCheck: 'Última comprobación',
    never: 'Sin comprobar todavía',
  },
  German: {
    templatesTitle: 'Dieselbe Vorlage bei einem anderen Mitglied',
    trustLine: 'Eine Meldung aus deiner Familie zählt als {weight} Meldungen.',
    title: 'Familie',
    sub: 'Ein Kreis, der aufeinander achtet',
    membersOf: '{count} von {max}',
    memberSince: 'Im Kreis seit',
    you: 'Du',
    guardianBadge: 'Betreuer',
    weeklyTitle: 'Diese Woche',
    weeklyLine: '{suspicious} verdächtige Nachrichten, {dangerous} gefährliche',
    weeklyEmpty: 'Diese Woche nichts',
    alertsTitle: 'Alarme mit geschriebenem Grund',
    alertsEmpty: 'Noch keine Alarme',
    reasonLabel: 'Grund',
    reasonMissing: 'Dieser Alarm trägt keinen geschriebenen Grund.',
    sharedTitle: 'Die Familie lernt',
    sharedSub: 'Was einen erreichte, erreichte alle',
    sharedEmpty: 'Noch nichts geteilt',
    sharedTimes: 'Bei {count} Mitgliedern gesehen',
    checkWithMeTitle: 'Prüf das mit mir',
    checkWithMeSub: 'Schick, was dir zweifelhaft war, an deinen Betreuer, der Urteil und Grund sieht',
    checkWithMePick: 'Wähle, was dir zweifelhaft war',
    checkWithMeSend: 'An den Betreuer senden',
    checkWithMeSent: 'Gesendet. Der Betreuer sieht es mit Urteil und Grund.',
    checkWithMeWaiting: 'Warten auf den Betreuer',
    checkWithMeEmpty: 'Keine verdächtige Prüfung zum Senden',
    levelTitle: 'Schutzstufe',
    levelChecks: 'Nur Prüfungen',
    levelAlerts: 'Prüfungen und Alarme',
    levelLocation: 'Prüfungen und Standort im Notfall',
    levelSaved: 'Stufe gespeichert.',
    levelFailed: 'Die Stufe wurde nicht gespeichert.',
    invite: 'Jemanden einladen',
    loading: 'Wird geladen…',
    failed: 'Der Kreis konnte nicht gelesen werden. Versuch es erneut.',
    verdictDangerous: 'Gefährlich',
    verdictSuspicious: 'Verdächtig',
    verdictSafe: 'Kein Beleg gefunden',
    lastCheck: 'Letzte Prüfung',
    never: 'Noch nicht geprüft',
  },
  Dutch: {
    templatesTitle: 'Dezelfde sjabloon bij een ander lid',
    trustLine: 'Een melding uit je familie telt als {weight} meldingen.',
    title: 'Familie',
    sub: 'Een kring die op elkaar let',
    membersOf: '{count} van {max}',
    memberSince: 'In de kring sinds',
    you: 'Jij',
    guardianBadge: 'Begeleider',
    weeklyTitle: 'Deze week',
    weeklyLine: '{suspicious} verdachte berichten, {dangerous} gevaarlijke',
    weeklyEmpty: 'Deze week niets',
    alertsTitle: 'Meldingen met een geschreven reden',
    alertsEmpty: 'Nog geen meldingen',
    reasonLabel: 'Reden',
    reasonMissing: 'Deze melding heeft geen geschreven reden.',
    sharedTitle: 'De familie leert',
    sharedSub: 'Wat bij één kwam, kwam bij allen',
    sharedEmpty: 'Nog niets gedeeld',
    sharedTimes: 'Gezien bij {count} leden',
    checkWithMeTitle: 'Check dit met mij',
    checkWithMeSub: 'Stuur wat je wantrouwde naar je begeleider, die de uitslag en de reden ziet',
    checkWithMePick: 'Kies wat je wantrouwde',
    checkWithMeSend: 'Naar de begeleider sturen',
    checkWithMeSent: 'Verstuurd. De begeleider ziet het met de uitslag en de reden.',
    checkWithMeWaiting: 'Wachten op de begeleider',
    checkWithMeEmpty: 'Geen verdachte controle om te sturen',
    levelTitle: 'Beschermingsniveau',
    levelChecks: 'Alleen controles',
    levelAlerts: 'Controles en meldingen',
    levelLocation: 'Controles en locatie bij een noodgeval',
    levelSaved: 'Niveau opgeslagen.',
    levelFailed: 'Het niveau is niet opgeslagen.',
    invite: 'Iemand uitnodigen',
    loading: 'Laden…',
    failed: 'De kring kon niet worden gelezen. Probeer opnieuw.',
    verdictDangerous: 'Gevaarlijk',
    verdictSuspicious: 'Verdacht',
    verdictSafe: 'Geen bewijs gevonden',
    lastCheck: 'Laatste controle',
    never: 'Nog niet gecontroleerd',
  },
};

export function familyCopy(language: Language): FamilyCopy {
  return FAMILY_COPY[language] ?? FAMILY_COPY.English;
}
