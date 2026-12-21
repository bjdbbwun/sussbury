import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Check, ChevronDown, Eye, EyeOff, Globe, Link2, Loader2, Lock, Mail, ShieldCheck, User } from 'lucide-react';
import { LANGUAGES, isRtl, type Language } from '../i18n';
import supabase from '../lib/supabase';
import { AUTH, type AuthCopy } from './auth/copy';

/* ---------------------------------------------------------------------------
   The sign-in screen, drawn from scratch: an obsidian ground with one
   champagne-gold glow, a live-preview widget that is labelled as an example,
   and one compact glass card.

   The auth itself is not this file's business. It calls the same Supabase
   methods it always called (signInWithPassword, signUp, signInWithOAuth,
   resetPasswordForEmail) and nothing in the auth layer, the routing or the
   Supabase client changed.
--------------------------------------------------------------------------- */

interface AuthPageProps {
  language: Language;
  dark?: boolean;
  onSuccess: () => void;
  onLanguageChange?: (language: Language) => void;
}

const INK = '#F6F8FB';
const MUTED = '#8C9AAE';
const OBSIDIAN = '#05080E';
const GOLD_GRADIENT = 'linear-gradient(135deg, #F7E38C 0%, #D4AF37 45%, #9A7420 100%)';
const HAIRLINE = 'rgba(212,175,55,0.16)';
const CODE: Record<Language, string> = { Arabic: 'AR', English: 'EN', French: 'FR', German: 'DE', Spanish: 'ES', Dutch: 'NL' };

const GoogleIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
    <path d="M5.84 14.1c-.22-.66-.35-1.36-.35-2.1s.13-1.44.35-2.1V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l3.66-2.84z" fill="#FBBC05" />
    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" fill="#EA4335" />
  </svg>
);

/**
 * The live preview. Everything in it is an illustration and the caption under
 * it says so: a widget that looks like a real result without saying it is one
 * would be the first lie on a screen about trust.
 */
function Preview({ c }: { c: AuthCopy }) {
  return (
    <div
      className="relative overflow-hidden rounded-[24px] p-4"
      style={{
        background: 'rgba(12,18,28,0.72)',
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
        border: `1px solid ${HAIRLINE}`,
        boxShadow: '0 24px 60px -34px rgba(0,0,0,0.95), inset 0 1px 0 rgba(255,255,255,0.08)',
      }}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-24"
        style={{ background: 'radial-gradient(60% 100% at 50% -20%, rgba(212,175,55,0.22), transparent 72%)' }}
      />

      <div className="relative flex flex-col items-center">
        <div className="relative flex h-[64px] w-[64px] items-center justify-center sm:h-[96px] sm:w-[96px]">
          {/* Two rings stay put so the widget still reads as a radar in a still
              picture; the two behind them are the pulse. */}
          <span className="absolute inset-0 rounded-full" style={{ border: '1px solid rgba(212,175,55,0.34)' }} aria-hidden="true" />
          <span className="absolute inset-[8px] rounded-full sm:inset-[12px]" style={{ border: '1px solid rgba(212,175,55,0.20)' }} aria-hidden="true" />
          <span className="ssb-ring absolute inset-0 rounded-full" style={{ border: '1px solid rgba(247,227,140,0.55)' }} aria-hidden="true" />
          <span className="ssb-ring ssb-ring-2 absolute inset-[8px] rounded-full sm:inset-[12px]" style={{ border: '1px solid rgba(247,227,140,0.40)' }} aria-hidden="true" />
          <span
            className="absolute inset-[16px] rounded-full sm:inset-[24px]"
            style={{ background: 'radial-gradient(circle at 50% 30%, rgba(247,227,140,0.28), rgba(212,175,55,0.06) 70%)' }}
            aria-hidden="true"
          />
          <ShieldCheck size={30} strokeWidth={1.7} color="#F7E38C" aria-hidden="true" />
        </div>

        <div className="mt-2 flex h-4 items-end gap-[3px]" aria-hidden="true">
          {[0, 1, 2, 3, 4, 5, 6].map((bar) => (
            <span
              key={bar}
              className="ssb-bar w-[3px] rounded-full"
              style={{ background: 'rgba(247,227,140,0.75)', animationDelay: `${bar * 120}ms` }}
            />
          ))}
        </div>

        <div
          className="mt-2 w-full rounded-[16px] p-2.5"
          style={{ background: 'rgba(255,255,255,0.035)', border: '1px solid rgba(255,255,255,0.07)' }}
        >
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px]" style={{ background: 'rgba(212,175,55,0.12)' }}>
              <Link2 size={14} color="#F7E38C" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-[12.5px]" style={{ color: INK }}>
                  {c.sampleLabel}
                </span>
                <span
                  className="shrink-0 rounded-full px-1.5 py-[1px] text-[9.5px]"
                  style={{ background: 'rgba(255,255,255,0.06)', color: MUTED }}
                >
                  {c.exampleTag}
                </span>
              </div>
              <p className="truncate text-[10.5px]" dir="ltr" style={{ color: MUTED }}>
                {c.sampleValue}
              </p>
            </div>
            <span
              className="shrink-0 rounded-full px-2 py-[2px] text-[10.5px]"
              style={{ background: 'rgba(245,158,11,0.16)', color: '#F59E0B' }}
            >
              {c.sampleStatus}
            </span>
          </div>
        </div>

        <p className="mt-1.5 text-center text-[10px]" style={{ color: MUTED }}>
          {c.previewExample}
        </p>
      </div>
    </div>
  );
}

export function AuthPage({ language, onSuccess, onLanguageChange, dark = true }: AuthPageProps) {
  const c: AuthCopy = AUTH[language] ?? AUTH.English;
  const rtl = isRtl(language);

  const [mode, setMode] = useState<'signin' | 'signup' | 'reset'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<'guardian' | 'senior'>('guardian');
  const [agreed, setAgreed] = useState(false);
  const [reveal, setReveal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const langRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!langOpen) return;
    const close = (event: MouseEvent) => {
      if (!langRef.current?.contains(event.target as Node)) setLangOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [langOpen]);

  const fail = (message: string) => {
    setError(message);
    setBusy(false);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (mode === 'reset') {
      if (!email.trim()) return fail(c.errFill);
      setBusy(true);
      try {
        await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/reset-password` });
        setSent(true);
        setBusy(false);
      } catch {
        fail(c.errServer);
      }
      return;
    }
    if (!email.trim() || !password) return fail(c.errFill);
    if (mode === 'signup') {
      if (!fullName.trim()) return fail(c.errName);
      if (password !== confirm) return fail(c.errMismatchPass);
      if (!agreed) return fail(c.errTerms);
    }
    setBusy(true);
    try {
      if (mode === 'signin') {
        const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (authError) throw authError;
        onSuccess();
        return;
      }
      const { error: authError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: { full_name: fullName.trim(), role },
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (authError) throw authError;
      onSuccess();
    } catch (err: any) {
      const raw = String(err?.message ?? '');
      fail(/invalid|credential/i.test(raw) ? c.errMismatch : /rate|too many/i.test(raw) ? c.errRate : c.errServer);
    }
  };

  const google = async () => {
    setBusy(true);
    setError(null);
    try {
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${window.location.origin}/auth/callback` },
      });
      if (oauthError) throw oauthError;
    } catch {
      fail(c.errOauth);
    }
  };

  const field = (opts: {
    key: string;
    label: string;
    value: string;
    type: string;
    onChange: (value: string) => void;
    icon: ReactNode;
    trailing?: ReactNode;
    autoComplete?: string;
    dir?: 'ltr';
  }) => (
    <label key={opts.key} className="block">
      <span className="mb-1 block text-[11px]" style={{ color: MUTED }}>
        {opts.label}
      </span>
      <span className="ssb-field relative block">
        <span className="pointer-events-none absolute inset-y-0 start-0 flex w-10 items-center justify-center" style={{ color: MUTED }}>
          {opts.icon}
        </span>
        <input
          type={opts.type}
          value={opts.value}
          dir={opts.dir}
          autoComplete={opts.autoComplete}
          onChange={(event) => opts.onChange(event.target.value)}
          className="h-12 w-full rounded-[14px] pe-10 ps-10 text-[14.5px] outline-none"
          style={{ background: 'rgba(255,255,255,0.035)', border: '1px solid rgba(255,255,255,0.085)', color: INK }}
        />
        {opts.trailing ? <span className="absolute inset-y-0 end-0.5 flex items-center">{opts.trailing}</span> : null}
      </span>
    </label>
  );

  return (
    <div
      dir={rtl ? 'rtl' : 'ltr'}
      className="relative min-h-[100dvh] w-full overflow-hidden"
      style={{
        background:
          'radial-gradient(58% 40% at 50% -10%, rgba(212,175,55,0.20) 0%, rgba(212,175,55,0) 70%), linear-gradient(180deg, #05080E 0%, #0A0F18 52%, #0C1626 100%)',
        color: INK,
        fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, -apple-system, 'Segoe UI', 'Noto Sans Arabic', Tahoma, sans-serif",
      }}
    >
      {/* The carbon weave: two hairline diagonals, barely there. */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            'repeating-linear-gradient(45deg, rgba(255,255,255,0.016) 0 1px, transparent 1px 4px), repeating-linear-gradient(-45deg, rgba(255,255,255,0.012) 0 1px, transparent 1px 5px)',
        }}
      />

      <style>{`
        @keyframes ssb-pulse { 0% { transform: scale(1); opacity: .55 } 70% { transform: scale(1.18); opacity: 0 } 100% { transform: scale(1.18); opacity: 0 } }
        @keyframes ssb-bars { 0%,100% { height: 5px; opacity: .55 } 50% { height: 15px; opacity: 1 } }
        .ssb-ring { animation: ssb-pulse 3.4s ease-out infinite; }
        .ssb-ring-2 { animation-delay: 1.1s; }
        .ssb-bar { height: 6px; animation: ssb-bars 1.4s ease-in-out infinite; }
        .ssb-field:focus-within { box-shadow: 0 0 0 3px rgba(212,175,55,0.16); border-radius: 14px; }
        .ssb-field input:focus { border-color: rgba(212,175,55,0.65) !important; }
        @media (prefers-reduced-motion: reduce) { .ssb-ring, .ssb-bar { animation: none; } }
      `}</style>

      <div className="relative mx-auto flex min-h-[100dvh] w-full max-w-[430px] flex-col px-5 pb-3 pt-2.5 lg:max-w-[1060px] lg:px-8 lg:py-10">
        <header className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <img src={dark ? '/brand/v2/mark-light.png' : '/brand/v2/mark.png'} alt="" className="h-7 w-auto select-none" />
            <span className="text-[15px] font-semibold" style={{ letterSpacing: 0 }}>
              {language === 'Arabic' ? 'سسبري' : 'Sussbury'}
            </span>
          </div>

          <div className="relative" ref={langRef}>
            <button
              type="button"
              onClick={() => setLangOpen((open) => !open)}
              aria-expanded={langOpen}
              aria-label={c.language}
              className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[12px]"
              style={{ background: 'rgba(12,18,28,0.7)', border: `1px solid ${HAIRLINE}`, color: INK, backdropFilter: 'blur(12px)' }}
            >
              <Globe size={13} color="#F7E38C" aria-hidden="true" />
              {CODE[language]}
              <ChevronDown size={13} color={MUTED} aria-hidden="true" />
            </button>
            {langOpen ? (
              <ul
                className="absolute end-0 z-40 mt-2 w-[186px] overflow-hidden rounded-[16px] p-1"
                style={{ background: 'rgba(10,15,24,0.98)', border: `1px solid ${HAIRLINE}`, boxShadow: '0 24px 50px -24px rgba(0,0,0,0.95)' }}
              >
                {LANGUAGES.map((entry) => {
                  const on = entry.id === language;
                  return (
                    <li key={entry.id}>
                      <button
                        type="button"
                        onClick={() => {
                          onLanguageChange?.(entry.id);
                          setLangOpen(false);
                        }}
                        className="flex w-full items-center justify-between rounded-[11px] px-2.5 py-2 text-[13px]"
                        style={{ background: on ? 'rgba(212,175,55,0.14)' : 'transparent', color: on ? '#F7E38C' : INK }}
                      >
                        {entry.label}
                        {on ? <Check size={13} color="#F7E38C" strokeWidth={2.6} aria-hidden="true" /> : null}
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </div>
        </header>

        <div className="mt-3 flex flex-1 flex-col justify-center lg:mt-0 lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:items-center lg:gap-14">
          <div className="lg:max-w-[440px]">
            {mode === 'signin' ? (
              <Preview c={c} />
            ) : (
              <div className="hidden lg:block">
                <Preview c={c} />
              </div>
            )}
            <h1 className="mt-2.5 text-[20px] font-semibold leading-tight lg:mt-6 lg:text-[30px]" style={{ letterSpacing: 0 }}>
              {c.headline}
            </h1>
            <p className="mt-1.5 text-[12.5px] leading-relaxed lg:text-[13.5px]" style={{ color: MUTED }}>
              {c.sub}
            </p>
            <span
              className="mt-1.5 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] lg:py-1.5"
              style={{ background: 'rgba(212,175,55,0.10)', border: `1px solid ${HAIRLINE}`, color: '#F7E38C' }}
            >
              <ShieldCheck size={12} aria-hidden="true" />
              {c.trustPill}
            </span>
          </div>

          <section
            className="mt-3 rounded-[22px] p-3 sm:p-4 lg:mt-0 lg:rounded-[24px] lg:p-5"
            style={{
              background: 'rgba(12,18,28,0.72)',
              backdropFilter: 'blur(20px)',
              WebkitBackdropFilter: 'blur(20px)',
              border: `1px solid ${HAIRLINE}`,
              boxShadow: '0 30px 70px -40px rgba(0,0,0,0.95), inset 0 1px 0 rgba(255,255,255,0.08)',
            }}
          >
            <h2 className="text-[16.5px] font-semibold" style={{ letterSpacing: 0 }}>
              {mode === 'signin' ? c.signInTitle : mode === 'signup' ? c.createTitle : c.resetTitle}
            </h2>
            {mode === 'reset' ? (
              <p className="mt-1 text-[12px] leading-relaxed" style={{ color: MUTED }}>
                {c.resetBody}
              </p>
            ) : null}

            <form onSubmit={submit} className="mt-2.5 space-y-1.5 sm:space-y-2">
              {mode === 'signup'
                ? field({ key: 'name', label: c.fullName, value: fullName, type: 'text', onChange: setFullName, icon: <User size={15} />, autoComplete: 'name' })
                : null}

              {mode === 'signup' ? (
                <div>
                  <span className="mb-1 block text-[11px]" style={{ color: MUTED }}>
                    {c.roleLabel}
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {(['guardian', 'senior'] as const).map((value) => {
                      const on = role === value;
                      return (
                        <button
                          key={value}
                          type="button"
                          onClick={() => setRole(value)}
                          className="h-9 rounded-[12px] text-[12px]"
                          style={{
                            background: on ? 'rgba(212,175,55,0.14)' : 'rgba(255,255,255,0.03)',
                            border: `1px solid ${on ? 'rgba(212,175,55,0.55)' : 'rgba(255,255,255,0.08)'}`,
                            color: on ? '#F7E38C' : MUTED,
                          }}
                        >
                          {value === 'guardian' ? c.roleGuardian : c.roleSenior}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              {field({ key: 'email', label: c.email, value: email, type: 'email', onChange: setEmail, icon: <Mail size={15} />, autoComplete: 'email', dir: 'ltr' })}

              {mode !== 'reset'
                ? field({
                    key: 'password',
                    label: c.password,
                    value: password,
                    type: reveal ? 'text' : 'password',
                    onChange: setPassword,
                    icon: <Lock size={15} />,
                    autoComplete: mode === 'signin' ? 'current-password' : 'new-password',
                    trailing: (
                      <button
                        type="button"
                        onClick={() => setReveal((open) => !open)}
                        aria-label={c.password}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-full"
                        style={{ color: MUTED }}
                      >
                        {reveal ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    ),
                  })
                : null}

              {mode === 'signup'
                ? field({ key: 'confirm', label: c.confirm, value: confirm, type: reveal ? 'text' : 'password', onChange: setConfirm, icon: <Lock size={15} />, autoComplete: 'new-password' })
                : null}

              {mode === 'signin' ? (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('reset');
                      setError(null);
                      setSent(false);
                    }}
                    className="text-[11.5px]"
                    style={{ color: '#F7E38C' }}
                  >
                    {c.forgot}
                  </button>
                </div>
              ) : null}

              {mode === 'signup' ? (
                <label className="flex items-start gap-2">
                  <button
                    type="button"
                    onClick={() => setAgreed((on) => !on)}
                    aria-pressed={agreed}
                    className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[6px]"
                    style={{ background: agreed ? '#D4AF37' : 'rgba(255,255,255,0.05)', border: `1px solid ${agreed ? '#D4AF37' : 'rgba(255,255,255,0.14)'}` }}
                  >
                    {agreed ? <Check size={12} color={OBSIDIAN} strokeWidth={3} /> : null}
                  </button>
                  <span className="text-[11px] leading-relaxed" style={{ color: MUTED }}>
                    {c.agreeLead}{' '}
                    <Link to="/terms" style={{ color: '#F7E38C', textDecoration: 'underline', textUnderlineOffset: 3 }}>
                      {c.terms}
                    </Link>{' '}
                    {c.and}
                    {rtl ? null : ' '}
                    <Link to="/privacy" style={{ color: '#F7E38C', textDecoration: 'underline', textUnderlineOffset: 3 }}>
                      {c.privacy}
                    </Link>
                  </span>
                </label>
              ) : null}

              {error ? (
                <p role="alert" className="rounded-[12px] px-3 py-2 text-[11.5px]" style={{ background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.28)', color: '#FCA5A5' }}>
                  {error}
                </p>
              ) : null}

              {sent ? (
                <p className="rounded-[12px] px-3 py-2 text-[11.5px]" style={{ background: 'rgba(212,175,55,0.12)', border: `1px solid ${HAIRLINE}`, color: '#F7E38C' }}>
                  {c.resetSent}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={busy}
                className="flex h-12 w-full items-center justify-center rounded-[14px] text-[14.5px] font-bold transition-transform duration-150 active:scale-[0.99] disabled:opacity-70"
                style={{ background: GOLD_GRADIENT, color: OBSIDIAN, boxShadow: '0 12px 30px -16px rgba(212,175,55,0.85)' }}
              >
                {busy ? <Loader2 size={17} className="animate-spin" /> : mode === 'signin' ? c.submitSignIn : mode === 'signup' ? c.submitCreate : c.resetSend}
              </button>
            </form>

            {mode === 'reset' ? (
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setError(null);
                  setSent(false);
                }}
                className="mt-2.5 w-full text-center text-[11.5px]"
                style={{ color: MUTED }}
              >
                {c.resetBack}
              </button>
            ) : (
              <>
                <div className="my-1.5 flex items-center gap-3">
                  <span className="h-px flex-1" style={{ background: 'rgba(255,255,255,0.08)' }} />
                  <span className="text-[10.5px]" style={{ color: MUTED }}>
                    {c.or}
                  </span>
                  <span className="h-px flex-1" style={{ background: 'rgba(255,255,255,0.08)' }} />
                </div>

                <button
                  type="button"
                  onClick={() => void google()}
                  disabled={busy}
                  className="flex h-11 w-full items-center justify-center gap-2.5 rounded-[14px] text-[13.5px] disabled:opacity-60"
                  style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.09)', color: INK }}
                >
                  <GoogleIcon />
                  {c.google}
                </button>

                <p className="mt-1.5 text-center text-[11px]" style={{ color: MUTED }}>
                  {mode === 'signin' ? c.noAccount : c.haveAccount}{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setMode(mode === 'signin' ? 'signup' : 'signin');
                      setError(null);
                    }}
                    className="font-semibold"
                    style={{ color: '#F7E38C' }}
                  >
                    {mode === 'signin' ? c.signUp : c.signInLink}
                  </button>
                </p>
              </>
            )}
          </section>
        </div>

        <footer className="mt-1.5 space-y-0.5 text-center lg:mt-6 lg:space-y-1">
          <p className="mx-auto flex max-w-[46ch] items-start justify-center gap-1.5 text-[10.5px] leading-relaxed lg:max-w-none" style={{ color: MUTED }}>
            <Lock size={11} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>{c.privacyNote}</span>
          </p>
          <p className="text-[10.5px]" style={{ color: MUTED }}>
            <Link to="/privacy" style={{ color: '#F7E38C', textDecoration: 'underline', textUnderlineOffset: 3 }}>
              {c.privacy}
            </Link>
            <span className="px-1.5">·</span>
            <Link to="/terms" style={{ color: '#F7E38C', textDecoration: 'underline', textUnderlineOffset: 3 }}>
              {c.terms}
            </Link>
          </p>
        </footer>
      </div>
    </div>
  );
}
