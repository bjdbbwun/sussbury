import React, { useState, useEffect, useRef } from 'react';
import { Phone, Trash2, Plus, ShieldAlert, Loader2, Users, AlertTriangle } from 'lucide-react';
import type { Language } from '../i18n';
import { familyCopy } from '../i18n/family';
import supabase from '../lib/supabase';
import { ShieldMark } from './ShieldMark';
import { formatWhen } from '../lib/when';
import { getAuthHeaders } from '../lib/api';
import { verdictWord } from '../lib/verdict-words';

// The family screen does three things, and only three: it holds the numbers the
// person would call in an emergency, it records an SOS when they press it, and
// it shows the alerts recorded for the people they look after. It shows no
// score, no count and no figure it did not read from the database: a family
// safety page that invents a "96%" is worse than one that says nothing.

interface FamilyShieldProps {
  language: Language;
}

interface TrustedContact {
  id: string;
  name: string;
  relationship: string;
  phone: string;
  email: string;
}

interface SeniorAlert {
  id: string;
  title: string;
  desc: string;
  time: string;
}

interface Senior {
  id: string;
  name: string;
  alerts: SeniorAlert[];
}


export const FamilyShield = ({ language }: FamilyShieldProps) => {
  const c = familyCopy[language];

  const [contacts, setContacts] = useState<TrustedContact[]>([]);
  const [contactsState, setContactsState] = useState<'loading' | 'ready' | 'error'>('loading');

  const [name, setName] = useState('');
  const [relationship, setRelationship] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [adding, setAdding] = useState(false);

  const [sos, setSos] = useState<'idle' | 'counting' | 'sent' | 'failed'>('idle');
  const [count, setCount] = useState(5);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [seniors, setSeniors] = useState<Senior[]>([]);

  // Linking a family account: an invite from one side, an acceptance from the
  // other. Neither call can attach an account that did not accept, and every
  // failure shows the same sentence, so a wrong code and a used one read alike.
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteToken, setInviteToken] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [inviteState, setInviteState] = useState<'idle' | 'working' | 'done' | 'failed'>('idle');
  const [copied, setCopied] = useState(false);
  const [acceptCode, setAcceptCode] = useState('');
  const [acceptState, setAcceptState] = useState<'idle' | 'working' | 'done' | 'failed'>('idle');
  const [acceptName, setAcceptName] = useState('');

  const createInvite = async (event: React.FormEvent) => {
    event.preventDefault();
    if (inviteState === 'working') return;
    setInviteState('working');
    setInviteToken('');
    setCopied(false);
    try {
      // The generated Database type has no Functions section, so rpc is typed
      // with never arguments; the call itself is the plain PostgREST one.
      const { data, error } = await (supabase as any).rpc('create_family_invite', { p_email: inviteEmail.trim() });
      if (error) throw error;
      const row = Array.isArray(data) ? data[0] : data;
      if (!row?.token) throw new Error('no token');
      setInviteToken(String(row.token));
      setInviteCode(String(row.code ?? ''));
      setInviteState('done');
    } catch {
      setInviteState('failed');
    }
  };

  const acceptInvite = async (event: React.FormEvent) => {
    event.preventDefault();
    if (acceptState === 'working') return;
    setAcceptState('working');
    try {
      // Through the server, like every other family write: one place decides
      // what a family write may do, and the browser never holds a key.
      const response = await fetch('/api/v1/family/link', {
        method: 'POST',
        headers: await getAuthHeaders(),
        body: JSON.stringify({ code: acceptCode.trim() }),
      });
      if (!response.ok) throw new Error('link failed');
      const body = (await response.json()) as { linked?: { guardianName?: string | null } };
      setAcceptName(String(body?.linked?.guardianName ?? ''));
      setAcceptState('done');
    } catch {
      setAcceptState('failed');
    }
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setContactsState('ready'); return; }
      const { data, error } = await (supabase.from('trusted_contacts') as any)
        .select('id, name, relationship, phone, email')
        .order('created_at', { ascending: true });
      if (cancelled) return;
      if (error) { setContactsState('error'); return; }
      setContacts((data ?? []) as TrustedContact[]);
      setContactsState('ready');
    })();
    return () => { cancelled = true; };
  }, []);

  // The alerts recorded for the people this account guards, and nothing else.
  // Read from the server so the web and the Android app see the same list from
  // the same place, and so the browser never needs a table grant to show it.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const response = await fetch('/api/v1/family/alerts', { headers: await getAuthHeaders() });
        if (!response.ok) return;
        const body = (await response.json()) as {
          circle?: { id: string; name: string | null; alerts: any[] }[];
        };
        if (cancelled) return;
        const withAlerts: Senior[] = (body.circle ?? []).map((row) => ({
          id: row.id,
          name: row.name || c.watching,
          alerts: (row.alerts ?? []).map((a) => ({
            id: a.id,
            title: a.alert_type === 'sos_manual' ? c.sosAlert : c.threatAlert,
            // The verdict, said in words. The row no longer carries the
            // address, and the guardian never needed it to help.
            desc: a.alert_type === 'sos_manual'
              ? c.sosAlert
              : verdictWord(a.verdict ?? 'unknown', language),
            isSos: a.alert_type === 'sos_manual',
            time: formatWhen(a.created_at, language),
          })),
        }));
        setSeniors(withAlerts);
      } catch {
        // A list that cannot be read stays empty rather than showing a guess.
      }
    })();
    return () => { cancelled = true; };
  }, [c.watching, language]);

  const addContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim() || adding) return;
    setAdding(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setContactsState('error'); setAdding(false); return; }
    const { data, error } = await (supabase.from('trusted_contacts') as any)
      .insert({
        owner_id: user.id,
        name: name.trim(),
        relationship: relationship.trim() || null,
        phone: phone.trim(),
        email: email.trim() || null,
      })
      .select('id, name, relationship, phone, email')
      .single();
    setAdding(false);
    if (error || !data) { setContactsState('error'); return; }
    setContactsState('ready');
    setContacts((prev) => [...prev, data as TrustedContact]);
    setName(''); setRelationship(''); setPhone(''); setEmail('');
  };

  const removeContact = async (id: string) => {
    const { error } = await (supabase.from('trusted_contacts') as any).delete().eq('id', id);
    if (error) { setContactsState('error'); return; }
    setContacts((prev) => prev.filter((row) => row.id !== id));
  };

  // The alert goes through the server, which writes the row and rings the
  // guardian's devices in one act. The row used to be written here, so the
  // guardian found it the next time they opened the app - which is the one
  // moment an SOS cannot wait for.
  //
  // The location is asked for with a hard eight second limit: a fix that does
  // not arrive by then is not worth waiting for, and an SOS without a location
  // is still an SOS.
  const locate = async (): Promise<{ lat: number; lng: number; accuracy: number } | null> => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return null;
    return new Promise((resolve) => {
      let settled = false;
      const finish = (value: { lat: number; lng: number; accuracy: number } | null) => {
        if (!settled) { settled = true; resolve(value); }
      };
      const timer = setTimeout(() => finish(null), 8000);
      navigator.geolocation.getCurrentPosition(
        (position) => {
          clearTimeout(timer);
          finish({ lat: position.coords.latitude, lng: position.coords.longitude, accuracy: position.coords.accuracy });
        },
        () => { clearTimeout(timer); finish(null); },
        { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 },
      );
    });
  };

  const recordSos = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setSos('failed'); return; }
    const position = await locate();
    try {
      const headers = await getAuthHeaders();
      const response = await fetch('/api/v1/sos', {
        method: 'POST',
        headers,
        body: JSON.stringify(position ?? {}),
      });
      setSos(response.ok ? 'sent' : 'failed');
    } catch {
      setSos('failed');
    }
  };

  useEffect(() => {
    if (sos !== 'counting') return;
    if (count === 0) { setSos('idle'); void recordSos(); return; }
    timerRef.current = setTimeout(() => setCount((n) => n - 1), 1000);
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, [sos, count]);

  const startSos = () => { setCount(5); setSos('counting'); };
  const cancelSos = () => { if (timerRef.current) clearTimeout(timerRef.current); setSos('idle'); setCount(5); };

  const field =
    'w-full rounded-[var(--r-md)] border border-line-strong bg-surface px-3.5 py-2.5 text-[14px] text-ink placeholder:text-faint focus:border-accent focus:outline-none';

  const badge = (tone: 'neutral' | 'safe' | 'pending' | 'alert', Icon: typeof Users) => {
    // The tone lives in the badge, not in the card: a whole panel of colour
    // reads as a warning where there is none, and the rest of the app keeps its
    // white cards. Same three colours as the verdict chips.
    const tones: Record<string, string> = {
      neutral: 'border-line bg-bg-soft text-muted',
      safe: 'border-safe/30 bg-safe-soft text-safe-ink',
      pending: 'border-warn/30 bg-warn-soft text-warn-ink',
      alert: 'border-danger/30 bg-danger-soft text-danger-ink',
    };
    return (
      <span className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--r-sm)] border ${tones[tone]}`}>
        <Icon className="h-4 w-4" />
      </span>
    );
  };

  const card = 'space-y-3 rounded-[var(--r-lg)] border border-line bg-surface p-4 shadow-[var(--shadow-card)]';
  const heading = 'text-[14px] font-semibold text-ink';

  return (
    <div className="mx-auto w-full max-w-[760px] space-y-4" dir={language === 'Arabic' ? 'rtl' : 'ltr'}>
      <div className="space-y-4">
        <header className="flex items-start gap-3">
          <ShieldMark className="h-9 w-auto shrink-0" />
          <div className="min-w-0">
            <h1 className="text-[20px] font-semibold leading-tight tracking-[-0.01em] text-ink sm:text-[26px]">{c.title}</h1>
            <p className="mt-1 text-[13px] leading-relaxed text-muted">{c.lede}</p>
          </div>
        </header>

        {/* The SOS: one button, a countdown you can stop, and an honest result. */}
        <section className={`${card} border-danger/25`}>
          <div className="flex items-start gap-3">
            {badge('alert', AlertTriangle)}
            <div className="min-w-0 flex-1">
              <h2 className={heading}>{c.sosTitle}</h2>
              <p className="mt-1 text-xs leading-relaxed text-muted">{c.sosBody}</p>
            </div>
          </div>

          {sos === 'counting' ? (
            <button
              onClick={cancelSos}
              className="mt-4 flex w-full flex-col items-center gap-2 rounded-[var(--r-md)] border border-line-strong bg-bg-soft px-4 py-6 text-ink"
            >
              <span className="text-xs text-muted">{c.sosCounting}</span>
              <span className="text-4xl font-semibold tabular-nums">{count}</span>
              <span className="text-xs underline">{c.sosCancel}</span>
            </button>
          ) : (
            <button
              onClick={startSos}
              className="mt-4 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-[var(--r-md)] bg-danger px-4 py-3.5 text-[15px] font-semibold text-on-verdict"
            >
              <AlertTriangle className="h-5 w-5" />
              {c.sosButton}
            </button>
          )}

          {sos === 'sent' && (
            <p className="mt-3 rounded-[var(--r-md)] border border-safe/30 bg-safe-soft px-3.5 py-2.5 text-[12.5px] leading-relaxed text-safe-ink">
              {c.sosSent}
            </p>
          )}
          {sos === 'failed' && (
            <div className="mt-3 space-y-2">
              <p className="rounded-[var(--r-md)] border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-[12.5px] leading-relaxed text-danger-ink">
                {c.sosFailed}
              </p>
              <p className="text-[11px] text-muted">{c.sosCallNow}</p>
              <div className="flex flex-wrap gap-2">
                {contacts.map((contact) => (
                  <a
                    key={contact.id}
                    href={`tel:${contact.phone}`}
                    className="flex items-center gap-2 rounded-[var(--r-md)] border border-line-strong bg-surface-2 px-3.5 py-2.5 text-[13.5px] text-ink"
                  >
                    <Phone className="h-4 w-4" />
                    {contact.name}
                  </a>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* The circle: the numbers the SOS can reach. A link that exists is
            green here, the same green that means safe on the check screen. */}
        <section className={card}>
          <div className="flex items-center gap-3">
            {badge('safe', Users)}
            <h2 className={heading}>{c.circle}</h2>
          </div>

          {contactsState === 'loading' && (
            <p className="flex items-center gap-2 text-xs text-muted">
              <Loader2 className="h-4 w-4 animate-spin" />
              {c.circleLoading}
            </p>
          )}

          {contactsState === 'error' && (
            <p className="rounded-[var(--r-md)] border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-[12.5px] leading-relaxed text-danger-ink">
              {c.circleError}
            </p>
          )}

          {contactsState === 'ready' && contacts.length === 0 && (
            <p className="rounded-[var(--r-md)] border border-dashed border-line-strong px-3.5 py-3.5 text-[12.5px] leading-relaxed text-muted">
              {c.circleEmpty}
            </p>
          )}

          {contacts.length > 0 && (
            <ul className="space-y-2">
              {contacts.map((contact) => (
                <li
                  key={contact.id}
                  className="flex items-center gap-3 rounded-[var(--r-md)] border border-line bg-surface-2 px-3.5 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm text-ink">{contact.name}</p>
                    <p dir="ltr" className="truncate text-xs tabular-nums text-muted">{contact.phone}</p>
                    {contact.relationship && (
                      <p className="truncate text-[11px] text-faint">{contact.relationship}</p>
                    )}
                  </div>
                  <a
                    href={`tel:${contact.phone}`}
                    aria-label={c.call}
                    className="rounded-lg border border-line-strong p-2 text-muted"
                  >
                    <Phone className="h-4 w-4" />
                  </a>
                  <button
                    onClick={() => removeContact(contact.id)}
                    aria-label={c.remove}
                    className="rounded-lg p-2 text-danger-ink"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Adding someone: four fields, saved only if the database took them. */}
        <section className={card}>
          <div className="flex items-center gap-3">
            {badge('neutral', Plus)}
            <h2 className={heading}>{c.addTitle}</h2>
          </div>
          <form onSubmit={addContact} className="space-y-2">
            <input className={field} placeholder={c.addNamePlaceholder} aria-label={c.addName} value={name} onChange={(e) => setName(e.target.value)} />
            <input className={field} placeholder={c.addRelationPlaceholder} aria-label={c.addRelation} value={relationship} onChange={(e) => setRelationship(e.target.value)} />
            <input className={field} dir="ltr" type="tel" placeholder={c.addPhonePlaceholder} aria-label={c.addPhone} value={phone} onChange={(e) => setPhone(e.target.value)} />
            <input className={field} dir="ltr" type="email" placeholder={c.addEmail} aria-label={c.addEmail} value={email} onChange={(e) => setEmail(e.target.value)} />
            <button
              type="submit"
              disabled={adding || !name.trim() || !phone.trim()}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[var(--r-md)] bg-accent px-4 py-2.5 text-[14px] font-medium text-on-accent disabled:bg-bg-soft disabled:text-faint"
            >
              {adding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              {c.addSubmit}
            </button>
          </form>
        </section>

        {/* The link: one side creates, the other accepts. Waiting is amber, the
            same amber that means "not decided yet" on the check screen. */}
        <section className={card}>
          <div className="flex items-center gap-3">
            {badge('pending', ShieldAlert)}
            <h2 className={heading}>{c.linkTitle}</h2>
          </div>
          <p className="text-xs leading-relaxed text-muted">{c.linkLede}</p>

          <form onSubmit={createInvite} className="space-y-2">
            <label htmlFor="invite-email" className="block text-xs text-muted">{c.inviteEmailLabel}</label>
            <input
              id="invite-email"
              dir="ltr"
              type="email"
              inputMode="email"
              className={field}
              placeholder="name@example.com"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
            />
            <button
              type="submit"
              disabled={inviteState === 'working' || !inviteEmail.trim()}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[var(--r-md)] bg-accent px-4 py-2.5 text-[14px] font-medium text-on-accent disabled:bg-bg-soft disabled:text-faint"
            >
              {inviteState === 'working' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              {inviteState === 'working' ? c.inviteWorking : c.inviteSubmit}
            </button>
          </form>

          {inviteState === 'done' && inviteToken && (
            <div className="space-y-2 rounded-[var(--r-md)] border border-warn/30 bg-warn-soft p-3.5">
              <p className="text-xs text-warn-ink">{c.inviteCodeLabel}</p>
              {/* A code is read and copied left to right, even in an Arabic page.
                  Six characters, spaced, because this one gets read out loud. */}
              <p dir="ltr" className="select-all rounded-lg bg-surface-2 p-4 text-center text-2xl font-medium tracking-[0.35em] tabular-nums text-ink">
                {inviteCode || inviteToken}
              </p>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(inviteCode || inviteToken);
                    setCopied(true);
                  } catch {
                    setCopied(false);
                  }
                }}
                className="w-full rounded-[var(--r-md)] border border-line-strong px-3.5 py-2.5 text-[13.5px] text-ink"
              >
                {copied ? c.inviteCopied : c.inviteCopy}
              </button>
              <p className="text-xs leading-relaxed text-muted">{c.inviteHint}</p>
            </div>
          )}
          {inviteState === 'failed' && (
            <p role="alert" className="text-sm text-danger-ink">{c.linkFailed}</p>
          )}

          <form onSubmit={acceptInvite} className="space-y-2 border-t border-line-strong pt-3">
            <label htmlFor="invite-code" className="block text-xs text-muted">{c.acceptLabel}</label>
            <input
              id="invite-code"
              dir="ltr"
              type="text"
              inputMode="text"
              autoCapitalize="characters"
              maxLength={36}
              autoCorrect="off"
              className={field}
              placeholder={c.acceptPlaceholder}
              value={acceptCode}
              onChange={(e) => setAcceptCode(e.target.value)}
            />
            <button
              type="submit"
              disabled={acceptState === 'working' || !acceptCode.trim()}
              className="flex w-full items-center justify-center gap-2 rounded-[var(--r-md)] border border-line-strong px-3.5 py-2.5 text-[13.5px] text-ink disabled:opacity-40"
            >
              {acceptState === 'working' ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {acceptState === 'working' ? c.inviteWorking : c.acceptSubmit}
            </button>
            {acceptState === 'done' && (
              <p className="text-sm text-safe-ink">
                {(acceptName ? c.acceptDone.replace('{name}', acceptName) : c.acceptNoName)}
              </p>
            )}
            {acceptState === 'failed' && (
              <p role="alert" className="text-sm text-danger-ink">{c.linkFailed}</p>
            )}
          </form>
        </section>

        {/* Only shown when the account actually guards someone. An alert is red,
            the same red that means dangerous on the check screen. */}
        {seniors.length > 0 && (
          <section className={`${card} border-danger/25`}>
            <div className="flex items-center gap-3">
              {badge('alert', ShieldAlert)}
              <h2 className={heading}>{c.watching}</h2>
            </div>
            {seniors.map((senior) => (
              <div key={senior.id} className="rounded-[var(--r-md)] border border-line bg-surface-2 p-3.5">
                <p className="text-sm text-ink">{senior.name}</p>
                {senior.alerts.length === 0 ? (
                  <p className="mt-1 text-xs text-muted">{c.noAlerts}</p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {senior.alerts.map((alert) => (
                      <li key={alert.id} className="flex items-start gap-2 text-xs">
                        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-danger-ink" />
                        <div className="min-w-0">
                          <p className="text-ink">{alert.title}</p>
                          {alert.desc && <p className="text-muted">{alert.desc}</p>}
                          <p dir="auto" className="mt-1 text-[11.5px] tabular-nums text-muted">{alert.time}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </section>
        )}
      </div>
    </div>
  );
};
