// Joining a circle, from the app that shows the code.
//
// An invite that can be created and never accepted is not a circle. This is the
// accepting side: the person types the code they were given, the app calls
// /api/v1/family/link, and the screen says what happened, including the three
// ways it can fail for a reason the person can act on.

import { useCallback, useRef, useState } from 'react';
import type { Language } from '../../i18n';
import { getAuthHeaders } from '../../lib/api';
import { familyCopy } from './copy';

const C = {
  surface: 'var(--surface)',
  line: 'var(--line)',
  ink: 'var(--ink)',
  ink2: 'var(--muted)',
  ink3: 'var(--faint)',
  green: 'var(--accent)',
  danger: 'var(--danger-ink)',
};

type JoinState =
  | { kind: 'idle' }
  | { kind: 'working' }
  | { kind: 'done' }
  | { kind: 'error'; message: string };

export function JoinCircle({ language, onJoined }: { language: Language; onJoined: () => void }) {
  const t = familyCopy(language);
  const [code, setCode] = useState('');
  const [state, setState] = useState<JoinState>({ kind: 'idle' });
  // A ref, not the state: two taps in the same tick both read the old state, and
  // the audit saw two POSTs to the same route in one second.
  const inFlight = useRef(false);

  const join = useCallback(async () => {
    if (inFlight.current) return;
    const value = code.trim();
    if (value.length < 4) {
      setState({ kind: 'error', message: t.joinWrong });
      return;
    }
    inFlight.current = true;
    setState({ kind: 'working' });
    try {
      const response = await fetch('/api/v1/family/link', {
        method: 'POST',
        headers: await getAuthHeaders(),
        body: JSON.stringify({ code: value }),
      });
      const body = await response.json().catch(() => ({}));
      if (response.ok && body?.success) {
        setState({ kind: 'done' });
        setCode('');
        onJoined();
        return;
      }
      const reason = String(body?.code ?? '');
      const message =
        reason === 'invite_not_found' ? t.joinNotFound
          : reason === 'invite_used' ? t.joinUsed
            : reason === 'invite_expired' ? t.joinExpired
              : reason === 'invite_other_account' ? t.joinOtherAccount
                : reason === 'invalid_invite' ? t.joinWrong
                  : reason === 'already_linked' ? t.joinAlready
                    : reason === 'self_link' ? t.joinSelf
                      : reason === 'not_a_guardian' ? t.joinNotGuardian
                        : t.joinFailed;
      setState({ kind: 'error', message });
    } catch {
      setState({ kind: 'error', message: t.joinFailed });
    } finally {
      inFlight.current = false;
    }
  }, [code, onJoined, t]);

  return (
    <section className="rounded-[18px] p-4" style={{ background: C.surface, boxShadow: 'var(--shadow-card)' }}>
      <h2 className="text-[15px] font-semibold" style={{ color: C.ink }}>{t.joinTitle}</h2>
      <p className="mt-0.5 text-[12px]" style={{ color: C.ink2 }}>{t.joinSub}</p>
      <div className="mt-2 flex items-center gap-2">
        <input
          dir="ltr"
          value={code}
          onChange={(event) => setCode(event.target.value)}
          placeholder={t.joinPlaceholder}
          className="min-w-0 flex-1 rounded-[12px] px-3 py-2 text-[13px] outline-none"
          style={{ background: 'var(--surface-2)', border: `1px solid ${C.line}`, color: C.ink }}
        />
        <button
          type="button"
          onClick={() => void join()}
          disabled={state.kind === 'working'}
          className="rounded-[12px] px-3 py-2 text-[12.5px] font-medium"
          style={{ background: 'var(--accent)', color: 'var(--on-accent, #fff)', opacity: state.kind === 'working' ? 0.6 : 1 }}
        >
          {state.kind === 'working' ? t.joinWorking : t.joinAction}
        </button>
      </div>
      {state.kind === 'error' ? (
        <p className="mt-1 text-[11.5px]" style={{ color: C.danger }}>{state.message}</p>
      ) : null}
      {state.kind === 'done' ? (
        <p className="mt-1 text-[11.5px]" style={{ color: C.green }}>{t.joinDone}</p>
      ) : null}
      {/* The validity belongs to the code that is about to be typed, never under a
          wrong-code error, where it would contradict the line above it. */}
      {state.kind === 'idle' || state.kind === 'working' ? (
        <p className="mt-1 text-[11px]" style={{ color: C.ink3 }}>{t.joinHint}</p>
      ) : null}
    </section>
  );
}
