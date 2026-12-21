import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import supabase from '../../lib/supabase';
import { AUTH, type AuthCopy } from '../auth/copy';
import { CTA, FAINT, GOLD, GOLD_LIGHT, GoogleMark, INK, LangPill, LegalFooter, MUTED, ShieldGlyph, Wordmark, copyFor, useRtl, type LoginV3Props } from './shared';

/* ---------------------------------------------------------------------------
   Creating an account, drawn the same way as the sign-in screen (direction B):
   the shield held in the middle, one column of Origin UI fields under it.

   The auth call is the one the old AuthPage made, unchanged: signUp with
   full_name and role in the metadata, and the callback as the redirect.
--------------------------------------------------------------------------- */

function SmallRings({ size }: { size: number }) {
  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      <style>{`
        @keyframes vb-turn { to { transform: rotate(1turn); } }
        @keyframes vb-turn-rev { to { transform: rotate(-1turn); } }
        @keyframes vb-breathe { 0%,100% { opacity: .55; transform: scale(1); } 50% { opacity: .9; transform: scale(1.04); } }
        .vb-r1 { animation: vb-turn 26s linear infinite; }
        .vb-r2 { animation: vb-turn-rev 18s linear infinite; }
        .vb-r3 { animation: vb-turn 12s linear infinite; }
        .vb-core { animation: vb-breathe 5s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) { .vb-r1, .vb-r2, .vb-r3, .vb-core { animation: none; } }
      `}</style>
      <span aria-hidden="true" className="absolute inset-0 rounded-full" style={{ border: '1px solid rgba(212,175,55,0.14)' }} />
      <span aria-hidden="true" className="vb-r1 absolute inset-[8%] rounded-full" style={{ background: 'conic-gradient(from 0deg, transparent 0deg 300deg, rgba(212,175,55,0.75) 344deg, transparent 360deg)', maskImage: 'radial-gradient(farthest-side, transparent calc(100% - 1.5px), #000 calc(100% - 1.5px))', WebkitMaskImage: 'radial-gradient(farthest-side, transparent calc(100% - 1.5px), #000 calc(100% - 1.5px))' }} />
      <span aria-hidden="true" className="vb-r2 absolute inset-[22%] rounded-full" style={{ border: '1px solid rgba(212,175,55,0.22)' }} />
      <span aria-hidden="true" className="vb-r3 absolute inset-[24%] rounded-full" style={{ background: 'conic-gradient(from 120deg, transparent 0deg 320deg, rgba(247,227,140,0.85) 350deg, transparent 360deg)', maskImage: 'radial-gradient(farthest-side, transparent calc(100% - 1.5px), #000 calc(100% - 1.5px))', WebkitMaskImage: 'radial-gradient(farthest-side, transparent calc(100% - 1.5px), #000 calc(100% - 1.5px))' }} />
      <span className="vb-core relative flex items-center justify-center rounded-full" style={{ width: '48%', height: '48%', background: 'radial-gradient(circle at 50% 32%, rgba(247,227,140,0.20), rgba(212,175,55,0.04) 72%)', border: '1px solid rgba(212,175,55,0.42)', boxShadow: '0 0 44px -12px rgba(212,175,55,0.55)' }}>
        <ShieldGlyph size={size * 0.24} colour={GOLD_LIGHT} width={1.5} />
      </span>
    </div>
  );
}

export function SignUp({ language, onSuccess, onLanguageChange }: LoginV3Props) {
  const c = copyFor(language);
  const rtl = useRtl(language);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [role, setRole] = useState<'guardian' | 'senior'>('guardian');
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [focus, setFocus] = useState<string | null>(null);

  const fail = (message: string) => { setError(message); setBusy(false); };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!fullName.trim()) return fail(c.errName);
    if (!email.trim() || !password) return fail(c.errFill);
    if (password !== confirm) return fail(c.errMismatchPass);
    if (!agreed) return fail(c.errTerms);
    setBusy(true);
    try {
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
            border: `1px solid ${hot ? 'rgba(212,175,55,0.72)' : 'rgba(255,255,255,0.13)'}`,
            boxShadow: hot ? '0 0 0 3px rgba(212,175,55,0.14)' : 'none',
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
          border: `1px solid ${on ? 'rgba(212,175,55,0.55)' : 'rgba(255,255,255,0.12)'}`,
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
      style={{ background: 'radial-gradient(52% 38% at 50% 16%, rgba(212,175,55,0.13) 0%, rgba(212,175,55,0) 70%), linear-gradient(180deg, #05090F 0%, #070C15 55%, #0A1420 100%)', color: INK, fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, -apple-system, 'Segoe UI', 'Noto Sans Arabic', Tahoma, sans-serif" }}
    >
      <div className="relative mx-auto flex min-h-[100dvh] w-full max-w-[430px] flex-col px-5 pb-4 pt-3 lg:max-w-[1060px] lg:px-8 lg:py-9">
        <header className="flex items-center justify-between">
          <Wordmark language={language} />
          <LangPill language={language} onLanguageChange={onLanguageChange} />
        </header>

        <div className="flex flex-1 flex-col items-center justify-center py-4 lg:py-0">
          <div className="w-full lg:max-w-[400px]">
            <div className="flex justify-center">
              <div className="lg:hidden"><SmallRings size={96} /></div>
              <div className="hidden lg:block"><SmallRings size={132} /></div>
            </div>

            <h1 className="mt-2 text-center text-[19px] font-semibold lg:mt-4 lg:text-[21px]" style={{ letterSpacing: 0 }}>
              {c.createTitle}
            </h1>

            <form onSubmit={(e) => void submit(e)} className="mt-4 space-y-2.5">
              {field('name', c.fullName, fullName, setFullName, 'text', 'name')}
              {field('email', c.email, email, setEmail, 'email', 'email', true)}
              {field('password', c.password, password, setPassword, 'password', 'new-password')}
              {field('confirm', c.confirm, confirm, setConfirm, 'password', 'new-password')}

              <div className="flex gap-2 pt-0.5">
                {chip('guardian', c.roleGuardian)}
                {chip('senior', c.roleSenior)}
              </div>

              <div className="flex items-start gap-2 pt-0.5">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={agreed}
                  onClick={() => setAgreed((v) => !v)}
                  className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px]"
                  style={{ background: agreed ? CTA : 'rgba(255,255,255,0.04)', border: `1px solid ${agreed ? 'rgba(212,175,55,0.6)' : 'rgba(255,255,255,0.16)'}` }}
                >
                  {agreed ? (
                    <svg width="10" height="10" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 13 4.5 4.5L19 7" fill="none" stroke="#0A0F18" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                  ) : null}
                </button>
                <span className="text-[11.5px] leading-[1.5]" style={{ color: MUTED }}>
                  {c.agreeLead}{' '}
                  <Link to="/terms" className="underline underline-offset-2" style={{ color: GOLD_LIGHT }}>{c.terms}</Link>
                  {' '}{c.and}{' '}
                  <Link to="/privacy" className="underline underline-offset-2" style={{ color: GOLD_LIGHT }}>{c.privacy}</Link>
                </span>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="flex h-[50px] w-full items-center justify-center rounded-[14px] text-[15px] font-semibold"
                style={{ background: CTA, color: '#0A0F18', opacity: busy ? 0.75 : 1, boxShadow: '0 20px 44px -24px rgba(212,175,55,0.9)' }}
              >
                {busy ? '…' : c.submitCreate}
              </button>
            </form>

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

        <LegalFooter c={c} rtl={rtl} compact />
      </div>
    </div>
  );
}
