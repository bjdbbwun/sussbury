import { useState, useEffect, useCallback, useRef } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { BarChart3, Download, History as HistoryIcon, Loader2, Settings as SettingsIcon, ShieldCheck, Trash2, Users } from 'lucide-react';
import { copyFor, isRtl, languageCode, loadLanguage, loadTheme, saveLanguage, saveTheme, type Language } from './i18n';
import { verdictLine } from './i18n/check';
import { AppShell, type ShellTab } from './components/AppShell';
import { OverviewScreen, type WeekStatus } from './components/OverviewScreen';
import { AppFrame } from './components/shell/AppFrame';
import { HomeScreen } from './components/shell/HomeScreen';
import { ReportsScreen } from './components/ReportsScreen';
import { AcademyScreen } from './components/AcademyScreen';
import { NotificationsScreen } from './components/NotificationsScreen';
import { SettingsCenterScreen } from './components/SettingsCenterScreen';
import { RadarScreen } from './components/RadarScreen';
import { AboutScreen } from './components/AboutScreen';
import { HistoryScreen } from './components/shell/HistoryScreen';
import { FamilyCenterScreen } from './components/FamilyCenterScreen';
import { FamilyCentre } from './components/family-v2/FamilyCentre';
import { SettingsScreen } from './components/shell/SettingsScreen';
import { resultTitle, shellCopy } from './components/shell/copy';
import { ScanNeonScreen } from './components/ScanNeonScreen';
import { backTarget } from './lib/back-target';
import { FamilyShield } from './components/FamilyShield';
import { AlertDevice } from './components/AlertDevice';
import { SettingsView } from './components/SettingsView';
import { NotificationSystem } from './components/NotificationSystem';
import { LoginV3 } from './components/login-v3';
import { Onboarding } from './components/onboarding/Onboarding';
import { ContactPage } from './components/ContactPage';
import { LegalPage } from './components/LegalPage';
import { ContactForm } from './components/ContactForm';
import { ResetPasswordPage } from './components/ResetPasswordPage';
import { ForgotPasswordPage } from './components/ForgotPasswordPage';
import AuthCallbackPage from './components/AuthCallbackPage';
import { OwnerDashboard } from './components/OwnerDashboard';
import { ShareTargetPage } from './components/ShareTargetPage';
import { Button, Card, Dialog, EmptyState, StatusChip, ToastProvider, useToast } from './ui';
import supabase from './lib/supabase';
import { getAuthHeaders } from './lib/api';
import { renderStoredExplanation } from './lib/reasons';
import { isLabelOnlyPreview } from '../scan-history';
import { formatDay, formatWhen } from './lib/when';
import { PENDING_SHARE_KEY } from './lib/share';
import { verdictMeta, type ScanRow, type Verdict } from './lib/types';
import { isVerifiedExplanation } from './lib/verdict-card';

type TabId = 'scanner' | 'scan' | 'history' | 'family' | 'settings' | 'owner';

/** 24 hours, no Latin AM/PM in the middle of an Arabic screen. */
// How long ago a check was made, in the reader's own words.
//
// An absolute clock time is only right if the device's timezone is right, and a
// phone that reports one zone while showing another turns 12:10 into 13:10 for
// no reason the person can see. Minutes ago is true whatever the device thinks
// the timezone is, and it is the fact a person actually wants from a history
// row: "four minutes ago", not "13:10".
const clock = (date: Date | string, language?: string) => {
  const when = new Date(date);
  const minutes = Math.max(0, Math.round((Date.now() - when.getTime()) / 60000));
  const arabic = String(language ?? '').toLowerCase().startsWith('ar') || language === 'Arabic';
  // Arabic counts in fours: one, two, a few (3-10), then the singular again.
  // "قبل 1 دقيقة" is the machine talking; "قبل دقيقة" is a person.
  const ar = (n: number, one: string, two: string, few: string, many: string) => {
    if (n === 1) return one;
    if (n === 2) return two;
    if (n <= 10) return `${n} ${few}`;
    return `${n} ${many}`;
  };
  if (minutes < 1) return arabic ? 'الآن' : 'now';
  if (minutes < 60) return arabic ? `قبل ${ar(minutes, 'دقيقة', 'دقيقتين', 'دقائق', 'دقيقة')}` : `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return arabic ? `قبل ${ar(hours, 'ساعة', 'ساعتين', 'ساعات', 'ساعة')}` : `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return arabic ? `قبل ${ar(days, 'يوم', 'يومين', 'أيام', 'يومًا')}` : `${days} d ago`;
  return when.toLocaleDateString('en-GB');
};

/** The rail the new screens draw, in the order the design has it. */
// The rail's own order: the label at index i opens the tab at index i.
const NEON_ORDER: TabId[] = ['scanner', 'scan', 'history', 'family', 'settings'];

// ---------------------------------------------------------------------------
// History
// ---------------------------------------------------------------------------

function HistoryView({
  language,
  history,
  loading,
  onClear,
  onExport,
  onGoToCheck,
}: {
  language: Language;
  history: ScanRow[];
  loading: boolean;
  onClear: () => void;
  onExport: () => void;
  onGoToCheck: () => void;
}) {
  const copy = copyFor(language);

  return (
    <div className="mx-auto w-full max-w-[760px] space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-[20px] font-semibold leading-tight tracking-[-0.01em] text-ink sm:text-[26px]">{copy.tabHistory}</h1>
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" onClick={onExport} disabled={history.length === 0} icon={<Download className="h-3.5 w-3.5" />}>
            {copy.exportCsv}
          </Button>
          <Button size="sm" variant="danger" onClick={onClear} disabled={history.length === 0} icon={<Trash2 className="h-3.5 w-3.5" />}>
            {copy.clearHistory}
          </Button>
        </div>
      </header>

      {loading ? (
        <div className="flex items-center gap-2 py-10 text-sm text-muted">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          <span>{copy.checking}</span>
        </div>
      ) : history.length === 0 ? (
        <EmptyState
          icon={<HistoryIcon className="h-6 w-6" />}
          title={copy.emptyHistory}
          body={copy.helpBody}
          action={<Button variant="primary" onClick={onGoToCheck}>{copy.tabScanner}</Button>}
        />
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-[var(--r-lg)] border border-line bg-surface">
          {history.map((row) => {
            const rowMeta = verdictMeta(row.verdict, row.risk_level, copy, verdictLine[language], 'url', 'rules', null, isVerifiedExplanation(row.explanation));
            // A stored explanation is the engine's finding, and under a safe
            // verdict it reads as an accusation. A safe row shows its verdict
            // and nothing else.
            const reason = row.verdict === 'safe' ? '' : renderStoredExplanation(row.explanation, language, 1);
            return (
              <li key={row.id} className="px-4 py-3">
                <div className="flex items-start gap-3">
                  <StatusChip tone={rowMeta.tone} size="sm">{rowMeta.label}</StatusChip>
                  <div className="min-w-0 flex-1">
                    <p dir="auto" className="break-words text-[13px] leading-relaxed text-ink">
                      {row.content_preview || '—'}
                    </p>
                    {isLabelOnlyPreview(row.content_preview) ? (
                      <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted">{copy.historyMessageNote}</p>
                    ) : null}
                    <p className="mt-1 text-[11.5px] text-faint">{formatWhen(row.timestamp, language)}</p>
                  </div>
                </div>
                {reason ? <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">{reason}</p> : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// The app inside the shell
// ---------------------------------------------------------------------------

interface DashboardProps {
  user: any;
  profile: any;
  language: Language;
  setLanguage: (language: Language) => void;
  theme: 'light' | 'dark';
  setTheme: (theme: 'light' | 'dark') => void;
}

function Dashboard({ user, profile, language, setLanguage, theme, setTheme }: DashboardProps) {
  const copy = copyFor(language);
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<TabId>('scanner');
  // Reports and the academy are places you go to from the home grid, not tabs.
  // A push lands on /notifications?alert=<id>: that alert opens by itself.
  const [alertId, setAlertId] = useState<string | null>(() => new URLSearchParams(window.location.search).get('alert'));
  const [extraScreen, setExtraScreen] = useState<'reports' | 'academy' | 'notifications' | 'about' | null>(
    () => (new URLSearchParams(window.location.search).get('alert') ? 'notifications' : null),
  );
  // The tab this person was on before the check screen, so its back control can
  // undo exactly one move. The check screen is a tab, not a route, so the
  // browser's history has no entry to go back to.
  const previousTab = useRef<TabId | null>(null);
  useEffect(() => {
    if (activeTab !== 'scan') previousTab.current = activeTab;
  }, [activeTab]);
  const goBackFromScan = () => setActiveTab(backTarget(previousTab.current, 'scan') as TabId);
  const [history, setHistory] = useState<ScanRow[]>([]);
  // Until the first read comes back, the screen must not claim there is nothing:
  // an empty list and an unread list look identical, and one of them is a lie.
  const [historyReady, setHistoryReady] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [showHelp, setShowHelp] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [accountDeleted, setAccountDeleted] = useState(false);
  const [unreadAlerts, setUnreadAlerts] = useState(0);
  const [contacts, setContacts] = useState<{ id: string; name: string; relationship: string; phone: string }[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data, error } = await (supabase.from('trusted_contacts') as any)
          .select('id, name, relationship, phone')
          .order('created_at', { ascending: true });
        if (!cancelled && !error) setContacts((data ?? []) as { id: string; name: string; relationship: string; phone: string }[]);
      } catch {
        /* a circle that cannot be read stays empty rather than guessed */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // The card says "this week", so its numbers are counted by the server over
  // the same seven days. Counting the loaded rows instead was right only while
  // a person had fewer checks than the list holds: past that the card would
  // quietly report a smaller week than the one that happened.
  const [weekCounts, setWeekCounts] = useState<{ checks: number; safe: number; suspicious: number; dangerous: number } | null>(null);
  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;
    const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    (async () => {
      const count = async (verdict?: string) => {
        let query = supabase
          .from('scan_history')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', user.id)
          .gte('created_at', since);
        if (verdict) query = query.eq('verdict', verdict);
        const { count: value, error } = await query;
        if (error) throw new Error(error.message);
        return value ?? 0;
      };
      try {
        const [checks, safe, suspicious, dangerous] = await Promise.all([
          count(),
          count('safe'),
          count('suspicious'),
          count('dangerous'),
        ]);
        if (!cancelled) setWeekCounts({ checks, safe, suspicious, dangerous });
      } catch {
        // The loaded rows still give a smaller, honest number rather than none.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id, history.length]);

  // The overview only ever counts rows that exist: checks from scan_history,
  // and alerts the server says are unread. Nothing on that screen is a score,
  // and nothing claims the account is protected.
  const weekStatus: WeekStatus = (() => {
    const since = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const week = history.filter((row) => row.timestamp.getTime() >= since);
    return {
      checks: weekCounts?.checks ?? week.length,
      safe: weekCounts?.safe ?? week.filter((row) => row.verdict === 'safe').length,
      suspicious: weekCounts?.suspicious ?? week.filter((row) => row.verdict === 'suspicious').length,
      dangerous: weekCounts?.dangerous ?? week.filter((row) => row.verdict === 'dangerous').length,
      alerts: unreadAlerts,
    };
  })();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        // The count comes from the server with the list: the table is closed to
        // the browser, so counting it here answered permission denied and the
        // badge read zero however many alerts were waiting.
        const response = await fetch('/api/v1/family/alerts', { headers: await getAuthHeaders() });
        if (!response.ok) return;
        const body = (await response.json()) as { unread?: { guardian?: number } };
        if (!cancelled) setUnreadAlerts(body.unread?.guardian ?? 0);
      } catch {
        /* an unread count that cannot be read stays out of the screen */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user.id]);

  // The circle shows "online now" from this: written when the app opens and
  // after a check lands, never on a timer.
  const touchLastSeen = useCallback(async () => {
    if (!user?.id) return;
    // Through the server: an update to profiles from the browser is refused,
    // so this line used to write nothing and the circle never saw "online".
    try {
      await fetch('/api/v1/family/seen', { method: 'POST', headers: await getAuthHeaders() });
    } catch {
      /* a heartbeat that fails is not a failed check */
    }
  }, [user?.id]);

  const fetchHistory = useCallback(async () => {
    void touchLastSeen();
    try {
      const { data, error } = await supabase
        .from('scan_history')
        .select('id, content_type, content_preview, verdict, risk_level, threat_type, processing_status, risk_score, explanation, family_notified, created_at, saved')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(100);

      if (error) {
        console.error('Could not load scan history:', error.message);
        setHistoryReady(true);
        return;
      }
      setHistoryReady(true);

      setHistory(
        (data ?? []).map((row: any) => ({
          id: row.id,
          content_type: row.content_type ?? null,
          family_notified: row.family_notified ?? null,
          content_preview: row.content_preview,
          verdict:
            row.verdict === 'safe' || row.verdict === 'suspicious' || row.verdict === 'dangerous'
              ? (row.verdict as Verdict)
              : 'unknown',
          risk_level: row.risk_level,
          threat_type: row.threat_type,
          processing_status: row.processing_status,
          risk_score: row.risk_score,
          explanation: row.explanation,
          saved: row.saved === true,
          created_at: row.created_at,
          timestamp: new Date(row.created_at),
          risk: row.risk_level === 'high' || row.risk_level === 'critical' ? 'High' : row.risk_level === 'medium' ? 'Medium' : 'Low',
        })),
      );
    } catch (error) {
      console.error('Scan history request failed:', error);
    } finally {
      setHistoryLoading(false);
    }
  }, [user.id]);

  useEffect(() => {
    void fetchHistory();
  }, [fetchHistory]);

  // Every tab that counts or lists checks reads the database, not a copy taken
  // when the app loaded: a check made a moment ago has to be there when the
  // history tab opens, without a reload.
  useEffect(() => {
    if (activeTab === 'scanner' || activeTab === 'scan' || activeTab === 'family' || activeTab === 'history') {
      void fetchHistory();
    }
  }, [activeTab, fetchHistory]);

  const clearHistory = async () => {
    // The server clears it. The client used to delete its own rows, and that
    // stopped working when the table was closed to the browser: the button
    // showed an error and nothing went away.
    try {
      const response = await fetch('/api/v1/history/clear', { method: 'POST', headers: await getAuthHeaders() });
      if (!response.ok) {
        // The list is only emptied when the rows are actually gone: a screen that
        // says "cleared" over rows that are still there is a lie the person acts on.
        toast.show({ title: copy.serviceDown, tone: 'danger' });
        return;
      }
      setHistory([]);
      toast.show({ title: copy.clearHistory, tone: 'success' });
    } catch {
      toast.show({ title: copy.serviceDown, tone: 'danger' });
    }
  };

  const exportCsv = () => {
    if (history.length === 0) return;
    const rows = [
      ['created_at', 'checked', 'verdict', 'risk_level', 'status', 'explanation'],
      ...history.map((row) => [
        row.created_at,
        row.content_preview ?? '',
        row.verdict,
        row.risk_level ?? '',
        row.processing_status ?? '',
        (row.explanation ?? '').replace(/\s+/g, ' '),
      ]),
    ];
    const csv = rows.map((cells) => cells.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `sussbury-checks-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleLogout = async () => {
    try {
      await supabase.auth.signOut();
    } catch (error) {
      console.error('Sign out failed:', error);
    }
  };

  const handleDeleteAccount = async () => {
    setDeletingAccount(true);
    setDeleteError(null);
    try {
      const headers = await getAuthHeaders();
      const response = await fetch('/api/v1/account/delete', { method: 'POST', headers });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        // The server says whether it deleted nothing or stopped halfway. Either
        // way the account is still here, and the screen says so in the person's
        // own language instead of repeating an English operator message.
        setDeleteError(payload?.code === 'not_configured' ? copy.deleteUnavailable : copy.deleteFailed);
        return;
      }
      await supabase.auth.signOut();
      setAccountDeleted(true);
      setConfirmDelete(false);
    } catch {
      setDeleteError(copy.serviceDown);
    } finally {
      setDeletingAccount(false);
    }
  };

  // The owner tab is drawn only when the server answers with its own figures.
  // A 200 is not enough: any page that happens to load is a 200, so the answer
  // has to be the JSON this endpoint writes, and nothing else.
  const [isOwner, setIsOwner] = useState(false);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const headers = await getAuthHeaders();
        const response = await fetch('/api/v1/owner/dashboard?days=7', { headers });
        const type = response.headers.get('content-type') ?? '';
        if (!response.ok || !type.includes('application/json')) {
          if (!cancelled) setIsOwner(false);
          return;
        }
        const payload = await response.json().catch(() => null);
        if (!cancelled) setIsOwner(payload?.success === true);
      } catch {
        if (!cancelled) setIsOwner(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const tabs: ShellTab[] = [
    { id: 'scanner', label: copy.tabScanner, icon: ShieldCheck },
    { id: 'scan', label: copy.tabScanner, icon: ShieldCheck },
    { id: 'history', label: copy.tabHistory, icon: HistoryIcon },
    { id: 'family', label: copy.tabFamily, icon: Users },
    ...(isOwner ? [{ id: 'owner', label: copy.tabOwner, icon: BarChart3 }] : []),
    { id: 'settings', label: copy.tabSettings, icon: SettingsIcon },
  ];

  // The five tabs live inside one frame: one header, one rail, one rhythm. Each
  // screen only draws its own content.
  const [resultOpen, setResultOpen] = useState(false);
  const shellTitle = () => {
    const words = shellCopy(language);
    if (activeTab === 'scanner') return words.home.title;
    if (activeTab === 'scan') return resultOpen ? resultTitle(language) : words.nav.check;
    if (activeTab === 'family') return words.nav.family;
    if (activeTab === 'history') return words.nav.history;
    return words.nav.settings;
  };

  const goTab = (index: number) => setActiveTab(NEON_ORDER[index] ?? 'scanner');

  if (NEON_ORDER.includes(activeTab)) {
    const active = NEON_ORDER.indexOf(activeTab) as 0 | 1 | 2 | 3 | 4;
    const newest = history[0];
    const toneOf = (verdict: string): 'safe' | 'suspicious' | 'dangerous' | 'unknown' =>
      verdict === 'safe' || verdict === 'suspicious' || verdict === 'dangerous' ? verdict : 'unknown';
    // The stored type, not a guess from the preview: a wallet check is not a
    // message, and a picture check is not a message either.
    const kindOf = (row: ScanRow): 'url' | 'message' | 'wallet' | 'image' | 'phone' =>
      row.content_type === 'url'
        ? 'url'
        : row.content_type === 'image'
          ? 'image'
          : row.content_type === 'crypto_wallet'
            ? 'wallet'
            : row.content_type === 'phone' || row.content_type === 'phone_picture'
              ? 'phone'
              : 'message';
    const TONE_RANK: Record<string, number> = { dangerous: 0, suspicious: 1, safe: 2, unknown: 3 };
    const labelOf = (row: ScanRow) =>
      verdictMeta(toneOf(row.verdict), row.risk_level, copy, verdictLine[language], 'url', 'rules', null, isVerifiedExplanation(row.explanation)).label;
    // A row from another day keeps its date: a bare «23:58» in a list that spans
    // weeks is a time nobody can place.
    // One function decides how a check's time reads: minutes ago while that is
    // still the useful answer, the date after that. It never depends on the
    // device's idea of the timezone for a recent check.
    const whenOf = (row: ScanRow) => clock(row.timestamp, language);
    const rows = history.map((row) => ({
      id: row.id,
      preview: String(row.content_preview ?? ''),
      // A message is not stored, so the sentence the engine gave is the only
      // thing that tells two message checks apart in the list.
      reason: row.explanation ? renderStoredExplanation(row.explanation, language, 1) : '',
      saved: row.saved === true,
      tone: toneOf(row.verdict),
      label: labelOf(row),
      time: whenOf(row),
      kind: kindOf(row),
      at: row.timestamp.getTime(),
      rank: TONE_RANK[toneOf(row.verdict)],
    }));

    // The verdict words come from the one table the engine writes them in, so
    // «تعذر التحقق» means the same thing on the home card and in the history.
    const words = { safe: copy.safe, suspicious: copy.suspicious, dangerous: copy.dangerous, unknown: copy.unknown };

    // The home list leads with what has to be seen: within a day, a dangerous
    // result comes before a suspicious one, and both before a check that could
    // not be verified. The history itself stays in time order.
    const dayOf = (at: number) => {
      const date = new Date(at);
      return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
    };
    const recentRows = [...rows]
      .sort((a, b) => {
        const byDay = dayOf(b.at).localeCompare(dayOf(a.at));
        if (byDay !== 0) return byDay;
        if (a.rank !== b.rank) return a.rank - b.rank;
        return b.at - a.at;
      })
      // Enough rows to fill the screen: a list that stops after three leaves
      // the rest of the page empty and reads as a screen that failed to load.
      .slice(0, 8);

    return (
      <AppFrame
      language={language}
      title={extraScreen === 'about' ? (shellCopy(language).about?.title ?? '') : extraScreen === 'notifications' ? (shellCopy(language).notifications?.title ?? '') : extraScreen === 'reports' ? shellCopy(language).reports?.title ?? '' : extraScreen === 'academy' ? shellCopy(language).academy?.title ?? '' : extraScreen === 'radar' ? (language === 'Arabic' ? 'الرادار' : 'Radar') : shellTitle()}
      active={active}
      onNav={goTab}
      onBack={extraScreen ? () => { setExtraScreen(null); setAlertId(null); if (window.location.search) window.history.replaceState(null, '', window.location.pathname); } : undefined}
      action={extraScreen === 'notifications' ? undefined : (
        <button
          type="button"
          onClick={() => setExtraScreen('notifications')}
          aria-label={shellCopy(language).notifications?.title ?? shellCopy(language).nav.home}
          className="relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px]"
          style={{ background: 'var(--surface)', border: '1px solid var(--nb-border)', color: 'var(--nb-text)' }}
        >
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M18 8a6 6 0 1 0-12 0c0 6-2 7-2 7h16s-2-1-2-7" />
            <path d="M10.3 20a2 2 0 0 0 3.4 0" />
          </svg>
          {unreadAlerts > 0 ? (
            <span aria-hidden className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full" style={{ background: '#FF7A6B' }} />
          ) : null}
        </button>
      )}
      backLabel={shellCopy(language).back}
    >
        {extraScreen === 'radar' ? (
          <RadarScreen language={language} onCheck={() => { setExtraScreen(null); setActiveTab('scan'); }} />
        ) : extraScreen === 'about' ? (
          <AboutScreen language={language} />
        ) : extraScreen === 'notifications' ? (
          <NotificationsScreen language={language} userId={user?.id ?? ''} openAlertId={alertId} />
        ) : extraScreen === 'reports' ? (
          <ReportsScreen language={language} history={history} words={words} />
        ) : extraScreen === 'academy' ? (
          <AcademyScreen language={language} />
        ) : activeTab === 'scanner' ? (
          <HomeScreen
            language={language}
            words={words}
            week={{
              checks: weekStatus.checks,
              safe: weekStatus.safe,
              suspicious: weekStatus.suspicious,
              dangerous: weekStatus.dangerous,
            }}
            lastCheck={newest ? clock(newest.timestamp, language) : ''}
            ready={historyReady}
            recent={recentRows}
            alerts={unreadAlerts}
            onCheck={() => setActiveTab('scan')}
            onSeeAll={() => setActiveTab('history')}
            onOpenFamily={() => setActiveTab('family')}
            onOpenReports={() => setExtraScreen('reports')}
            onOpenAcademy={() => setExtraScreen('academy')}
          />
        ) : activeTab === 'scan' ? (
          <ScanNeonScreen
            bare
            language={language}
            history={history}
            onScanned={() => {
              void fetchHistory();
            }}
            onNav={goTab}
            onResult={setResultOpen}
            onBack={goBackFromScan}
          />
        ) : activeTab === 'history' ? (
          <HistoryScreen
            language={language}
            words={words}
            rows={rows}
            onExport={exportCsv}
            onClear={() => {
              void clearHistory();
            }}
            onCheck={() => setActiveTab('scan')}
          />
        ) : activeTab === 'family' ? (
          <FamilyCentre language={language} userId={user?.id ?? ''} />
        ) : (
          <SettingsCenterScreen
            language={language}
            theme={theme}
            onTheme={(next) => setTheme(next)}
            onLanguage={(next) => setLanguage(next)}
            profile={profile}
            email={user?.email ?? ''}
            onNotifications={() => setExtraScreen('notifications')}
            onFamily={() => setActiveTab('family')}
            onReports={() => setExtraScreen('reports')}
            onAbout={() => setExtraScreen('about')}
            onRadar={() => setExtraScreen('radar')}
            onExport={exportCsv}
            onSignOut={() => { void handleLogout(); }}
            onChangePassword={async (next) => {
              const { error } = await supabase.auth.updateUser({ password: next });
              return !error;
            }}
            onDeleteAccount={() => setConfirmDelete(true)}
          />
        )}

        <Dialog
          open={showHelp}
          onClose={() => setShowHelp(false)}
          title={copy.help}
          description={copy.helpBody}
          closeLabel={copy.tabSettings}
          footer={
            <Button variant="secondary" onClick={() => setShowHelp(false)}>
              {copy.tabSettings}
            </Button>
          }
        >
          <ContactForm language={language} />
        </Dialog>
        <Dialog
          open={confirmDelete}
          onClose={() => setConfirmDelete(false)}
          title={copy.deleteTitle}
          description={copy.deleteSentence}
          closeLabel={copy.deleteCancel}
          tone="danger"
          footer={
            <>
              <Button variant="secondary" onClick={() => setConfirmDelete(false)}>
                {copy.deleteCancel}
              </Button>
              <Button variant="primary" loading={deletingAccount} onClick={handleDeleteAccount}>
                {copy.deleteButton}
              </Button>
            </>
          }
        >
          {deleteError ? (
            <p role="alert" className="text-[12.5px] text-danger-ink">
              {deleteError}
            </p>
          ) : null}
        </Dialog>
      </AppFrame>
    );
  }

  return (
    <>
      <AppShell
        language={language}
        theme={theme}
        onToggleTheme={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
        tabs={tabs}
        active={activeTab}
        onTab={(id) => setActiveTab(id as TabId)}
        onHelp={() => setShowHelp(true)}
        notifications={
          <NotificationSystem language={language} theme={theme} onViewAll={() => setActiveTab('family')} />
        }
        account={{ name: profile?.full_name || '', email: user?.email || '' }}
        labels={{
          toggleTheme: copy.tabSettings,
          help: copy.help,
          account: copy.tabSettings,
        }}
      >
        {activeTab === 'scanner' && (
          <OverviewScreen
            language={language}
            history={history}
            onChecked={fetchHistory}
            onOpenHistory={() => setActiveTab('history')}
            onOpenFamily={() => setActiveTab('family')}
            status={weekStatus}
            profile={profile}
          />
        )}

        {activeTab === 'history' && (
          <HistoryView
            language={language}
            history={history}
            loading={historyLoading}
            onClear={clearHistory}
            onExport={exportCsv}
            onGoToCheck={() => setActiveTab('scanner')}
          />
        )}

        {activeTab === 'family' && (
          <>
            {/* The switch that lets an alert reach this phone. It renders
                nothing for an account with no one linked to it. */}
            <div className="mx-auto w-full max-w-[760px] pb-4">
              <AlertDevice language={language} />
            </div>
            <FamilyShield language={language} />
          </>
        )}

        {activeTab === 'owner' && isOwner && (
          <OwnerDashboard language={language} dark={theme === 'dark'} onGoToCheck={() => setActiveTab('scanner')} />
        )}

        {activeTab === 'settings' && (
          <SettingsCenterScreen
            language={language}
            theme={theme}
            onTheme={(next) => setTheme(next)}
            onLanguage={(next) => setLanguage(next)}
            profile={profile}
            email={user?.email ?? ''}
            onNotifications={() => setExtraScreen('notifications')}
            onFamily={() => setActiveTab('family')}
            onReports={() => setExtraScreen('reports')}
            onAbout={() => setExtraScreen('about')}
            onRadar={() => setExtraScreen('radar')}
            onExport={exportCsv}
            onSignOut={() => { void handleLogout(); }}
            onChangePassword={async (next) => {
              const { error } = await supabase.auth.updateUser({ password: next });
              return !error;
            }}
            onDeleteAccount={() => setConfirmDelete(true)}
          />
        )}
      </AppShell>

      <Dialog
        open={showHelp}
        onClose={() => setShowHelp(false)}
        title={copy.help}
        description={copy.helpBody}
        closeLabel={copy.tabSettings}
        footer={
          <Button variant="secondary" onClick={() => setShowHelp(false)}>
            {copy.tabSettings}
          </Button>
        }
      >
        <ContactForm language={language} />
      </Dialog>

      <Dialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title={copy.deleteTitle}
        description={copy.deleteSentence}
        closeLabel={copy.deleteCancel}
        tone="danger"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmDelete(false)}>
              {copy.deleteCancel}
            </Button>
            <Button variant="primary" loading={deletingAccount} onClick={handleDeleteAccount}>
              {copy.deleteButton}
            </Button>
          </>
        }
      >
        {deleteError ? <p role="alert" className="text-[12.5px] text-danger-ink">{deleteError}</p> : null}
      </Dialog>
    </>
  );
}

// ---------------------------------------------------------------------------
// App shell and routes
// ---------------------------------------------------------------------------

// A share that arrived before sign-in is finished off here: once the session
// exists, go back to /share so the check runs without a second share.
function PendingShareRedirect({ userId }: { userId?: string }) {
  const navigate = useNavigate();
  useEffect(() => {
    if (!userId) return;
    try {
      if (localStorage.getItem(PENDING_SHARE_KEY)) navigate('/share', { replace: true });
    } catch {
      /* storage blocked: the person can open the checker themselves */
    }
  }, [userId, navigate]);
  return null;
}

export default function App() {
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [theme, setTheme] = useState<'light' | 'dark'>(loadTheme);
  const [language, setLanguage] = useState<Language>(loadLanguage);
  const [isAuthReady, setIsAuthReady] = useState(false);
  // The onboarding is a first-run thing, and it is remembered per account on
  // this device: a person who has been through it lands in the app, and a new
  // account on the same device still meets it.
  const [onboarded, setOnboarded] = useState(true);
  // The server is the record of the agreement, so a second device does not ask
  // again: the profile row carries terms_accepted_at, and its presence is the
  // answer. The device flag stays as the local memory of everything else.
  const termsAccepted = Boolean((profile as { terms_accepted_at?: string | null } | null)?.terms_accepted_at);
  const [profileLoaded, setProfileLoaded] = useState(false);
  useEffect(() => {
    if (!user?.id) return setOnboarded(true);
    // Wait for the row before deciding, or a second device meets the onboarding
    // for the moment the request takes and then loses it again.
    if (!profileLoaded) return;
    if (termsAccepted) return setOnboarded(true);
    try {
      setOnboarded(window.localStorage.getItem(`sussbury_onboarding_v1_${user.id}`) === 'done');
    } catch {
      setOnboarded(true);
    }
  }, [user?.id, termsAccepted, profileLoaded]);
  const refreshProfile = () => {
    if (!user?.id) return;
    supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single()
      .then(({ data }) => {
        setProfile(data);
        setProfileLoaded(true);
      });
  };
  const finishOnboarding = () => {
    // The agreement was just written by the server, so the row is read again:
    // the profile screen shows the date without a reload.
    refreshProfile();
    if (user?.id) {
      try {
        window.localStorage.setItem(`sussbury_onboarding_v1_${user.id}`, 'done');
      } catch {
        /* a device that cannot remember is not a reason to hold the person here */
      }
    }
    setOnboarded(true);
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      setIsAuthReady(true);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setIsAuthReady(true);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (user) {
      supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single()
        .then(({ data }) => {
          setProfile(data);
          setProfileLoaded(true);
        });
    } else {
      setProfile(null);
      setProfileLoaded(false);
    }
  }, [user]);

  // Theme and language are the person's, so they are written down and read back
  // on the next visit. The class and the direction go on the document so the
  // page behind the app takes the same tokens.
  // The first run paints the theme the person should meet but does not write it
  // down: a default that saves itself becomes a choice nobody made, and it would
  // pin this device to today's default for good.
  const themeChosen = useRef(false);
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    root.classList.toggle('light', theme === 'light');
    if (themeChosen.current) saveTheme(theme);
    else themeChosen.current = true;
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('dir', isRtl(language) ? 'rtl' : 'ltr');
    root.setAttribute('lang', languageCode(language));
    saveLanguage(language);
  }, [language]);

  if (!isAuthReady) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-bg">
        <Loader2 className="h-8 w-8 animate-spin text-accent" aria-hidden="true" />
      </div>
    );
  }

  return (
    <ToastProvider>
      <BrowserRouter>
        <PendingShareRedirect userId={user?.id} />
        <Routes>
          <Route path="/share" element={<ShareTargetPage user={user} language={language} />} />
          <Route path="/reset-password" element={<ResetPasswordPage dark={theme === 'dark'} language={language} />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage dark={theme === 'dark'} language={language} />} />
          {/* The two documents are public: they are read before signing up, and
              they answer whether or not anyone is signed in. */}
          <Route path="/terms" element={<LegalPage kind="terms" language={language} onLanguage={setLanguage} />} />
          <Route path="/privacy" element={<LegalPage kind="privacy" language={language} onLanguage={setLanguage} />} />
          {/* The page both documents point at. Public for the same reason they
              are: a person who has not signed up yet is exactly who needs it. */}
          <Route
            path="/contact"
            element={
              <ContactPage
                language={language}
                onLanguage={setLanguage}
                signedIn={Boolean(user)}
                dark={theme === 'dark'}
              />
            }
          />
          <Route
            path="/"
            element={
              user ? (
                onboarded ? (
                  <Dashboard
                    user={user}
                    profile={profile}
                    language={language}
                    setLanguage={setLanguage}
                    theme={theme}
                    setTheme={setTheme}
                  />
                ) : (
                  <Onboarding
                    language={language}
                    onLanguageChange={setLanguage}
                    onDone={finishOnboarding}
                    initialName={profile?.full_name ?? ''}
                    initialPhone={profile?.phone ?? ''}
                  />
                )
              ) : (
                <LoginV3
                  language={language}
                  dark={theme === 'dark'}
                  onLanguageChange={(next) => setLanguage(next)}
                  onSuccess={() => {
                    supabase.auth.getSession().then(({ data: { session } }) => {
                      if (session) setUser(session.user);
                    });
                  }}
                />
              )
            }
          />
          <Route path="/auth/callback" element={<AuthCallbackPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </ToastProvider>
  );
}
