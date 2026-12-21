import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ACCENTS, type Accent } from './accent';
import { CTA, FAINT, GOLD, GOLD_LIGHT, GoogleMark, INK, LangPill, LegalFooter, MUTED, ShieldHalo, Wordmark, copyFor, useLoginForm, useRtl, type LoginV3Props } from './shared';

/* ---------------------------------------------------------------------------
   Direction B — the shield in the centre.

   The same shield the check screen draws, held in the middle of the screen with
   three rings turning slowly around it, so the sign-in reads as the same product
   the person already met. The form sits under it in one column.
--------------------------------------------------------------------------- */

export function DirectionB({ language, onSuccess, onLanguageChange, accent = ACCENTS.gold }: LoginV3Props & { accent?: Accent }) {
  const c = copyFor(language);
  const rtl = useRtl(language);
  const form = useLoginForm();
  const [focus, setFocus] = useState<string | null>(null);

  /* The Origin UI field, taken from direction A so both share one treatment:
     a hairline box, a gold focus ring, and a crimson ring while the form holds
     an error. No grey fills. */
  const invalid = Boolean(form.error);

  const box = (key: 'email' | 'password') => {
    const isEmail = key === 'email';
    const value = isEmail ? form.email : form.password;
    const set = isEmail ? form.setEmail : form.setPassword;
    const hot = focus === key;
    return (
      <label className="block">
        <span className="mb-1.5 block text-[11.5px]" style={{ color: MUTED }}>{isEmail ? c.email : c.password}</span>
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
            border: `1px solid ${invalid ? 'rgba(224,90,107,0.72)' : hot ? `rgba(${accent.rgb},0.72)` : 'rgba(255,255,255,0.13)'}`,
            boxShadow: invalid ? '0 0 0 3px rgba(224,90,107,0.12)' : hot ? `0 0 0 3px rgba(${accent.rgb},0.14)` : 'none',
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
      style={{ background: `radial-gradient(52% 38% at 50% 16%, rgba(${accent.rgb},0.13) 0%, rgba(${accent.rgb},0) 70%), linear-gradient(180deg, #05090F 0%, #070C15 55%, #0A1420 100%)`, color: INK, fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, -apple-system, 'Segoe UI', 'Noto Sans Arabic', Tahoma, sans-serif" }}
    >
      <div className="relative mx-auto flex min-h-[100dvh] w-full max-w-[430px] flex-col px-5 pb-4 pt-3 lg:max-w-[1060px] lg:px-8 lg:py-9">
        <header className="flex items-center justify-between">
          <Wordmark language={language} />
          <LangPill language={language} onLanguageChange={onLanguageChange} accent={accent} />
        </header>

        <div className="flex flex-1 flex-col items-center justify-center py-5 lg:py-0">
          <div className="w-full lg:max-w-[400px]">
            <div className="flex justify-center">
              <div className="lg:hidden"><ShieldHalo size={168} accent={accent} /></div>
              <div className="hidden lg:block"><ShieldHalo size={224} accent={accent} /></div>
            </div>

            <h1 className="mt-3 text-center text-[19px] font-semibold lg:mt-5 lg:text-[21px]" style={{ letterSpacing: 0 }}>
              {c.signInTitle}
            </h1>

            <form onSubmit={(e) => void form.submit(e, c, onSuccess)} className="mt-5 space-y-3">
              {box('email')}
              {box('password')}
              <div className="flex justify-end">
                <Link to="/reset-password" className="text-[11.5px]" style={{ color: MUTED }}>{c.forgot}</Link>
              </div>
              <button
                type="submit"
                disabled={form.busy}
                className="flex h-[50px] w-full items-center justify-center rounded-[14px] text-[15px] font-semibold"
                style={{ background: accent.cta, color: accent.inkOnCta, opacity: form.busy ? 0.75 : 1, boxShadow: `0 20px 44px -24px rgba(${accent.rgb},0.9)` }}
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

            <div className="my-3.5 flex items-center gap-3">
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

            <p className="mt-3.5 text-center text-[11.5px]" style={{ color: MUTED }}>
              {c.noAccount}{' '}
              <Link to="/?mode=signup" className="font-semibold" style={{ color: accent.light }}>{c.signUp}</Link>
            </p>
          </div>
        </div>

        <LegalFooter c={c} rtl={rtl} compact />
      </div>
    </div>
  );
}
