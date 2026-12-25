import { useState, type CSSProperties, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { isRtl, type Language } from '../../i18n';
import { Icon } from '../system/Icon';
import { CTA, FAINT, GOLD_LIGHT, INK, MUTED } from './tokens';
import { LangPill, ShieldHalo, Wordmark } from './parts';

/* ---------------------------------------------------------------------------
   The pages around the front door: the two that a forgotten password passes
   through, and the three a person reads before making an account.

   They are not the sign-in screen, but they are the same door, so they are
   drawn with the same parts: the same ground, the same wordmark, the same
   language pill, the same field, the same green for the one action. The
   shell lives here so five pages cannot drift into five looks.
--------------------------------------------------------------------------- */

export const GROUND: CSSProperties = {
  background:
    'radial-gradient(52% 38% at 50% 16%, rgba(61,220,151,0.13) 0%, rgba(61,220,151,0) 70%), linear-gradient(180deg, #05090F 0%, #070C15 55%, #0A1420 100%)',
  color: INK,
  fontFamily: "-apple-system, 'Segoe UI', 'Noto Sans Arabic', 'Noto Sans', system-ui, Roboto, Tahoma, sans-serif",
};

export const CARD: CSSProperties = {
  background: 'rgba(255,255,255,0.028)',
  border: '1px solid rgba(255,255,255,0.09)',
  boxShadow: '0 30px 70px -50px rgba(0,0,0,0.95), inset 0 1px 0 rgba(255,255,255,0.05)',
};

/** The back arrow points at the edge the language reads from. */
export function BackLink({ to, label, rtl }: { to: string; label: string; rtl: boolean }) {
  return (
    <Link
      to={to}
      className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[12px]"
      style={{ background: 'rgba(10,15,24,0.72)', border: '1px solid rgba(61,220,151,0.20)', color: INK, backdropFilter: 'blur(10px)' }}
    >
      <Icon name="arrow_forward" size={14} color={GOLD_LIGHT} style={{ transform: rtl ? 'none' : 'scaleX(-1)' }} />
      {label}
    </Link>
  );
}

export function PublicShell({
  language,
  onLanguageChange,
  back,
  backLabel,
  children,
  footer,
  centre = false,
}: {
  language: Language;
  onLanguageChange?: (language: Language) => void;
  back?: string;
  backLabel?: string;
  children: ReactNode;
  footer?: ReactNode;
  /** Short pages sit in the middle of the screen instead of at the top. */
  centre?: boolean;
}) {
  const rtl = isRtl(language);
  return (
    <div dir={rtl ? 'rtl' : 'ltr'} className="min-h-[100dvh] w-full overflow-x-hidden" style={GROUND}>
      <div className="mx-auto flex min-h-[100dvh] w-full max-w-[430px] flex-col px-5 pb-5 pt-3">
        <header className="flex items-center justify-between gap-2">
          {back ? <BackLink to={back} label={backLabel ?? ''} rtl={rtl} /> : <span aria-hidden="true" />}
          <Wordmark language={language} />
          <LangPill language={language} onLanguageChange={onLanguageChange} />
        </header>

        <main className={`flex w-full flex-1 flex-col ${centre ? 'justify-center' : 'justify-start'} py-4`}>
          <div className="mx-auto w-full max-w-[400px]">{children}</div>
        </main>

        {footer ? <div className="pt-2">{footer}</div> : null}
      </div>
    </div>
  );
}

/** The one field shape: the sign-in screen's, so the same question looks the same. */
export function Field({
  label,
  value,
  onChange,
  type = 'text',
  autoComplete,
  dir,
  hint,
  trailing,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  autoComplete?: string;
  dir?: 'ltr' | 'rtl';
  hint?: string;
  trailing?: ReactNode;
}) {
  const [hot, setHot] = useState(false);
  return (
    <label className="block">
      <span className="mb-1 block text-[11.5px]" style={{ color: MUTED }}>
        {label}
      </span>
      <div className="relative">
        <input
          type={type}
          value={value}
          dir={dir}
          autoComplete={autoComplete}
          onChange={(event) => onChange(event.target.value)}
          onFocus={() => setHot(true)}
          onBlur={() => setHot(false)}
          className="h-11 w-full rounded-[10px] px-3 text-[15px] outline-none"
          style={{
            color: INK,
            background: 'rgba(255,255,255,0.022)',
            border: `1px solid ${hot ? 'rgba(61,220,151,0.72)' : 'rgba(255,255,255,0.13)'}`,
            boxShadow: hot ? '0 0 0 3px rgba(61,220,151,0.14)' : 'none',
            transition: 'border-color 180ms ease, box-shadow 180ms ease',
            paddingInlineEnd: trailing ? 42 : undefined,
          }}
        />
        {trailing ? <span className="absolute inset-y-0 end-1 flex items-center">{trailing}</span> : null}
      </div>
      {hint ? (
        <span className="mt-1 block text-[11px]" style={{ color: FAINT }}>
          {hint}
        </span>
      ) : null}
    </label>
  );
}

export function PrimaryButton({
  label,
  busy = false,
  disabled = false,
  type = 'submit',
  onClick,
}: {
  label: string;
  busy?: boolean;
  /** Nothing to press yet: the screen says why next to it. */
  disabled?: boolean;
  type?: 'submit' | 'button';
  onClick?: (event: FormEvent) => void;
}) {
  const off = busy || disabled;
  return (
    <button
      type={type}
      disabled={off}
      onClick={onClick}
      className="flex h-[50px] w-full items-center justify-center rounded-[14px] text-[15px] font-semibold"
      style={{
        background: CTA,
        color: '#04140D',
        opacity: off ? 0.45 : 1,
        boxShadow: off ? 'none' : '0 20px 44px -24px rgba(61,220,151,0.55)',
        cursor: off ? 'default' : 'pointer',
      }}
    >
      {busy ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" /> : label}
    </button>
  );
}

export function ErrorRow({ text }: { text: string }) {
  return (
    <p
      role="alert"
      className="flex items-start gap-1.5 rounded-[10px] px-2.5 py-2 text-[11.5px]"
      style={{ color: '#F3B7BF', background: 'rgba(224,90,107,0.10)', border: '1px solid rgba(224,90,107,0.28)' }}
    >
      <Icon name="error" size={13} color="#E05A6B" style={{ marginTop: 1, flexShrink: 0 }} />
      {text}
    </p>
  );
}

/** The answer to a form that worked: one icon, one sentence, one way on. */
export function DoneCard({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="text-center">
      <span
        className="mx-auto flex h-14 w-14 items-center justify-center rounded-full"
        style={{ background: 'rgba(61,220,151,0.12)', border: '1px solid rgba(61,220,151,0.34)' }}
      >
        <Icon name="check_circle" size={26} color={GOLD_LIGHT} />
      </span>
      <h1 className="mt-4 text-[19px] font-semibold" style={{ letterSpacing: 0 }}>
        {title}
      </h1>
      <p className="mx-auto mt-2 max-w-[36ch] text-[13px] leading-relaxed" style={{ color: MUTED }}>
        {body}
      </p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

/** A short page's heading, over the shield the front door holds. */
export function PageHeading({ title, body, shield = true }: { title: string; body: string; shield?: boolean }) {
  return (
    <div>
      {shield ? (
        <div className="flex justify-center">
          <ShieldHalo size={96} />
        </div>
      ) : null}
      <h1 className={`text-center text-[19px] font-semibold ${shield ? 'mt-2' : 'mt-1'}`} style={{ letterSpacing: 0 }}>
        {title}
      </h1>
      <p className="mx-auto mt-2 max-w-[40ch] text-center text-[13px] leading-relaxed" style={{ color: MUTED }}>
        {body}
      </p>
    </div>
  );
}

/** The language row the document pages carry at their foot. */
export function LanguageRow({ language, onLanguage }: { language: Language; onLanguage?: (language: Language) => void }) {
  return <div className="flex justify-center"><LangPill language={language} onLanguageChange={onLanguage} /></div>;
}
