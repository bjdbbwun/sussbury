// The words on the sign-in screen, in six languages.
//
// Two lines on this screen are claims about the product, and both are written
// from the code rather than from marketing: the badge counts the checks a link
// really goes through, and the privacy line says what the history row really
// keeps (see scan-history.ts: a message row keeps the answer and never the
// text). A line that promises more than the code keeps does not go here.

import type { Language } from '../../i18n';

export interface AuthCopy {
  badge: string;
  signInTitle: string;
  createTitle: string;
  email: string;
  password: string;
  fullName: string;
  confirm: string;
  roleLabel: string;
  roleGuardian: string;
  roleSenior: string;
  forgot: string;
  submitSignIn: string;
  submitCreate: string;
  or: string;
  google: string;
  noAccount: string;
  signUp: string;
  haveAccount: string;
  signInLink: string;
  resetTitle: string;
  resetBody: string;
  resetSend: string;
  resetBack: string;
  agreeLead: string;
  terms: string;
  and: string;
  privacy: string;
  privacyNote: string;
  errFill: string;
  errName: string;
  errMismatchPass: string;
  errTerms: string;
  errMismatch: string;
  errRate: string;
  errServer: string;
  errOauth: string;
  resetSent: string;
  close: string;
  language: string;
}

export const AUTH: Record<Language, AuthCopy> = {
  Arabic: {
    badge: 'خمسة فحوص لكل رابط قبل أن تفتحه',
    signInTitle: 'تسجيل الدخول',
    createTitle: 'إنشاء حساب',
    email: 'البريد الإلكتروني',
    password: 'كلمة المرور',
    fullName: 'الاسم الكامل',
    confirm: 'تأكيد كلمة المرور',
    roleLabel: 'من تحمي؟',
    roleGuardian: 'أحمي غيري',
    roleSenior: 'أحمي نفسي',
    forgot: 'نسيت كلمة المرور؟',
    submitSignIn: 'دخول',
    submitCreate: 'إنشاء الحساب',
    or: 'أو',
    google: 'المتابعة عبر Google',
    noAccount: 'ليس لديك حساب؟',
    signUp: 'أنشئ حساباً',
    haveAccount: 'لديك حساب؟',
    signInLink: 'دخول',
    resetTitle: 'إعادة تعيين كلمة المرور',
    resetBody: 'اكتب بريدك، وسنرسل لك رابطاً لإعادة التعيين.',
    resetSend: 'أرسل الرابط',
    resetBack: 'العودة إلى الدخول',
    agreeLead: 'أوافق على',
    terms: 'الشروط',
    and: 'و',
    privacy: 'الخصوصية',
    privacyNote: 'نفحص النص ولا نحفظه: يبقى الحكم ووقته. الرابط يبقى في السجل.',
    errFill: 'املأ البريد وكلمة المرور.',
    errName: 'اكتب اسمك الكامل.',
    errMismatchPass: 'كلمتا المرور غير متطابقتين.',
    errTerms: 'وافق على الشروط والخصوصية.',
    errMismatch: 'البريد أو كلمة المرور غير صحيحة.',
    errRate: 'محاولات كثيرة. انتظر دقيقة وأعد المحاولة.',
    errServer: 'لم نصل إلى السيرفر. تحقق من الاتصال.',
    errOauth: 'الدخول عبر Google لم ينجح. أعد المحاولة.',
    resetSent: 'أُرسل الرابط. تحقق من بريدك.',
    close: 'إغلاق',
    language: 'اللغة',
  },
  English: {
    badge: 'Five checks on every link before you open it',
    signInTitle: 'Sign in',
    createTitle: 'Create account',
    email: 'Email address',
    password: 'Password',
    fullName: 'Full name',
    confirm: 'Confirm password',
    roleLabel: 'Who do you protect?',
    roleGuardian: 'I protect someone',
    roleSenior: 'I protect myself',
    forgot: 'Forgot password?',
    submitSignIn: 'Sign in',
    submitCreate: 'Create account',
    or: 'or',
    google: 'Continue with Google',
    noAccount: 'No account yet?',
    signUp: 'Create one',
    haveAccount: 'Already have an account?',
    signInLink: 'Sign in',
    resetTitle: 'Reset password',
    resetBody: 'Enter your email and we will send you a reset link.',
    resetSend: 'Send the link',
    resetBack: 'Back to sign in',
    agreeLead: 'I agree to the',
    terms: 'Terms',
    and: 'and',
    privacy: 'Privacy',
    privacyNote: 'The text is checked and not kept: the verdict and its time stay. A link stays in the history.',
    errFill: 'Fill in the email and the password.',
    errName: 'Enter your full name.',
    errMismatchPass: 'The two passwords do not match.',
    errTerms: 'Agree to the terms and the privacy note.',
    errMismatch: 'That email and password do not match.',
    errRate: 'Too many attempts. Wait a minute and try again.',
    errServer: 'We could not reach the server. Check your connection.',
    errOauth: 'Signing in with Google did not work. Try again.',
    resetSent: 'Link sent. Check your email.',
    close: 'Close',
    language: 'Language',
  },
  French: {
    badge: 'Cinq vérifications sur chaque lien avant de l’ouvrir',
    signInTitle: 'Connexion',
    createTitle: 'Créer un compte',
    email: 'Adresse e-mail',
    password: 'Mot de passe',
    fullName: 'Nom complet',
    confirm: 'Confirmer le mot de passe',
    roleLabel: 'Qui protégez-vous ?',
    roleGuardian: 'Je protège quelqu’un',
    roleSenior: 'Je me protège',
    forgot: 'Mot de passe oublié ?',
    submitSignIn: 'Se connecter',
    submitCreate: 'Créer le compte',
    or: 'ou',
    google: 'Continuer avec Google',
    noAccount: 'Pas encore de compte ?',
    signUp: 'En créer un',
    haveAccount: 'Vous avez déjà un compte ?',
    signInLink: 'Connexion',
    resetTitle: 'Réinitialiser le mot de passe',
    resetBody: 'Entrez votre e-mail et nous vous enverrons un lien.',
    resetSend: 'Envoyer le lien',
    resetBack: 'Retour à la connexion',
    agreeLead: 'J’accepte les',
    terms: 'conditions',
    and: 'et la',
    privacy: 'confidentialité',
    privacyNote: 'Le texte est vérifié et non conservé : le verdict et son heure restent. Un lien reste dans l’historique.',
    errFill: 'Remplissez l’e-mail et le mot de passe.',
    errName: 'Entrez votre nom complet.',
    errMismatchPass: 'Les deux mots de passe ne correspondent pas.',
    errTerms: 'Acceptez les conditions et la confidentialité.',
    errMismatch: 'Cet e-mail et ce mot de passe ne correspondent pas.',
    errRate: 'Trop de tentatives. Attendez une minute.',
    errServer: 'Serveur injoignable. Vérifiez votre connexion.',
    errOauth: 'La connexion avec Google n’a pas marché. Réessayez.',
    resetSent: 'Lien envoyé. Vérifiez votre e-mail.',
    close: 'Fermer',
    language: 'Langue',
  },
  German: {
    badge: 'Fünf Prüfungen für jeden Link, bevor du ihn öffnest',
    signInTitle: 'Anmelden',
    createTitle: 'Konto erstellen',
    email: 'E-Mail-Adresse',
    password: 'Passwort',
    fullName: 'Vollständiger Name',
    confirm: 'Passwort bestätigen',
    roleLabel: 'Wen schützen Sie?',
    roleGuardian: 'Ich schütze jemanden',
    roleSenior: 'Ich schütze mich',
    forgot: 'Passwort vergessen?',
    submitSignIn: 'Anmelden',
    submitCreate: 'Konto erstellen',
    or: 'oder',
    google: 'Mit Google fortfahren',
    noAccount: 'Noch kein Konto?',
    signUp: 'Eines erstellen',
    haveAccount: 'Du hast schon ein Konto?',
    signInLink: 'Anmelden',
    resetTitle: 'Passwort zurücksetzen',
    resetBody: 'Gib deine E-Mail ein, wir senden dir einen Link.',
    resetSend: 'Link senden',
    resetBack: 'Zurück zur Anmeldung',
    agreeLead: 'Ich akzeptiere die',
    terms: 'Bedingungen',
    and: 'und die',
    privacy: 'Datenschutzhinweise',
    privacyNote: 'Der Text wird geprüft und nicht gespeichert: Urteil und Zeit bleiben. Ein Link bleibt im Verlauf.',
    errFill: 'E-Mail und Passwort ausfüllen.',
    errName: 'Gib deinen vollständigen Namen ein.',
    errMismatchPass: 'Die beiden Passwörter stimmen nicht überein.',
    errTerms: 'Stimme den Bedingungen und dem Datenschutz zu.',
    errMismatch: 'E-Mail und Passwort passen nicht zusammen.',
    errRate: 'Zu viele Versuche. Warte eine Minute.',
    errServer: 'Server nicht erreichbar. Prüfe deine Verbindung.',
    errOauth: 'Anmeldung mit Google hat nicht geklappt. Nochmal.',
    resetSent: 'Link gesendet. Prüfe deine E-Mail.',
    close: 'Schließen',
    language: 'Sprache',
  },
  Spanish: {
    badge: 'Cinco comprobaciones en cada enlace antes de abrirlo',
    signInTitle: 'Iniciar sesión',
    createTitle: 'Crear cuenta',
    email: 'Correo electrónico',
    password: 'Contraseña',
    fullName: 'Nombre completo',
    confirm: 'Confirmar contraseña',
    roleLabel: '¿A quién proteges?',
    roleGuardian: 'Protejo a alguien',
    roleSenior: 'Me protejo',
    forgot: '¿Olvidaste la contraseña?',
    submitSignIn: 'Entrar',
    submitCreate: 'Crear la cuenta',
    or: 'o',
    google: 'Continuar con Google',
    noAccount: '¿Aún no tienes cuenta?',
    signUp: 'Crear una',
    haveAccount: '¿Ya tienes cuenta?',
    signInLink: 'Entrar',
    resetTitle: 'Restablecer la contraseña',
    resetBody: 'Escribe tu correo y te enviamos un enlace.',
    resetSend: 'Enviar el enlace',
    resetBack: 'Volver a entrar',
    agreeLead: 'Acepto los',
    terms: 'términos',
    and: 'y la',
    privacy: 'privacidad',
    privacyNote: 'El texto se comprueba y no se guarda: quedan el veredicto y su hora. Un enlace se queda en el historial.',
    errFill: 'Rellena el correo y la contraseña.',
    errName: 'Escribe tu nombre completo.',
    errMismatchPass: 'Las dos contraseñas no coinciden.',
    errTerms: 'Acepta los términos y la privacidad.',
    errMismatch: 'Ese correo y esa contraseña no coinciden.',
    errRate: 'Demasiados intentos. Espera un minuto.',
    errServer: 'No llegamos al servidor. Revisa tu conexión.',
    errOauth: 'Entrar con Google no funcionó. Inténtalo otra vez.',
    resetSent: 'Enlace enviado. Revisa tu correo.',
    close: 'Cerrar',
    language: 'Idioma',
  },
  Dutch: {
    badge: 'Vijf controles op elke link voordat je hem opent',
    signInTitle: 'Inloggen',
    createTitle: 'Account aanmaken',
    email: 'E-mailadres',
    password: 'Wachtwoord',
    fullName: 'Volledige naam',
    confirm: 'Wachtwoord bevestigen',
    roleLabel: 'Wie bescherm jij?',
    roleGuardian: 'Ik bescherm iemand',
    roleSenior: 'Ik bescherm mezelf',
    forgot: 'Wachtwoord vergeten?',
    submitSignIn: 'Inloggen',
    submitCreate: 'Account aanmaken',
    or: 'of',
    google: 'Doorgaan met Google',
    noAccount: 'Nog geen account?',
    signUp: 'Maak er een',
    haveAccount: 'Heb je al een account?',
    signInLink: 'Inloggen',
    resetTitle: 'Wachtwoord opnieuw instellen',
    resetBody: 'Vul je e-mailadres in, dan sturen we je een link.',
    resetSend: 'Link sturen',
    resetBack: 'Terug naar inloggen',
    agreeLead: 'Ik ga akkoord met de',
    terms: 'voorwaarden',
    and: 'en het',
    privacy: 'privacybeleid',
    privacyNote: 'De tekst wordt gecontroleerd en niet bewaard: oordeel en tijd blijven. Een link blijft in de geschiedenis.',
    errFill: 'Vul het e-mailadres en het wachtwoord in.',
    errName: 'Vul je volledige naam in.',
    errMismatchPass: 'De twee wachtwoorden zijn niet gelijk.',
    errTerms: 'Ga akkoord met de voorwaarden en het privacybeleid.',
    errMismatch: 'Dat e-mailadres en wachtwoord horen niet bij elkaar.',
    errRate: 'Te veel pogingen. Wacht een minuut.',
    errServer: 'De server is niet bereikbaar. Controleer je verbinding.',
    errOauth: 'Inloggen met Google lukte niet. Probeer opnieuw.',
    resetSent: 'Link verstuurd. Controleer je e-mail.',
    close: 'Sluiten',
    language: 'Taal',
  },
};
