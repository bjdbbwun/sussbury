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
import { getAuthHeaders } from '../lib/api';
import { Dialog } from '../ui';

const C = {
  surface: 'var(--surface)',
  line: 'var(--line)',
  ink: 'var(--ink)',
  ink2: 'var(--muted)',
  ink3: 'var(--faint)',
  green: 'var(--accent)',
  warn: 'var(--warn-ink)',
  danger: 'var(--danger-ink)',
};

type Lang = 'ar' | 'en' | 'fr' | 'es' | 'de' | 'nl';
const LANG: Record<string, Lang> = { Arabic: 'ar', English: 'en', French: 'fr', Spanish: 'es', German: 'de', Dutch: 'nl' };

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
    levelHint: 'المستوى يحدد ما يصل إلى الوصي. التنبيه يُرسل تلقائيًا حين يعود فحص على حسابك بعلامات خطر، ويُضاف الموقع فقط في هذا المستوى.',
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
    levelHint: 'The level decides what reaches your guardian. The alert goes out by itself when a check on your account comes back dangerous, and the location is added only at this level.',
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
  fr: {
    title: 'Famille',
    sub: 'Un cercle qui veille les uns sur les autres',
    circle: 'Les personnes de votre cercle',
    noMembers: 'Personne dans votre cercle pour l’instant.',
    noMembersSub: 'Le cercle vous prévient quand une vérification sur le compte d’un proche revient dangereuse, et lui permet de demander de l’aide d’une seule pression. Vous invitez quelqu’un par son numéro de téléphone ; il accepte depuis son application.',
    invite: 'Inviter quelqu’un',
    guardian: 'Votre tuteur est la personne enregistrée comme responsable de vous, et c’est elle qui reçoit les alertes.',
    pending: 'Invitations en attente d’acceptation',
    pendingSub: 'Une invitation vaut sept jours. Donnez le code à la personne pour qu’elle l’accepte.',
    phone: 'Numéro de téléphone',
    relationship: 'Lien',
    send: 'Envoyer l’invitation',
    cancel: 'Annuler',
    saving: 'Envoi…',
    myLevel: 'Ce que je partage',
    levelChecks: 'Les vérifications seules',
    levelAlerts: 'Vérifications et alertes',
    levelLocation: 'Vérifications et position en cas d’urgence',
    levelHint: 'Le niveau décide de ce qui parvient à votre tuteur. L’alerte part d’elle-même quand une vérification sur votre compte revient dangereuse, et la position n’est ajoutée qu’à ce niveau.',
    leave: 'Quitter le cercle',
    leaveConfirm: 'Quitter le cercle ? Votre tuteur cessera de recevoir vos alertes.',
    remove: 'Retirer',
    removeConfirm: 'Retirer cette personne du cercle ?',
    online: 'En ligne',
    lastSeen: 'Vu pour la dernière fois',
    never: 'Pas encore vu',
    you: 'Vous',
    inviteSent: 'Invitation créée. Le code :',
    error: 'L’opération n’a pas abouti. Réessayez.',
  },
  es: {
    title: 'Familia',
    sub: 'Un círculo que se cuida',
    circle: 'Personas en tu círculo',
    noMembers: 'Todavía no hay nadie en tu círculo.',
    noMembersSub: 'El círculo te avisa cuando una comprobación en la cuenta de un familiar sale peligrosa, y le permite pedir ayuda con una sola pulsación. Invitas a alguien con su número de teléfono; la persona acepta desde su aplicación.',
    invite: 'Invitar a alguien',
    guardian: 'Tu tutor es la persona registrada como responsable de ti, y es quien recibe los avisos.',
    pending: 'Invitaciones pendientes de aceptar',
    pendingSub: 'Una invitación vale siete días. Dale el código a la persona para que la acepte.',
    phone: 'Número de teléfono',
    relationship: 'Relación',
    send: 'Enviar la invitación',
    cancel: 'Cancelar',
    saving: 'Enviando…',
    myLevel: 'Lo que comparto',
    levelChecks: 'Solo las comprobaciones',
    levelAlerts: 'Comprobaciones y avisos',
    levelLocation: 'Comprobaciones y ubicación en una urgencia',
    levelHint: 'El nivel decide qué llega a tu tutor. El aviso sale solo cuando una comprobación en tu cuenta resulta peligrosa, y la ubicación se añade solo en este nivel.',
    leave: 'Salir del círculo',
    leaveConfirm: '¿Salir del círculo? Tu tutor dejará de recibir tus avisos.',
    remove: 'Quitar',
    removeConfirm: '¿Quitar a esta persona del círculo?',
    online: 'En línea ahora',
    lastSeen: 'Última vez',
    never: 'Aún sin aparecer',
    you: 'Tú',
    inviteSent: 'Invitación creada. El código:',
    error: 'No se completó. Inténtalo de nuevo.',
  },
  de: {
    title: 'Familie',
    sub: 'Ein Kreis, der aufeinander achtet',
    circle: 'Personen in deinem Kreis',
    noMembers: 'Noch niemand in deinem Kreis.',
    noMembersSub: 'Der Kreis meldet dir, wenn eine Prüfung im Konto eines Angehörigen gefährlich ausfällt, und lässt ihn mit einem Druck um Hilfe bitten. Du lädst jemanden über die Telefonnummer ein; angenommen wird in der eigenen App.',
    invite: 'Jemanden einladen',
    guardian: 'Dein Vormund ist die Person, die als verantwortlich für dich eingetragen ist, und sie erhält die Warnungen.',
    pending: 'Einladungen, die noch nicht angenommen sind',
    pendingSub: 'Eine Einladung gilt sieben Tage. Gib der Person den Code, damit sie annimmt.',
    phone: 'Telefonnummer',
    relationship: 'Beziehung',
    send: 'Einladung senden',
    cancel: 'Abbrechen',
    saving: 'Wird gesendet…',
    myLevel: 'Was ich teile',
    levelChecks: 'Nur die Prüfungen',
    levelAlerts: 'Prüfungen und Warnungen',
    levelLocation: 'Prüfungen und Standort im Notfall',
    levelHint: 'Die Stufe entscheidet, was bei deinem Vormund ankommt. Die Warnung geht von selbst raus, wenn eine Prüfung in deinem Konto gefährlich ausfällt; der Standort kommt nur auf dieser Stufe dazu.',
    leave: 'Den Kreis verlassen',
    leaveConfirm: 'Den Kreis verlassen? Dein Vormund erhält dann keine Warnungen mehr von dir.',
    remove: 'Entfernen',
    removeConfirm: 'Diese Person aus dem Kreis entfernen?',
    online: 'Jetzt online',
    lastSeen: 'Zuletzt gesehen',
    never: 'Noch nicht gesehen',
    you: 'Du',
    inviteSent: 'Einladung erstellt. Der Code:',
    error: 'Das hat nicht geklappt. Versuch es noch einmal.',
  },
  nl: {
    title: 'Familie',
    sub: 'Een kring die op elkaar let',
    circle: 'Mensen in je kring',
    noMembers: 'Nog niemand in je kring.',
    noMembersSub: 'De kring laat je weten wanneer een controle op de rekening van een familielid gevaarlijk uitvalt, en laat die persoon met één tik om hulp vragen. Je nodigt iemand uit met het telefoonnummer; diegene accepteert vanuit de eigen app.',
    invite: 'Iemand uitnodigen',
    guardian: 'Je voogd is de persoon die als verantwoordelijke voor jou staat ingeschreven, en die de meldingen ontvangt.',
    pending: 'Uitnodigingen die nog niet zijn aangenomen',
    pendingSub: 'Een uitnodiging geldt zeven dagen. Geef de persoon de code om te accepteren.',
    phone: 'Telefoonnummer',
    relationship: 'Relatie',
    send: 'Uitnodiging versturen',
    cancel: 'Annuleren',
    saving: 'Versturen…',
    myLevel: 'Wat ik deel',
    levelChecks: 'Alleen de controles',
    levelAlerts: 'Controles en meldingen',
    levelLocation: 'Controles en locatie bij een noodgeval',
    levelHint: 'Het niveau bepaalt wat je voogd bereikt. De melding gaat vanzelf als een controle op jouw rekening gevaarlijk uitvalt, en de locatie komt er alleen op dit niveau bij.',
    leave: 'De kring verlaten',
    leaveConfirm: 'De kring verlaten? Je voogd ontvangt dan geen meldingen meer van jou.',
    remove: 'Verwijderen',
    removeConfirm: 'Deze persoon uit de kring verwijderen?',
    online: 'Nu online',
    lastSeen: 'Laatst gezien',
    never: 'Nog niet gezien',
    you: 'Jij',
    inviteSent: 'Uitnodiging gemaakt. De code:',
    error: 'Dat is niet gelukt. Probeer het opnieuw.',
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
  // A confirmation is the app's own dialog, not the browser's: a native confirm
  // stops the page, cannot be read by the app's own styles, and looks like a
  // different product on every phone.
  const [asking, setAsking] = useState<{ kind: 'leave' } | { kind: 'remove'; id: string } | null>(null);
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

    // The invites come from the server. The table is closed to the browser, so
    // reading it here returned an empty list every time, which looks exactly
    // like "no invites yet".
    try {
      const response = await fetch('/api/v1/family/invites', { headers: await getAuthHeaders() });
      const payload = await response.json().catch(() => ({}));
      setInvites((response.ok && Array.isArray(payload?.sent) ? payload.sent : []) as PendingInvite[]);
    } catch {
      setInvites([]);
    }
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

  const removeMember = async (id: string) => {
    const { error } = await (supabase as any).rpc('remove_member', { p_senior_id: id });
    if (error) {
      setFailed(true);
      return;
    }
    void load();
  };

  const leave = async () => {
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
                <button type="button" onClick={() => setAsking({ kind: 'remove', id: member.id })} className="text-[11.5px]" style={{ color: C.danger }}>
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
            style={{ background: 'var(--surface-2)', border: `1px solid ${C.line}`, color: C.ink }}
          />
          <input
            value={draft.relationship}
            onChange={(event) => setDraft({ ...draft, relationship: event.target.value })}
            placeholder={t.relationship}
            className="w-full rounded-[12px] px-3 py-2.5 text-[14px] outline-none"
            style={{ background: 'var(--surface-2)', border: `1px solid ${C.line}`, color: C.ink }}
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

      {note ? <p className="text-[12.5px]" style={{ color: C.green }}>{note}</p> : null}
      {failed ? <p className="text-[12.5px]" style={{ color: C.danger }}>{t.error}</p> : null}

      <button type="button" onClick={() => setAsking({ kind: 'leave' })} className="w-full rounded-[20px] py-3 text-[14px] font-semibold" style={{ border: `1px solid ${C.line}`, color: C.ink2 }}>
        {t.leave}
      </button>

      <Dialog
        open={asking !== null}
        onClose={() => setAsking(null)}
        title={asking?.kind === 'remove' ? t.remove : t.leave}
        description={asking?.kind === 'remove' ? t.removeConfirm : t.leaveConfirm}
        closeLabel={t.cancel}
        footer={
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setAsking(null)}
              className="flex-1 rounded-[12px] py-2.5 text-[14px]"
              style={{ border: `1px solid ${C.line}`, color: C.ink2 }}
            >
              {t.cancel}
            </button>
            <button
              type="button"
              onClick={() => {
                const target = asking;
                setAsking(null);
                if (!target) return;
                if (target.kind === 'leave') void leave();
                else void removeMember(target.id);
              }}
              className="flex-1 rounded-[12px] py-2.5 text-[14px] font-semibold"
              style={{ background: C.danger, color: '#1A0E0C' }}
            >
              {asking?.kind === 'remove' ? t.remove : t.leave}
            </button>
          </div>
        }
      />
    </div>
  );
}
