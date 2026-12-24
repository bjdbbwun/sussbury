import React, { useState } from 'react';
import supabase from '../lib/supabase';
import { authErrorKind, authErrorText } from '../lib/auth-error';
import { isRtl, type Language } from '../i18n';
import { DoneCard, ErrorRow, Field, PageHeading, PrimaryButton, PublicShell } from './login-v3/page';
import { GOLD_LIGHT, MUTED } from './login-v3/tokens';
import { Link } from 'react-router-dom';

// The screen the sign-in page was missing: the one that sends the reset link.
// Until now "forgot password" went straight to the page that sets a new
// password, which cannot work without a session, so a person who forgot their
// password on the web had no way back in.
//
// One address, one button. The answer is the same sentence whether or not the
// address has an account: this page never says which addresses are registered.
const COPY = {
  English: {
    title: 'Reset your password',
    body: 'Write your email address and we will send you a link to set a new password.',
    email: 'Email address',
    submit: 'Send the link',
    sentTitle: 'Check your email',
    sent: 'If this address has an account, we have sent it a link to reset the password. The link is valid for one hour.',
    needEmail: 'Write your email address first.',
    back: 'Back to sign in',
  },
  Arabic: {
    title: 'إعادة تعيين كلمة المرور',
    body: 'اكتب بريدك الإلكتروني وسنرسل إليك رابطاً لتعيين كلمة مرور جديدة.',
    email: 'البريد الإلكتروني',
    submit: 'أرسل الرابط',
    sentTitle: 'تحقّق من بريدك الإلكتروني',
    sent: 'إذا كان لهذا البريد حساب، فقد أرسلنا إليه رابطاً لإعادة تعيين كلمة المرور. الرابط صالح لمدة ساعة.',
    needEmail: 'اكتب بريدك الإلكتروني أولاً.',
    back: 'العودة إلى الدخول',
  },
  French: {
    title: 'Réinitialiser votre mot de passe',
    body: 'Écrivez votre adresse e-mail et nous vous enverrons un lien pour définir un nouveau mot de passe.',
    email: 'Adresse e-mail',
    submit: 'Envoyer le lien',
    sentTitle: 'Vérifiez votre e-mail',
    sent: 'Si un compte existe pour cette adresse, nous lui avons envoyé un lien pour réinitialiser le mot de passe. Le lien est valable une heure.',
    needEmail: 'Écrivez d’abord votre adresse e-mail.',
    back: 'Retour à la connexion',
  },
  German: {
    title: 'Passwort zurücksetzen',
    body: 'Gib deine E-Mail-Adresse ein, und wir schicken dir einen Link für ein neues Passwort.',
    email: 'E-Mail-Adresse',
    submit: 'Link senden',
    sentTitle: 'Prüf deine E-Mails',
    sent: 'Wenn zu dieser Adresse ein Konto gehört, haben wir ihr einen Link zum Zurücksetzen des Passworts geschickt. Der Link ist eine Stunde gültig.',
    needEmail: 'Gib zuerst deine E-Mail-Adresse ein.',
    back: 'Zurück zur Anmeldung',
  },
  Spanish: {
    title: 'Restablecer la contraseña',
    body: 'Escribe tu correo electrónico y te enviaremos un enlace para poner una contraseña nueva.',
    email: 'Correo electrónico',
    submit: 'Enviar el enlace',
    sentTitle: 'Revisa tu correo',
    sent: 'Si esta dirección tiene una cuenta, le hemos enviado un enlace para restablecer la contraseña. El enlace vale una hora.',
    needEmail: 'Escribe primero tu correo electrónico.',
    back: 'Volver al acceso',
  },
  Dutch: {
    title: 'Wachtwoord opnieuw instellen',
    body: 'Vul je e-mailadres in, dan sturen we je een link om een nieuw wachtwoord te kiezen.',
    email: 'E-mailadres',
    submit: 'Link versturen',
    sentTitle: 'Controleer je e-mail',
    sent: 'Als dit adres een account heeft, hebben we er een link naartoe gestuurd om het wachtwoord opnieuw in te stellen. De link is een uur geldig.',
    needEmail: 'Vul eerst je e-mailadres in.',
    back: 'Terug naar inloggen',
  },
};

export const ForgotPasswordPage = ({ language = 'Arabic' }: { dark?: boolean; language?: string }) => {
  const c = (COPY as Record<string, typeof COPY.English>)[language] ?? COPY.English;
  const rtl = isRtl(language as Language);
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

  const back = (
    <Link to="/" className="text-[12.5px] font-semibold" style={{ color: GOLD_LIGHT }}>
      {c.back}
    </Link>
  );

  return (
    <PublicShell language={language as Language} back="/" backLabel={c.back} centre>
      {sent ? (
        <DoneCard title={c.sentTitle} body={c.sent} action={back} />
      ) : (
        <>
          <PageHeading title={c.title} body={c.body} />
          <form onSubmit={(event) => void submit(event)} className="mt-5 space-y-2.5">
            <Field label={c.email} value={email} onChange={setEmail} type="email" autoComplete="email" dir="ltr" />
            {error ? <ErrorRow text={error} /> : null}
            <div className="pt-1">
              <PrimaryButton label={c.submit} busy={busy} />
            </div>
          </form>
        </>
      )}
    </PublicShell>
  );
};
