// The circle, as faces.
//
// A family app is people, not rows of settings. The row shows each member once,
// with the only thing that matters at a glance: whether they are protected,
// whether they need attention, or whether they were never set up. Needs-attention
// comes first, always, because a warning that sits third in a list is a warning
// nobody reads.
//
// The status is read from real rows: an unread alert or a dangerous scan in the
// last week is attention, a member with no scan at all is not set up, and
// anything else with a recent check is protected. Nothing here is decorative.

import type { Language } from '../../i18n';
import { familyCopy } from './copy';
import type { Member, WeekLine } from './data';

const C = {
  surface: 'var(--surface)',
  line: 'var(--line)',
  ink: 'var(--ink)',
  ink2: 'var(--muted)',
  green: 'var(--accent)',
  warn: 'var(--warn-ink)',
  danger: 'var(--danger-ink)',
};

export type MemberState = 'attention' | 'protected' | 'notset' | 'joined';

export interface FaceRow {
  member: Member;
  state: MemberState;
}

export function faceState(member: Member, line: WeekLine | undefined, unreadAlerts: number): MemberState {
  if (unreadAlerts > 0) return 'attention';
  // A member who has just joined has not failed to set anything up: it has not
  // had its first scan yet. Saying «لم يُضبط بعد» about them reads as a fault.
  if (!line) return member.isMe ? 'notset' : 'joined';
  if (line.dangerous > 0 || line.suspicious > 0) return 'attention';
  if (!line.lastCheck) return member.isMe ? 'notset' : 'joined';
  return 'protected';
}

/**
 * A name in the reader's own line.
 *
 * A Latin name inside an Arabic sentence moves the direction of the whole line,
 * which the product already solves elsewhere with an isolate: U+2066 around the
 * run, U+2069 after it. Only applied when the name is not Arabic, so an Arabic
 * name is left exactly as it is.
 */
export function isolate(name: string): string {
  if (!name) return name;
  const hasArabic = /[\u0600-\u06FF]/.test(name);
  const hasLatin = /[A-Za-z]/.test(name);
  if (hasArabic || !hasLatin) return name;
  return `\u2066${name}\u2069`;
}

const ORDER: MemberState[] = ['attention', 'protected', 'joined', 'notset'];

export function FacesRow({
  language,
  members,
  week,
  unread,
  onInvite,
  onSelect,
}: {
  language: Language;
  members: Member[];
  week: Record<string, WeekLine>;
  unread: Record<string, number>;
  onInvite: () => void;
  onSelect: (memberId: string) => void;
}) {
  const t = familyCopy(language);
  const rows: FaceRow[] = members.map((member) => ({
    member,
    state: faceState(member, week[member.id], unread[member.id] ?? 0),
  }));
  rows.sort((a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state));

  const label = (state: MemberState): string =>
    state === 'attention' ? t.statusAttention
      : state === 'protected' ? t.statusProtected
        : state === 'joined' ? t.statusJoined
          : t.statusNotSet;
  const color = (state: MemberState): string =>
    state === 'attention' ? C.warn : state === 'protected' ? C.green : state === 'joined' ? C.ink2 : C.ink2;

  return (
    <section className="rounded-[18px] p-4" style={{ background: C.surface, boxShadow: 'var(--shadow-card)' }}>
      <ul className="flex flex-wrap items-start gap-3">
        {rows.map(({ member, state }) => {
          const name = member.isMe ? t.you : isolate(member.name || member.id.slice(0, 4));
          const initial = (name || '?').trim().slice(0, 1);
          return (
            <li key={member.id} className="flex w-[68px] flex-col items-center gap-1 text-center">
              <button type="button" onClick={() => onSelect(member.id)} className="flex flex-col items-center gap-1" aria-label={name}>
              <span
                className="relative flex h-12 w-12 items-center justify-center rounded-full text-[16px] font-semibold"
                style={{ background: 'var(--accent-soft)', color: C.green }}
              >
                {initial}
                <span
                  className="absolute bottom-0 end-0 h-3 w-3 rounded-full"
                  style={{ background: color(state), border: '2px solid var(--surface)' }}
                  aria-hidden
                />
              </span>
              <span className="text-[11.5px] leading-tight" style={{ color: C.ink }}>{name}</span>
              <span className="text-[10.5px] leading-tight" style={{ color: color(state) }}>{label(state)}</span>
              </button>
            </li>
          );
        })}
        <li className="flex w-[68px] flex-col items-center gap-1 text-center">
          <button
            type="button"
            onClick={onInvite}
            className="flex h-12 w-12 items-center justify-center rounded-full text-[20px] font-medium"
            style={{ border: `1px dashed ${C.line}`, color: C.ink2, background: 'transparent' }}
            aria-label={t.facesInvite}
          >
            +
          </button>
          <span className="text-[10.5px] leading-tight" style={{ color: C.ink2 }}>{t.facesInvite}</span>
        </li>
      </ul>
    </section>
  );
}
