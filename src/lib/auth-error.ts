// Supabase answers in its own words: "Email not confirmed", "Password should be
// at least 8 characters", "Auth session missing!". None of those are a sentence
// a person can act on, and none of them are Arabic. This turns the real error
// into one line in the language the app is speaking, and keeps the raw text in
// the console for us.

export type AuthErrorKind =
  | 'invalid'
  | 'rate'
  | 'network'
  | 'notConfirmed'
  | 'expired'
  | 'weakPassword'
  | 'samePassword'
  | 'unknown';

const TEXT: Record<'ar' | 'en' | 'fr' | 'es' | 'de' | 'nl', Record<AuthErrorKind, string>> = {
  ar: {
    invalid: 'البريد الإلكتروني أو كلمة المرور غير صحيحة.',
    rate: 'محاولات كثيرة في وقت قصير. انتظر دقيقة ثم أعد المحاولة.',
    network: 'تعذر الوصول إلى الخادم. تحقق من اتصالك ثم أعد المحاولة.',
    notConfirmed: 'لم يتم تأكيد بريدك الإلكتروني بعد. افتح الرابط الذي أرسلناه إلى بريدك ثم أعد المحاولة.',
    expired: 'انتهت صلاحية الرابط. اطلب رابطاً جديداً من التطبيق ثم افتحه من هنا.',
    weakPassword: 'كلمة المرور قصيرة. استخدم 8 أحرف على الأقل.',
    samePassword: 'اختر كلمة مرور مختلفة عن كلمة المرور الحالية.',
    unknown: 'تعذر إتمام العملية. أعد المحاولة بعد قليل.',
  },
  en: {
    invalid: 'That email and password do not match.',
    rate: 'Too many attempts. Wait a minute and try again.',
    network: 'We could not reach the server. Check your connection and try again.',
    notConfirmed: 'Your email address is not confirmed yet. Open the link we sent you, then try again.',
    expired: 'That link has expired. Ask for a new one from the app, then open it here.',
    weakPassword: 'That password is too short. Use at least 8 characters.',
    samePassword: 'Choose a password different from your current one.',
    unknown: 'That did not go through. Try again in a moment.',
  },
  fr: {
    invalid: 'Cette adresse e-mail et ce mot de passe ne correspondent pas.',
    rate: 'Trop de tentatives. Attendez une minute et réessayez.',
    network: 'Le serveur est injoignable. Vérifiez votre connexion et réessayez.',
    notConfirmed: 'Votre adresse e-mail n’est pas encore confirmée. Ouvrez le lien que nous vous avons envoyé, puis réessayez.',
    expired: 'Ce lien a expiré. Demandez-en un nouveau dans l’application, puis ouvrez-le ici.',
    weakPassword: 'Ce mot de passe est trop court. Utilisez au moins 8 caractères.',
    samePassword: 'Choisissez un mot de passe différent de l’actuel.',
    unknown: 'L’opération n’a pas abouti. Réessayez dans un instant.',
  },
  es: {
    invalid: 'Ese correo y esa contraseña no coinciden.',
    rate: 'Demasiados intentos. Espera un minuto y vuelve a intentarlo.',
    network: 'No se pudo llegar al servidor. Comprueba tu conexión y vuelve a intentarlo.',
    notConfirmed: 'Tu correo aún no está confirmado. Abre el enlace que te enviamos y vuelve a intentarlo.',
    expired: 'Ese enlace ha caducado. Pide uno nuevo desde la aplicación y ábrelo aquí.',
    weakPassword: 'Esa contraseña es demasiado corta. Usa al menos 8 caracteres.',
    samePassword: 'Elige una contraseña distinta de la actual.',
    unknown: 'No se completó. Inténtalo de nuevo en un momento.',
  },
  de: {
    invalid: 'Diese E-Mail-Adresse und dieses Passwort passen nicht zusammen.',
    rate: 'Zu viele Versuche. Warte eine Minute und versuch es erneut.',
    network: 'Der Server war nicht erreichbar. Prüf deine Verbindung und versuch es erneut.',
    notConfirmed: 'Deine E-Mail-Adresse ist noch nicht bestätigt. Öffne den Link, den wir geschickt haben, und versuch es dann erneut.',
    expired: 'Dieser Link ist abgelaufen. Fordere in der App einen neuen an und öffne ihn hier.',
    weakPassword: 'Dieses Passwort ist zu kurz. Verwende mindestens 8 Zeichen.',
    samePassword: 'Wähle ein anderes Passwort als das jetzige.',
    unknown: 'Das hat nicht geklappt. Versuch es gleich noch einmal.',
  },
  nl: {
    invalid: 'Dat e-mailadres en dat wachtwoord horen niet bij elkaar.',
    rate: 'Te veel pogingen. Wacht een minuut en probeer het opnieuw.',
    network: 'De server was niet bereikbaar. Controleer je verbinding en probeer het opnieuw.',
    notConfirmed: 'Je e-mailadres is nog niet bevestigd. Open de link die we stuurden en probeer het daarna opnieuw.',
    expired: 'Die link is verlopen. Vraag er een nieuwe aan in de app en open die hier.',
    weakPassword: 'Dat wachtwoord is te kort. Gebruik minstens 8 tekens.',
    samePassword: 'Kies een ander wachtwoord dan het huidige.',
    unknown: 'Dat is niet gelukt. Probeer het zo opnieuw.',
  },
};

const rawOf = (err: unknown): string => {
  const e = err as { message?: string; code?: string; error_code?: string; status?: number; name?: string };
  return [e?.message, e?.code, e?.error_code, e?.name].filter(Boolean).join(' ').toLowerCase();
};

export function authErrorKind(err: unknown): AuthErrorKind {
  const e = err as { status?: number; name?: string };
  const raw = rawOf(err);
  const status = Number(e?.status ?? 0);

  // A request that never reached the server looks like this in a browser and on
  // a phone; the person needs to hear "check your connection", not "server".
  if (/failed to fetch|networkerror|network request failed|load failed|timeout|timed out|err_internet|err_network/.test(raw)) {
    return 'network';
  }
  if (/email not confirmed|email_not_confirmed/.test(raw)) return 'notConfirmed';
  if (/expired|invalid.*token|token.*(expired|invalid)|otp_expired|flow_state|auth session missing|session_not_found/.test(raw)) {
    return 'expired';
  }
  if (/password should be at least|password.*(too short|length)|weak_password|password_too_short/.test(raw)) {
    return 'weakPassword';
  }
  if (/should be different from the old|same_password/.test(raw)) return 'samePassword';
  if (status === 429 || /rate limit|too many|over_email_send_rate_limit|over_request_rate_limit/.test(raw)) {
    return 'rate';
  }
  if (status === 0) return 'network';
  if (/invalid|credential/.test(raw)) return 'invalid';
  return 'unknown';
}

export function authErrorText(err: unknown, language?: string): string {
  // The raw text stays here, in the console, and never on the screen.
  console.error('Auth error:', (err as { message?: string })?.message ?? err);
  const kind = authErrorKind(err);
  return TEXT[language === 'Arabic' ? 'ar' : 'en'][kind];
}
