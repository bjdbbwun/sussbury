import { Card } from '../ui';
import { copyFor, type Language } from '../i18n';
import { productLine } from '../constants/product-line';
import { CheckScreen } from './CheckScreen';
import type { ScanRow } from '../lib/types';

export interface WeekStatus {
  checks: number;
  safe: number;
  suspicious: number;
  dangerous: number;
  alerts: number;
}

interface OverviewProps {
  language: Language;
  history: ScanRow[];
  status: WeekStatus;
  onChecked: () => Promise<void> | void;
  onOpenHistory: () => void;
  onOpenFamily: () => void;
  profile: any;
}

/**
 * The home screen: what has actually happened this week, and the check itself
 * in the same place. The two figures are counted from rows that exist, checks
 * already loaded from scan_history and alerts the server reports as unread.
 * There is no security score, because nothing in the product measures one, and
 * nothing here says the account is protected.
 */
export function OverviewScreen({ language, history, status, onChecked, onOpenHistory, onOpenFamily, profile }: OverviewProps) {
  const copy = copyFor(language);

  return (
    <div className="mx-auto w-full max-w-[760px] space-y-5">
      <header className="space-y-1.5">
        <h1 className="text-[24px] font-semibold leading-tight tracking-[-0.01em] text-ink sm:text-[28px]">{copy.title}</h1>
        <p className="max-w-[64ch] text-[13.5px] leading-relaxed text-muted">{productLine(language)}</p>
      </header>

      <div className="grid gap-3 sm:grid-cols-2">
        <Card className="space-y-2">
          <p className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-faint">{copy.thisWeek}</p>
          {status.checks === 0 ? (
            <p className="text-[14px] font-medium text-ink">{copy.noChecksYet}</p>
          ) : (
            <>
              <p className="text-[19px] font-semibold leading-tight text-ink">{copy.checksCount.replace('{n}', String(status.checks))}</p>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <span aria-hidden="true" className="h-2 w-2 rounded-full bg-safe" />
                  {status.safe} {copy.safe}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span aria-hidden="true" className="h-2 w-2 rounded-full bg-warn" />
                  {status.suspicious} {copy.suspicious}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span aria-hidden="true" className="h-2 w-2 rounded-full bg-danger" />
                  {status.dangerous} {copy.highRisk}
                </span>
              </div>
            </>
          )}
        </Card>

        <Card className="space-y-2">
          <p className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-faint">{copy.familyAlerts}</p>
          <p className={`text-[19px] font-semibold leading-tight ${status.alerts > 0 ? 'text-danger-ink' : 'text-ink'}`}>
            {status.alerts === 0 ? copy.noAlertsYet : copy.alertsCount.replace('{n}', String(status.alerts))}
          </p>
          <button
            type="button"
            onClick={onOpenFamily}
            className="text-[12.5px] font-medium text-accent-strong underline-offset-4 hover:underline"
          >
            {copy.tabFamily}
          </button>
        </Card>
      </div>

      <CheckScreen
        language={language}
        history={history}
        onChecked={onChecked}
        onOpenHistory={onOpenHistory}
        profile={profile}
        showHeader={false}
      />
    </div>
  );
}
