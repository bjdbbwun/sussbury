import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Check, ChevronDown, Eye, EyeOff, Fingerprint, Globe, Loader2, Lock, Mail, ShieldCheck, User } from 'lucide-react';
import { LANGUAGES, isRtl, type Language } from '../i18n';
import supabase from '../lib/supabase';
import { AUTH, type AuthCopy } from './auth/copy';

/* ---------------------------------------------------------------------------
   The sign-in screen: a navy ground with one gold glow, a radar arc over a
   shield, and one glass card. Every line that claims something about the
   product is written from the code (see ./auth/copy.ts), and every control
   does its work: sign in, create an account, Google, or a reset link.
--------------------------------------------------------------------------- */

interface AuthPageProps {
  language: Language;
  dark?: boolean;
  onSuccess: () => void;
  onLanguageChange?: (language: Language) => void;
}

const GOLD = '#D4AF37';
const GOLD_BRIGHT = '#F2C96B';
const NAVY_INK = '#07101E';
const INK = '#F8FAFC';
const MUTED = '#8FA3B8';
const HAIRLINE = 'rgba(212,175,55,0.18)';
const CODE: Record<Language, string> = { Arabic: 'AR', English: 'EN', French: 'FR', German: 'DE', Spanish: 'ES', Dutch: 'NL' };

const GoogleIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
    <path d="M5.84 14.1c-.22-.66-.35-1.36-.35-2.1s.13-1.44.35-2.1V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l3.66-2.84z" fill="#FBBC05" />
    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" fill="#EA4335" />
  </svg>
);

/** The gold arc over a navy track, with the shield at its centre. */
function Radar({ label }: { label: string }) {
  const cx = 116;
  const cy = 116;
  const r = 108;
  const at = (deg: number) => {
    const rad = (deg * Math.PI) / 180;
    return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
  };
  const [x1, y1] = at(196);
  const [x2, y2] = at(332);
  const [dotX, dotY] = at(332);
  return (
    <div className="relative mx-auto origin-top scale-[0.66] -mb-8 lg:scale-100 lg:mb-0" style={{ width: 232, height: 128 }} aria-hidden="true">
      <svg width="232" height="128" viewBox="0 0 232 128" fill="none">
        <defs>
          <linearGradient id="sussbury-arc" x1="20" y1="116" x2="212" y2="30" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={GOLD} stopOpacity="0.05" />
            <stop offset="45%" stopColor={GOLD} stopOpacity="0.75" />
            <stop offset="100%" stopColor={GOLD_BRIGHT} />
          </linearGradient>
          <radialGradient id="sussbury-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={GOLD} stopOpacity="0.30" />
            <stop offset="100%" stopColor={GOLD} stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx={cx} cy={cy} r="96" fill="url(#sussbury-glow)" />
        <path d="M8 116 A108 108 0 0 1 224 116" stroke="rgba(212,175,55,0.14)" strokeWidth="2" strokeLinecap="round" />
        <path d={`M ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2}`} stroke="url(#sussbury-arc)" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx={dotX} cy={dotY} r="3.5" fill={GOLD_BRIGHT} className="sussbury-pulse" />
        <circle cx={cx} cy={cy} r="34" fill="rgba(16,27,45,0.92)" stroke={HAIRLINE} />
      </svg>
      <span className="absolute inset-x-0 flex justify-center" style={{ bottom: -5 }}>
        <ShieldCheck size={30} strokeWidth={1.6} color={GOLD_BRIGHT} />
      </span>
      <span className="sr-only">{label}</span>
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
      <span className="mb-1.5 block text-[11.5px]" style={{ color: MUTED }}>
        {opts.label}
      </span>
      <span className="relative block">
        <span className="pointer-events-none absolute inset-y-0 start-0 flex w-11 items-center justify-center" style={{ color: MUTED }}>
          {opts.icon}
        </span>
        <input
          type={opts.type}
          value={opts.value}
          dir={opts.dir}
          autoComplete={opts.autoComplete}
          onChange={(event) => opts.onChange(event.target.value)}
          className="h-[48px] w-full rounded-[16px] pe-11 ps-11 text-[15px] outline-none transition-colors duration-150 focus:border-[#D4AF37]"
          style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.09)', color: INK }}
        />
        {opts.trailing ? <span className="absolute inset-y-0 end-1 flex items-center">{opts.trailing}</span> : null}
      </span>
    </label>
  );

  return (
    <div
      dir={rtl ? 'rtl' : 'ltr'}
      className="relative min-h-[100dvh] w-full"
      style={{
        background:
          'radial-gradient(72% 44% at 50% -6%, rgba(212,175,55,0.17) 0%, rgba(212,175,55,0) 70%), linear-gradient(180deg, #070D18 0%, #0C1626 58%, #070D18 100%)',
        color: INK,
        fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, -apple-system, 'Segoe UI', 'Noto Sans Arabic', Tahoma, sans-serif",
      }}
    >
      <style>{`
        @keyframes sussbury-pulse { 0%,100% { opacity: .35; transform: scale(.9); } 50% { opacity: 1; transform: scale(1.15); } }
        .sussbury-pulse { animation: sussbury-pulse 2.6s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
        @media (prefers-reduced-motion: reduce) { .sussbury-pulse { animation: none; opacity: 1; } }
      `}</style>

      <div className="mx-auto flex min-h-[100dvh] w-full max-w-[440px] flex-col px-5 pb-5 pt-4 lg:max-w-[1040px] lg:px-8 lg:pb-10 lg:pt-6">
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
              className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[12px] transition-colors duration-150"
              style={{ background: 'rgba(255,255,255,0.04)', border: `1px solid ${HAIRLINE}`, color: INK }}
            >
              <Globe size={13} color={GOLD_BRIGHT} aria-hidden="true" />
              {CODE[language]}
              <ChevronDown size={13} color={MUTED} aria-hidden="true" />
            </button>
            {langOpen ? (
              <ul
                className="absolute end-0 z-40 mt-2 w-[184px] overflow-hidden rounded-[16px] p-1"
                style={{ background: 'rgba(16,27,45,0.98)', border: `1px solid ${HAIRLINE}`, boxShadow: '0 24px 50px -24px rgba(0,0,0,0.9)' }}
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
                        style={{ background: on ? 'rgba(212,175,55,0.14)' : 'transparent', color: on ? GOLD_BRIGHT : INK }}
                      >
                        {entry.label}
                        <span className="text-[10.5px]" style={{ color: MUTED }}>
                          {entry.dir.toUpperCase()}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </div>
        </header>

        <div className="mt-3 flex flex-1 flex-col justify-center lg:mt-0 lg:grid lg:grid-cols-[minmax(0,1fr)_420px] lg:items-center lg:gap-16">
          <div className="text-center lg:text-start">
            <Radar label={c.headline} />
            <h1 className="mt-4 text-[22px] font-semibold leading-tight lg:mt-6 lg:text-[30px]" style={{ letterSpacing: 0 }}>
              {c.headline}
            </h1>
            <p className="mx-auto mt-1 max-w-[32ch] text-[12px] leading-relaxed lg:mx-0 lg:mt-2 lg:text-[12.5px]" style={{ color: MUTED }}>
              {c.sub}
            </p>
            <span
              className="mt-2.5 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11.5px] lg:mt-4 lg:py-1.5"
              style={{ background: 'rgba(212,175,55,0.10)', border: `1px solid ${HAIRLINE}`, color: GOLD_BRIGHT }}
            >
              <ShieldCheck size={13} aria-hidden="true" />
              {c.badge}
            </span>
          </div>

          <section
            className="mt-3 rounded-[24px] p-3.5 lg:mt-0 lg:p-5"
            style={{
              background: 'linear-gradient(180deg, rgba(16,27,45,0.94) 0%, rgba(16,27,45,0.78) 100%)',
              border: `1px solid ${HAIRLINE}`,
              boxShadow: '0 30px 70px -40px rgba(0,0,0,0.95), inset 0 1px 0 rgba(255,255,255,0.07)',
              backdropFilter: 'blur(14px)',
            }}
          >
            <h2 className="text-[17px] font-semibold" style={{ letterSpacing: 0 }}>
              {mode === 'signin' ? c.signInTitle : mode === 'signup' ? c.createTitle : c.resetTitle}
            </h2>
            {mode === 'reset' ? (
              <p className="mt-1 text-[12.5px] leading-relaxed" style={{ color: MUTED }}>
                {c.resetBody}
              </p>
            ) : null}

            <form onSubmit={submit} className="mt-3 space-y-2">
              {mode === 'signup'
                ? field({ key: 'name', label: c.fullName, value: fullName, type: 'text', onChange: setFullName, icon: <User size={16} />, autoComplete: 'name' })
                : null}

              {mode === 'signup' ? (
                <div className="grid grid-cols-2 gap-2">
                  {(['guardian', 'senior'] as const).map((value) => {
                    const on = role === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setRole(value)}
                        className="h-10 rounded-[13px] text-[12.5px] transition-colors duration-150"
                        style={{
                          background: on ? 'rgba(212,175,55,0.14)' : 'rgba(255,255,255,0.03)',
                          border: `1px solid ${on ? GOLD : 'rgba(255,255,255,0.09)'}`,
                          color: on ? GOLD_BRIGHT : MUTED,
                        }}
                      >
                        {value === 'guardian' ? c.roleGuardian : c.roleSenior}
                      </button>
                    );
                  })}
                </div>
              ) : null}

              {field({ key: 'email', label: c.email, value: email, type: 'email', onChange: setEmail, icon: <Mail size={16} />, autoComplete: 'email', dir: 'ltr' })}

              {mode !== 'reset'
                ? field({
                    key: 'password',
                    label: c.password,
                    value: password,
                    type: reveal ? 'text' : 'password',
                    onChange: setPassword,
                    icon: <Lock size={16} />,
                    autoComplete: mode === 'signin' ? 'current-password' : 'new-password',
                    trailing: (
                      <button
                        type="button"
                        onClick={() => setReveal((open) => !open)}
                        aria-label={c.password}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-full"
                        style={{ color: MUTED }}
                      >
                        {reveal ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    ),
                  })
                : null}

              {mode === 'signup'
                ? field({ key: 'confirm', label: c.confirm, value: confirm, type: reveal ? 'text' : 'password', onChange: setConfirm, icon: <Lock size={16} />, autoComplete: 'new-password' })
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
                    className="text-[12px]"
                    style={{ color: GOLD_BRIGHT }}
                  >
                    {c.forgot}
                  </button>
                </div>
              ) : null}

              {mode === 'signup' ? (
                <label className="flex items-start gap-2.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() => setAgreed((on) => !on)}
                    aria-pressed={agreed}
                    className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[6px] transition-colors duration-150"
                    style={{ background: agreed ? GOLD : 'rgba(255,255,255,0.05)', border: `1px solid ${agreed ? GOLD : 'rgba(255,255,255,0.14)'}` }}
                  >
                    {agreed ? <Check size={13} color={NAVY_INK} strokeWidth={3} /> : null}
                  </button>
                  <span className="text-[11.5px] leading-relaxed" style={{ color: MUTED }}>
                    {c.agreeLead}{' '}
                    <Link to="/terms" style={{ color: GOLD_BRIGHT, textDecoration: 'underline', textUnderlineOffset: 3 }}>
                      {c.terms}
                    </Link>{' '}
                    {c.and}{' '}
                    <Link to="/privacy" style={{ color: GOLD_BRIGHT, textDecoration: 'underline', textUnderlineOffset: 3 }}>
                      {c.privacy}
                    </Link>
                  </span>
                </label>
              ) : null}

              {error ? (
                <p role="alert" className="rounded-[13px] px-3 py-2 text-[12px]" style={{ background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.28)', color: '#FCA5A5' }}>
                  {error}
                </p>
              ) : null}

              {sent ? (
                <p className="rounded-[13px] px-3 py-2 text-[12px]" style={{ background: 'rgba(212,175,55,0.12)', border: `1px solid ${HAIRLINE}`, color: GOLD_BRIGHT }}>
                  {c.resetSent}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={busy}
                className="flex h-[50px] w-full items-center justify-center rounded-[16px] text-[15px] font-bold transition-transform duration-150 active:scale-[0.99] disabled:opacity-70"
                style={{
                  background: `linear-gradient(180deg, ${GOLD_BRIGHT} 0%, ${GOLD} 55%, #B8912C 100%)`,
                  color: NAVY_INK,
                  boxShadow: '0 14px 32px -18px rgba(212,175,55,0.85)',
                }}
              >
                {busy ? <Loader2 size={18} className="animate-spin" /> : mode === 'signin' ? c.submitSignIn : mode === 'signup' ? c.submitCreate : c.resetSend}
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
                className="mt-3 w-full text-center text-[12px]"
                style={{ color: MUTED }}
              >
                {c.resetBack}
              </button>
            ) : (
              <>
                <div className="my-2 flex items-center gap-3">
                  <span className="h-px flex-1" style={{ background: 'rgba(255,255,255,0.08)' }} />
                  <span className="text-[11px]" style={{ color: MUTED }}>
                    {c.or}
                  </span>
                  <span className="h-px flex-1" style={{ background: 'rgba(255,255,255,0.08)' }} />
                </div>

                <button
                  type="button"
                  onClick={() => void google()}
                  disabled={busy}
                  className="flex h-[46px] w-full items-center justify-center gap-2.5 rounded-[16px] text-[14px] transition-colors duration-150 disabled:opacity-60"
                  style={{ background: 'rgba(255,255,255,0.045)', border: '1px solid rgba(255,255,255,0.10)', color: INK }}
                >
                  <GoogleIcon />
                  {c.google}
                </button>

                <button
                  type="button"
                  disabled
                  className="mt-1.5 flex h-[46px] w-full items-center justify-center gap-2.5 rounded-[16px] text-[14px] opacity-55"
                  style={{ background: 'rgba(255,255,255,0.02)', border: '1px dashed rgba(255,255,255,0.10)', color: MUTED }}
                >
                  <Fingerprint size={17} aria-hidden="true" />
                  {c.biometric}
                  <span className="rounded-full px-1.5 py-0.5 text-[10px]" style={{ background: 'rgba(212,175,55,0.12)', color: GOLD_BRIGHT }}>
                    {c.soon}
                  </span>
                </button>

                <p className="mt-2.5 text-center text-[12px]" style={{ color: MUTED }}>
                  {mode === 'signin' ? c.noAccount : c.haveAccount}{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setMode(mode === 'signin' ? 'signup' : 'signin');
                      setError(null);
                    }}
                    className="font-semibold"
                    style={{ color: GOLD_BRIGHT }}
                  >
                    {mode === 'signin' ? c.signUp : c.signInLink}
                  </button>
                </p>
              </>
            )}
          </section>
        </div>

        <footer className="mt-2 space-y-1 text-center lg:mt-8 lg:space-y-2">
          <p className="mx-auto flex max-w-[46ch] items-start justify-center gap-1.5 text-[10.5px] leading-relaxed lg:text-[11px]" style={{ color: MUTED }}>
            <Lock size={12} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>{c.privacyNote}</span>
          </p>
          <p className="text-[11px]" style={{ color: MUTED }}>
            <Link to="/privacy" style={{ color: GOLD_BRIGHT, textDecoration: 'underline', textUnderlineOffset: 3 }}>
              {c.privacy}
            </Link>
            <span className="px-1.5">·</span>
            <Link to="/terms" style={{ color: GOLD_BRIGHT, textDecoration: 'underline', textUnderlineOffset: 3 }}>
              {c.terms}
            </Link>
          </p>
        </footer>
      </div>
    </div>
  );
}
