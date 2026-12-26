import { HelpCircle, Moon, Sun } from 'lucide-react';
import { IconButton } from '../ui';
import type { Language } from '../i18n';

export interface ShellTab {
  id: string;
  label: string;
  icon: any;
}

interface AppShellProps {
  language: Language;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  tabs: ShellTab[];
  active: string;
  onTab: (id: string) => void;
  onHelp: () => void;
  notifications: any;
  account: { name: string; email: string } | null;
  labels: { toggleTheme: string; help: string; account: string };
  children: any;
}

/**
 * The frame every screen sits in: a sidebar on a wide screen, a header and a
 * bottom bar on a phone. It owns the wordmark, the theme switch and the tabs,
 * and nothing else, so a screen only decides what goes in the middle.
 */
export function AppShell({
  language,
  theme,
  onToggleTheme,
  tabs,
  active,
  onTab,
  onHelp,
  notifications,
  account,
  labels,
  children,
}: AppShellProps) {
  const initial = (account?.name || account?.email || 'S').trim().charAt(0).toUpperCase();

  const themeButton = (
    <IconButton label={labels.toggleTheme} onClick={onToggleTheme}>
      {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </IconButton>
  );

  return (
    <div className="min-h-[100dvh] bg-bg text-ink">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:start-4 focus:top-3 focus:z-[70] focus:rounded-[var(--r-sm)] focus:bg-surface focus:px-3 focus:py-2 focus:text-sm focus:text-ink"
      >
        {language === 'Arabic' ? 'تخطَّ إلى المحتوى' : 'Skip to content'}
      </a>

      {/* Sidebar, wide screens only. */}
      <aside className="fixed inset-y-0 start-0 z-30 hidden w-[248px] flex-col border-e border-line bg-surface lg:flex">
        <div className="flex h-16 items-center px-5">
          <span className="flex items-center gap-2">
            <img src="/brand/tersok/mark.svg" alt="" width={24} height={27} className="h-[27px] w-auto select-none" />
            <span className="text-[17px] font-medium tracking-tight text-ink">Tersok</span>
          </span>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-2" aria-label={labels.account}>
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = active === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTab(tab.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex w-full items-center gap-3 rounded-[var(--r-md)] px-3 py-2.5 text-[13.5px] transition-colors ${
                  isActive
                    ? 'bg-accent-soft font-medium text-accent-strong'
                    : 'text-muted hover:bg-bg-soft hover:text-ink'
                }`}
              >
                <Icon className="h-[18px] w-[18px] shrink-0" />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="space-y-1 border-t border-line p-3">
          <div className="flex items-center gap-1">
            {notifications}
            {themeButton}
            <IconButton label={labels.help} onClick={onHelp}>
              <HelpCircle className="h-4 w-4" />
            </IconButton>
          </div>
          {account ? (
            <div className="flex items-center gap-2.5 rounded-[var(--r-md)] px-1 py-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-[13px] font-semibold text-accent-strong">
                {initial}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-[12.5px] font-medium text-ink">{account.name}</span>
                <span dir="ltr" className="block truncate text-[11.5px] text-faint">{account.email}</span>
              </span>
            </div>
          ) : null}
        </div>
      </aside>

      {/* Phone header. */}
      <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur lg:hidden">
        <div className="flex h-14 items-center gap-2 px-4">
          <span className="flex items-center gap-1.5">
            <img src="/brand/tersok/mark.svg" alt="" width={22} height={24} className="h-6 w-auto select-none" />
            <span className="text-[15px] font-medium tracking-tight text-ink">Tersok</span>
          </span>
          <div className="ms-auto flex items-center gap-0.5">
            {notifications}
            {themeButton}
            <IconButton label={labels.help} onClick={onHelp}>
              <HelpCircle className="h-4 w-4" />
            </IconButton>
          </div>
        </div>
      </header>

      <div className="lg:ps-[248px]">
        <main
          id="main"
          className="mx-auto w-full max-w-[1080px] px-4 pb-[calc(env(safe-area-inset-bottom)+88px)] pt-5 sm:px-6 lg:px-8 lg:pb-14 lg:pt-2"
        >
          {children}
        </main>
      </div>

      {/* Phone tab bar: every tab keeps its word. */}
      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
        aria-label={labels.account}
      >
        <div className="mx-auto flex max-w-3xl items-stretch">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = active === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTab(tab.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex min-h-[56px] flex-1 flex-col items-center justify-center gap-1 px-1 pb-2 pt-2 text-[11px] leading-none transition-colors ${
                  isActive ? 'font-semibold text-accent-strong' : 'text-muted'
                }`}
              >
                <Icon className="h-[21px] w-[21px]" />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
