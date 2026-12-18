import { useState } from 'react';
import {
  BookOpen,
  Bot,
  Calendar,
  Clock,
  LayoutDashboard,
  LogOut,
  Moon,
  Settings,
  Sun,
} from 'lucide-react';
import { useProflow } from '../context/ProflowContext';
import type { NavSection } from '../types/proflow';
import { AiAccountTrackerView } from './AiAccountTrackerView';
import { DashboardView } from './DashboardView';
import { ProflowLogo } from './ProflowLogo';
import { PWAInstallButton } from './PWAInstallButton';
import { ReadingTrackerView } from './ReadingTrackerView';
import { SettingsView } from './SettingsView';
import { StudySessionView } from './StudySessionView';
import { UnsavedChangesModal } from './UnsavedChangesModal';

interface NavItemConfig {
  id: NavSection;
  label: string;
  mobileLabel: string;
  icon: typeof LayoutDashboard;
}

const NAV_ITEMS: NavItemConfig[] = [
  { id: 'dashboard', label: 'Dashboard', mobileLabel: 'Home', icon: LayoutDashboard },
  { id: 'ai-accounts', label: 'AI Account Tracker', mobileLabel: 'AI', icon: Bot },
  { id: 'study-session', label: 'Study Session', mobileLabel: 'Study', icon: Clock },
  { id: 'reading-tracker', label: 'Reading Tracker', mobileLabel: 'Reading', icon: BookOpen },
  { id: 'settings', label: 'Settings', mobileLabel: 'Settings', icon: Settings },
];

export function AppShell() {
  const {
    user,
    profile,
    theme,
    setTheme,
    periods,
    activePeriod,
    setActivePeriodId,
    signOut,
    runWithUnsavedCheck,
    pendingNavigationAction,
    resolvePendingNavigation,
  } = useProflow();
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');

  const navigateTo = (section: NavSection) => {
    if (section === activeSection) return;
    runWithUnsavedCheck(() => setActiveSection(section));
  };

  const handleSelectPeriod = (periodId: string) => {
    runWithUnsavedCheck(() => {
      void setActivePeriodId(periodId);
    });
  };

  const currentNav = NAV_ITEMS.find((item) => item.id === activeSection) ?? NAV_ITEMS[0];
  const displayName = profile?.displayName || user?.displayName || 'PROFLOW User';
  const email = profile?.email || user?.email || '';
  const photoURL = profile?.photoURL || user?.photoURL;
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[var(--bg)] text-[var(--ink)]">
      {/* Desktop Sidebar matching prototype aesthetic */}
      <aside className="hidden md:flex md:w-[232px] md:shrink-0 md:flex-col md:sticky md:top-0 md:h-screen bg-[var(--side)] border-r border-[var(--line)] overflow-y-auto">
        <ProflowLogo variant="sidebar" />

        <nav aria-label="Primary navigation" className="px-3.5 py-3 space-y-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-[10px] text-[14px] font-bold transition-all whitespace-nowrap min-h-[44px] text-left cursor-pointer ${
                  isActive
                    ? 'bg-gradient-to-br from-[#7b2cff] to-[#a62cff] text-white shadow-md shadow-[#7b2cff]/25'
                    : 'text-[var(--mute)] hover:text-[var(--ink)] hover:bg-[var(--card)]/70'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Snowy Mountain Art at Bottom of Sidebar */}
        <div className="mt-auto">
          <img
            src="/assets/proflow-mountains-art.jpg"
            alt=""
            aria-hidden="true"
            className="w-full block proflow-mountain-art pointer-events-none select-none"
          />

          <div className="px-3.5 pb-4 pt-1 space-y-2.5">
            <div className="flex items-center gap-2.5 min-w-0 px-1">
              {photoURL ? (
                <img
                  src={photoURL}
                  alt={displayName}
                  referrerPolicy="no-referrer"
                  className="h-8 w-8 rounded-full object-cover shrink-0 border border-[var(--line)]"
                />
              ) : (
                <div className="h-8 w-8 rounded-full bg-[#7b2cff]/25 text-[#a62cff] dark:text-[#c49bff] flex items-center justify-center text-xs font-bold shrink-0">
                  {initials || 'PF'}
                </div>
              )}
              <div className="min-w-0 text-left">
                <p className="text-xs font-bold text-[var(--ink)] truncate">{displayName}</p>
                <p className="text-[11px] text-[var(--mute)] truncate">{email}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => void setTheme(theme === 'dark' ? 'light' : 'dark')}
                aria-label="Toggle dark or light theme"
                className="inline-flex items-center justify-center gap-1.5 rounded-[10px] border border-[var(--line)] bg-[var(--card)]/60 hover:border-[#a62cff] px-2.5 py-2 text-xs font-bold text-[var(--ink)] transition-colors min-h-[36px] cursor-pointer"
              >
                {theme === 'dark' ? (
                  <Sun className="h-3.5 w-3.5 text-[#fbaa47]" />
                ) : (
                  <Moon className="h-3.5 w-3.5 text-[#7b2cff]" />
                )}
                <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
              </button>

              <button
                type="button"
                onClick={() => runWithUnsavedCheck(() => void signOut())}
                className="inline-flex items-center justify-center gap-1.5 rounded-[10px] border border-[var(--line)] bg-[var(--card)]/60 hover:border-[#fbaa47] hover:text-[#fbaa47] px-2.5 py-2 text-xs font-bold text-[var(--mute)] transition-colors min-h-[36px] cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign out</span>
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Compact Header */}
      <header className="md:hidden sticky top-0 z-30 h-[50px] px-3 flex items-center justify-between gap-2 border-b border-[var(--line)] bg-[var(--side)]/95 backdrop-blur-md">
        <ProflowLogo size="sm" />

        <div className="flex items-center gap-1.5 min-w-0 justify-end">
          <PWAInstallButton variant="compact" />
          {periods.length > 0 ? (
            <select
              aria-label="Select tracking period"
              value={activePeriod?.id ?? ''}
              onChange={(e) => handleSelectPeriod(e.target.value)}
              className="min-w-0 max-w-[120px] sm:max-w-[160px] rounded-[9px] border border-[var(--line)] bg-[var(--card)] px-2 py-1 text-xs font-bold text-[var(--ink)] truncate min-h-[36px]"
            >
              {periods.map((period) => (
                <option key={period.id} value={period.id}>
                  {period.name}
                </option>
              ))}
            </select>
          ) : (
            activeSection !== 'settings' && (
              <button
                type="button"
                onClick={() => navigateTo('settings')}
                className="px-2.5 py-1 rounded-[9px] bg-gradient-to-br from-[#7b2cff] to-[#a62cff] text-[11px] font-bold text-white whitespace-nowrap min-h-[34px] cursor-pointer"
              >
                New Period
              </button>
            )
          )}
          <button
            type="button"
            onClick={() => void setTheme(theme === 'dark' ? 'light' : 'dark')}
            aria-label="Toggle dark or light theme"
            className="inline-flex items-center justify-center rounded-[9px] border border-[var(--line)] bg-[var(--card)] min-h-[36px] min-w-[36px] shrink-0 cursor-pointer"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-[#fbaa47]" />
            ) : (
              <Moon className="h-4 w-4 text-[#7b2cff]" />
            )}
          </button>
          <button
            type="button"
            onClick={() => runWithUnsavedCheck(() => void signOut())}
            aria-label="Sign out"
            className="inline-flex items-center justify-center rounded-[9px] border border-[var(--line)] bg-[var(--card)] text-[var(--mute)] hover:text-[#fbaa47] min-h-[36px] min-w-[36px] shrink-0 cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main Content Viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Desktop Top Header */}
        <header className="hidden md:flex px-6 lg:px-8 pt-5 pb-3 items-center justify-between gap-6">
          <div>
            <h1 className="font-display text-[26px] font-bold tracking-tight text-[var(--ink)] leading-tight">
              {currentNav.label}
            </h1>
            <p className="mt-0.5 text-xs text-[var(--mute)]">
              Track your progress and stay consistent with PROFLOW.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {periods.length > 0 ? (
              <div className="inline-flex items-center gap-2 rounded-[10px] border border-[var(--line)] bg-[var(--card)] px-3 py-1.5">
                <Calendar className="h-3.5 w-3.5 text-[#a62cff] shrink-0" />
                <select
                  id="global-period-select"
                  aria-label="Select tracking period"
                  value={activePeriod?.id ?? ''}
                  onChange={(e) => handleSelectPeriod(e.target.value)}
                  className="max-w-[230px] bg-transparent text-xs font-bold text-[var(--ink)] focus:outline-none cursor-pointer min-h-[28px]"
                >
                  {periods.map((period) => (
                    <option
                      key={period.id}
                      value={period.id}
                      className="bg-[var(--card)] text-[var(--ink)]"
                    >
                      {period.name} ({period.startDate} – {period.endDate})
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => navigateTo('settings')}
                className="px-4 py-2 rounded-[10px] bg-gradient-to-br from-[#7b2cff] to-[#a62cff] text-xs font-bold text-white transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 min-h-[38px] cursor-pointer"
              >
                New Tracking Period
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 w-full max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 pt-3.5 md:py-3 pb-[calc(72px+env(safe-area-inset-bottom,0px))] md:pb-8">
          <div className="md:hidden mb-3 flex items-baseline justify-between gap-2">
            <h1 className="font-display text-lg font-bold tracking-tight text-[var(--ink)]">
              {currentNav.label}
            </h1>
            {activePeriod && (
              <span className="text-[11px] font-mono text-[var(--mute)] truncate max-w-[55%] text-right">
                {activePeriod.name}
              </span>
            )}
          </div>

          {activeSection === 'dashboard' && <DashboardView onNavigate={navigateTo} />}
          {activeSection === 'ai-accounts' && <AiAccountTrackerView />}
          {activeSection === 'study-session' && <StudySessionView />}
          {activeSection === 'reading-tracker' && <ReadingTrackerView />}
          {activeSection === 'settings' && <SettingsView />}
        </main>
      </div>

      {/* Mobile Compact Bottom Navigation Bar (5 sections) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-[var(--line)] bg-[var(--side)]/95 backdrop-blur-md pb-[env(safe-area-inset-bottom,0px)]"
      >
        <div className="h-[54px] grid grid-cols-5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] px-1 transition-colors ${
                  isActive ? 'text-[#7b2cff] dark:text-[#c084fc]' : 'text-[var(--mute)]'
                }`}
              >
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 left-1/2 -translate-x-1/2 w-7 h-[2.5px] rounded-b-full bg-gradient-to-r from-[#7b2cff] to-[#a62cff]"
                  />
                )}
                <Icon className="h-[18px] w-[18px]" />
                <span className="text-[10px] font-bold leading-none whitespace-nowrap">
                  {item.mobileLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      <UnsavedChangesModal
        open={pendingNavigationAction !== null}
        onSaveAndContinue={() => resolvePendingNavigation('save')}
        onDiscardAndContinue={() => void resolvePendingNavigation('discard')}
        onCancel={() => void resolvePendingNavigation('cancel')}
      />
    </div>
  );
}
