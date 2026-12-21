import { useState } from 'react';
import { Link } from 'react-router-dom';
import { verdictLine } from '../../i18n/check';
import { CTA, FAINT, GOLD_LIGHT, GoogleMark, INK, LangPill, LegalFooter, MUTED, ShieldGlyph, Wordmark, copyFor, useLoginForm, useRtl, type LoginV3Props } from './shared';

/* ---------------------------------------------------------------------------
   Direction C — the product, working.

   The top of the screen is the thing the app actually does: a suspicious
   message, a scan line crossing it, and the engine's own sentence coming back
   in the danger colour. The form is the other half. The message is a sample and
   says so, because a screen that pretends to have checked something it has not
   is the one thing this product cannot do.
--------------------------------------------------------------------------- */

const SAMPLE: Record<string, string> = {
  Arabic: 'تم إيقاف حسابك مؤقتاً. أكمل التحقق من هنا: secure-login.example',
  English: 'Your account is paused. Finish the check here: secure-login.example',
  French: 'Votre compte est suspendu. Terminez la vérification ici : secure-login.example',
  German: 'Ihr Konto ist vorübergehend gesperrt. Prüfung hier abschließen: secure-login.example',
  Spanish: 'Tu cuenta está suspendida. Termina la verificación aquí: secure-login.example',
  Dutch: 'Je account is tijdelijk geblokkeerd. Rond de controle hier af: secure-login.example',
};

const SAMPLE_TAG: Record<string, string> = {
  Arabic: 'مثال', English: 'Example', French: 'Exemple', German: 'Beispiel', Spanish: 'Ejemplo', Dutch: 'Voorbeeld',
};

export function DirectionC({ language, onSuccess, onLanguageChange }: LoginV3Props) {
  const c = copyFor(language);
  const rtl = useRtl(language);
  const form = useLoginForm();
  const [focus, setFocus] = useState<string | null>(null);
  const danger = '#E05A6B';
  const line = verdictLine[language]?.dangerous ?? verdictLine.English.dangerous;

  const box = (key: 'email' | 'password') => {
    const isEmail = key === 'email';
    const value = isEmail ? form.email : form.password;
    const set = isEmail ? form.setEmail : form.setPassword;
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
          className="h-[50px] w-full rounded-[14px] px-3.5 text-[15px] outline-none"
          style={{
            background: 'rgba(255,255,255,0.035)',
            border: `1px solid ${focus === key ? 'rgba(212,175,55,0.62)' : 'rgba(255,255,255,0.10)'}`,
            color: INK,
            transition: 'border-color 200ms ease, box-shadow 200ms ease',
            boxShadow: focus === key ? '0 0 0 3px rgba(212,175,55,0.12)' : 'none',
          }}
        />
      </label>
    );
  };

  return (
    <div
      dir={rtl ? 'rtl' : 'ltr'}
      className="relative min-h-[100dvh] w-full overflow-hidden"
      style={{ background: 'radial-gradient(58% 40% at 50% 0%, rgba(212,175,55,0.12) 0%, rgba(212,175,55,0) 70%), linear-gradient(180deg, #05080E 0%, #070C15 58%, #0A1420 100%)', color: INK, fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, -apple-system, 'Segoe UI', 'Noto Sans Arabic', Tahoma, sans-serif" }}
    >
      <style>{`
        @keyframes vc-sweep { 0% { transform: translateY(-6%); opacity: 0; } 12% { opacity: 1; } 88% { opacity: 1; } 100% { transform: translateY(106%); opacity: 0; } }
        @keyframes vc-glow { 0%,100% { box-shadow: 0 0 0 0 rgba(224,90,107,0); } 50% { box-shadow: 0 0 26px -6px rgba(224,90,107,0.45); } }
        .vc-line { animation: vc-sweep 3.6s cubic-bezier(.4,0,.6,1) infinite; }
        .vc-verdict { animation: vc-glow 3.6s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) { .vc-line { display: none; } .vc-verdict { animation: none; } }
      `}</style>

      <div className="relative mx-auto flex min-h-[100dvh] w-full max-w-[430px] flex-col px-5 pb-4 pt-3 lg:max-w-[1060px] lg:px-8 lg:py-9">
        <header className="flex items-center justify-between">
          <Wordmark language={language} />
          <LangPill language={language} onLanguageChange={onLanguageChange} />
        </header>

        <div className="flex flex-1 flex-col justify-center gap-5 py-4 lg:grid lg:grid-cols-2 lg:items-center lg:gap-12 lg:py-0">
          <div className="relative mx-auto w-full lg:max-w-[440px]">
            <div className="relative overflow-hidden rounded-[22px]" style={{ background: 'linear-gradient(180deg, #0A0F18, #070B12)', border: '1px solid rgba(212,175,55,0.16)', boxShadow: '0 40px 80px -50px rgba(0,0,0,1)' }}>
              <span className="absolute end-3 top-3 z-10 rounded-full px-2 py-0.5 text-[9.5px]" style={{ background: 'rgba(255,255,255,0.06)', color: MUTED }}>
                {SAMPLE_TAG[language] ?? SAMPLE_TAG.English}
              </span>

              <div className="relative px-4 pb-3 pt-7">
                <div className="flex items-start gap-2.5">
                  <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px]" style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)' }}>
                    <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.6 6.4h14.8v9.2H9.8L5.8 19v-3.4H4.6V6.4Z" fill="none" stroke={MUTED} strokeWidth="1.5" strokeLinejoin="round" /></svg>
                  </span>
                  <p dir="auto" className="text-[13px] leading-[1.65]" style={{ color: '#DCE3EC' }}>
                    {SAMPLE[language] ?? SAMPLE.English}
                  </p>
                </div>
                <div className="vc-line pointer-events-none absolute inset-x-0 top-0 h-[2px]" style={{ background: 'linear-gradient(90deg, transparent, rgba(247,227,140,0.95), transparent)', boxShadow: '0 0 18px 2px rgba(247,227,140,0.35)' }} />
              </div>

              <div className="vc-verdict flex items-center gap-2.5 border-t px-4 py-3" style={{ borderColor: 'rgba(224,90,107,0.24)', background: 'rgba(224,90,107,0.08)' }}>
                <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full" style={{ background: 'rgba(224,90,107,0.16)', border: '1px solid rgba(224,90,107,0.5)' }}>
                  <ShieldGlyph size={13} colour={danger} width={1.7} />
                </span>
                <p dir="auto" className="text-[12px] leading-[1.6]" style={{ color: '#F3B7BF' }}>{line}</p>
              </div>
            </div>
          </div>

          <div className="mx-auto w-full lg:max-w-[400px]">
            <h1 className="text-[20px] font-semibold" style={{ letterSpacing: 0 }}>{c.signInTitle}</h1>
            <form onSubmit={(e) => void form.submit(e, c, onSuccess)} className="mt-4 space-y-3">
              {box('email')}
              {box('password')}
              <div className="flex justify-end">
                <Link to="/reset-password" className="text-[11.5px]" style={{ color: MUTED }}>{c.forgot}</Link>
              </div>
              <button
                type="submit"
                disabled={form.busy}
                className="flex h-[50px] w-full items-center justify-center rounded-[14px] text-[15px] font-semibold"
                style={{ background: CTA, color: '#0A0F18', opacity: form.busy ? 0.75 : 1, boxShadow: '0 20px 44px -24px rgba(212,175,55,0.9)' }}
              >
                {form.busy ? '…' : c.submitSignIn}
              </button>
            </form>

            {form.error ? <p role="alert" className="mt-2.5 text-[11.5px]" style={{ color: '#F09AA6' }}>{form.error}</p> : null}

            <div className="my-3 flex items-center gap-3">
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

            <p className="mt-3 text-center text-[11.5px]" style={{ color: MUTED }}>
              {c.noAccount}{' '}
              <Link to="/?mode=signup" className="font-semibold" style={{ color: GOLD_LIGHT }}>{c.signUp}</Link>
            </p>
          </div>
        </div>

        <LegalFooter c={c} rtl={rtl} compact />
      </div>
    </div>
  );
}
