import { useState, useEffect, useRef } from 'react';
import { Button, Card, Dialog, EmptyState, Section, Skeleton, TextField } from '../ui';
import { Phone, Trash2, TriangleAlert } from 'lucide-react';
import type { Language } from '../i18n';
import { familyActions, familyCopy } from '../i18n/family';
import supabase from '../lib/supabase';
import { formatWhen } from '../lib/when';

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
  const a = familyActions[language];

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

  const createInvite = async (event: any) => {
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

  const acceptInvite = async (event: any) => {
    event.preventDefault();
    if (acceptState === 'working') return;
    setAcceptState('working');
    try {
      const { data, error } = await (supabase as any).rpc('accept_family_invite', { p_token: acceptCode.trim() });
      if (error) throw error;
      const row = Array.isArray(data) ? data[0] : data;
      setAcceptName(String(row?.guardian_name ?? ''));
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
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data: list, error } = await supabase
        .from('profiles')
        .select('id, full_name')
        .eq('guardian_id', user.id);
      if (error || !list || list.length === 0 || cancelled) return;

      const withAlerts: Senior[] = await Promise.all(
        (list as any[]).map(async (row) => {
          const { data: alerts } = await supabase
            .from('family_alerts')
            .select('id, alert_type, message, created_at')
            .eq('senior_id', row.id)
            .order('created_at', { ascending: false })
            .limit(10);
          return {
            id: row.id,
            name: row.full_name || c.watching,
            alerts: ((alerts ?? []) as any[]).map((a) => ({
              id: a.id,
              title: a.alert_type === 'sos_manual' ? c.sosAlert : c.threatAlert,
              desc: a.message || '',
              time: formatWhen(a.created_at, language),
            })),
          };
        }),
      );
      if (!cancelled) setSeniors(withAlerts);
    })();
    return () => { cancelled = true; };
  }, [c.watching]);

  const addContact = async (e: any) => {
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

  const recordSos = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setSos('failed'); return; }
    const { data: profile } = await supabase
      .from('profiles')
      .select('guardian_id, full_name')
      .eq('id', user.id)
      .single();
    const guardianId = (profile as any)?.guardian_id;
    if (!guardianId) { setSos('failed'); return; }
    const { error } = await (supabase.from('family_alerts') as any).insert({
      senior_id: user.id,
      guardian_id: guardianId,
      alert_type: 'sos_manual',
      message: `${(profile as any)?.full_name || 'Sussbury'} pressed SOS.`,
      is_read: false,
    });
    setSos(error ? 'failed' : 'sent');
  };

  useEffect(() => {
    if (sos !== 'counting') return;
    if (count === 0) { setSos('idle'); void recordSos(); return; }
    timerRef.current = setTimeout(() => setCount((n) => n - 1), 1000);
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, [sos, count]);

  const startSos = () => { setCount(5); setSos('counting'); };
  const cancelSos = () => { if (timerRef.current) clearTimeout(timerRef.current); setSos('idle'); setCount(5); };

  const [sosConfirm, setSosConfirm] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<TrustedContact | null>(null);

  const copyInvite = () => {
    navigator.clipboard
      ?.writeText(inviteCode)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      })
      .catch(() => undefined);
  };

  const initials = (value: string) => value.trim().charAt(0).toUpperCase() || '·';

  return (
    <div className="mx-auto w-full max-w-[760px] space-y-5">
      <header className="space-y-1.5">
        <h1 className="text-[24px] font-semibold leading-tight tracking-[-0.01em] text-ink sm:text-[28px]">{c.title}</h1>
        <p className="max-w-[64ch] text-[13.5px] leading-relaxed text-muted">{c.lede}</p>
      </header>

      {/* The one red thing on the screen, and it asks before it sends. */}
      <div className="rounded-[var(--r-lg)] border border-danger/40 bg-danger-soft p-5">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--r-sm)] border border-danger/40 bg-surface text-danger-ink">
            <TriangleAlert className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0 space-y-1">
            <h2 className="text-[15px] font-semibold text-ink">{c.sosTitle}</h2>
            <p className="text-[13px] leading-relaxed text-muted">{c.sosBody}</p>
          </div>
        </div>

        {sos === 'counting' ? (
          <Button variant="secondary" full className="mt-4" onClick={cancelSos}>
            {c.sosCancel} · {count}
          </Button>
        ) : (
          <Button
            full
            variant="dangerSolid"
            className="mt-4"
            onClick={() => setSosConfirm(true)}
            icon={<TriangleAlert className="h-4 w-4" aria-hidden="true" />}
          >
            {c.sosButton}
          </Button>
        )}

        {sos === 'sent' ? (
          <p role="status" className="mt-3 text-[12.5px] font-medium leading-relaxed text-safe-ink">
            {c.sosSent}
          </p>
        ) : null}
        {sos === 'failed' ? (
          <p role="alert" className="mt-3 text-[12.5px] leading-relaxed text-danger-ink">
            {c.sosFailed}
          </p>
        ) : null}
      </div>

      <Section title={c.circle}>
        {contactsState === 'loading' ? (
          <Skeleton className="h-16 w-full" />
        ) : contactsState === 'error' ? (
          <p role="alert" className="text-[13px] leading-relaxed text-danger-ink">{c.circleError}</p>
        ) : contacts.length === 0 ? (
          <EmptyState title={c.circleEmpty} />
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-[var(--r-lg)] border border-line bg-surface">
            {contacts.map((contact) => (
              <li key={contact.id} className="flex items-center gap-3 px-4 py-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent-soft text-[13px] font-semibold text-accent-strong">
                  {initials(contact.name)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-medium text-ink">{contact.name}</p>
                  <p className="truncate text-[12px] text-faint">
                    {contact.relationship ? <span>{contact.relationship} · </span> : null}
                    <span dir="ltr" className="tabular">{contact.phone}</span>
                  </p>
                </div>
                <a
                  href={`tel:${contact.phone}`}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[var(--r-sm)] border border-line-strong px-3 text-[12.5px] font-medium text-ink hover:bg-surface-2"
                >
                  <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                  {c.call}
                </a>
                <Button size="sm" variant="ghost" onClick={() => setRemoveTarget(contact)} aria-label={`${c.remove} ${contact.name}`}>
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Card className="space-y-4">
        <h2 className="text-[15px] font-semibold text-ink">{c.addTitle}</h2>
        <form onSubmit={addContact} className="space-y-3">
          <TextField label={c.addName} placeholder={c.addNamePlaceholder} value={name} onChange={(e: any) => setName(e.target.value)} />
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField label={c.addRelation} placeholder={c.addRelationPlaceholder} value={relationship} onChange={(e: any) => setRelationship(e.target.value)} />
            <TextField label={c.addPhone} placeholder={c.addPhonePlaceholder} value={phone} onChange={(e: any) => setPhone(e.target.value)} inputMode="tel" dir="ltr" />
          </div>
          <TextField label={c.addEmail} value={email} onChange={(e: any) => setEmail(e.target.value)} inputMode="email" dir="ltr" />
          <Button type="submit" variant="secondary" loading={adding} disabled={!name.trim() || !phone.trim()}>
            {c.addSubmit}
          </Button>
        </form>
      </Card>

      {seniors.length > 0 ? (
        <Section title={c.watching}>
          <div className="space-y-3">
            {seniors.map((senior) => (
              <Card key={senior.id} className="space-y-2">
                <p className="text-[14px] font-medium text-ink">{senior.name}</p>
                {senior.alerts.length === 0 ? (
                  <p className="text-[12.5px] text-faint">{c.noAlerts}</p>
                ) : (
                  <ul className="space-y-2">
                    {senior.alerts.map((alert) => (
                      <li key={alert.id} className="rounded-[var(--r-sm)] bg-surface-2 px-3 py-2">
                        <p className="text-[12.5px] font-medium text-ink">
                          {alert.title} <span className="font-normal text-faint">· {alert.time}</span>
                        </p>
                        {alert.desc ? <p className="mt-0.5 text-[12px] leading-relaxed text-muted">{alert.desc}</p> : null}
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            ))}
          </div>
        </Section>
      ) : null}

      <Card className="space-y-4">
        <div className="space-y-1">
          <h2 className="text-[15px] font-semibold text-ink">{c.linkTitle}</h2>
          <p className="text-[13px] leading-relaxed text-muted">{c.linkLede}</p>
        </div>

        <form onSubmit={createInvite} className="space-y-3">
          <TextField
            label={c.inviteEmailLabel}
            value={inviteEmail}
            onChange={(e: any) => setInviteEmail(e.target.value)}
            inputMode="email"
            dir="ltr"
          />
          <Button type="submit" variant="secondary" loading={inviteState === 'working'}>
            {inviteState === 'working' ? c.inviteWorking : c.inviteSubmit}
          </Button>
        </form>

        {inviteState === 'done' ? (
          <div className="space-y-1.5 rounded-[var(--r-md)] bg-surface-2 p-3.5">
            <p className="text-[12px] text-faint">{c.inviteCodeLabel}</p>
            <div className="flex flex-wrap items-center gap-3">
              <p dir="ltr" className="tabular select-all text-[22px] font-semibold tracking-[0.3em] text-ink">{inviteCode}</p>
              <Button size="sm" variant="secondary" onClick={copyInvite}>
                {copied ? c.inviteCopied : c.inviteCopy}
              </Button>
            </div>
            <p className="text-[11.5px] leading-relaxed text-faint">{c.inviteHint}</p>
          </div>
        ) : null}
        {inviteState === 'failed' ? <p role="alert" className="text-[12.5px] text-danger-ink">{c.linkFailed}</p> : null}

        <form onSubmit={acceptInvite} className="space-y-3 border-t border-line pt-4">
          <TextField
            label={c.acceptLabel}
            placeholder={c.acceptPlaceholder}
            value={acceptCode}
            onChange={(e: any) => setAcceptCode(e.target.value)}
            dir="ltr"
          />
          <Button type="submit" variant="secondary" loading={acceptState === 'working'}>
            {acceptState === 'working' ? c.inviteWorking : c.acceptSubmit}
          </Button>
        </form>
        {acceptState === 'done' ? (
          <p role="status" className="text-[12.5px] font-medium text-safe-ink">
            {acceptName ? c.acceptDone.replace('{name}', acceptName) : c.acceptNoName}
          </p>
        ) : null}
        {acceptState === 'failed' ? <p role="alert" className="text-[12.5px] text-danger-ink">{c.linkFailed}</p> : null}
      </Card>

      <Dialog
        open={sosConfirm}
        onClose={() => setSosConfirm(false)}
        title={a.sosConfirmTitle}
        description={a.sosConfirmBody}
        closeLabel={c.sosCancel}
        tone="danger"
        footer={
          <>
            <Button variant="secondary" onClick={() => setSosConfirm(false)}>
              {c.sosCancel}
            </Button>
            <Button
              variant="dangerSolid"
              onClick={() => {
                setSosConfirm(false);
                startSos();
              }}
            >
              {a.sosConfirmSend}
            </Button>
          </>
        }
      >
        {contacts.length > 0 ? (
          <ul className="space-y-1">
            {contacts.map((contact) => (
              <li key={contact.id}>
                <a href={`tel:${contact.phone}`} className="text-[13px] font-medium text-accent-strong underline-offset-4 hover:underline">
                  {contact.name} <span dir="ltr" className="tabular font-normal text-muted">{contact.phone}</span>
                </a>
              </li>
            ))}
          </ul>
        ) : null}
      </Dialog>

      <Dialog
        open={Boolean(removeTarget)}
        onClose={() => setRemoveTarget(null)}
        title={a.removeTitle.replace('{name}', removeTarget?.name ?? '')}
        description={a.removeBody}
        closeLabel={c.sosCancel}
        tone="danger"
        footer={
          <>
            <Button variant="secondary" onClick={() => setRemoveTarget(null)}>
              {c.sosCancel}
            </Button>
            <Button
              variant="dangerSolid"
              onClick={() => {
                if (removeTarget) void removeContact(removeTarget.id);
                setRemoveTarget(null);
              }}
            >
              {a.removeConfirm}
            </Button>
          </>
        }
      />
    </div>
  );
}
