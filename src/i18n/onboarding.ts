import type { Language } from './copy';

// The onboarding's own words, in the six languages, for the screens a person
// meets before the app: welcome, what the app is allowed to do, the terms, and
// the profile.
//
// They live here rather than in copy.ts because copy.ts is the app's main
// table and this is one flow; and because the Android build asks for the same
// seventeen strings, so both sides read one list with one spelling.
//
// The messages permission is here too: the Android receiver takes the message,
// hands it to the engine and shows the verdict in a notification, so the screen
// that explains it has something to explain.
export interface OnboardingCopy {
  welcomeTitle: string;
  welcomeBody: string;
  onboardingContinue: string;
  permissionTitle: string;
  permissionCallsTitle: string;
  permissionCallsBody: string;
  permissionSmsTitle: string;
  permissionSmsBody: string;
  permissionNotificationsTitle: string;
  permissionNotificationsBody: string;
  permissionAllow: string;
  permissionDone: string;
  termsTitle: string;
  termsRead: string;
  termsAccept: string;
  profileSetupTitle: string;
  profileSetupBody: string;
  profilePhoneLabel: string;
  profileFinish: string;
}

export const onboardingCopy: Record<Language, OnboardingCopy> = {
  Arabic: {
    welcomeTitle: 'مرحبًا بك في سوسبري',
    welcomeBody: 'افحص الروابط والرسائل قبل فتحها، وابقَ مطمئنًا على من تحب.',
    onboardingContinue: 'متابعة',
    permissionTitle: 'الأذونات',
    permissionCallsTitle: 'فحص المكالمات',
    permissionCallsBody: 'يفحص سوسبري الرقم قبل أن تُفتح المكالمة، وينبهك إن كان مشبوهًا. لا تُسجَّل أي مكالمة.',
    permissionSmsTitle: 'قراءة الرسائل',
    permissionSmsBody: 'نفحص الرسالة الواردة، ونحفظ الحكم ووقته فقط. قد يُرسَل نصُّ الرسالة أو نصٌّ مقروءٌ من صورة إلى خدمة تحليل خارجية (Cloudflare) لقراءته آليًا عندما لا تكفي القواعد، ولا نخزّنه عندنا.',
    permissionNotificationsTitle: 'التنبيهات',
    permissionNotificationsBody: 'لننبّهك عندما يصل شيء خطر، نحتاج إذن التنبيهات.',
    permissionAllow: 'السماح',
    permissionDone: 'تم',
    termsTitle: 'الشروط',
    termsRead: 'اقرأ الشروط وسياسة الخصوصية',
    termsAccept: 'أوافق',
    profileSetupTitle: 'ملفك',
    profileSetupBody: 'الاسم يظهر لك وحدك، والهاتف اختياري.',
    profilePhoneLabel: 'رقم الهاتف (اختياري)',
    profileFinish: 'إنهاء',
  },
  English: {
    welcomeTitle: 'Welcome to Sussbury',
    welcomeBody: 'Check links and messages before you open them, and keep the people you care about safe.',
    onboardingContinue: 'Continue',
    permissionTitle: 'Permissions',
    permissionCallsTitle: 'Call screening',
    permissionCallsBody: 'Sussbury checks the number before the call opens and warns you if it looks wrong. No call is recorded.',
    permissionSmsTitle: 'Reading messages',
    permissionSmsBody: 'We check the message that arrives and keep only the verdict and its time. The text of the message, or text read from a picture, may be sent to an outside analysis service (Cloudflare) to be read automatically when the rules are not enough, and we do not store it.',
    permissionNotificationsTitle: 'Notifications',
    permissionNotificationsBody: 'To tell you when something dangerous arrives, we need to be allowed to notify you.',
    permissionAllow: 'Allow',
    permissionDone: 'Done',
    termsTitle: 'Terms',
    termsRead: 'Read the terms and the privacy policy',
    termsAccept: 'I agree',
    profileSetupTitle: 'Your profile',
    profileSetupBody: 'The name is yours alone, and the phone number is optional.',
    profilePhoneLabel: 'Phone number (optional)',
    profileFinish: 'Finish',
  },
  French: {
    welcomeTitle: 'Bienvenue dans Sussbury',
    welcomeBody: 'Vérifiez les liens et les messages avant de les ouvrir, et protégez ceux qui vous sont chers.',
    onboardingContinue: 'Continuer',
    permissionTitle: 'Autorisations',
    permissionCallsTitle: 'Filtrage des appels',
    permissionCallsBody: 'Sussbury vérifie le numéro avant que l’appel ne sonne et vous prévient s’il est suspect. Aucun appel n’est enregistré.',
    permissionSmsTitle: 'Lecture des messages',
    permissionSmsBody: 'Nous vérifions le message reçu et ne conservons que le verdict et son heure. Le texte du message, ou un texte lu dans une image, peut être envoyé à un service d’analyse externe (Cloudflare) pour être lu automatiquement lorsque les règles ne suffisent pas, et nous ne le stockons pas.',
    permissionNotificationsTitle: 'Notifications',
    permissionNotificationsBody: 'Pour vous prévenir quand quelque chose de dangereux arrive, nous avons besoin de l’autorisation de vous notifier.',
    permissionAllow: 'Autoriser',
    permissionDone: 'Terminé',
    termsTitle: 'Conditions',
    termsRead: 'Lisez les conditions et la politique de confidentialité',
    termsAccept: 'J’accepte',
    profileSetupTitle: 'Votre profil',
    profileSetupBody: 'Le nom n’apparaît que pour vous, et le numéro est facultatif.',
    profilePhoneLabel: 'Numéro de téléphone (facultatif)',
    profileFinish: 'Terminer',
  },
  Spanish: {
    welcomeTitle: 'Bienvenido a Sussbury',
    welcomeBody: 'Comprueba enlaces y mensajes antes de abrirlos y protege a quienes quieres.',
    onboardingContinue: 'Continuar',
    permissionTitle: 'Permisos',
    permissionCallsTitle: 'Filtrado de llamadas',
    permissionCallsBody: 'Sussbury comprueba el número antes de que suene la llamada y te avisa si es sospechoso. No se graba ninguna llamada.',
    permissionSmsTitle: 'Lectura de mensajes',
    permissionSmsBody: 'Comprobamos el mensaje recibido y solo guardamos el veredicto y su hora. El texto del mensaje, o un texto leído de una imagen, puede enviarse a un servicio de análisis externo (Cloudflare) para leerlo automáticamente cuando las reglas no bastan, y no lo guardamos.',
    permissionNotificationsTitle: 'Notificaciones',
    permissionNotificationsBody: 'Para avisarte cuando llegue algo peligroso, necesitamos permiso para notificarte.',
    permissionAllow: 'Permitir',
    permissionDone: 'Hecho',
    termsTitle: 'Condiciones',
    termsRead: 'Lee las condiciones y la política de privacidad',
    termsAccept: 'Acepto',
    profileSetupTitle: 'Tu perfil',
    profileSetupBody: 'El nombre solo lo ves tú, y el número es opcional.',
    profilePhoneLabel: 'Número de teléfono (opcional)',
    profileFinish: 'Terminar',
  },
  German: {
    welcomeTitle: 'Willkommen bei Sussbury',
    welcomeBody: 'Prüfen Sie Links und Nachrichten, bevor Sie sie öffnen, und schützen Sie Ihre Liebsten.',
    onboardingContinue: 'Weiter',
    permissionTitle: 'Berechtigungen',
    permissionCallsTitle: 'Anruffilter',
    permissionCallsBody: 'Sussbury prüft die Nummer, bevor das Gespräch angenommen wird, und warnt Sie bei Verdacht. Kein Anruf wird aufgezeichnet.',
    permissionSmsTitle: 'Nachrichten lesen',
    permissionSmsBody: 'Wir prüfen die eingehende Nachricht und speichern nur das Urteil und seine Zeit. Der Text der Nachricht oder ein aus einem Bild gelesener Text kann zur automatischen Prüfung an einen externen Analysedienst (Cloudflare) gesendet werden, wenn die Regeln nicht ausreichen; wir speichern ihn nicht.',
    permissionNotificationsTitle: 'Benachrichtigungen',
    permissionNotificationsBody: 'Um Sie zu warnen, wenn etwas Gefährliches eintrifft, brauchen wir die Erlaubnis, Sie zu benachrichtigen.',
    permissionAllow: 'Erlauben',
    permissionDone: 'Fertig',
    termsTitle: 'Bedingungen',
    termsRead: 'Lesen Sie die Bedingungen und die Datenschutzerklärung',
    termsAccept: 'Ich stimme zu',
    profileSetupTitle: 'Ihr Profil',
    profileSetupBody: 'Der Name ist nur für Sie sichtbar, die Nummer ist freiwillig.',
    profilePhoneLabel: 'Telefonnummer (freiwillig)',
    profileFinish: 'Fertig',
  },
  Dutch: {
    welcomeTitle: 'Welkom bij Sussbury',
    welcomeBody: 'Controleer links en berichten voordat je ze opent, en bescherm de mensen om wie je geeft.',
    onboardingContinue: 'Doorgaan',
    permissionTitle: 'Machtigingen',
    permissionCallsTitle: 'Oproepfilter',
    permissionCallsBody: 'Sussbury controleert het nummer voordat de oproep doorkomt en waarschuwt je bij twijfel. Er wordt geen gesprek opgenomen.',
    permissionSmsTitle: 'Berichten lezen',
    permissionSmsBody: 'We controleren het binnenkomende bericht en bewaren alleen het oordeel en de tijd. De tekst van het bericht, of tekst die uit een afbeelding is gelezen, kan naar een externe analysedienst (Cloudflare) worden gestuurd om automatisch te worden gelezen wanneer de regels niet genoeg zijn, en wij bewaren die niet.',
    permissionNotificationsTitle: 'Meldingen',
    permissionNotificationsBody: 'Om je te waarschuwen wanneer er iets gevaarlijks binnenkomt, hebben we toestemming nodig om je te melden.',
    permissionAllow: 'Toestaan',
    permissionDone: 'Klaar',
    termsTitle: 'Voorwaarden',
    termsRead: 'Lees de voorwaarden en het privacybeleid',
    termsAccept: 'Ik ga akkoord',
    profileSetupTitle: 'Je profiel',
    profileSetupBody: 'De naam is alleen voor jou zichtbaar, het nummer is optioneel.',
    profilePhoneLabel: 'Telefoonnummer (optioneel)',
    profileFinish: 'Voltooien',
  },
};
