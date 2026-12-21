import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Mail, Lock, User, Eye, EyeOff, Shield, ShieldCheck, CheckCircle2, Loader2, X, Users, BarChart3 } from 'lucide-react';
import { productLine } from '../constants/product-line';
import supabase from '../lib/supabase';
import { LANGUAGES, type Language } from '../i18n';

interface AuthPageProps {
  language: Language;
  // The wordmark is artwork with a colour baked in, so this page has to know
  // which ground it is standing on. In light mode the dark-ground file is
  // cream on cream and all but disappears.
  dark?: boolean;
  onSuccess: () => void;
  onLanguageChange?: (language: Language) => void;
}


// The screen someone meets before they trust the product with anything. It says
// the same three things in Darija as in English: what this is, what to do, and
// what happens if it does not work.
const AUTH_COPY = {
  English: {
    welcomeBack: 'Welcome back',
    signInSubtitle: 'Sign in to your Sussbury account',
    createSubtitle: 'Create your Sussbury account',
    rememberMe: 'Remember me',
    orContinue: 'or continue with',
    comingSoon: 'Soon',
    bullet1Title: 'Instant scam checks',
    bullet1Desc: 'Check a link or a message before you open it.',
    bullet2Title: 'Protect your family',
    bullet2Desc: 'One circle that sees the alerts with you.',
    bullet3Title: 'History and numbers',
    bullet3Desc: 'Every check kept, with its reason and time.',
    footerPrivacy: 'Privacy',
    footerTerms: 'Terms',
    footerHelp: 'Help',
    asideTitle: 'Check the link. See the reasons.',
    tagline: 'Check before you trust',
    signInTitle: 'Sign in',
    createTitle: 'Create account',
    google: 'Continue with Google',
    fullName: 'Full Name',
    guardian: 'Guardian',
    senior: 'Senior',
    email: 'Email address',
    password: 'Password',
    confirm: 'Confirm Password',
    agreeLead: 'I agree to the',
    terms: 'Terms of Service',
    and: 'and',
    privacy: 'Privacy Policy',
    forgot: 'Forgot Password?',
    submitSignIn: 'Sign In',
    submitCreate: 'Create Account',
    noAccount: "Don't have an account? ",
    signUp: 'Sign Up',
    haveAccount: 'Already have an account? ',
    resetTitle: 'Reset Password',
    resetBody: "Enter your email and we'll send you a reset link",
    resetSend: 'Send Reset Link',
    resetBack: 'Back to Sign In',
    errMismatch: 'That email and password do not match.',
    errRate: 'Too many attempts. Wait a minute and try again.',
    errServer: 'We could not reach the server. Check your connection and try again.',
    errTerms: 'Please agree to the Terms and Privacy Policy',
    resetSent: 'Reset link sent. Check your email.',
    errOauth: 'Signing in with Google did not work. Try again in a moment.',
  },
  Arabic: {
    welcomeBack: 'مرحباً بعودتك',
    signInSubtitle: 'سجّل الدخول إلى حسابك في سسبري',
    createSubtitle: 'أنشئ حسابك في سسبري',
    rememberMe: 'تذكرني',
    orContinue: 'أو تابع بـ',
    comingSoon: 'قريباً',
    bullet1Title: 'كشف فوري للاحتيال',
    bullet1Desc: 'افحص رابطاً أو رسالة قبل أن تفتحها.',
    bullet2Title: 'حماية العائلة',
    bullet2Desc: 'دائرة واحدة ترى التنبيهات معك.',
    bullet3Title: 'سجل وأرقام',
    bullet3Desc: 'كل فحص محفوظ، مع سببه ووقته.',
    footerPrivacy: 'الخصوصية',
    footerTerms: 'الشروط',
    footerHelp: 'المساعدة',
    asideTitle: 'افحص الرابط. اقرأ الأسباب.',
    tagline: 'تحقق قبل أن تثق',
    signInTitle: 'دخول',
    createTitle: 'إنشاء حساب',
    google: 'المتابعة عبر Google',
    fullName: 'الاسم الكامل',
    guardian: 'أنا أحمي',
    senior: 'أنا المحمي',
    email: 'البريد الإلكتروني',
    password: 'كلمة المرور',
    confirm: 'تأكيد كلمة المرور',
    agreeLead: 'أوافق على',
    terms: 'شروط الاستخدام',
    and: 'و',
    privacy: 'سياسة الخصوصية',
    forgot: 'نسيت كلمة المرور؟',
    submitSignIn: 'دخول',
    submitCreate: 'إنشاء الحساب',
    noAccount: 'ليس لديك حساب؟ ',
    signUp: 'سجّل',
    haveAccount: 'لديك حساب؟ ',
    resetTitle: 'تغيير كلمة المرور',
    resetBody: 'اكتب بريدك وسنرسل لك رابطاً.',
    resetSend: 'أرسل الرابط',
    resetBack: 'العودة إلى الدخول',
    errMismatch: 'البريد أو كلمة المرور غير صحيحين.',
    errRate: 'محاولات كثيرة. انتظر قليلاً وأعد المحاولة.',
    errServer: 'تعذر الوصول إلى الخادم. تحقق من الاتصال وأعد المحاولة.',
    errTerms: 'يجب الموافقة على الشروط وسياسة الخصوصية.',
    resetSent: 'أرسلنا الرابط. تحقق من بريدك.',
    errOauth: 'تعذر الدخول عبر Google. أعد المحاولة بعد قليل.',
  },
  French: {
    welcomeBack: 'Bon retour',
    signInSubtitle: 'Connectez-vous à votre compte Sussbury',
    createSubtitle: 'Créez votre compte Sussbury',
    rememberMe: 'Se souvenir de moi',
    orContinue: 'ou continuer avec',
    comingSoon: 'Bientôt',
    bullet1Title: 'Détection immédiate',
    bullet1Desc: 'Vérifiez un lien ou un message avant de l’ouvrir.',
    bullet2Title: 'Protéger votre famille',
    bullet2Desc: 'Un cercle qui voit les alertes avec vous.',
    bullet3Title: 'Historique et chiffres',
    bullet3Desc: 'Chaque vérification gardée, avec sa raison et son heure.',
    footerPrivacy: 'Confidentialité',
    footerTerms: 'Conditions',
    footerHelp: 'Aide',
    asideTitle: 'Vérifiez le lien. Lisez les raisons.',
    tagline: 'Vérifiez avant de faire confiance',
    signInTitle: 'Connexion',
    createTitle: 'Créer un compte',
    google: 'Continuer avec Google',
    fullName: 'Nom complet',
    guardian: 'Je protège',
    senior: 'Je suis protégé',
    email: 'Adresse e-mail',
    password: 'Mot de passe',
    confirm: 'Confirmer le mot de passe',
    agreeLead: 'J’accepte les',
    terms: 'Conditions d’utilisation',
    and: 'et',
    privacy: 'Politique de confidentialité',
    forgot: 'Mot de passe oublié ?',
    submitSignIn: 'Se connecter',
    submitCreate: 'Créer le compte',
    noAccount: 'Vous n’avez pas de compte ? ',
    signUp: 'S’inscrire',
    haveAccount: 'Vous avez déjà un compte ? ',
    resetTitle: 'Réinitialiser le mot de passe',
    resetBody: 'Entrez votre adresse e-mail et nous vous enverrons un lien.',
    resetSend: 'Envoyer le lien',
    resetBack: 'Retour à la connexion',
    errMismatch: 'Cette adresse e-mail et ce mot de passe ne correspondent pas.',
    errRate: 'Trop de tentatives. Attendez une minute et réessayez.',
    errServer: 'Le serveur est injoignable. Vérifiez votre connexion et réessayez.',
    errTerms: 'Veuillez accepter les conditions et la politique de confidentialité.',
    resetSent: 'Lien envoyé. Vérifiez votre e-mail.',
    errOauth: 'La connexion avec Google n’a pas fonctionné. Réessayez dans un instant.',
  },
  German: {
    welcomeBack: 'Willkommen zurück',
    signInSubtitle: 'Melde dich bei deinem Sussbury-Konto an',
    createSubtitle: 'Erstelle dein Sussbury-Konto',
    rememberMe: 'Angemeldet bleiben',
    orContinue: 'oder weiter mit',
    comingSoon: 'Bald',
    bullet1Title: 'Sofortige Betrugsprüfung',
    bullet1Desc: 'Prüfe einen Link oder eine Nachricht, bevor du sie öffnest.',
    bullet2Title: 'Deine Familie schützen',
    bullet2Desc: 'Ein Kreis, der die Warnungen mit dir sieht.',
    bullet3Title: 'Verlauf und Zahlen',
    bullet3Desc: 'Jede Prüfung bleibt, mit Grund und Zeit.',
    footerPrivacy: 'Datenschutz',
    footerTerms: 'Bedingungen',
    footerHelp: 'Hilfe',
    asideTitle: 'Prüfe den Link. Lies die Gründe.',
    tagline: 'Prüfen, bevor du vertraust',
    signInTitle: 'Anmelden',
    createTitle: 'Konto erstellen',
    google: 'Mit Google fortfahren',
    fullName: 'Vollständiger Name',
    guardian: 'Ich schütze',
    senior: 'Ich werde geschützt',
    email: 'E-Mail-Adresse',
    password: 'Passwort',
    confirm: 'Passwort bestätigen',
    agreeLead: 'Ich stimme den',
    terms: 'Nutzungsbedingungen',
    and: 'und',
    privacy: 'Datenschutzerklärung',
    forgot: 'Passwort vergessen?',
    submitSignIn: 'Anmelden',
    submitCreate: 'Konto erstellen',
    noAccount: 'Noch kein Konto? ',
    signUp: 'Registrieren',
    haveAccount: 'Du hast schon ein Konto? ',
    resetTitle: 'Passwort zurücksetzen',
    resetBody: 'Gib deine E-Mail-Adresse ein, wir senden dir einen Link.',
    resetSend: 'Link senden',
    resetBack: 'Zurück zur Anmeldung',
    errMismatch: 'Diese E-Mail-Adresse und dieses Passwort passen nicht zusammen.',
    errRate: 'Zu viele Versuche. Warte eine Minute und versuche es erneut.',
    errServer: 'Der Server ist nicht erreichbar. Prüfe deine Verbindung und versuche es erneut.',
    errTerms: 'Bitte stimme den Bedingungen und der Datenschutzerklärung zu.',
    resetSent: 'Link gesendet. Prüfe deine E-Mail.',
    errOauth: 'Die Anmeldung mit Google hat nicht funktioniert. Versuche es gleich noch einmal.',
  },
  Spanish: {
    welcomeBack: 'Bienvenido de nuevo',
    signInSubtitle: 'Inicia sesión en tu cuenta de Sussbury',
    createSubtitle: 'Crea tu cuenta de Sussbury',
    rememberMe: 'Recordarme',
    orContinue: 'o continúa con',
    comingSoon: 'Pronto',
    bullet1Title: 'Detección inmediata',
    bullet1Desc: 'Comprueba un enlace o un mensaje antes de abrirlo.',
    bullet2Title: 'Protege a tu familia',
    bullet2Desc: 'Un círculo que ve las alertas contigo.',
    bullet3Title: 'Historial y cifras',
    bullet3Desc: 'Cada comprobación guardada, con su motivo y su hora.',
    footerPrivacy: 'Privacidad',
    footerTerms: 'Términos',
    footerHelp: 'Ayuda',
    asideTitle: 'Comprueba el enlace. Lee los motivos.',
    tagline: 'Comprueba antes de confiar',
    signInTitle: 'Iniciar sesión',
    createTitle: 'Crear cuenta',
    google: 'Continuar con Google',
    fullName: 'Nombre completo',
    guardian: 'Yo protejo',
    senior: 'Yo estoy protegido',
    email: 'Correo electrónico',
    password: 'Contraseña',
    confirm: 'Confirmar contraseña',
    agreeLead: 'Acepto los',
    terms: 'Términos del servicio',
    and: 'y',
    privacy: 'Política de privacidad',
    forgot: '¿Olvidaste la contraseña?',
    submitSignIn: 'Entrar',
    submitCreate: 'Crear la cuenta',
    noAccount: '¿No tienes cuenta? ',
    signUp: 'Regístrate',
    haveAccount: '¿Ya tienes cuenta? ',
    resetTitle: 'Restablecer la contraseña',
    resetBody: 'Escribe tu correo y te enviaremos un enlace.',
    resetSend: 'Enviar el enlace',
    resetBack: 'Volver al inicio de sesión',
    errMismatch: 'Ese correo y esa contraseña no coinciden.',
    errRate: 'Demasiados intentos. Espera un minuto y vuelve a intentarlo.',
    errServer: 'No pudimos llegar al servidor. Revisa tu conexión y vuelve a intentarlo.',
    errTerms: 'Debes aceptar los términos y la política de privacidad.',
    resetSent: 'Enlace enviado. Revisa tu correo.',
    errOauth: 'No se pudo entrar con Google. Vuelve a intentarlo en un momento.',
  },
  Dutch: {
    welcomeBack: 'Welkom terug',
    signInSubtitle: 'Log in bij je Sussbury-account',
    createSubtitle: 'Maak je Sussbury-account aan',
    rememberMe: 'Onthoud mij',
    orContinue: 'of ga verder met',
    comingSoon: 'Binnenkort',
    bullet1Title: 'Directe controle',
    bullet1Desc: 'Controleer een link of bericht voordat je het opent.',
    bullet2Title: 'Bescherm je familie',
    bullet2Desc: 'Eén kring die de waarschuwingen met je ziet.',
    bullet3Title: 'Geschiedenis en cijfers',
    bullet3Desc: 'Elke controle bewaard, met reden en tijd.',
    footerPrivacy: 'Privacy',
    footerTerms: 'Voorwaarden',
    footerHelp: 'Help',
    asideTitle: 'Controleer de link. Lees de redenen.',
    tagline: 'Controleer voordat je vertrouwt',
    signInTitle: 'Inloggen',
    createTitle: 'Account aanmaken',
    google: 'Doorgaan met Google',
    fullName: 'Volledige naam',
    guardian: 'Ik bescherm',
    senior: 'Ik word beschermd',
    email: 'E-mailadres',
    password: 'Wachtwoord',
    confirm: 'Wachtwoord bevestigen',
    agreeLead: 'Ik ga akkoord met de',
    terms: 'Gebruiksvoorwaarden',
    and: 'en',
    privacy: 'Privacybeleid',
    forgot: 'Wachtwoord vergeten?',
    submitSignIn: 'Inloggen',
    submitCreate: 'Account aanmaken',
    noAccount: 'Nog geen account? ',
    signUp: 'Registreren',
    haveAccount: 'Heb je al een account? ',
    resetTitle: 'Wachtwoord opnieuw instellen',
    resetBody: 'Vul je e-mailadres in, dan sturen we je een link.',
    resetSend: 'Link sturen',
    resetBack: 'Terug naar inloggen',
    errMismatch: 'Dat e-mailadres en dat wachtwoord horen niet bij elkaar.',
    errRate: 'Te veel pogingen. Wacht een minuut en probeer het opnieuw.',
    errServer: 'De server is niet bereikbaar. Controleer je verbinding en probeer het opnieuw.',
    errTerms: 'Ga akkoord met de voorwaarden en het privacybeleid.',
    resetSent: 'Link verstuurd. Controleer je e-mail.',
    errOauth: 'Inloggen met Google lukte niet. Probeer het zo opnieuw.',
  },
};

const GoogleIcon = () => (
  <svg width="24" height="24"viewBox="0 0 24 24"fill="none"xmlns="http://www.w3.org/2000/svg">
    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"fill="#4285F4"/>
    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"fill="#34A853"/>
    <path d="M5.84 14.1c-.22-.66-.35-1.36-.35-2.1s.13-1.44.35-2.1V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l3.66-2.84z"fill="#FBBC05"/>
    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"fill="#EA4335"/>
  </svg>
);

const AppleIcon = () => (
  <svg width="17" height="20" viewBox="0 0 17 20" aria-hidden="true" fill="currentColor">
    <path d="M13.9 10.6c0-2.1 1.7-3.1 1.8-3.2-1-1.4-2.5-1.6-3-1.6-1.3-.1-2.5.8-3.1.8-.6 0-1.6-.8-2.7-.8-1.4 0-2.7.8-3.4 2.1-1.5 2.5-.4 6.2 1 8.2.7 1 1.5 2.1 2.6 2 1-.04 1.4-.7 2.7-.7s1.6.7 2.7.66c1.1-.02 1.8-1 2.5-2 .8-1.2 1.1-2.3 1.1-2.4-.02-.01-2.2-.85-2.2-3.4zM11.7 3.9c.6-.7 1-1.7.9-2.7-.9.04-1.9.6-2.5 1.3-.5.6-1 1.6-.9 2.6 1 .08 2-.5 2.5-1.2z"/>
  </svg>
);

const SussburyLogo = ({ className = ""}: { className?: string }) => (
  <div className={`flex items-center gap-3 ${className}`}>
    {/* The scaffold pointed this at /image_0.png, which was never in the repo. */}
    <ShieldCheck className="w-8 h-8 text-[var(--sussbury-accent)]"/>
    <h1 className="text-[28px] font-normal tracking-[-0.5px] text-[var(--sussbury-accent)] select-none">
      Sussbury
    </h1>
  </div>
);

export const AuthPage = ({ language, onSuccess, onLanguageChange, dark = true }: AuthPageProps) => {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<'guardian'| 'senior'>('guardian');
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [passwordStrength, setPasswordStrength] = useState(0); // 0-3
  const [showForgotModal, setShowForgotModal] = useState(false);
  // Kept or not: the client writes the session to localStorage when it is on,
  // and to sessionStorage when it is off, so the box does what it says.
  const [remember, setRemember] = useState(true);
  const [resetSent, setResetSent] = useState(false);
  // All six, like the rest of the app: this screen was the last place where
  // a French, German, Spanish or Dutch reader met English.
  const c = (AUTH_COPY as Record<string, typeof AUTH_COPY.English>)[language] ?? AUTH_COPY.English;

  useEffect(() => {
    // Basic password strength calculation
    let strength = 0;
    if (password.length > 5) strength++;
    if (/[A-Z]/.test(password) && /[0-9]/.test(password)) strength++;
    if (/[^A-Za-z0-9]/.test(password)) strength++;
    setPasswordStrength(strength);
  }, [password]);

  const validate = () => {
    if (!email || !password) {
      setError( 'Please fill in all required fields');
      return false;
    }
    if (!isLogin) {
      if (!fullName) {
        setError( 'Please enter your full name');
        return false;
      }
      if (password !== confirmPassword) {
        setError( 'Passwords do not match');
        return false;
      }
      if (!agreedToTerms) {
        setError(c.errTerms);
        return false;
      }
    }
    return true;
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setIsLoading(true);
    setError(null);
    console.log(`Starting ${isLogin ? 'Login' : 'Sign Up'} attempt for:`, email);

    try {
      if (isLogin) {
        try {
          window.localStorage.setItem('sussbury_remember', remember ? '1' : '0');
        } catch {
          /* storage blocked: the client falls back to its own default */
        }
        const { error, data } = await supabase.auth.signInWithPassword({ email, password });
        if (error) {
          console.error("Supabase Login Error:", error);
          throw error;
        }
        console.log("Login successful:", data.user?.id);
        onSuccess();
      } else {
        const { error, data } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: fullName, role: role },
            emailRedirectTo: `${window.location.origin}/auth/callback`
          }
        });
        if (error) {
          console.error("Supabase Sign-Up Error:", error);
          throw error;
        }
        console.log("Sign-up successful:", data.user?.id);
        onSuccess();
      }
    } catch (err: any) {
      console.error("Authentication Catch Block:", err);
      // The message a person can act on, not the one the service returns.
      const raw = String(err?.message ?? "");
      const plain =  /invalid|credential/i.test(raw)
          ? c.errMismatch : /rate|too many/i.test(raw)
            ? c.errRate : c.errServer;
      setError(plain);
    } finally {
      setIsLoading(false);
    }
  };

  const handleOAuth = async (provider: 'google'| 'apple') => {
    setIsLoading(true);
    setError(null);
    console.log(`Initializing ${provider} OAuth flow...`);
    
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: `${window.location.origin}/auth/callback`
        }
      });
      
      if (error) {
        console.error(`${provider} OAuth Error:`, error);
        throw error;
      }
      
      console.log(`${provider} OAuth session initiated`);
    } catch (err: any) {
      console.error(`${provider} OAuth Catch Block:`, err);
      setError(c.errOauth);
      setIsLoading(false);
    }
  };

  return (
    <div
      dir={language === 'Arabic' ? 'rtl' : 'ltr'}
      className="relative min-h-[100dvh] overflow-x-hidden bg-[var(--sussbury-ground)] font-sans text-[var(--sussbury-text)]"
      style={{
        backgroundImage:
          'radial-gradient(120% 80% at 12% 0%, rgba(217,174,85,0.10), transparent 55%), radial-gradient(90% 60% at 88% 100%, rgba(217,174,85,0.055), transparent 60%)',
      }}
    >

      <div className="relative z-10 mx-auto flex min-h-[100dvh] w-full max-w-[1120px] flex-col px-5 pb-10 pt-10 sm:px-8 sm:pt-14 lg:grid lg:grid-cols-[minmax(0,1fr)_420px] lg:items-center lg:gap-20 lg:py-14">

        {/* The brand panel: the mark, the name, the line, and three things the
            product actually does. On a phone it is the top of the page and the
            three lines stay hidden; from sm up they appear; on a wide screen it
            becomes the left column. */}
        <aside className="flex w-full flex-col items-center text-center lg:items-start lg:text-start">
          {/* One drawing, given room: the shield in its own light. */}
          <div className="relative flex items-center justify-center">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute rounded-full"
              style={{
                width: 300,
                height: 300,
                background:
                  'radial-gradient(circle, rgba(217,174,85,0.30) 0%, rgba(217,174,85,0.10) 45%, rgba(217,174,85,0) 70%)',
              }}
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute rounded-full"
              style={{ width: 216, height: 216, border: '1px solid rgba(217,174,85,0.20)' }}
            />
            <img
              src={dark ? '/brand/v2/mark-light.png' : '/brand/v2/mark.png'}
              alt=""
              width={150}
              height={156}
              className="relative h-auto w-[132px] select-none sm:w-[150px] lg:w-[168px]"
            />
          </div>

          <p className="mt-6 text-[30px] font-semibold leading-none tracking-tight text-[var(--sussbury-text)]">
            {language === 'Arabic' ? 'سسبري' : 'Sussbury'}
          </p>
          <p className="mt-2.5 text-[14px] font-normal text-[var(--sussbury-text-muted)]">{c.tagline}</p>

          {/* The three lines, without three more drawings to compete with it. */}
          <ul className="mt-8 hidden w-full max-w-[380px] flex-col gap-3.5 sm:flex lg:mt-10">
            {[c.bullet1Title, c.bullet2Title, c.bullet3Title].map((title, index) => (
              <li key={title} className="flex items-start gap-3 text-start">
                <span
                  aria-hidden="true"
                  className="mt-[7px] inline-block h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ background: 'var(--sussbury-accent)' }}
                />
                <span>
                  <span className="block text-[14.5px] font-semibold text-[var(--sussbury-text)]">{title}</span>
                  <span className="mt-0.5 block text-[13px] font-normal leading-relaxed text-[var(--sussbury-text-muted)]">
                    {[c.bullet1Desc, c.bullet2Desc, c.bullet3Desc][index]}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </aside>

        <section className="mt-8 w-full lg:mt-0">
          <div
            className="w-full rounded-[28px] border border-[var(--sussbury-border)] bg-[var(--sussbury-surface)] p-6 sm:p-8"
            style={{ boxShadow: 'var(--shadow-pop)' }}
          >
            <div className="mb-6">
              <h1 className="text-[28px] font-semibold leading-[1.15] tracking-tight text-[var(--sussbury-text)]">
                {isLogin ? c.welcomeBack : c.createTitle}
              </h1>
              <p className="mt-2 text-[14px] font-normal leading-relaxed text-[var(--sussbury-text-muted)]">
                {isLogin ? c.signInSubtitle : c.createSubtitle}
              </p>
            </div>


          <form onSubmit={handleAuth} className="space-y-6">
            <AnimatePresence mode="wait">
              {!isLogin && (
                <motion.div
                  key="signup-fields"initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto'}}
                  exit={{ opacity: 0, height: 0 }}
                  className="space-y-6 overflow-hidden">
                  <div className="relative group">
                    <input
                      type="text" className={`w-full h-[52px] rounded-[26px] bg-[var(--sussbury-surface)] border ${error && !fullName ? 'border-[var(--sussbury-danger)]/50' : 'border-[var(--sussbury-border)]'} ${ 'ps-12 pe-4'} text-[15px] font-normal text-[var(--sussbury-text)] placeholder-[var(--sussbury-text-muted)] focus:outline-none focus:border-[var(--sussbury-accent)] focus:ring-[3px] focus:ring-[var(--sussbury-accent)]/10 transition-all`}
                      placeholder={c.fullName}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                    />
                    <div className={`absolute top-[7px] ${ 'start-[7px]'} w-[38px] h-[38px] rounded-full bg-[var(--sussbury-surface)] flex items-center justify-center`}>
                      <User className="w-[18px] h-[18px] text-[var(--sussbury-text-muted)]"/>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <button
                      type="button" onClick={() => setRole('guardian')}
                      className={`flex flex-col items-center gap-3 p-4 rounded-2xl border-2 transition-all ${role === 'guardian' ? 'border-[var(--sussbury-accent)] bg-[var(--sussbury-accent)]/10' : 'border-[var(--sussbury-border)] bg-[var(--sussbury-surface)] opacity-60 hover:opacity-100 hover:border-[var(--sussbury-accent)]/50'}`}
                    >
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center ${role === 'guardian' ? 'bg-[var(--sussbury-accent)] text-[var(--sussbury-ground)] ' : 'bg-[var(--sussbury-surface)] text-[var(--sussbury-text-muted)]'}`}>
                        <Shield className="w-5 h-5"/>
                      </div>
                      <span className="text-xs font-normal text-[var(--sussbury-text)]">{c.guardian}</span>
                    </button>
                    <button
                      type="button" onClick={() => setRole('senior')}
                      className={`flex flex-col items-center gap-3 p-4 rounded-2xl border-2 transition-all ${role === 'senior' ? 'border-[var(--sussbury-accent)] bg-[var(--sussbury-accent)]/10' : 'border-[var(--sussbury-border)] bg-[var(--sussbury-surface)] opacity-60 hover:opacity-100 hover:border-[var(--sussbury-accent)]/50'}`}
                    >
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center ${role === 'senior' ? 'bg-[var(--sussbury-accent)] text-[var(--sussbury-ground)] ' : 'bg-[var(--sussbury-surface)] text-[var(--sussbury-text-muted)]'}`}>
                        <User className="w-5 h-5"/>
                      </div>
                      <span className="text-xs font-normal text-[var(--sussbury-text)]">{c.senior}</span>
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="relative group">
              <input
                type="email" className={`w-full h-[52px] rounded-[26px] bg-[var(--sussbury-surface)] border ${error && !email ? 'border-[var(--sussbury-danger)]/50' : 'border-[var(--sussbury-border)]'} ${ 'ps-12 pe-4'} text-[15px] font-normal text-[var(--sussbury-text)] placeholder-[var(--sussbury-text-muted)] focus:outline-none focus:border-[var(--sussbury-accent)] focus:ring-[3px] focus:ring-[var(--sussbury-accent)]/10 transition-all`}
                placeholder={c.email}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <div className={`absolute top-[7px] ${ 'start-[7px]'} w-[38px] h-[38px] rounded-full bg-[var(--sussbury-surface)] flex items-center justify-center`}>
                <Mail className="w-[18px] h-[18px] text-[var(--sussbury-text-muted)]"/>
              </div>
            </div>

            <div className="space-y-2">
              <div className="relative group">
                <input
                  type={showPassword ? 'text' : 'password'}
                  className={`w-full h-[52px] rounded-[26px] bg-[var(--sussbury-surface)] border ${error && !password ? 'border-[var(--sussbury-danger)]/50' : 'border-[var(--sussbury-border)]'} ${ 'ps-12 pe-12'} text-[15px] font-normal text-[var(--sussbury-text)] placeholder-[var(--sussbury-text-muted)] focus:outline-none focus:border-[var(--sussbury-accent)] focus:ring-[3px] focus:ring-[var(--sussbury-accent)]/10 transition-all`}
                  placeholder={c.password}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <div className={`absolute top-[7px] ${ 'start-[7px]'} w-[38px] h-[38px] rounded-full bg-[var(--sussbury-surface)] flex items-center justify-center`}>
                  <Lock className="w-[18px] h-[18px] text-[var(--sussbury-text-muted)]"/>
                </div>
                <button
                  type="button" onClick={() => setShowPassword(!showPassword)}
                  className={`absolute top-[8px] ${ 'end-[8px]'} w-[36px] h-[36px] rounded-full flex items-center justify-center text-[var(--sussbury-text-muted)] hover:text-[var(--sussbury-accent)] transition-colors`}
                >
                  {showPassword ? <EyeOff className="w-5 h-5"/> : <Eye className="w-5 h-5"/>}
                </button>
              </div>
              
              {!isLogin && (
                <div className="flex gap-1.5 px-4">
                  <div className={`h-1.5 flex-1 rounded-full transition-all duration-500 ${passwordStrength >= 1 ? 'bg-[var(--sussbury-danger)]' : 'bg-[var(--sussbury-border)]'}`} />
                  <div className={`h-1.5 flex-1 rounded-full transition-all duration-500 ${passwordStrength >= 2 ? 'bg-[var(--sussbury-unknown)]' : 'bg-[var(--sussbury-border)]'}`} />
                  <div className={`h-1.5 flex-1 rounded-full transition-all duration-500 ${passwordStrength >= 3 ? 'bg-[var(--sussbury-safe)]' : 'bg-[var(--sussbury-border)]'}`} />
                </div>
              )}
            </div>

            <AnimatePresence>
              {!isLogin && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto'}}
                  exit={{ opacity: 0, height: 0 }}
                  className="space-y-6 overflow-hidden">
                  <div className="relative group">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      className={`w-full h-[52px] rounded-[26px] bg-[var(--sussbury-surface)] border ${error && !confirmPassword ? 'border-[var(--sussbury-danger)]/50' : 'border-[var(--sussbury-border)]'} ${ 'ps-12 pe-4'} text-[15px] font-normal text-[var(--sussbury-text)] placeholder-[var(--sussbury-text-muted)] focus:outline-none focus:border-[var(--sussbury-accent)] focus:ring-[3px] focus:ring-[var(--sussbury-accent)]/10 transition-all`}
                      placeholder={c.confirm}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                    />
                    <div className={`absolute top-[7px] ${ 'start-[7px]'} w-[38px] h-[38px] rounded-full bg-[var(--sussbury-surface)] flex items-center justify-center`}>
                      <Lock className="w-[18px] h-[18px] text-[var(--sussbury-text-muted)]"/>
                    </div>
                  </div>

                  <div className="flex items-start gap-4">
                    <button
                      type="button" onClick={() => setAgreedToTerms(!agreedToTerms)}
                      className={`shrink-0 w-6 h-6 rounded-full border-2 transition-all flex items-center justify-center ${agreedToTerms ? 'bg-[var(--sussbury-accent)] border-[var(--sussbury-accent)]' : 'bg-[var(--sussbury-surface)] border-[var(--sussbury-border)]'}`}
                    >
                      {agreedToTerms && <CheckCircle2 className="w-4 h-4 text-[var(--sussbury-text)]"/>}
                    </button>
                    <span className="text-[14px] text-[var(--sussbury-text-muted)] leading-snug">
                      {c.agreeLead}
                      <a href="#" className="text-[var(--sussbury-accent)] font-normal hover:underline"target="_blank">{c.terms}</a>
                      {c.and}
                      <a href="#" className="text-[var(--sussbury-accent)] font-normal hover:underline"target="_blank">{c.privacy}</a>
                    </span>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {isLogin && (
              <div className="flex items-center justify-between px-1">
                <label className="flex items-center gap-2 text-[13px] text-[var(--sussbury-text-muted)]">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(event) => setRemember(event.target.checked)}
                    className="h-4 w-4 rounded-[4px] accent-[var(--sussbury-accent)]"
                  />
                  {c.rememberMe}
                </label>
                <button
                  type="button" onClick={() => setShowForgotModal(true)}
                  className="text-[13px] font-normal text-[var(--sussbury-accent)] hover:underline">
                  {c.forgot}
                </button>
              </div>
            )}

            {error && (
              <div className="p-4 bg-[var(--sussbury-danger)]/10 border border-[var(--sussbury-danger)]/20 rounded-2xl flex flex-col gap-2 text-[var(--sussbury-danger-ink)] text-xs font-normal">
                <div className="flex items-center gap-3">
                  <div className="w-1.5 h-1.5 rounded-full bg-[var(--sussbury-danger)]"/>
                  {error}
                </div>
              </div>
            )}

            <button
              type="submit" disabled={isLoading || (!isLogin && !agreedToTerms)}
              className={`w-full h-[52px] rounded-[26px] ${isLoading || (!isLogin && !agreedToTerms) ? 'bg-[var(--sussbury-surface)] text-[var(--sussbury-text-muted)] cursor-not-allowed' : 'bg-[var(--sussbury-accent)] text-[var(--sussbury-ground)] hover:brightness-105 active:scale-95'} font-normal text-base transition-all flex items-center justify-center`}
              onClick={(e) => {
                if (!isLogin && !agreedToTerms) {
                  e.preventDefault();
                  setError(c.errTerms);
                }
              }}
            >
              {isLoading ? (
                <Loader2 className="w-6 h-6 animate-spin"/>
              ) : (
                isLogin ? c.submitSignIn : c.submitCreate
              )}
            </button>
          </form>

            <div className="my-5 flex items-center gap-3" aria-hidden="true">
              <div className="h-px flex-1 bg-[var(--sussbury-border)]" />
              <span className="text-[12px] text-[var(--sussbury-text-muted)]">{c.orContinue}</span>
              <div className="h-px flex-1 bg-[var(--sussbury-border)]" />
            </div>

            {/* Google opens a door that works. Apple is not enabled in the auth
                project yet, so it is shown disabled with the word for soon
                rather than as a button that fails when pressed. */}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleOAuth('google')}
                className="flex h-[48px] items-center justify-center gap-2.5 rounded-[16px] border border-[var(--sussbury-border)] text-[14px] font-normal text-[var(--sussbury-text)] transition-colors hover:border-[var(--sussbury-accent)]/60"
              >
                <GoogleIcon />
                Google
              </button>
              <button
                type="button"
                disabled
                aria-disabled="true"
                title={c.comingSoon}
                className="flex h-[48px] cursor-not-allowed items-center justify-center gap-2.5 rounded-[16px] border border-[var(--sussbury-border)] text-[14px] font-normal text-[var(--sussbury-text)] opacity-45"
              >
                <AppleIcon />
                Apple
                <span className="text-[11px]">· {c.comingSoon}</span>
              </button>
            </div>

            <div className="mt-6 text-center">
              <button
                type="button" onClick={() => {
                  setIsLogin(!isLogin);
                  setError(null);
                }}
                className="text-[13px] font-normal text-[var(--sussbury-text-muted)]">
                {isLogin ? (
                  <>
                    {c.noAccount}
                    <span className="font-normal text-[var(--sussbury-accent)] hover:underline">{c.signUp}</span>
                  </>
                ) : (
                  <>
                    {c.haveAccount}
                    <span className="font-normal text-[var(--sussbury-accent)] hover:underline">{ 'Sign In'}</span>
                  </>
                )}
              </button>
            </div>
          </div>

        </section>

        {/* The footer: where the legal text will live, and the six languages. */}
        <footer className="mt-8 flex flex-col items-center gap-3 lg:col-span-2">
          {/* The three pages do not exist yet. They are shown as links so the
              shape is right, and they do nothing on purpose until there is a
              page to open: a link that pretends to work is worse than none. */}
          <div className="flex items-center gap-3 text-[12px] text-[var(--sussbury-text-muted)]">
            <button type="button" className="hover:text-[var(--sussbury-text)]">{c.footerPrivacy}</button>
            <span aria-hidden="true">·</span>
            <button type="button" className="hover:text-[var(--sussbury-text)]">{c.footerTerms}</button>
            <span aria-hidden="true">·</span>
            <button type="button" className="hover:text-[var(--sussbury-text)]">{c.footerHelp}</button>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
          {/* Each language in its own name, the same six the settings screen
              lists. Spelling them in English made the footer the only place
              where French read "French". */}
          {LANGUAGES.map((entry) => (
            <button
              key={entry.id}
              type="button" onClick={() => onLanguageChange?.(entry.id)}
              className={`rounded-lg px-1.5 py-1 text-[11px] transition-colors ${
                language === entry.id
                  ? 'text-[var(--sussbury-accent)]' : 'text-[var(--sussbury-text-muted)] hover:text-[var(--sussbury-text)]'}`}
            >
              {entry.label}
            </button>
          ))}
          </div>
        </footer>
      </div>

      {/* Forgot Password Modal */}
      <AnimatePresence>
        {showForgotModal && (
          <div className="fixed inset-0 z-[1000] flex items-center justify-center p-6 bg-black/50 ">
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="w-full max-w-[420px] bg-[var(--sussbury-surface)] border border-[var(--sussbury-accent)]/15 rounded-[24px] p-8 md:p-10 relative">
              <button 
                onClick={() => setShowForgotModal(false)}
                className="absolute top-6 right-6 w-9 h-9 rounded-full bg-[var(--sussbury-surface)] flex items-center justify-center text-[var(--sussbury-text-muted)] hover:text-[var(--sussbury-accent)] transition-colors">
                <X className="w-5 h-5"/>
              </button>

              <div className="text-center space-y-4 mb-8">
                <div className="w-16 h-16 bg-[var(--sussbury-accent)]/10 rounded-full flex items-center justify-center mx-auto">
                  <Lock className="w-8 h-8 text-[var(--sussbury-accent)]"/>
                </div>
                <h3 className="text-2xl font-normal text-[var(--sussbury-text)]">
                  {c.resetTitle}
                </h3>
                <p className="text-[var(--sussbury-text-muted)] text-sm font-normal">
                  {c.resetBody}
                </p>
              </div>

              <div className="relative group mb-6">
                <input
                  type="email" className={`w-full h-[52px] rounded-[26px] bg-[var(--sussbury-surface)] border border-[var(--sussbury-border)] ${ 'ps-12 pe-4'} text-[15px] font-normal text-[var(--sussbury-text)] placeholder-[var(--sussbury-text-muted)] focus:outline-none focus:border-[var(--sussbury-accent)] focus:ring-[3px] focus:ring-[var(--sussbury-accent)]/10 transition-all`}
                  placeholder={c.email}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                <div className={`absolute top-[7px] ${ 'start-[7px]'} w-[38px] h-[38px] rounded-full bg-[var(--sussbury-surface)] flex items-center justify-center`}>
                  <Mail className="w-[18px] h-[18px] text-[var(--sussbury-text-muted)]"/>
                </div>
              </div>

              {resetSent && (
                <p className="mb-4 rounded-xl border border-[var(--sussbury-safe)]/30 bg-[var(--sussbury-safe)]/10 px-4 py-3 text-[13px] font-normal text-[var(--sussbury-safe-ink)]">
                  {c.resetSent}
                </p>
              )}

              <button
                onClick={async () => {
                  if (!email) return;
                  setIsLoading(true);
                  setError(null);
                  try {
                    await supabase.auth.resetPasswordForEmail(email, {
                      redirectTo: `${window.location.origin}/reset-password`
                    });
                    setError(null);
                    setResetSent(true);
                    setShowForgotModal(false);
                  } catch (err: any) {
                    setError(err.message);
                  } finally {
                    setIsLoading(false);
                  }
                }}
                className="w-full h-[52px] rounded-[26px] bg-[var(--sussbury-accent)] hover:brightness-105 text-[var(--sussbury-ground)] font-normal text-base transition-all flex items-center justify-center">
                {isLoading ? <Loader2 className="w-6 h-6 animate-spin"/> : c.resetSend}
              </button>
              
              <button 
                onClick={() => setShowForgotModal(false)}
                className="w-full mt-4 text-sm font-normal text-[var(--sussbury-text-muted)] hover:text-[var(--sussbury-accent)]">
                {c.resetBack}
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
