import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { isRtl, type Language } from '../../i18n';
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
/* The drawing parts live in parts.tsx and are re-exported here, so every
   screen that already speaks to this file keeps working. */
export { ShieldGlyph, ShieldHalo, LangPill, Wordmark, GoogleMark, CODE } from './parts';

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
      // The attempt goes through the server, which counts failures and holds the
      // door after too many of them. The browser keeps the session, the server
      // never does: it hands back the tokens and forgets them.
      const response = await fetch('/api/v1/auth/sign-in', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const body = await response.json().catch(() => ({}));
      if (response.status === 429 || body?.code === 'locked') {
        fail(c.errLocked);
        return;
      }
      if (!response.ok || !body?.success) throw new Error(String(body?.code ?? 'bad_credentials'));
      const { error: sessionError } = await supabase.auth.setSession({
        access_token: String(body.session?.access_token ?? ''),
        refresh_token: String(body.session?.refresh_token ?? ''),
      });
      if (sessionError) throw sessionError;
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
