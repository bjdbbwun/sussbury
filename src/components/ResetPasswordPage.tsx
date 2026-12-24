import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import supabase from '../lib/supabase';
import { authErrorText } from '../lib/auth-error';
import { isRtl, type Language } from '../i18n';
import { DoneCard, ErrorRow, Field, PageHeading, PrimaryButton, PublicShell } from './login-v3/page';
import { GOLD_LIGHT, MUTED } from './login-v3/tokens';
import { Icon } from './system/Icon';

// The page a password-reset email lands on. It was the last screen still built
// on the old blue palette, so it is written here on the same parts as the
// sign-in screen: one ground, one card shape, one green for the one action.
const COPY = {
  English: {
    done: 'Your password is updated',
    doneBody: 'Taking you back to sign in.',
    title: 'Set a new password',
    body: 'Enter your new password twice, at least 8 characters.',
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
    back: 'Back to sign in',
  },
  Arabic: {
    done: 'تم تحديث كلمة المرور',
    doneBody: 'سنعيدك إلى صفحة الدخول.',
    title: 'ضع كلمة مرور جديدة',
    body: 'اكتب كلمة المرور الجديدة مرتين، بـ8 أحرف على الأقل.',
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
    back: 'العودة إلى الدخول',
  },
  French: {
    done: 'Votre mot de passe est mis à jour',
    doneBody: 'Retour à la connexion.',
    title: 'Définir un nouveau mot de passe',
    body: 'Entrez votre nouveau mot de passe deux fois, au moins 8 caractères.',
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
    back: 'Retour à la connexion',
  },
  German: {
    done: 'Dein Passwort ist aktualisiert',
    doneBody: 'Zurück zur Anmeldung.',
    title: 'Neues Passwort festlegen',
    body: 'Gib dein neues Passwort zweimal ein, mindestens 8 Zeichen.',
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
    back: 'Zurück zur Anmeldung',
  },
  Spanish: {
    done: 'Tu contraseña está actualizada',
    doneBody: 'Volvemos al inicio de sesión.',
    title: 'Poner una contraseña nueva',
    body: 'Escribe la contraseña nueva dos veces, al menos 8 caracteres.',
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
    back: 'Volver al acceso',
  },
  Dutch: {
    done: 'Je wachtwoord is bijgewerkt',
    doneBody: 'We sturen je terug naar inloggen.',
    title: 'Nieuw wachtwoord instellen',
    body: 'Vul je nieuwe wachtwoord twee keer in, minstens 8 tekens.',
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
    back: 'Terug naar inloggen',
  },
};

export const ResetPasswordPage = ({ language = 'Arabic' }: { dark?: boolean; language?: string }) => {
  const c = (COPY as Record<string, typeof COPY.English>)[language] ?? COPY.English;
  const rtl = isRtl(language as Language);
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
      const { error: resetError } = await supabase.auth.updateUser({ password });
      if (resetError) throw resetError;
      setSuccess(true);
      setTimeout(() => navigate('/'), 3000);
    } catch (err: any) {
      setError(authErrorText(err, language));
    } finally {
      setIsLoading(false);
    }
  };

  const eye = (
    <button
      type="button"
      onClick={() => setShowPassword((value) => !value)}
      aria-label={showPassword ? c.hide : c.show}
      className="flex h-9 w-9 items-center justify-center rounded-full"
      style={{ color: MUTED }}
    >
      <Icon name={showPassword ? 'visibility_off' : 'visibility'} size={18} />
    </button>
  );

  return (
    <PublicShell language={language as Language} back="/" backLabel={c.back} centre>
      {success ? (
        <DoneCard title={c.done} body={c.doneBody} />
      ) : linkState === 'checking' ? (
        <div className="flex flex-col items-center gap-3 py-8 text-center">
          <span className="h-6 w-6 animate-spin rounded-full border-2 border-current border-t-transparent" style={{ color: MUTED }} />
          <p className="text-[13px]" style={{ color: MUTED }}>{c.checking}</p>
        </div>
      ) : linkState === 'expired' ? (
        <div className="text-center">
          <span
            className="mx-auto flex h-14 w-14 items-center justify-center rounded-full"
            style={{ background: 'rgba(224,90,107,0.12)', border: '1px solid rgba(224,90,107,0.30)' }}
          >
            <Icon name="schedule" size={26} color="#E05A6B" />
          </span>
          <h1 className="mt-4 text-[19px] font-semibold" style={{ letterSpacing: 0 }}>{c.expiredTitle}</h1>
          <p className="mx-auto mt-2 max-w-[36ch] text-[13px] leading-relaxed" style={{ color: MUTED }}>{c.expiredBody}</p>
          <Link to="/forgot-password" className="mt-5 block">
            <span
              className="flex h-[50px] w-full items-center justify-center rounded-[14px] text-[15px] font-semibold"
              style={{ background: 'linear-gradient(135deg, #7BF0C4 0%, #3DDC97 46%, #17A473 100%)', color: '#04140D', boxShadow: '0 20px 44px -24px rgba(61,220,151,0.55)' }}
            >
              {c.expiredCta}
            </span>
          </Link>
        </div>
      ) : (
        <>
          <PageHeading title={c.title} body={c.body} shield={false} />
          <form onSubmit={handleReset} className="mt-5 space-y-2.5">
            <Field label={c.password} value={password} onChange={setPassword} type={showPassword ? 'text' : 'password'} autoComplete="new-password" trailing={eye} />
            <Field label={c.confirm} value={confirmPassword} onChange={setConfirmPassword} type={showPassword ? 'text' : 'password'} autoComplete="new-password" />
            {error ? <ErrorRow text={error} /> : null}
            <div className="pt-1">
              <PrimaryButton label={c.submit} busy={isLoading} />
            </div>
          </form>
          <p className="mt-4 text-center text-[12px]" style={{ color: MUTED }}>
            <Link to="/" className="font-semibold" style={{ color: GOLD_LIGHT }}>{c.back}</Link>
          </p>
        </>
      )}
    </PublicShell>
  );
};
