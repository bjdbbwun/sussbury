import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import supabase from '../../lib/supabase';
import { AUTH, type AuthCopy } from '../auth/copy';
import { ACCENT, type Accent } from './accent';
import { CTA, FAINT, GOLD, GOLD_LIGHT, GoogleMark, INK, LangPill, MUTED, ShieldHalo, Wordmark, authErrorCopy, copyFor, useRtl, type LoginV3Props } from './shared';

/* ---------------------------------------------------------------------------
   Creating an account, drawn the same way as the sign-in screen (direction B):
   the shield held in the middle, one column of Origin UI fields under it.

   The auth call is the one the old AuthPage made, unchanged: signUp with
   full_name and role in the metadata, and the callback as the redirect.
--------------------------------------------------------------------------- */

export function SignUp({ language, onSuccess, onLanguageChange, accent = ACCENT }: LoginV3Props) {
  const c = copyFor(language);
  const rtl = useRtl(language);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [role, setRole] = useState<'guardian' | 'senior'>('guardian');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Set when sign-up succeeded but the account still needs the emailed link.
  // With email confirmation on, signUp returns no session, and calling
  // onSuccess() there left the person on the sign-in screen with no word about
  // the email they are waiting for.
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [focus, setFocus] = useState<string | null>(null);

  const fail = (message: string) => { setError(message); setBusy(false); };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!fullName.trim()) return fail(c.errName);
    if (!email.trim() || !password) return fail(c.errFill);
    // Only where a password is being set: an account made before this rule can
    // still sign in with what it has.
    if (password.length < 8) return fail(c.errShort);
    if (password !== confirm) return fail(c.errMismatchPass);
    setBusy(true);
    try {
      const { data, error: authError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: { full_name: fullName.trim(), role },
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (authError) throw authError;
      if (!data.session) {
        setSentTo(email.trim());
        setBusy(false);
        return;
      }
      onSuccess();
    } catch (err: any) {
      fail(authErrorCopy(err, c));
    }
  };

  const google = async () => {
    setBusy(true);
    setError(null);
    try {
      const { error: oauthError } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${window.location.origin}/auth/callback` } });
      if (oauthError) throw oauthError;
    } catch {
      fail(c.errOauth);
    }
  };

  const field = (key: string, label: string, value: string, set: (v: string) => void, type: string, autoComplete: string, ltr = false) => {
    const hot = focus === key;
    return (
      <label className="block">
        <span className="mb-1 block text-[11.5px]" style={{ color: MUTED }}>{label}</span>
        <input
          type={type}
          value={value}
          dir={ltr ? 'ltr' : undefined}
          autoComplete={autoComplete}
          onChange={(e) => set(e.target.value)}
          onFocus={() => setFocus(key)}
          onBlur={() => setFocus(null)}
          className="h-11 w-full rounded-[10px] px-3 text-[15px] outline-none"
          style={{
            color: INK,
            background: 'rgba(255,255,255,0.022)',
            border: `1px solid ${hot ? 'rgba(61,220,151,0.72)' : 'rgba(255,255,255,0.13)'}`,
            boxShadow: hot ? '0 0 0 3px rgba(61,220,151,0.14)' : 'none',
            transition: 'border-color 180ms ease, box-shadow 180ms ease',
          }}
        />
      </label>
    );
  };

  const chip = (value: 'guardian' | 'senior', label: string) => {
    const on = role === value;
    return (
      <button
        key={value}
        type="button"
        onClick={() => setRole(value)}
        aria-pressed={on}
        className="h-8 flex-1 rounded-[9px] text-[12px] font-medium"
        style={{
          color: on ? '#0A0F18' : MUTED,
          background: on ? CTA : 'rgba(255,255,255,0.03)',
          border: `1px solid ${on ? 'rgba(61,220,151,0.55)' : 'rgba(255,255,255,0.12)'}`,
        }}
      >
        {label}
      </button>
    );
  };

  return (
    <div
      dir={rtl ? 'rtl' : 'ltr'}
      className="relative min-h-[100dvh] w-full overflow-hidden"
      style={{ background: 'radial-gradient(52% 38% at 50% 16%, rgba(61,220,151,0.13) 0%, rgba(61,220,151,0) 70%), linear-gradient(180deg, #05090F 0%, #070C15 55%, #0A1420 100%)', color: INK, fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, -apple-system, 'Segoe UI', 'Noto Sans Arabic', Tahoma, sans-serif" }}
    >
      <div className="relative mx-auto flex min-h-[100dvh] w-full max-w-[430px] flex-col px-5 pb-4 pt-3 lg:max-w-[1060px] lg:px-8 lg:py-9">
        <header className="flex items-center justify-between">
          <Wordmark language={language} />
          <LangPill language={language} onLanguageChange={onLanguageChange} />
        </header>

        <div className="flex flex-1 flex-col items-center justify-center py-4 lg:py-0">
          <div className="w-full lg:max-w-[400px]">
            <div className="flex justify-center">
              <div className="lg:hidden"><ShieldHalo size={104} /></div>
              <div className="hidden lg:block"><ShieldHalo size={140} /></div>
            </div>

            <h1 className="mt-2 text-center text-[19px] font-semibold lg:mt-4 lg:text-[21px]" style={{ letterSpacing: 0 }}>
              {c.createTitle}
            </h1>

            {sentTo ? (
              <div
                role="status"
                className="mt-4 rounded-[14px] px-4 py-4 text-[13px] leading-relaxed"
                style={{ color: INK, background: 'rgba(61,220,151,0.07)', border: '1px solid rgba(61,220,151,0.28)' }}
              >
                <div className="text-[14.5px] font-semibold">
                  {{ ar: 'تحقق من بريدك', en: 'Check your email', fr: 'Vérifiez votre e-mail', es: 'Revisa tu correo', de: 'Prüfe deine E-Mail', nl: 'Controleer je e-mail' }[language] ?? 'Check your email'}
                </div>
                <p className="mt-1.5" style={{ color: MUTED }}>
                  {{ ar: 'أرسلنا رابط تأكيد إلى', en: 'We sent a confirmation link to', fr: 'Nous avons envoyé un lien de confirmation à', es: 'Enviamos un enlace de confirmación a', de: 'Wir haben einen Bestätigungslink geschickt an', nl: 'We stuurden een bevestigingslink naar' }[language] ?? 'We sent a confirmation link to'}{' '}
                  <span dir="ltr" className="font-semibold" style={{ color: INK }}>{sentTo}</span>
                </p>
                <p className="mt-2 text-[11.5px]" style={{ color: FAINT }}>
                  {{ ar: 'لم تجد الرسالة؟ تحقّق من مجلد الرسائل غير المرغوب فيها، ثم سجّل الدخول بعد التأكيد.', en: "Don't see it? Check the spam folder, then sign in once you've confirmed.", fr: 'Rien reçu ? Regardez dans les spams, puis connectez-vous après confirmation.', es: '¿No la ves? Revisa el spam y luego inicia sesión.', de: 'Nichts erhalten? Schau im Spam-Ordner nach und melde dich danach an.', nl: 'Niets ontvangen? Kijk in je spam en log daarna in.' }[language] ?? "Don't see it? Check the spam folder, then sign in once you've confirmed."}
                </p>
                <Link to="/" className="mt-3 inline-block text-[12px] font-semibold" style={{ color: GOLD_LIGHT }}>{c.signInLink}</Link>
              </div>
            ) : (
              <form onSubmit={(e) => void submit(e)} className="mt-4 space-y-2.5">
              {field('name', c.fullName, fullName, setFullName, 'text', 'name')}
              {field('email', c.email, email, setEmail, 'email', 'email', true)}
              {field('password', c.password, password, setPassword, 'password', 'new-password')}
              {field('confirm', c.confirm, confirm, setConfirm, 'password', 'new-password')}

              <div className="flex gap-2 pt-0.5">
                {chip('guardian', c.roleGuardian)}
                {chip('senior', c.roleSenior)}
              </div>

              <button
                type="submit"
                disabled={busy}
                className="flex h-[50px] w-full items-center justify-center rounded-[14px] text-[15px] font-semibold"
                style={{ background: CTA, color: '#04140D', opacity: busy ? 0.75 : 1, boxShadow: '0 20px 44px -24px rgba(61,220,151,0.55)' }}
              >
                {busy ? '…' : c.submitCreate}
              </button>
            </form>
            )}

            {error ? (
              <p role="alert" className="mt-2.5 flex items-start gap-1.5 rounded-[10px] px-2.5 py-2 text-[11.5px]" style={{ color: '#F3B7BF', background: 'rgba(224,90,107,0.10)', border: '1px solid rgba(224,90,107,0.28)' }}>
                <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true" style={{ marginTop: 2, flexShrink: 0 }}><path d="M12 4.5 21 20H3L12 4.5Z" fill="none" stroke="#E05A6B" strokeWidth="1.7" strokeLinejoin="round" /><path d="M12 10v4" stroke="#E05A6B" strokeWidth="1.7" strokeLinecap="round" /><circle cx="12" cy="17" r="1" fill="#E05A6B" /></svg>
                {error}
              </p>
            ) : null}

            <div className="my-3 flex items-center gap-3">
              <span className="h-px flex-1" style={{ background: 'rgba(255,255,255,0.08)' }} />
              <span className="text-[10.5px]" style={{ color: FAINT }}>{c.or}</span>
              <span className="h-px flex-1" style={{ background: 'rgba(255,255,255,0.08)' }} />
            </div>

            <button
              type="button"
              onClick={() => void google()}
              className="flex h-[46px] w-full items-center justify-center gap-2.5 rounded-[14px] text-[13.5px]"
              style={{ background: 'transparent', border: '1px solid rgba(255,255,255,0.16)', color: INK }}
            >
              <GoogleMark />
              {c.google}
            </button>

            <p className="mt-3 text-center text-[11.5px]" style={{ color: MUTED }}>
              {c.haveAccount}{' '}
              <Link to="/" className="font-semibold" style={{ color: GOLD_LIGHT }}>{c.signInLink}</Link>
            </p>
          </div>
        </div>

      </div>
    </div>
  );
}
