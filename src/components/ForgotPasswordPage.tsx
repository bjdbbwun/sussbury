import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, Loader2, CheckCircle2 } from 'lucide-react';
import supabase from '../lib/supabase';
import { authErrorKind, authErrorText } from '../lib/auth-error';

// The screen the sign-in page was missing: the one that sends the reset link.
// Until now "forgot password" went straight to the page that sets a new
// password, which cannot work without a session, so a person who forgot their
// password on the web had no way back in.
//
// One address, one button. The answer is the same sentence whether or not the
// address has an account: this page never says which addresses are registered.
const COPY = {
  English: {
    tagline: 'Check before you trust',
    title: 'Reset your password',
    body: 'Write your email address and we will send you a link to set a new password.',
    email: 'Email address',
    submit: 'Send the link',
    sent: 'If this address has an account, we have sent it a link to reset the password. The link is valid for one hour.',
    needEmail: 'Write your email address first.',
    back: 'Back to sign in',
  },
  Arabic: {
    tagline: 'تحقق قبل أن تثق',
    title: 'إعادة تعيين كلمة المرور',
    body: 'اكتب بريدك الإلكتروني وسنرسل إليك رابطاً لتعيين كلمة مرور جديدة.',
    email: 'البريد الإلكتروني',
    submit: 'أرسل الرابط',
    sent: 'إذا كان لهذا البريد حساب، فقد أرسلنا إليه رابطاً لإعادة تعيين كلمة المرور. الرابط صالح لمدة ساعة.',
    needEmail: 'اكتب بريدك الإلكتروني أولاً.',
    back: 'العودة إلى الدخول',
  },
  French: {
    tagline: 'Vérifiez avant de faire confiance',
    title: 'Réinitialiser votre mot de passe',
    body: 'Écrivez votre adresse e-mail et nous vous enverrons un lien pour définir un nouveau mot de passe.',
    email: 'Adresse e-mail',
    submit: 'Envoyer le lien',
    sent: 'Si un compte existe pour cette adresse, nous lui avons envoyé un lien pour réinitialiser le mot de passe. Le lien est valable une heure.',
    needEmail: 'Écrivez d’abord votre adresse e-mail.',
    back: 'Retour à la connexion',
  },
  German: {
    tagline: 'Prüfen, bevor du vertraust',
    title: 'Passwort zurücksetzen',
    body: 'Gib deine E-Mail-Adresse ein, und wir schicken dir einen Link für ein neues Passwort.',
    email: 'E-Mail-Adresse',
    submit: 'Link senden',
    sent: 'Wenn zu dieser Adresse ein Konto gehört, haben wir ihr einen Link zum Zurücksetzen des Passworts geschickt. Der Link ist eine Stunde gültig.',
    needEmail: 'Gib zuerst deine E-Mail-Adresse ein.',
    back: 'Zurück zur Anmeldung',
  },
  Spanish: {
    tagline: 'Verifica antes de confiar',
    title: 'Restablecer la contraseña',
    body: 'Escribe tu correo electrónico y te enviaremos un enlace para poner una contraseña nueva.',
    email: 'Correo electrónico',
    submit: 'Enviar el enlace',
    sent: 'Si esta dirección tiene una cuenta, le hemos enviado un enlace para restablecer la contraseña. El enlace vale una hora.',
    needEmail: 'Escribe primero tu correo electrónico.',
    back: 'Volver al acceso',
  },
  Dutch: {
    tagline: 'Controleer voordat je vertrouwt',
    title: 'Wachtwoord opnieuw instellen',
    body: 'Vul je e-mailadres in, dan sturen we je een link om een nieuw wachtwoord te kiezen.',
    email: 'E-mailadres',
    submit: 'Link versturen',
    sent: 'Als dit adres een account heeft, hebben we er een link naartoe gestuurd om het wachtwoord opnieuw in te stellen. De link is een uur geldig.',
    needEmail: 'Vul eerst je e-mailadres in.',
    back: 'Terug naar inloggen',
  },
};

export const ForgotPasswordPage = ({ dark = true, language = 'Arabic' }: { dark?: boolean; language?: string }) => {
  const c = (COPY as Record<string, typeof COPY.English>)[language] ?? COPY.English;
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!email.trim()) {
      setError(c.needEmail);
      return;
    }
    setBusy(true);
    try {
      const { error: authError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      // An unknown address is not an error here: Supabase answers the same way
      // for both, and so does this screen.
      if (authError) {
        const kind = authErrorKind(authError);
        // Transport and rate problems are about the request, not the address,
        // so they are the only ones that say something different.
        if (kind === 'network' || kind === 'rate') throw authError;
      }
      setSent(true);
    } catch (err) {
      setError(authErrorText(err, language));
    } finally {
      setBusy(false);
    }
  };

  const field =
    'w-full rounded-[22px] border border-[var(--sussbury-border)] bg-[var(--sussbury-surface)] py-3.5 text-[15px] font-normal text-[var(--sussbury-text)] placeholder:text-[var(--sussbury-text-muted)] focus:outline-none focus:border-[var(--sussbury-accent)]';

  return (
    <div
      className="flex min-h-screen items-center justify-center bg-[var(--sussbury-ground)] px-4 py-10 text-[var(--sussbury-text)]"
      dir={language === 'Arabic' ? 'rtl' : 'ltr'}
    >
      <div className="w-full max-w-[420px]">
        <div className="mb-6 flex flex-col items-center text-center">
          <img
            src={dark ? '/brand/v2/mark-light.png' : '/brand/v2/mark.png'}
            alt=""
            width={56}
            height={58}
            className="h-auto w-[56px] select-none"
          />
          <p className="mt-3 text-[22px] font-semibold tracking-tight">{language === 'Arabic' ? 'سوسبري' : 'Sussbury'}</p>
          <p className="mt-1.5 text-xs text-[var(--sussbury-text-muted)]">{c.tagline}</p>
        </div>

        <div className="rounded-[22px] border border-[var(--sussbury-border)] bg-[var(--sussbury-surface)] p-5 sm:p-7">
          {sent ? (
            <div className="py-4 text-center">
              <CheckCircle2 className="mx-auto mb-4 h-9 w-9 text-[var(--sussbury-safe-ink)]" />
              <h1 className="text-[21px] font-normal leading-tight tracking-tight">{c.title}</h1>
              <p className="mt-2 text-[13px] font-normal leading-relaxed text-[var(--sussbury-text-muted)]">{c.sent}</p>
              <Link
                to="/"
                className="mt-5 inline-block text-[13px] font-normal text-[var(--sussbury-accent)] hover:underline"
              >
                {c.back}
              </Link>
            </div>
          ) : (
            <>
              <div className="mb-5">
                <h1 className="text-[23px] font-normal leading-tight tracking-tight">{c.title}</h1>
                <p className="mt-1.5 text-[13px] font-normal leading-relaxed text-[var(--sussbury-text-muted)]">{c.body}</p>
              </div>

              <form onSubmit={submit} className="space-y-3">
                <div className="relative">
                  <Mail className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--sussbury-text-muted)] ltr:left-4 rtl:right-4" />
                  <input
                    type="email"
                    className={`${field} ltr:pl-11 rtl:pr-11`}
                    placeholder={c.email}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    dir="ltr"
                  />
                </div>

                {error && (
                  <p className="rounded-xl border border-[var(--sussbury-danger)]/40 bg-[var(--sussbury-danger)]/10 px-4 py-3 text-[13px] font-normal text-[var(--sussbury-danger-ink)]">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="flex h-12 w-full items-center justify-center rounded-[22px] bg-[var(--sussbury-accent)] text-[15px] font-normal text-[var(--sussbury-ground)] transition-opacity disabled:opacity-60"
                >
                  {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : c.submit}
                </button>
              </form>

              <Link
                to="/"
                className="mt-4 block text-center text-[13px] font-normal text-[var(--sussbury-text-muted)] hover:text-[var(--sussbury-accent)]"
              >
                {c.back}
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
