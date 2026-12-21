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

  const field = (key: 'email' | 'password') => {
    const isEmail = key === 'email';
    const value = isEmail ? form.email : form.password;
    const set = isEmail ? form.setEmail : form.setPassword;
    return (
      <label className="block">
        <span className="block text-[10.5px]" style={{ color: FAINT, letterSpacing: '0.14em' }}>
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
          className="mt-2 w-full bg-transparent pb-2.5 text-[16px] outline-none"
          style={{
            color: INK,
            borderBottom: `1px solid ${focus === key ? 'rgba(212,175,55,0.75)' : 'rgba(255,255,255,0.14)'}`,
            transition: 'border-color 220ms ease',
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

                <form onSubmit={(e) => void form.submit(e, c, onSuccess)} className="mt-7 space-y-5">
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

                {form.error ? <p role="alert" className="mt-3 text-[11.5px]" style={{ color: '#F09AA6' }}>{form.error}</p> : null}

                <div className="my-4 flex items-center gap-3">
                  <span className="h-px flex-1" style={{ background: 'rgba(255,255,255,0.08)' }} />
                  <span className="text-[10.5px]" style={{ color: FAINT }}>{c.or}</span>
                  <span className="h-px flex-1" style={{ background: 'rgba(255,255,255,0.08)' }} />
                </div>

                <button
                  type="button"
                  onClick={() => void form.google(c)}
                  className="flex h-[46px] w-full items-center justify-center gap-2.5 rounded-[14px] text-[13.5px]"
                  style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.09)', color: INK }}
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
