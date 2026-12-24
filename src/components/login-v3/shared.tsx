import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Check, ChevronDown, Globe } from 'lucide-react';
import { LANGUAGES, isRtl, type Language } from '../../i18n';
import supabase from '../../lib/supabase';
import { ACCENT, type Accent } from './accent';
import { AUTH, type AuthCopy } from '../auth/copy';
import { authErrorKind } from '../../lib/auth-error';

/* ---------------------------------------------------------------------------
   The three sign-in directions share one form, one auth path and one copy
   table. Only the drawing changes between them, so a direction can never
   quietly become a second implementation of signing in.

   The auth calls below are the same ones AuthPage makes, unchanged.
--------------------------------------------------------------------------- */

export const INK = '#F4F7FB';
export const MUTED = '#8A98AC';
export const FAINT = '#5C6A7E';
export const GOLD = '#3DDC97';
export const GOLD_LIGHT = '#7BF0C4';
// The main action, in the app's green: the same act wears the same colour on
// every screen, and the blue stays for the mark and for what cannot be pressed.
export const CTA = 'linear-gradient(135deg, #7BF0C4 0%, #3DDC97 46%, #17A473 100%)';
// The chip says the language in its own name: «AR» is two Latin letters in a
// screen that has none.
export const CODE: Record<Language, string> = { Arabic: 'العربية', English: 'English', French: 'Français', German: 'Deutsch', Spanish: 'Español', Dutch: 'Nederlands' };

/** The app's own shield, the one the check screen draws. */
export function ShieldGlyph({ size = 34, colour = GOLD_LIGHT, width = 1.6, fill = 'none' }: { size?: number; colour?: string; width?: number; fill?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 3.6 5.4 6v5.4c0 3.6 2.7 6.6 6.6 7.9 3.9-1.3 6.6-4.3 6.6-7.9V6L12 3.6Z"
        fill={fill}
        stroke={colour}
        strokeWidth={width}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** The shield held in the middle of the sign-in screen: a warm halo, two
    rings turning slowly around it, and the app's own shield at the centre.
    Kept in one place so the sign-in and the create-account screens cannot
    drift apart. CSS only; the breathe keeps a high floor so no frame of it
    ever reads dim. */
export function ShieldHalo({ size }: { size: number }) {
  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      <style>{`
        @keyframes vh-turn { to { transform: rotate(1turn); } }
        @keyframes vh-turn-rev { to { transform: rotate(-1turn); } }
        @keyframes vh-breathe { 0%,100% { opacity: .88; transform: scale(1); } 50% { opacity: 1; transform: scale(1.05); } }
        .vh-r1 { animation: vh-turn 26s linear infinite; }
        .vh-r2 { animation: vh-turn-rev 18s linear infinite; }
        .vh-r3 { animation: vh-turn 12s linear infinite; }
        .vh-core { animation: vh-breathe 5s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) { .vh-r1, .vh-r2, .vh-r3, .vh-core { animation: none; } }
      `}</style>
      <span aria-hidden="true" className="absolute rounded-full" style={{ inset: '-14%', background: 'radial-gradient(closest-side, rgba(61,220,151,0.26), rgba(61,220,151,0.07) 58%, rgba(61,220,151,0) 80%)' }} />
      <span aria-hidden="true" className="absolute inset-0 rounded-full" style={{ border: '1px solid rgba(61,220,151,0.22)' }} />
      <span aria-hidden="true" className="vh-r1 absolute inset-[8%] rounded-full" style={{ background: 'conic-gradient(from 0deg, transparent 0deg 288deg, rgba(123,240,196,0.98) 338deg, #7BF0C4 348deg, transparent 360deg)', maskImage: 'radial-gradient(farthest-side, transparent calc(100% - 1.8px), #000 calc(100% - 1.8px))', WebkitMaskImage: 'radial-gradient(farthest-side, transparent calc(100% - 1.8px), #000 calc(100% - 1.8px))' }} />
      <span aria-hidden="true" className="vh-r2 absolute inset-[22%] rounded-full" style={{ border: '1px solid rgba(61,220,151,0.34)' }} />
      <span aria-hidden="true" className="vh-r3 absolute inset-[24%] rounded-full" style={{ background: 'conic-gradient(from 120deg, transparent 0deg 312deg, rgba(255,255,255,1) 348deg, transparent 360deg)', maskImage: 'radial-gradient(farthest-side, transparent calc(100% - 1.8px), #000 calc(100% - 1.8px))', WebkitMaskImage: 'radial-gradient(farthest-side, transparent calc(100% - 1.8px), #000 calc(100% - 1.8px))' }} />
      <span className="vh-core relative flex items-center justify-center rounded-full" style={{ width: '52%', height: '52%', background: 'radial-gradient(circle at 50% 32%, rgba(123,240,196,0.34), rgba(61,220,151,0.10) 70%)', border: '1px solid rgba(123,240,196,0.62)', boxShadow: '0 0 68px -8px rgba(61,220,151,0.85), inset 0 1px 0 rgba(255,245,205,0.25)' }}>
        <ShieldGlyph size={size * 0.28} colour="#FFFFFF" width={1.6} />
      </span>
    </div>
  );
}

/* Supabase answers in its own words. The screen gets the sentence from the copy
   table; the raw text goes to the console and never onto the screen. */
const ERR_KEY: Record<string, keyof AuthCopy> = {
  invalid: 'errMismatch',
  rate: 'errRate',
  network: 'errServer',
  notConfirmed: 'errNotConfirmed',
  expired: 'errExpired',
  weakPassword: 'errShort',
  samePassword: 'errSamePassword',
  unknown: 'errServer',
};

export function authErrorCopy(err: unknown, c: AuthCopy): string {
  console.error('Auth error:', (err as { message?: string })?.message ?? err);
  return c[ERR_KEY[authErrorKind(err)]];
}

export function useLoginForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fail = (message: string) => { setError(message); setBusy(false); };

  const submit = async (event: FormEvent, c: AuthCopy, onSuccess: () => void) => {
    event.preventDefault();
    setError(null);
    if (!email.trim() || !password) return fail(c.errFill);
    setBusy(true);
    try {
      const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (authError) throw authError;
      onSuccess();
    } catch (err: any) {
      fail(authErrorCopy(err, c));
    }
  };

  const google = async (c: AuthCopy) => {
    setBusy(true);
    setError(null);
    try {
      const { error: oauthError } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${window.location.origin}/auth/callback` } });
      if (oauthError) throw oauthError;
    } catch {
      fail(c.errOauth);
    }
  };

  return { email, setEmail, password, setPassword, busy, error, submit, google };
}

export function LangPill({ language, onLanguageChange, tone = 'glass' }: { language: Language; onLanguageChange?: (l: Language) => void; tone?: 'glass' | 'bare' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);
  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label="language"
        className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[12px]"
        style={tone === 'glass' ? { background: 'rgba(10,15,24,0.72)', border: '1px solid rgba(61,220,151,0.20)', color: INK, backdropFilter: 'blur(10px)' } : { color: MUTED }}
      >
        <Globe size={13} color={GOLD_LIGHT} aria-hidden="true" />
        {CODE[language]}
        <ChevronDown size={13} color={MUTED} aria-hidden="true" />
      </button>
      {open ? (
        <ul className="absolute end-0 z-40 mt-2 w-[184px] overflow-hidden rounded-[14px] p-1" style={{ background: 'rgba(8,12,20,0.98)', border: '1px solid rgba(61,220,151,0.18)', boxShadow: '0 24px 50px -24px rgba(0,0,0,0.95)' }}>
          {LANGUAGES.map((entry) => {
            const on = entry.id === language;
            return (
              <li key={entry.id}>
                <button
                  type="button"
                  onClick={() => { onLanguageChange?.(entry.id); setOpen(false); }}
                  className="flex w-full items-center justify-between rounded-[10px] px-2.5 py-2 text-[13px]"
                  style={{ background: on ? 'rgba(61,220,151,0.14)' : 'transparent', color: on ? GOLD_LIGHT : INK }}
                >
                  {entry.label}
                  {on ? <Check size={13} color={GOLD_LIGHT} strokeWidth={2.6} aria-hidden="true" /> : null}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}

export function LegalFooter({ c, rtl, compact = false }: { c: AuthCopy; rtl: boolean; compact?: boolean }) {
  return (
    <footer className={`text-center ${compact ? 'space-y-1' : 'space-y-1.5'}`}>
      <p className="mx-auto max-w-[62ch] text-[10.5px] leading-relaxed" style={{ color: FAINT }}>
        {c.privacyNote}
      </p>
      {/* The footer of the front door carries the three pages a person looks for
          before signing up: both documents, and the way to write to the operator.
          Each one is a real page; a link to nowhere is worse than no link. */}
      <nav className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
        <Link to="/privacy" className="text-[11px]" style={{ color: MUTED }}>{c.privacy}</Link>
        <Link to="/terms" className="text-[11px]" style={{ color: MUTED }}>{c.terms}</Link>
        <Link to="/contact" className="text-[11px]" style={{ color: MUTED }}>{c.contact}</Link>
      </nav>
    </footer>
  );
}

export function Wordmark({ language }: { language: Language }) {
  return (
    <div className="flex items-center gap-2">
      <img src="/brand/v2/mark-light.png" alt="" className="h-7 w-auto select-none" />
      <span className="text-[15px] font-semibold" style={{ color: INK, letterSpacing: 0 }}>
        {language === 'Arabic' ? 'سوسبري' : 'Sussbury'}
      </span>
    </div>
  );
}

export function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
      <path d="M5.84 14.1c-.22-.66-.35-1.36-.35-2.1s.13-1.44.35-2.1V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l3.66-2.84z" fill="#FBBC05" />
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" fill="#EA4335" />
    </svg>
  );
}

export interface LoginV3Props {
  language: Language;
  dark?: boolean;
  onSuccess: () => void;
  onLanguageChange?: (language: Language) => void;
  /** The one accent; defaults to it, and exists as a prop so a test can draw a variant. */
  accent?: Accent;
}

export function useRtl(language: Language) { return isRtl(language); }
export function copyFor(language: Language): AuthCopy { return AUTH[language] ?? AUTH.English; }
export type { AuthCopy };
export type { ReactNode };
