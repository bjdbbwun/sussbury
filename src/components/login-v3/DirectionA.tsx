import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CTA, FAINT, GOLD_LIGHT, GoogleMark, INK, LangPill, LegalFooter, MUTED, ShieldGlyph, Wordmark, copyFor, useLoginForm, useRtl, type LoginV3Props } from './shared';

/* ---------------------------------------------------------------------------
   Direction A — the obsidian slab.

   One slab of near-black glass on a black field, held by a single gold edge
   with a light that walks it. No boxes: the fields are rules under the words.
   The type is large and light, the shield is engraved into the top of the slab,
   and gold appears only on the edge, the shield and the one action.
--------------------------------------------------------------------------- */

export function DirectionA({ language, onSuccess, onLanguageChange }: LoginV3Props) {
  const c = copyFor(language);
  const rtl = useRtl(language);
  const form = useLoginForm();
  const [focus, setFocus] = useState<'email' | 'password' | null>(null);

  const invalid = Boolean(form.error);

  const field = (key: 'email' | 'password') => {
    const isEmail = key === 'email';
    const value = isEmail ? form.email : form.password;
    const set = isEmail ? form.setEmail : form.setPassword;
    const hot = focus === key;
    return (
      <label className="block">
        <span className="mb-1.5 block text-[11.5px]" style={{ color: MUTED }}>
          {isEmail ? c.email : c.password}
        </span>
        <input
          type={isEmail ? 'email' : 'password'}
          value={value}
          dir={isEmail ? 'ltr' : undefined}
          autoComplete={isEmail ? 'email' : 'current-password'}
          onChange={(e) => set(e.target.value)}
          onFocus={() => setFocus(key)}
          onBlur={() => setFocus(null)}
          className="h-11 w-full rounded-[10px] px-3 text-[15px] outline-none"
          style={{
            color: INK,
            background: 'rgba(255,255,255,0.022)',
            border: `1px solid ${invalid ? 'rgba(224,90,107,0.72)' : hot ? 'rgba(212,175,55,0.72)' : 'rgba(255,255,255,0.13)'}`,
            boxShadow: invalid ? '0 0 0 3px rgba(224,90,107,0.12)' : hot ? '0 0 0 3px rgba(212,175,55,0.14)' : 'none',
            transition: 'border-color 180ms ease, box-shadow 180ms ease',
          }}
        />
      </label>
    );
  };

  return (
    <div
      dir={rtl ? 'rtl' : 'ltr'}
      className="relative min-h-[100dvh] w-full overflow-hidden"
      style={{ background: 'radial-gradient(60% 42% at 50% -8%, rgba(212,175,55,0.16) 0%, rgba(212,175,55,0) 68%), linear-gradient(180deg, #04060A 0%, #060A11 60%, #070D16 100%)', color: INK, fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, -apple-system, 'Segoe UI', 'Noto Sans Arabic', Tahoma, sans-serif" }}
    >
      <style>{`
        @keyframes va-edge { to { transform: rotate(1turn); } }
        @keyframes va-rise { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
        .va-slab { animation: va-rise 700ms ease both; }
        .va-edge::before { content: ''; position: absolute; left: 50%; top: 50%; width: 200%; aspect-ratio: 1 / 1; margin: -100% 0 0 -100%; background: conic-gradient(from 0deg, transparent 0deg 296deg, rgba(212,175,55,0.95) 336deg, #F7E38C 348deg, transparent 358deg 360deg); animation: va-edge 9s linear infinite; }
        @media (prefers-reduced-motion: reduce) { .va-edge::before, .va-slab { animation: none; } }
      `}</style>

      <div className="relative mx-auto flex min-h-[100dvh] w-full max-w-[430px] flex-col px-5 pb-4 pt-3 lg:max-w-[1060px] lg:px-8 lg:py-9">
        <header className="flex items-center justify-between">
          <Wordmark language={language} />
          <LangPill language={language} onLanguageChange={onLanguageChange} />
        </header>

        <div className="flex flex-1 flex-col justify-center py-6 lg:py-0">
          <div className="relative mx-auto w-full lg:max-w-[440px]">
            <div className="relative z-10 mx-auto -mb-[22px] flex h-11 w-11 items-center justify-center rounded-[14px]"
              style={{ background: 'linear-gradient(180deg, #0C121B, #070B12)', border: '1px solid rgba(212,175,55,0.34)', boxShadow: '0 10px 24px -14px rgba(0,0,0,0.9), inset 0 1px 0 rgba(247,227,140,0.16)' }}>
              <ShieldGlyph size={21} colour={GOLD_LIGHT} width={1.5} />
            </div>

            <div className="va-edge relative overflow-hidden rounded-[26px] p-px" style={{ background: 'rgba(255,255,255,0.05)' }}>
              <div className="va-slab relative rounded-[25px] px-5 pb-5 pt-7 sm:px-6 sm:pb-6 lg:px-8 lg:pb-8 lg:pt-9"
                style={{ background: 'linear-gradient(168deg, #0B1018 0%, #070A10 52%, #05080D 100%)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.07), 0 40px 80px -50px rgba(0,0,0,1)' }}>
                <h1 className="text-[26px] font-light leading-tight lg:text-[30px]" style={{ letterSpacing: '-0.015em' }}>
                  {c.signInTitle}
                </h1>
                <div className="mt-1 h-px w-10" style={{ background: 'rgba(212,175,55,0.55)' }} />

                <form onSubmit={(e) => void form.submit(e, c, onSuccess)} className="mt-6 space-y-3.5">
                  {field('email')}
                  {field('password')}
                  <div className="flex justify-end">
                    <Link to="/reset-password" className="text-[11.5px]" style={{ color: MUTED }}>{c.forgot}</Link>
                  </div>
                  <button
                    type="submit"
                    disabled={form.busy}
                    className="flex h-[50px] w-full items-center justify-center rounded-[14px] text-[15px] font-semibold"
                    style={{ background: CTA, color: '#0A0F18', opacity: form.busy ? 0.75 : 1, boxShadow: '0 18px 40px -22px rgba(212,175,55,0.85)' }}
                  >
                    {form.busy ? '…' : c.submitSignIn}
                  </button>
                </form>

                {form.error ? (
                  <p role="alert" className="mt-2.5 flex items-start gap-1.5 rounded-[10px] px-2.5 py-2 text-[11.5px]" style={{ color: '#F3B7BF', background: 'rgba(224,90,107,0.10)', border: '1px solid rgba(224,90,107,0.28)' }}>
                    <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true" style={{ marginTop: 2, flexShrink: 0 }}><path d="M12 4.5 21 20H3L12 4.5Z" fill="none" stroke="#E05A6B" strokeWidth="1.7" strokeLinejoin="round" /><path d="M12 10v4" stroke="#E05A6B" strokeWidth="1.7" strokeLinecap="round" /><circle cx="12" cy="17" r="1" fill="#E05A6B" /></svg>
                    {form.error}
                  </p>
                ) : null}

                <div className="my-4 flex items-center gap-3">
                  <span className="h-px flex-1" style={{ background: 'rgba(255,255,255,0.08)' }} />
                  <span className="text-[10.5px]" style={{ color: FAINT }}>{c.or}</span>
                  <span className="h-px flex-1" style={{ background: 'rgba(255,255,255,0.08)' }} />
                </div>

                <button
                  type="button"
                  onClick={() => void form.google(c)}
                  className="flex h-[46px] w-full items-center justify-center gap-2.5 rounded-[14px] text-[13.5px]"
                  style={{ background: 'transparent', border: '1px solid rgba(255,255,255,0.16)', color: INK }}
                >
                  <GoogleMark />
                  {c.google}
                </button>

                <p className="mt-4 text-center text-[11.5px]" style={{ color: MUTED }}>
                  {c.noAccount}{' '}
                  <Link to="/?mode=signup" className="font-semibold" style={{ color: GOLD_LIGHT }}>{c.signUp}</Link>
                </p>
              </div>
            </div>
          </div>
        </div>

        <LegalFooter c={c} rtl={rtl} compact />
      </div>
    </div>
  );
}
