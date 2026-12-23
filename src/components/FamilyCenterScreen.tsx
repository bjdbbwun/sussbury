// Family centre: the circle, as it actually is.
//
// Everything on this screen is a real call to a real function: the invitation
// goes through create_family_invite_by_phone, the level through
// set_share_level, the alert through raise_sos, and leaving or removing a
// member through their own functions. Nothing here says the family is
// "protected" - it says who is in the circle, when each person was last seen,
// and what each of those calls returned.

import { useCallback, useEffect, useState } from 'react';
import supabase from '../lib/supabase';

const C = {
  surface: '#202423',
  line: '#2B2E2D',
  ink: '#F2F5F3',
  ink2: '#AEB7B3',
  ink3: '#939C98',
  green: '#3DDC97',
  warn: '#F0B24A',
  danger: '#FF7A6B',
};

type Lang = 'ar' | 'en';
const LANG: Record<string, Lang> = { Arabic: 'ar', English: 'en' };

type Level = 'checks' | 'alerts' | 'location';

const COPY: Record<Lang, Record<string, string>> = {
  ar: {
    title: 'العائلة',
    sub: 'حلقة تطمئن على بعضها',
    circle: 'أفراد في حلقتك',
    noMembers: 'لا يوجد أفراد في حلقتك بعد.',
    noMembersSub: 'الدائرة تنبهك حين يعود فحص على حساب أحد أفراد عائلتك خطيرًا، وتتيح له طلب النجدة بضغطة واحدة. تدعو فردًا برقم هاتفه، ويقبل الدعوة من تطبيقه.',
    invite: 'دعوة فرد جديد',
    guardian: 'الوصي هو الشخص الذي يسجّل مسؤولًا عنك، وهو من يتلقى التنبيهات.',
    pending: 'دعوات في انتظار القبول',
    pendingSub: 'الدعوة صالحة سبعة أيام. أعطِ الفرد الرمز لقبولها.',
    phone: 'رقم الهاتف',
    relationship: 'العلاقة',
    send: 'إرسال الدعوة',
    cancel: 'إلغاء',
    saving: 'جارٍ الإرسال…',
    myLevel: 'ما أشاركه أنا',
    levelChecks: 'الفحص فقط',
    levelAlerts: 'الفحص والتنبيهات',
    levelLocation: 'الفحص والموقع في الطوارئ',
    levelHint: 'المستوى يحدد ما يصل إلى الوصي. لا يُستخدم الموقع إلا عند الضغط على «أبلغ العائلة».',
    sos: 'أبلغ العائلة',
    sosHint: 'يُرسل تنبيهًا فوريًا إلى الوصي ومعه موقعك، ويُمسح الموقع بعد 24 ساعة.',
    sosSending: 'جارٍ الإبلاغ…',
    sosSent: 'وصل التنبيه إلى الوصي.',
    sosNoLocation: 'وصل التنبيه دون موقع (لم يكن الموقع متاحًا).',
    leave: 'الخروج من الدائرة',
    leaveConfirm: 'أتريد الخروج من الدائرة؟ لن يتلقى الوصي تنبيهاتك بعد ذلك.',
    remove: 'إزالة',
    removeConfirm: 'أتريد إزالة هذا الفرد من الحلقة؟',
    online: 'متصل الآن',
    lastSeen: 'آخر ظهور',
    never: 'لم يظهر بعد',
    you: 'أنت',
    inviteSent: 'أُنشئت الدعوة. الرمز:',
    error: 'لم تكتمل العملية. أعد المحاولة.',
  },
  en: {
    title: 'Family',
    sub: 'A circle that looks out for each other',
    circle: 'People in your circle',
    noMembers: 'There is nobody in your circle yet.',
    noMembersSub: 'The circle tells you when a check on a family member’s account comes back dangerous, and lets them call for help in one press. Invite someone by phone number; they accept from their own app.',
    invite: 'Invite someone',
    guardian: 'Your guardian is the person registered as responsible for you, and the one who receives the alerts.',
    pending: 'Invitations waiting to be accepted',
    pendingSub: 'An invitation lasts 7 days. Give the person the code so they can accept.',
    phone: 'Phone number',
    relationship: 'Relationship',
    send: 'Send the invitation',
    cancel: 'Cancel',
    saving: 'Sending…',
    myLevel: 'What I share',
    levelChecks: 'Checks only',
    levelAlerts: 'Checks + alerts',
    levelLocation: 'Checks + location in an emergency',
    levelHint: 'The level decides what reaches your guardian. Location is used only when you press “Tell the family”.',
    sos: 'Tell the family',
    sosHint: 'Sends your guardian an alert straight away with your location, and the location is cleared after 24 hours.',
    sosSending: 'Sending…',
    sosSent: 'Your guardian has the alert.',
    sosNoLocation: 'The alert went without a location (none was available).',
    leave: 'Leave the circle',
    leaveConfirm: 'Leave the circle? Your guardian will stop receiving your alerts.',
    remove: 'Remove',
    removeConfirm: 'Remove this person from the circle?',
    online: 'Online now',
    lastSeen: 'Last seen',
    never: 'Not seen yet',
    you: 'You',
    inviteSent: 'Invitation created. The code:',
    error: 'That did not go through. Try again.',
  },
};

const LEVELS: Level[] = ['checks', 'alerts', 'location'];

export interface FamilyCenterProps {
  language: string;
  userId: string;
}

interface Member {
  id: string;
  full_name: string | null;
  last_seen: string | null;
  share_level: string | null;
}

interface PendingInvite {
  token: string;
  code: string | null;
  invitee_phone: string | null;
  relationship: string | null;
  expires_at: string | null;
}

export function FamilyCenterScreen({ language, userId }: FamilyCenterProps) {
  const t = COPY[LANG[language] ?? 'ar'];
  const [members, setMembers] = useState<Member[]>([]);
  const [invites, setInvites] = useState<PendingInvite[]>([]);
  const [level, setLevel] = useState<Level>('checks');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState({ phone: '', relationship: '' });

  const load = useCallback(async () => {
    const { data: me } = await (supabase as any)
      .from('profiles')
      .select('share_level')
      .eq('id', userId)
      .maybeSingle();
    if (me?.share_level && LEVELS.includes(me.share_level)) setLevel(me.share_level);

    const { data: people } = await (supabase as any)
      .from('profiles')
      .select('id, full_name, last_seen, share_level')
      .eq('guardian_id', userId);
    setMembers((people ?? []) as Member[]);

    const { data: pending } = await (supabase as any)
      .from('family_invites')
      .select('token, code, invitee_phone, relationship, expires_at')
      .eq('guardian_id', userId)
      .is('accepted_at', null)
      .order('created_at', { ascending: false })
      .limit(10);
    setInvites((pending ?? []) as PendingInvite[]);
  }, [userId]);

  useEffect(() => {
    void load();
  }, [load]);

  const changeLevel = async (next: Level) => {
    const previous = level;
    setLevel(next);
    setFailed(false);
    const { error } = await (supabase as any).rpc('set_share_level', { p_level: next });
    if (error) {
      setLevel(previous);
      setFailed(true);
    }
  };

  const invite = async () => {
    if (!draft.phone.trim() || busy) return;
    setBusy(true);
    setFailed(false);
    setNote(null);
    const { data, error } = await (supabase as any).rpc('create_family_invite_by_phone', {
      p_phone: draft.phone.trim(),
      p_relationship: draft.relationship.trim() || null,
      p_level: level,
    });
    setBusy(false);
    if (error) {
      setFailed(true);
      return;
    }
    const code = Array.isArray(data) ? data[0]?.code : data?.code;
    setNote(code ? `${t.inviteSent} ${code}` : null);
    setDraft({ phone: '', relationship: '' });
    setAdding(false);
    void load();
  };

  const sos = async () => {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    setNote(null);
    // Eight seconds is enough for a fix indoors and short enough that the
    // button does not hang when there is none.
    const position = await new Promise<{ lat: number; lng: number; accuracy: number } | null>((resolve) => {
      if (!navigator.geolocation) {
        resolve(null);
        return;
      }
      const timer = setTimeout(() => resolve(null), 8000);
      navigator.geolocation.getCurrentPosition(
        (fix) => {
          clearTimeout(timer);
          resolve({ lat: fix.coords.latitude, lng: fix.coords.longitude, accuracy: fix.coords.accuracy });
        },
        () => {
          clearTimeout(timer);
          resolve(null);
        },
        { enableHighAccuracy: true, timeout: 8000 },
      );
    });
    const { error } = await (supabase as any).rpc('raise_sos', {
      p_lat: position?.lat ?? null,
      p_lng: position?.lng ?? null,
      p_accuracy: position?.accuracy ?? null,
    });
    setBusy(false);
    if (error) {
      setFailed(true);
      return;
    }
    setNote(position ? t.sosSent : t.sosNoLocation);
  };

  const removeMember = async (id: string) => {
    if (!window.confirm(t.removeConfirm)) return;
    const { error } = await (supabase as any).rpc('remove_member', { p_senior_id: id });
    if (error) {
      setFailed(true);
      return;
    }
    void load();
  };

  const leave = async () => {
    if (!window.confirm(t.leaveConfirm)) return;
    const { error } = await (supabase as any).rpc('leave_circle');
    if (error) {
      setFailed(true);
      return;
    }
    void load();
  };

  const seen = (iso: string | null) => {
    if (!iso) return t.never;
    const minutes = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
    if (minutes < 3) return t.online;
    if (minutes < 60) return `${t.lastSeen} ${minutes} دقيقة`;
    const hours = Math.round(minutes / 60);
    if (hours < 24) return `${t.lastSeen} ${hours} ساعة`;
    return `${t.lastSeen} ${Math.round(hours / 24)} يوم`;
  };

  return (
    <div className="space-y-4 pb-6" style={{ color: C.ink }}>
      <header>
        <p className="text-[13px]" style={{ color: C.ink2 }}>{t.sub}</p>
      </header>

      <section className="rounded-[20px] p-4" style={{ background: C.surface, border: `1px solid ${C.line}` }}>
        {members.length > 0 ? (
          <p className="text-[13px] font-semibold">{members.length} {t.circle}</p>
        ) : null}
        {members.length === 0 ? (
          <div>
            <p className="text-[14px] font-semibold">{t.noMembers}</p>
            <p className="mt-1.5 text-[13px] leading-[1.75]" style={{ color: C.ink2 }}>{t.noMembersSub}</p>
          </div>
        ) : (
          <ul className="mt-3 space-y-2">
            {members.map((member) => (
              <li key={member.id} className="flex items-center gap-3 rounded-[14px] px-3 py-2.5" style={{ background: 'rgba(255,255,255,0.03)' }}>
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-[13px] font-semibold" style={{ background: 'rgba(61,220,151,0.14)', color: C.green }}>
                  {(member.full_name ?? '?').slice(0, 1)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13.5px] font-semibold">{member.full_name ?? t.you}</span>
                  <span className="block text-[11.5px]" style={{ color: C.ink3 }}>{seen(member.last_seen)}</span>
                </span>
                <button type="button" onClick={() => void removeMember(member.id)} className="text-[11.5px]" style={{ color: C.danger }}>
                  {t.remove}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {invites.length > 0 ? (
        <section className="rounded-[20px] p-4" style={{ background: C.surface, border: `1px solid ${C.line}` }}>
          <p className="text-[13px] font-semibold">{t.pending}</p>
          <p className="mt-1 text-[11.5px]" style={{ color: C.ink3 }}>{t.pendingSub}</p>
          <ul className="mt-2 space-y-1.5">
            {invites.map((invite) => (
              <li key={invite.token} className="flex items-center gap-2 text-[12.5px]" style={{ color: C.ink2 }}>
                <span dir="ltr" className="tabular-nums">{invite.invitee_phone ?? '—'}</span>
                <span className="ms-auto rounded-full px-2 py-0.5 text-[11px] tabular-nums" style={{ background: 'rgba(240,178,74,0.14)', color: C.warn }}>
                  {invite.code ?? '—'}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {adding ? (
        <section className="space-y-2 rounded-[20px] p-4" style={{ background: C.surface, border: `1px solid ${C.line}` }}>
          <input
            value={draft.phone}
            onChange={(event) => setDraft({ ...draft, phone: event.target.value })}
            placeholder={t.phone}
            dir="ltr"
            className="w-full rounded-[12px] px-3 py-2.5 text-[14px] outline-none"
            style={{ background: 'rgba(255,255,255,0.04)', border: `1px solid ${C.line}`, color: C.ink }}
          />
          <input
            value={draft.relationship}
            onChange={(event) => setDraft({ ...draft, relationship: event.target.value })}
            placeholder={t.relationship}
            className="w-full rounded-[12px] px-3 py-2.5 text-[14px] outline-none"
            style={{ background: 'rgba(255,255,255,0.04)', border: `1px solid ${C.line}`, color: C.ink }}
          />
          <div className="flex gap-2">
            <button type="button" onClick={() => void invite()} disabled={busy} className="flex-1 rounded-[12px] py-2.5 text-[14px] font-semibold" style={{ background: C.green, color: '#0E1211' }}>
              {busy ? t.saving : t.send}
            </button>
            <button type="button" onClick={() => setAdding(false)} className="rounded-[12px] px-4 py-2.5 text-[14px]" style={{ border: `1px solid ${C.line}`, color: C.ink2 }}>
              {t.cancel}
            </button>
          </div>
        </section>
      ) : (
        <>
          <button type="button" onClick={() => setAdding(true)} className="w-full rounded-[20px] py-3 text-[15px] font-semibold" style={{ background: C.green, color: '#0E1211' }}>
            {t.invite}
          </button>
          <p className="text-[11.5px] leading-[1.7]" style={{ color: C.ink3 }}>{t.guardian}</p>
        </>
      )}

      <section className="rounded-[20px] p-4" style={{ background: C.surface, border: `1px solid ${C.line}` }}>
        <p className="text-[13px] font-semibold">{t.myLevel}</p>
        <div className="mt-2 space-y-1.5">
          {LEVELS.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => void changeLevel(option)}
              className="flex w-full items-center gap-2 rounded-[12px] px-3 py-2 text-start text-[13px]"
              style={{
                background: level === option ? 'rgba(61,220,151,0.14)' : 'transparent',
                border: `1px solid ${level === option ? 'rgba(61,220,151,0.30)' : C.line}`,
                color: level === option ? C.green : C.ink2,
              }}
            >
              <span aria-hidden className="h-1.5 w-1.5 rounded-full" style={{ background: level === option ? C.green : C.ink3 }} />
              {option === 'checks' ? t.levelChecks : option === 'alerts' ? t.levelAlerts : t.levelLocation}
            </button>
          ))}
        </div>
        <p className="mt-2 text-[11.5px] leading-[1.7]" style={{ color: C.ink3 }}>{t.levelHint}</p>
      </section>

      <section className="rounded-[20px] p-4" style={{ background: 'rgba(255,122,107,0.10)', border: '1px solid rgba(255,122,107,0.28)' }}>
        <button type="button" onClick={() => void sos()} disabled={busy} className="w-full rounded-[14px] py-3 text-[16px] font-semibold" style={{ background: C.danger, color: '#1A0E0C' }}>
          {busy ? t.sosSending : t.sos}
        </button>
        <p className="mt-2 text-[11.5px] leading-[1.7]" style={{ color: C.ink2 }}>{t.sosHint}</p>
      </section>

      {note ? <p className="text-[12.5px]" style={{ color: C.green }}>{note}</p> : null}
      {failed ? <p className="text-[12.5px]" style={{ color: C.danger }}>{t.error}</p> : null}

      <button type="button" onClick={() => void leave()} className="w-full rounded-[20px] py-3 text-[14px] font-semibold" style={{ border: `1px solid ${C.line}`, color: C.ink2 }}>
        {t.leave}
      </button>
    </div>
  );
}
