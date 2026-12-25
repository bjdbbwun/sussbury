// Inviting someone, for real.
//
// The audit caught the previous version: a «دعوة فرد جديد» control that fired no
// request and opened nothing, so the circle could never grow. This card mints an
// invite through the server route, shows the code the person has to pass on,
// lets them copy it, and keeps the invites they already sent in view until one
// is accepted.

import { useCallback, useEffect, useState } from 'react';
import type { Language } from '../../i18n';
import { Icon } from '../system/Icon';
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

interface PendingInvite {
  code: string;
  expires_at?: string | null;
}

export function InviteCard({ language, onInvited }: { language: Language; onInvited?: () => void }) {
  const t = familyCopy(language);
  const [target, setTarget] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [minted, setMinted] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingInvite[]>([]);

  const loadPending = useCallback(async () => {
    try {
      const response = await fetch('/api/v1/family/invites', { headers: await getAuthHeaders() });
      const body = await response.json().catch(() => ({}));
      if (!response.ok || !body?.success) return;
      const sent = Array.isArray(body.sent) ? body.sent : [];
      setPending(sent.filter((row: PendingInvite) => Boolean(row?.code)).slice(0, 5));
    } catch {
      // A list that cannot be read is not a reason to lose the form.
    }
  }, []);

  useEffect(() => {
    void loadPending();
  }, [loadPending]);

  const invite = useCallback(async () => {
    const value = target.trim();
    if (!value) {
      setError(t.inviteMissing);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const body = value.includes('@') ? { email: value } : { phone: value };
      const response = await fetch('/api/v1/family/invites', {
        method: 'POST',
        headers: await getAuthHeaders(),
        body: JSON.stringify(body),
      });
      const payload = await response.json().catch(() => ({}));
      if (response.ok && payload?.success) {
        setMinted(String(payload.invite?.code ?? ''));
        setTarget('');
        await loadPending();
        onInvited?.();
        return;
      }
      setError(String(payload?.code ?? '') === 'own_account' ? t.inviteOwnAccount : t.inviteFailed);
    } catch {
      setError(t.inviteFailed);
    } finally {
      setBusy(false);
    }
  }, [loadPending, onInvited, t, target]);

  const copy = useCallback(async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(code);
      window.setTimeout(() => setCopied(null), 2000);
    } catch {
      setCopied(null);
    }
  }, []);

  return (
    <section className="rounded-[18px] p-4" style={{ background: C.surface, boxShadow: 'var(--shadow-card)' }}>
      <h2 className="text-[15px] font-semibold" style={{ color: C.ink }}>{t.inviteTitle}</h2>
      <p className="mt-0.5 text-[12px]" style={{ color: C.ink2 }}>{t.inviteSub}</p>

      <div className="mt-2 flex items-center gap-2">
        <input
          dir="ltr"
          value={target}
          onChange={(event) => setTarget(event.target.value)}
          placeholder={t.invitePlaceholder}
          className="min-w-0 flex-1 rounded-[12px] px-3 py-2 text-[13px] outline-none"
          style={{ background: 'var(--surface-2)', border: `1px solid ${C.line}`, color: C.ink }}
        />
        <button
          type="button"
          onClick={() => void invite()}
          disabled={busy}
          className="rounded-[12px] px-3 py-2 text-[12.5px] font-medium"
          style={{ background: 'var(--accent)', color: 'var(--on-accent, #fff)', opacity: busy ? 0.6 : 1 }}
        >
          {busy ? t.inviteWorking : t.inviteAction}
        </button>
      </div>
      {error ? <p className="mt-1 text-[11.5px]" style={{ color: C.danger }}>{error}</p> : null}

      {minted ? (
        <div className="mt-3 rounded-[12px] p-3" style={{ background: 'var(--accent-soft)' }}>
          <p className="text-[11.5px]" style={{ color: C.ink2 }}>{t.inviteCodeLabel}</p>
          <div className="mt-1 flex items-center justify-between gap-2">
            <span dir="ltr" className="text-[18px] font-semibold tracking-wider" style={{ color: C.ink }}>{minted}</span>
            <button type="button" onClick={() => void copy(minted)} className="text-[12px] font-medium" style={{ color: C.green }}>
              {copied === minted ? t.inviteCopied : t.inviteCopy}
            </button>
          </div>
        </div>
      ) : null}

      {pending.length > 0 ? (
        <div className="mt-3">
          <p className="text-[12px] font-medium" style={{ color: C.ink }}>{t.invitePending}</p>
          <ul className="mt-1 space-y-1">
            {pending.map((row) => (
              <li key={row.code} className="flex items-center justify-between gap-2">
                <span dir="ltr" className="text-[13px]" style={{ color: C.ink }}>{row.code}</span>
                <button type="button" onClick={() => void copy(row.code)} className="text-[11.5px]" style={{ color: C.green }}>
                  {copied === row.code ? t.inviteCopied : t.inviteCopy}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <p className="mt-2 text-[11px]" style={{ color: C.ink3 }}>{t.inviteHintLine}</p>
    </section>
  );
}
