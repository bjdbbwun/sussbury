// The family centre.
//
// Five things this screen does that a call-blocker does not: it judges the
// message and not only the call, it says why an alert fired, it warns the whole
// circle about a template one member met, it gives each member two numbers for
// the week, and it reads the circle's own reports as weight.
//
// Every number here comes from a row: profiles, scan_history, family_alerts.
// Nothing is estimated, and an empty circle says it is empty.

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Language } from '../../i18n';
import { Icon } from '../system/Icon';
import { familyCopy } from './copy';
import { reasonSentence } from './data';
import {
  FAMILY_MAX_MEMBERS,
  loadAlerts,
  loadCircle,
  loadShared,
  loadWeek,
  type AlertRow,
  type Member,
  type SharedRow,
  type WeekLine,
} from './data';
import { matchesInCircle, type CircleMessage } from './template-fingerprint';
import { FAMILY_REPORT_WEIGHT } from './trust-weight';
import { staggerStyle } from '../../lib/motion';
import { BlockingPanel } from './BlockingPanel';
import { JoinCircle } from './JoinCircle';
import { FacesRow } from './FacesRow';
import { InviteCard } from './InviteCard';
import { MemberSheet } from './MemberSheet';
import { EmptyState, ErrorState, OfflineState, SkeletonCard, isOffline } from './States';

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

function verdictColor(verdict: string | null): string {
  if (verdict === 'dangerous') return C.danger;
  if (verdict === 'suspicious') return C.warn;
  return C.green;
}

function day(iso: string | null, language: Language): string {
  if (!iso) return '';
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return '';
  return new Intl.DateTimeFormat(language === 'Arabic' ? 'ar-MA' : 'en-GB', {
    day: 'numeric',
    month: 'short',
  }).format(at);
}

export function FamilyCentre({ language, userId }: { language: Language; userId: string }) {
  const t = familyCopy(language);
  const [members, setMembers] = useState<Member[]>([]);
  const [week, setWeek] = useState<Record<string, WeekLine>>({});
  const [alerts, setAlerts] = useState<Array<AlertRow & { memberName: string }>>([]);
  const [shared, setShared] = useState<SharedRow[]>([]);
  const [templates, setTemplates] = useState<Array<{ preview: string; memberId: string; similarity: number }>>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [openMember, setOpenMember] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    setFailed(false);
    try {
      const circle = await loadCircle(userId);
      setMembers(circle);
      const ids = circle.map((member) => member.id);
      const [weekLines, alertRows, sharedRows] = await Promise.all([
        loadWeek(ids),
        loadAlerts(userId, circle),
        loadShared(ids),
      ]);
      setWeek(weekLines);
      setAlerts(alertRows as Array<AlertRow & { memberName: string }>);
      setShared(sharedRows);

      // The circle's own texts, fingerprinted: what one member met, the others
      // are told about even when the number and the domain changed.
      const messages: CircleMessage[] = alertRows
        .filter((row) => row.preview && row.reason)
        .map((row) => ({ memberId: row.memberId, text: String(row.preview), at: row.createdAt }));
      const found: Array<{ preview: string; memberId: string; similarity: number }> = [];
      for (const row of alertRows) {
        if (!row.preview) continue;
        const matches = matchesInCircle(String(row.preview), messages.filter((m) => m.memberId !== row.memberId));
        for (const match of matches.slice(0, 1)) {
          found.push({ preview: String(row.preview), memberId: match.memberId, similarity: match.similarity });
        }
      }
      setTemplates(found.slice(0, 3));
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const nameOf = useMemo(() => {
    const map = new Map<string, string>();
    for (const member of members) map.set(member.id, member.name);
    return map;
  }, [members]);

  return (
    <div className="space-y-4 px-4 pb-24 pt-3" dir={language === 'Arabic' ? 'rtl' : 'ltr'}>
      <header className="space-y-1">
        <p className="text-[13px]" style={{ color: C.ink2 }}>{t.sub}</p>
        <p className="text-[12px]" style={{ color: C.ink3 }}>
          {t.membersOf.replace('{count}', String(members.length)).replace('{max}', String(FAMILY_MAX_MEMBERS))}
          {' · '}
          {t.membersOfHint}
        </p>
      </header>

      {loading ? <p className="text-[13px]" style={{ color: C.ink2 }}>{t.loading}</p> : null}
      {failed ? <p className="text-[13px]" style={{ color: C.danger }}>{t.failed}</p> : null}

      {!loading && members.length === 0 ? (
        <section className="rounded-[18px] p-4" style={{ background: C.surface, boxShadow: 'var(--shadow-card)' }}>
          <p className="text-[14px] font-medium" style={{ color: C.ink }}>{t.alertsEmpty}</p>
        </section>
      ) : null}

      {/* The circle as faces: who is protected, who needs attention, who is not set up. */}
      <FacesRow
        language={language}
        members={members}
        week={week}
        unread={alerts.reduce<Record<string, number>>((acc, alert) => {
          acc[alert.memberId] = (acc[alert.memberId] ?? 0) + 1;
          return acc;
        }, {})}
        onSelect={(memberId) => setOpenMember(memberId)}
        onInvite={() => {
          const field = document.querySelector<HTMLInputElement>('input[placeholder="' + t.invitePlaceholder + '"]');
          field?.scrollIntoView({ block: 'center' });
          field?.focus();
        }}
      />

      {/* Inviting someone: the sending side, and the codes that are still open. */}
      <InviteCard language={language} onInvited={() => void refresh()} />

      {/* Joining a circle: the accepting side of an invite, in this app. */}
      <JoinCircle language={language} onJoined={() => void refresh()} />

      {/* The circle, with each member's week and level. */}
      {members.map((member, index) => {
        const line = week[member.id];
        const label = member.isMe ? t.you : member.name || member.id.slice(0, 6);
        return (
          <section
            key={member.id}
            className="enter rounded-[18px] p-4"
            style={{ background: C.surface, border: `1px solid ${C.line}`, ...staggerStyle(index) }}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="flex items-center gap-2 text-[15px] font-semibold" style={{ color: C.ink }}>
                <span className="status-dot" data-running={loading ? 'true' : 'false'} aria-hidden />
                {label}
              </p>
              <span className="rounded-full px-2 py-0.5 text-[11px]" style={{ background: 'var(--accent-soft)', color: C.green }}>
                {member.shareLevel === 'location' ? t.levelLocation : member.shareLevel === 'alerts' ? t.levelAlerts : t.levelChecks}
              </span>
            </div>
            <p className="mt-1 text-[12.5px]" style={{ color: C.ink2 }}>
              {t.weeklyTitle}: {line && (line.suspicious > 0 || line.dangerous > 0)
                ? t.weeklyLine.replace('{suspicious}', String(line.suspicious)).replace('{dangerous}', String(line.dangerous))
                : t.weeklyEmpty}
            </p>
            <p className="mt-0.5 text-[11.5px]" style={{ color: C.ink3 }}>
              {line?.lastCheck ? `${t.lastCheck}: ${day(line.lastCheck, language)}` : t.never}
            </p>
          </section>
        );
      })}

      {/* Alerts, each with the reason the scan wrote. */}
      <section className="rounded-[18px] p-4" style={{ background: C.surface, boxShadow: 'var(--shadow-card)' }}>
        <h2 className="text-[15px] font-semibold" style={{ color: C.ink }}>{t.alertsTitle}</h2>
        {alerts.length === 0 ? (
          <p className="mt-1 text-[12.5px]" style={{ color: C.ink2 }}>{t.alertsEmpty}</p>
        ) : (
          <ul className="mt-2 space-y-3">
            {alerts.slice(0, 5).map((alert) => (
              <li key={alert.id} className="border-t pt-2 first:border-t-0 first:pt-0" style={{ borderColor: C.line }}>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[13px] font-medium" style={{ color: C.ink }}>
                    {nameOf.get(alert.memberId) || alert.memberId.slice(0, 6)}
                  </p>
                  <span className="text-[11.5px] font-medium" style={{ color: verdictColor(alert.verdict) }}>
                    {alert.verdict === 'dangerous' ? t.verdictDangerous : alert.verdict === 'suspicious' ? t.verdictSuspicious : t.verdictSafe}
                  </span>
                </div>
                <p className="mt-0.5 text-[12px] leading-relaxed" style={{ color: C.ink2 }}>
                  {t.reasonLabel}: {reasonSentence(alert.reason, language) || t.reasonMissing}
                </p>
                <p className="mt-0.5 text-[11px]" style={{ color: C.ink3 }}>{day(alert.createdAt, language)}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* The person's own blocking controls: the level, the list, the release. */}
      <BlockingPanel language={language} />

      {/* What reached one member and reached another. */}
      <section className="rounded-[18px] p-4" style={{ background: C.surface, boxShadow: 'var(--shadow-card)' }}>
        <h2 className="text-[15px] font-semibold" style={{ color: C.ink }}>{t.sharedTitle}</h2>
        <p className="mt-0.5 text-[12px]" style={{ color: C.ink2 }}>{t.sharedSub}</p>
        {shared.length === 0 ? (
          <p className="mt-1 text-[12.5px]" style={{ color: C.ink2 }}>{t.sharedEmpty}</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {shared.map((row) => (
              <li key={row.preview} className="flex items-start gap-2">
                <Icon name="group" size={15} color={verdictColor(row.verdict)} />
                <div>
                  <p dir="auto" className="break-all text-[12.5px]" style={{ color: C.ink }}>{row.preview}</p>
                  <p className="text-[11px]" style={{ color: C.ink3 }}>{t.sharedTimes.replace('{count}', String(row.count))}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* The same template on two members, even with a new number. */}
      {templates.length > 0 ? (
        <section className="rounded-[18px] p-4" style={{ background: C.surface, boxShadow: 'var(--shadow-card)' }}>
          <h2 className="text-[15px] font-semibold" style={{ color: C.ink }}>{t.templatesTitle}</h2>
          <ul className="mt-2 space-y-2">
            {templates.map((row) => (
              <li key={`${row.memberId}-${row.preview}`} className="text-[12.5px]" style={{ color: C.ink2 }}>
                <span dir="auto" className="break-all" style={{ color: C.ink }}>{row.preview}</span>
                {' · '}
                {Math.round(row.similarity * 100)}%
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <p className="text-[11.5px] leading-relaxed" style={{ color: C.ink3 }}>
        {t.trustLine.replace('{weight}', String(FAMILY_REPORT_WEIGHT))}
      </p>

      {openMember ? (() => {
        const member = members.find((row) => row.id === openMember);
        if (!member) return null;
        return (
          <MemberSheet
            language={language}
            member={member}
            line={week[member.id]}
            alerts={alerts.filter((alert) => alert.memberId === member.id)}
            onClose={() => setOpenMember(null)}
          />
        );
      })() : null}
    </div>
  );
}
