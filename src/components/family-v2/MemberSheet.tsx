// One member, opened.
//
// The faces row says who needs attention; this sheet says what happened. It
// carries the member's level, the week's two numbers, when their last check ran,
// and every alert with the reason the scan wrote, because an alert without its
// reason is a rumour.

import type { Language } from '../../i18n';
import { Icon } from '../system/Icon';
import { familyCopy } from './copy';
import { reasonSentence } from './data';
import type { AlertRow, Member, WeekLine } from './data';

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
  return new Intl.DateTimeFormat(language === 'Arabic' ? 'ar-MA' : 'en-GB', { day: 'numeric', month: 'short' }).format(at);
}

export function MemberSheet({
  language,
  member,
  line,
  alerts,
  onClose,
}: {
  language: Language;
  member: Member;
  line: WeekLine | undefined;
  alerts: AlertRow[];
  onClose: () => void;
}) {
  const t = familyCopy(language);
  const name = member.isMe ? t.you : member.name || member.id.slice(0, 6);
  const level = member.shareLevel === 'location' ? t.levelLocation : member.shareLevel === 'alerts' ? t.levelAlerts : t.levelChecks;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center"
      style={{ background: 'rgba(14,26,46,0.35)' }}
      onClick={onClose}
      role="presentation"
    >
      <div
        className="screen-enter w-full max-w-[420px] rounded-t-[22px] p-4 pb-8"
        style={{ background: C.surface, borderTop: `1px solid ${C.line}` }}
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={name}
      >
        <div className="flex items-center justify-between gap-2">
          <p className="text-[17px] font-semibold" style={{ color: C.ink }}>{name}</p>
          <button type="button" onClick={onClose} className="rounded-full p-2" aria-label={t.sheetClose}>
            <Icon name="close" size={18} color={C.ink2} />
          </button>
        </div>

        <span className="mt-1 inline-block rounded-full px-2 py-0.5 text-[11px]" style={{ background: 'var(--accent-soft)', color: C.green }}>
          {level}
        </span>

        <p className="mt-3 text-[13px]" style={{ color: C.ink2 }}>
          {t.weeklyTitle}: {line && (line.suspicious > 0 || line.dangerous > 0)
            ? t.weeklyLine.replace('{suspicious}', String(line.suspicious)).replace('{dangerous}', String(line.dangerous))
            : t.weeklyEmpty}
        </p>
        <p className="mt-0.5 text-[11.5px]" style={{ color: C.ink3 }}>
          {line?.lastCheck ? `${t.lastCheck}: ${day(line.lastCheck, language)}` : t.never}
        </p>

        <p className="mt-4 text-[13px] font-medium" style={{ color: C.ink }}>{t.alertsTitle}</p>
        {alerts.length === 0 ? (
          <p className="mt-1 text-[12.5px]" style={{ color: C.ink2 }}>{t.alertsEmpty}</p>
        ) : (
          <ul className="mt-2 max-h-[38vh] space-y-3 overflow-y-auto">
            {alerts.slice(0, 10).map((alert) => (
              <li key={alert.id} className="border-t pt-2 first:border-t-0 first:pt-0" style={{ borderColor: C.line }}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11.5px] font-medium" style={{ color: verdictColor(alert.verdict) }}>
                    {alert.verdict === 'dangerous' ? t.verdictDangerous : alert.verdict === 'suspicious' ? t.verdictSuspicious : t.verdictSafe}
                  </span>
                  <span className="text-[11px]" style={{ color: C.ink3 }}>{day(alert.createdAt, language)}</span>
                </div>
                <p className="mt-0.5 text-[12px] leading-relaxed" style={{ color: C.ink2 }}>
                  {t.reasonLabel}: {reasonSentence(alert.reason, language) || t.reasonMissing}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
