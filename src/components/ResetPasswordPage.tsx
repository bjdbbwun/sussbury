import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Lock, Eye, EyeOff, Loader2, CheckCircle2 } from 'lucide-react';
import supabase from '../lib/supabase';
import { authErrorText } from '../lib/auth-error';
import { useNavigate } from 'react-router-dom';

// The page a password-reset email lands on. It was the last screen still built
// on the old blue palette - blue links, a white card floating on a coloured
// gradient, pill inputs and a shadow - so it is written here on the tokens the
// rest of the app uses: one flat surface, one jade primary, no gradients.
const COPY = {
  English: {
    tagline: 'Check before you trust',
    done: 'Your password is updated',
    doneBody: 'Taking you back to sign in.',
    title: 'Set a new password',
    body: 'Enter your new password twice.',
    password: 'New password',
    confirm: 'Confirm password',
    submit: 'Update password',
    show: 'Show password',
    hide: 'Hide password',
    mismatch: 'The two passwords are not the same.',
    short: 'Use at least 8 characters for your password.',
    checking: 'Checking…',
    expiredTitle: 'That link is no longer valid',
    expiredBody: 'This link has expired (links are valid for one hour) or has already been used.',
    expiredCta: 'Ask for a new link',
  },
  Arabic: {
    tagline: 'تحقق قبل أن تثق',
    done: 'تم تحديث كلمة المرور',
    doneBody: 'سنعيدك إلى صفحة الدخول.',
    title: 'ضع كلمة مرور جديدة',
    body: 'اكتب كلمة المرور الجديدة مرتين.',
    password: 'كلمة المرور الجديدة',
    confirm: 'تأكيد كلمة المرور',
    submit: 'تحديث كلمة المرور',
    show: 'إظهار كلمة المرور',
    hide: 'إخفاء كلمة المرور',
    mismatch: 'كلمتا المرور غير متطابقتين.',
    short: 'استخدم 8 أحرف على الأقل لكلمة المرور.',
    checking: 'جارٍ التحقق…',
    expiredTitle: 'انتهت صلاحية الرابط',
    expiredBody: 'هذا الرابط لم يعد صالحاً: انتهت صلاحيته (الروابط صالحة لمدة ساعة) أو استُعمل من قبل.',
    expiredCta: 'اطلب رابطاً جديداً',
  },
  French: {
    tagline: 'Vérifiez avant de faire confiance',
    done: 'Votre mot de passe est mis à jour',
    doneBody: 'Retour à la connexion.',
    title: 'Définir un nouveau mot de passe',
    body: 'Entrez votre nouveau mot de passe deux fois.',
    password: 'Nouveau mot de passe',
    confirm: 'Confirmer le mot de passe',
    submit: 'Mettre à jour le mot de passe',
    show: 'Afficher le mot de passe',
    hide: 'Masquer le mot de passe',
    mismatch: 'Les deux mots de passe ne sont pas identiques.',
    short: 'Utilisez au moins 8 caractères pour votre mot de passe.',
    checking: 'Vérification…',
    expiredTitle: 'Ce lien n’est plus valable',
    expiredBody: 'Ce lien a expiré (les liens sont valables une heure) ou a déjà servi.',
    expiredCta: 'Demander un nouveau lien',
  },
  German: {
    tagline: 'Prüfen, bevor du vertraust',
    done: 'Dein Passwort ist aktualisiert',
    doneBody: 'Zurück zur Anmeldung.',
    title: 'Neues Passwort festlegen',
    body: 'Gib dein neues Passwort zweimal ein.',
    password: 'Neues Passwort',
    confirm: 'Passwort bestätigen',
    submit: 'Passwort aktualisieren',
    show: 'Passwort anzeigen',
    hide: 'Passwort verbergen',
    mismatch: 'Die beiden Passwörter sind nicht gleich.',
    short: 'Verwende mindestens 8 Zeichen für dein Passwort.',
    checking: 'Wird geprüft…',
    expiredTitle: 'Dieser Link ist nicht mehr gültig',
    expiredBody: 'Dieser Link ist abgelaufen (Links sind eine Stunde gültig) oder wurde schon benutzt.',
    expiredCta: 'Neuen Link anfordern',
  },
  Spanish: {
    tagline: 'Comprueba antes de confiar',
    done: 'Tu contraseña está actualizada',
    doneBody: 'Volvemos al inicio de sesión.',
    title: 'Poner una contraseña nueva',
    body: 'Escribe la contraseña nueva dos veces.',
    password: 'Contraseña nueva',
    confirm: 'Confirmar contraseña',
    submit: 'Actualizar la contraseña',
    show: 'Mostrar la contraseña',
    hide: 'Ocultar la contraseña',
    mismatch: 'Las dos contraseñas no coinciden.',
    short: 'Usa al menos 8 caracteres para tu contraseña.',
    checking: 'Comprobando…',
    expiredTitle: 'Ese enlace ya no es válido',
    expiredBody: 'Este enlace ha caducado (los enlaces valen una hora) o ya se ha usado.',
    expiredCta: 'Pedir un enlace nuevo',
  },
  Dutch: {
    tagline: 'Controleer voordat je vertrouwt',
    done: 'Je wachtwoord is bijgewerkt',
    doneBody: 'We sturen je terug naar inloggen.',
    title: 'Nieuw wachtwoord instellen',
    body: 'Vul je nieuwe wachtwoord twee keer in.',
    password: 'Nieuw wachtwoord',
    confirm: 'Wachtwoord bevestigen',
    submit: 'Wachtwoord bijwerken',
    show: 'Wachtwoord tonen',
    hide: 'Wachtwoord verbergen',
    mismatch: 'De twee wachtwoorden zijn niet gelijk.',
    short: 'Gebruik minstens 8 tekens voor je wachtwoord.',
    checking: 'Bezig met controleren…',
    expiredTitle: 'Die link is niet meer geldig',
    expiredBody: 'Deze link is verlopen (links zijn een uur geldig) of al gebruikt.',
    expiredCta: 'Vraag een nieuwe link aan',
  },
};

export const ResetPasswordPage = ({ dark = true, language = 'Arabic' }: { dark?: boolean; language?: string }) => {
  const c = (COPY as Record<string, typeof COPY.English>)[language] ?? COPY.English;
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const navigate = useNavigate();

  // A reset link carries a session. Without one there is nothing this page can
  // do: the link expired (an hour) or was already used. It used to show the
  // form anyway, so the person filled it twice and then read a raw error.
  const [linkState, setLinkState] = useState<'checking' | 'ready' | 'expired'>('checking');

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const decide = (hasSession: boolean) => {
      if (!cancelled) setLinkState(hasSession ? 'ready' : 'expired');
    };
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) return decide(true);
      // detectSessionInUrl may still be reading the link on the first paint.
      timer = setTimeout(() => {
        supabase.auth.getSession().then(({ data }) => decide(Boolean(data.session)));
      }, 900);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) decide(true);
    });
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      subscription.unsubscribe();
    };
  }, []);

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password || password !== confirmPassword) {
      setError(c.mismatch);
      return;
    }
    if (password.length < 8) {
      setError(c.short);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      setSuccess(true);
      setTimeout(() => navigate('/'), 3000);
    } catch (err: any) {
      setError(authErrorText(err, language));
    } finally {
      setIsLoading(false);
    }
  };

  const field =
    'w-full rounded-[22px] border border-[var(--sussbury-border)] bg-[var(--sussbury-surface)] py-3.5 text-[15px] font-normal text-[var(--sussbury-text)] placeholder:text-[var(--sussbury-text-muted)] focus:outline-none focus:border-[var(--sussbury-accent)]';

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--sussbury-ground)] px-4 py-10 text-[var(--sussbury-text)]" dir={language === 'Arabic' ? 'rtl' : 'ltr'}>
      <div className="w-full max-w-[420px]">
        <div className="mb-6 flex flex-col items-center text-center">
          {/* The same mark, name and line as the sign-in screen. */}
          <img
            src={dark ? '/brand/v2/mark-light.png' : '/brand/v2/mark.png'}
            alt=""
            width={56}
            height={58}
            className="h-auto w-[56px] select-none"
          />
          <p className="mt-3 text-[22px] font-semibold tracking-tight">{language === 'Arabic' ? 'سسبري' : 'Sussbury'}</p>
          <p className="mt-1.5 text-xs text-[var(--sussbury-text-muted)]">{c.tagline}</p>
        </div>

        <div className="rounded-[22px] border border-[var(--sussbury-border)] bg-[var(--sussbury-surface)] p-5 sm:p-7">
          {success ? (
            <div className="py-6 text-center">
              <CheckCircle2 className="mx-auto mb-4 h-9 w-9 text-[var(--sussbury-safe-ink)]" />
              <h1 className="text-[23px] font-normal leading-tight tracking-tight">
                {c.done}
              </h1>
              <p className="mt-1.5 text-[13px] font-normal leading-relaxed text-[var(--sussbury-text-muted)]">
                {c.doneBody}
              </p>
            </div>
          ) : linkState === 'checking' ? (
            <div className="flex flex-col items-center gap-3 py-10 text-center">
              <Loader2 className="h-6 w-6 animate-spin text-[var(--sussbury-text-muted)]" />
              <p className="text-[13px] text-[var(--sussbury-text-muted)]">{c.checking}</p>
            </div>
          ) : linkState === 'expired' ? (
            <div className="py-4 text-center">
              <h1 className="text-[21px] font-normal leading-tight tracking-tight">{c.expiredTitle}</h1>
              <p className="mt-2 text-[13px] font-normal leading-relaxed text-[var(--sussbury-text-muted)]">
                {c.expiredBody}
              </p>
              <Link
                to="/forgot-password"
                className="mt-5 inline-flex h-12 w-full items-center justify-center rounded-[22px] bg-[var(--sussbury-accent)] text-[15px] font-normal text-[var(--sussbury-ground)]"
              >
                {c.expiredCta}
              </Link>
            </div>
          ) : (
            <>
              <div className="mb-5">
                <h1 className="text-[23px] font-normal leading-tight tracking-tight">
                  {c.title}
                </h1>
                <p className="mt-1.5 text-[13px] font-normal leading-relaxed text-[var(--sussbury-text-muted)]">
                  {c.body}
                </p>
              </div>

              <form onSubmit={handleReset} className="space-y-3">
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--sussbury-text-muted)] ltr:left-4 rtl:right-4" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    className={`${field} ltr:pl-11 ltr:pr-11 rtl:pr-11 rtl:pl-11`}
                    placeholder={c.password}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? c.hide : c.show}
                    className="absolute top-1/2 h-9 w-9 -translate-y-1/2 rounded-full text-[var(--sussbury-text-muted)] hover:text-[var(--sussbury-text)] ltr:right-2 rtl:left-2"
                  >
                    {showPassword ? <EyeOff className="mx-auto h-5 w-5" /> : <Eye className="mx-auto h-5 w-5" />}
                  </button>
                </div>

                <div className="relative">
                  <Lock className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--sussbury-text-muted)] ltr:left-4 rtl:right-4" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    className={`${field} ltr:pl-11 rtl:pr-11`}
                    placeholder={c.confirm}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    autoComplete="new-password"
                  />
                </div>

                {error && (
                  <p className="rounded-xl border border-[var(--sussbury-danger)]/40 bg-[var(--sussbury-danger)]/10 px-4 py-3 text-[13px] font-normal text-[var(--sussbury-danger-ink)]">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={isLoading}
                  className="mt-1 flex h-12 w-full items-center justify-center rounded-[22px] bg-[var(--sussbury-accent)] text-[15px] font-normal text-[var(--sussbury-ground)] transition-opacity disabled:opacity-60"
                >
                  {isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : c.submit}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
