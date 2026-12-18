import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Archive,
  ArchiveRestore,
  Calendar,
  Check,
  Edit3,
  Moon,
  Plus,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import { useProflow } from '../context/ProflowContext';
import {
  addDaysToLocalKey,
  diffDaysInclusive,
  formatDateForDisplay,
} from '../lib/calendar';
import { findOverlappingPeriod, getPeriodStatus } from '../lib/periods';
import {
  ACCENT_COLORS,
  SCHEMA_LIMITS,
  type AccentColor,
  type AiAccount,
  type Subject,
  type TrackingPeriod,
} from '../types/proflow';
import { DualDateInput } from './DualDateInput';
import { PWAInstallButton } from './PWAInstallButton';

type ArchiveFilter = 'active' | 'archived' | 'all';

const AI_PROVIDERS = ['ChatGPT', 'Claude', 'Gemini', 'Perplexity', 'Copilot', 'Other'] as const;

export function SettingsView() {
  const {
    theme,
    setTheme,
    calendarType,
    setCalendarType,
    periods,
    activePeriod,
    setActivePeriodId,
    addPeriod,
    editPeriod,
    removePeriod,
    aiAccounts,
    addAiAccount,
    editAiAccount,
    toggleArchiveAiAccount,
    subjects,
    addSubject,
    editSubject,
    toggleArchiveSubject,
    resetAllData,
    todayKey,
  } = useProflow();

  // --- Period Form State ---
  const [periodName, setPeriodName] = useState('');
  const [periodStart, setPeriodStart] = useState(todayKey);
  const [periodEnd, setPeriodEnd] = useState(addDaysToLocalKey(todayKey, 29));
  const [periodError, setPeriodError] = useState<string | null>(null);
  const [periodSaving, setPeriodSaving] = useState(false);

  const [editingPeriodId, setEditingPeriodId] = useState<string | null>(null);
  const [editPeriodName, setEditPeriodName] = useState('');
  const [editPeriodStart, setEditPeriodStart] = useState('');
  const [editPeriodEnd, setEditPeriodEnd] = useState('');
  const [editPeriodError, setEditPeriodError] = useState<string | null>(null);
  const [confirmDeletePeriodId, setConfirmDeletePeriodId] = useState<string | null>(null);

  // --- AI Account State ---
  const [accountFilter, setAccountFilter] = useState<ArchiveFilter>('active');
  const [accountName, setAccountName] = useState('');
  const [accountProvider, setAccountProvider] = useState<string>('Gemini');
  const [accountColor, setAccountColor] = useState<AccentColor>('purple');
  const [accountError, setAccountError] = useState<string | null>(null);
  const [accountSaving, setAccountSaving] = useState(false);

  const [editingAccountId, setEditingAccountId] = useState<string | null>(null);
  const [editAccountName, setEditAccountName] = useState('');
  const [editAccountProvider, setEditAccountProvider] = useState('');
  const [editAccountColor, setEditAccountColor] = useState<AccentColor>('purple');

  // --- Study Subject State ---
  const [subjectFilter, setSubjectFilter] = useState<ArchiveFilter>('active');
  const [subjectName, setSubjectName] = useState('');
  const [subjectHours, setSubjectHours] = useState('10');
  const [subjectColor, setSubjectColor] = useState<AccentColor>('blue');
  const [subjectError, setSubjectError] = useState<string | null>(null);
  const [subjectSaving, setSubjectSaving] = useState(false);

  const [editingSubjectId, setEditingSubjectId] = useState<string | null>(null);
  const [editSubjectName, setEditSubjectName] = useState('');
  const [editSubjectHours, setEditSubjectHours] = useState('10');
  const [editSubjectColor, setEditSubjectColor] = useState<AccentColor>('blue');

  // --- Reset All Data State ---
  const [resetOpen, setResetOpen] = useState(false);
  const [resetConfirmText, setResetConfirmText] = useState('');
  const [resetting, setResetting] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const [resetDone, setResetDone] = useState(false);

  const handleResetAllData = async (e: FormEvent) => {
    e.preventDefault();
    if (resetConfirmText !== 'RESET' || resetting) return;
    setResetError(null);
    setResetting(true);
    try {
      await resetAllData();
      setResetOpen(false);
      setResetConfirmText('');
      setResetDone(true);
    } catch (err) {
      setResetError(err instanceof Error ? err.message : 'Could not reset data.');
    } finally {
      setResetting(false);
    }
  };

  const handleCreatePeriod = async (e: FormEvent) => {
    e.preventDefault();
    setPeriodError(null);
    const trimmed = periodName.trim();
    if (!trimmed) {
      setPeriodError('Please enter a period name.');
      return;
    }
    if (periodStart > periodEnd) {
      setPeriodError('Start date must be on or before the end date.');
      return;
    }
    const conflict = findOverlappingPeriod(periodStart, periodEnd, periods);
    if (conflict) {
      setPeriodError(
        `Overlaps with "${conflict.name}" (${formatDateForDisplay(
          conflict.startDate,
          calendarType
        )} – ${formatDateForDisplay(conflict.endDate, calendarType)}). Periods cannot overlap.`
      );
      return;
    }

    setPeriodSaving(true);
    try {
      await addPeriod({ name: trimmed, startDate: periodStart, endDate: periodEnd });
      setPeriodName('');
      const nextDay = addDaysToLocalKey(periodEnd, 1);
      setPeriodStart(nextDay);
      setPeriodEnd(addDaysToLocalKey(nextDay, 29));
    } catch (err) {
      setPeriodError(err instanceof Error ? err.message : 'Could not save period.');
    } finally {
      setPeriodSaving(false);
    }
  };

  const startEditPeriod = (period: TrackingPeriod) => {
    setEditingPeriodId(period.id);
    setEditPeriodName(period.name);
    setEditPeriodStart(period.startDate);
    setEditPeriodEnd(period.endDate);
    setEditPeriodError(null);
    setConfirmDeletePeriodId(null);
  };

  const handleSavePeriodEdit = async (periodId: string) => {
    setEditPeriodError(null);
    const trimmed = editPeriodName.trim();
    if (!trimmed) {
      setEditPeriodError('Period name cannot be empty.');
      return;
    }
    if (editPeriodStart > editPeriodEnd) {
      setEditPeriodError('Start date must be on or before the end date.');
      return;
    }
    const conflict = findOverlappingPeriod(editPeriodStart, editPeriodEnd, periods, periodId);
    if (conflict) {
      setEditPeriodError(
        `Overlaps with "${conflict.name}" (${formatDateForDisplay(
          conflict.startDate,
          calendarType
        )} – ${formatDateForDisplay(conflict.endDate, calendarType)}).`
      );
      return;
    }

    try {
      await editPeriod(periodId, {
        name: trimmed,
        startDate: editPeriodStart,
        endDate: editPeriodEnd,
      });
      setEditingPeriodId(null);
    } catch (err) {
      setEditPeriodError(err instanceof Error ? err.message : 'Could not update period.');
    }
  };

  const handleCreateAccount = async (e: FormEvent) => {
    e.preventDefault();
    setAccountError(null);
    const trimmed = accountName.trim();
    if (!trimmed) {
      setAccountError('Please enter an account name.');
      return;
    }
    setAccountSaving(true);
    try {
      await addAiAccount({
        name: trimmed,
        provider: accountProvider,
        accentColor: accountColor,
      });
      setAccountName('');
    } catch (err) {
      setAccountError(err instanceof Error ? err.message : 'Could not create AI account.');
    } finally {
      setAccountSaving(false);
    }
  };

  const startEditAccount = (acc: AiAccount) => {
    setEditingAccountId(acc.id);
    setEditAccountName(acc.name);
    setEditAccountProvider(acc.provider);
    setEditAccountColor(acc.accentColor);
  };

  const handleSaveAccountEdit = async (accountId: string) => {
    if (!editAccountName.trim()) return;
    await editAiAccount(accountId, {
      name: editAccountName.trim(),
      provider: editAccountProvider.trim() || 'Other',
      accentColor: editAccountColor,
    });
    setEditingAccountId(null);
  };

  const handleCreateSubject = async (e: FormEvent) => {
    e.preventDefault();
    setSubjectError(null);
    const trimmed = subjectName.trim();
    if (!trimmed) {
      setSubjectError('Please enter a subject name.');
      return;
    }
    const hrs = Number(subjectHours);
    if (Number.isNaN(hrs) || hrs < 0 || hrs > 168) {
      setSubjectError('Weekly target hours must be between 0 and 168.');
      return;
    }

    setSubjectSaving(true);
    try {
      await addSubject({
        name: trimmed,
        targetHoursPerWeek: hrs,
        accentColor: subjectColor,
      });
      setSubjectName('');
    } catch (err) {
      setSubjectError(err instanceof Error ? err.message : 'Could not create subject.');
    } finally {
      setSubjectSaving(false);
    }
  };

  const startEditSubject = (subj: Subject) => {
    setEditingSubjectId(subj.id);
    setEditSubjectName(subj.name);
    setEditSubjectHours(String(subj.targetHoursPerWeek));
    setEditSubjectColor(subj.accentColor);
  };

  const handleSaveSubjectEdit = async (subjectId: string) => {
    if (!editSubjectName.trim()) return;
    const hrs = Number(editSubjectHours);
    await editSubject(subjectId, {
      name: editSubjectName.trim(),
      targetHoursPerWeek: Number.isNaN(hrs) ? 0 : Math.min(168, Math.max(0, hrs)),
      accentColor: editSubjectColor,
    });
    setEditingSubjectId(null);
  };

  const filteredAccounts = aiAccounts.filter((a) => {
    if (accountFilter === 'active') return !a.archived;
    if (accountFilter === 'archived') return a.archived;
    return true;
  });

  const filteredSubjects = subjects.filter((s) => {
    if (subjectFilter === 'active') return !s.archived;
    if (subjectFilter === 'archived') return s.archived;
    return true;
  });

  const getColorSwatch = (colorId: AccentColor) =>
    ACCENT_COLORS.find((c) => c.id === colorId)?.swatchClass ?? 'bg-purple-500';

  return (
    <div className="space-y-5 pb-8">
      {/* Section 1: Preferences (Theme, Calendar, Install) */}
      <section className="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4 sm:p-6">
        <h2 className="font-display text-[17px] font-bold text-[var(--ink)]">
          Workspace Preferences
        </h2>
        <p className="mt-1 text-xs text-[var(--mute)]">
          Synced to your account across devices.
        </p>

        <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Theme */}
          <div className="space-y-2.5">
            <label className="block text-xs font-bold text-[var(--ink)]">
              Appearance Theme
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => void setTheme('dark')}
                className={`flex items-center justify-center gap-2 rounded-[10px] border px-4 py-3 text-sm font-bold transition-all min-h-[46px] cursor-pointer ${
                  theme === 'dark'
                    ? 'bg-gradient-to-br from-[#7b2cff] to-[#a62cff] text-white border-transparent'
                    : 'border-[var(--line)] bg-[var(--bg)] text-[var(--mute)] hover:text-[var(--ink)]'
                }`}
              >
                <Moon className="h-4 w-4" />
                <span>Dark Navy</span>
              </button>
              <button
                type="button"
                onClick={() => void setTheme('light')}
                className={`flex items-center justify-center gap-2 rounded-[10px] border px-4 py-3 text-sm font-bold transition-all min-h-[46px] cursor-pointer ${
                  theme === 'light'
                    ? 'bg-gradient-to-br from-[#7b2cff] to-[#a62cff] text-white border-transparent'
                    : 'border-[var(--line)] bg-[var(--bg)] text-[var(--mute)] hover:text-[var(--ink)]'
                }`}
              >
                <Sun className="h-4 w-4" />
                <span>Light Mode</span>
              </button>
            </div>
          </div>

          {/* Calendar Type */}
          <div className="space-y-2.5">
            <label className="block text-xs font-bold text-[var(--ink)]">
              Calendar System (Week Starts Sunday)
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => void setCalendarType('gregorian')}
                className={`flex items-center justify-center gap-2 rounded-[10px] border px-4 py-3 text-sm font-bold transition-all min-h-[46px] cursor-pointer ${
                  calendarType === 'gregorian'
                    ? 'bg-gradient-to-br from-[#7b2cff] to-[#a62cff] text-white border-transparent'
                    : 'border-[var(--line)] bg-[var(--bg)] text-[var(--mute)] hover:text-[var(--ink)]'
                }`}
              >
                <Calendar className="h-4 w-4" />
                <span>Gregorian</span>
              </button>
              <button
                type="button"
                onClick={() => void setCalendarType('nepali')}
                className={`flex items-center justify-center gap-2 rounded-[10px] border px-4 py-3 text-sm font-bold transition-all min-h-[46px] cursor-pointer ${
                  calendarType === 'nepali'
                    ? 'bg-gradient-to-br from-[#7b2cff] to-[#a62cff] text-white border-transparent'
                    : 'border-[var(--line)] bg-[var(--bg)] text-[var(--mute)] hover:text-[var(--ink)]'
                }`}
              >
                <Calendar className="h-4 w-4" />
                <span>Nepali (BS)</span>
              </button>
            </div>
            <p className="text-xs text-[var(--mute)] tabular-nums">
              Today: {formatDateForDisplay(todayKey, 'gregorian')} ·{' '}
              {formatDateForDisplay(todayKey, 'nepali')} (14 Apr 2026 ={' '}
              {formatDateForDisplay('2026-04-14', 'nepali')})
            </p>
          </div>
        </div>

        <PWAInstallButton variant="settings" />
      </section>

      {/* Section 2: Tracking Periods */}
      <section className="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4 sm:p-6">
        <div>
          <h2 className="font-display text-[17px] font-bold text-[var(--ink)]">
            Tracking Periods
          </h2>
          <p className="mt-1 text-xs text-[var(--mute)]">
            Pick any start and end date. Periods cannot overlap, and daily records remain stored
            independently by local YYYY-MM-DD date.
          </p>
        </div>

        <form
          onSubmit={(e) => void handleCreatePeriod(e)}
          className="mt-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-start pt-4 border-t border-[var(--line)]"
        >
          <div className="md:col-span-4">
            <label
              htmlFor="new-period-name"
              className="block text-xs font-bold text-[var(--ink)] mb-1.5"
            >
              Period Name
            </label>
            <input
              id="new-period-name"
              type="text"
              maxLength={SCHEMA_LIMITS.PERIOD_NAME_MAX}
              placeholder="e.g. Spring Sprint, Term 1"
              value={periodName}
              onChange={(e) => setPeriodName(e.target.value)}
              className="w-full rounded-[10px] border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--mute)] focus:outline-none focus:ring-2 focus:ring-[#a62cff] min-h-[44px]"
            />
          </div>

          <div className="md:col-span-3">
            <DualDateInput
              id="new-period-start"
              label="Start Date"
              value={periodStart}
              calendarType={calendarType}
              onChange={setPeriodStart}
            />
          </div>

          <div className="md:col-span-3">
            <DualDateInput
              id="new-period-end"
              label="End Date"
              value={periodEnd}
              calendarType={calendarType}
              onChange={setPeriodEnd}
              minDateKey={periodStart}
            />
          </div>

          <div className="md:col-span-2 md:pt-6">
            <button
              type="submit"
              disabled={periodSaving}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-[10px] bg-gradient-to-br from-[#7b2cff] to-[#a62cff] hover:opacity-95 disabled:opacity-60 px-4 py-2.5 text-sm font-bold text-white transition-opacity min-h-[44px] whitespace-nowrap cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>{periodSaving ? 'Saving...' : 'Add Period'}</span>
            </button>
          </div>
        </form>

        {periodError && (
          <div
            role="alert"
            className="mt-3 rounded-xl border border-[#fbaa47]/50 bg-[#fbaa47]/15 px-4 py-2.5 text-xs text-orange-700 dark:text-[#fbaa47]"
          >
            {periodError}
          </div>
        )}

        {/* Existing Periods List */}
        <div className="mt-6 divide-y divide-[var(--line)] border-t border-[var(--line)]">
          {periods.length === 0 ? (
            <p className="py-6 text-sm text-[var(--mute)]">
              No periods created yet. Add your first tracking period above.
            </p>
          ) : (
            periods.map((period) => {
              const status = getPeriodStatus(period, todayKey);
              const daysCount = diffDaysInclusive(period.startDate, period.endDate);
              const isSelected = activePeriod?.id === period.id;
              const isEditing = editingPeriodId === period.id;

              if (isEditing) {
                return (
                  <div key={period.id} className="py-4 space-y-3">
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                      <div className="md:col-span-4">
                        <label className="block text-xs font-bold text-[var(--ink)] mb-1">
                          Period Name
                        </label>
                        <input
                          type="text"
                          maxLength={SCHEMA_LIMITS.PERIOD_NAME_MAX}
                          value={editPeriodName}
                          onChange={(e) => setEditPeriodName(e.target.value)}
                          className="w-full rounded-[10px] border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--ink)] min-h-[42px]"
                        />
                      </div>
                      <div className="md:col-span-4">
                        <DualDateInput
                          id={`edit-start-${period.id}`}
                          label="Start Date"
                          value={editPeriodStart}
                          calendarType={calendarType}
                          onChange={setEditPeriodStart}
                        />
                      </div>
                      <div className="md:col-span-4">
                        <DualDateInput
                          id={`edit-end-${period.id}`}
                          label="End Date"
                          value={editPeriodEnd}
                          calendarType={calendarType}
                          onChange={setEditPeriodEnd}
                          minDateKey={editPeriodStart}
                        />
                      </div>
                    </div>

                    {editPeriodError && (
                      <p className="text-xs text-orange-600 dark:text-[#fbaa47]">
                        {editPeriodError}
                      </p>
                    )}

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleSavePeriodEdit(period.id)}
                        className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#4ade80] text-[#10123a] hover:opacity-90 px-3.5 py-2 text-xs font-bold min-h-[38px] cursor-pointer"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Save changes
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingPeriodId(null)}
                        className="inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--line)] px-3.5 py-2 text-xs font-bold text-[var(--ink)] min-h-[38px] cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                        Cancel
                      </button>
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={period.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      <span className="text-sm font-bold text-[var(--ink)]">
                        {period.name}
                      </span>
                      <span
                        className={`text-xs font-bold ${
                          status === 'active'
                            ? 'text-emerald-600 dark:text-[#4ade80]'
                            : status === 'upcoming'
                            ? 'text-blue-600 dark:text-[#4b9cff]'
                            : 'text-orange-600 dark:text-[#fbaa47]'
                        }`}
                      >
                        {status === 'active'
                          ? 'Active'
                          : status === 'upcoming'
                          ? 'Upcoming'
                          : 'Completed'}
                      </span>
                      {isSelected && (
                        <span className="text-xs font-bold text-[#a62cff]">· Selected</span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-[var(--mute)] tabular-nums">
                      {formatDateForDisplay(period.startDate, calendarType)} –{' '}
                      {formatDateForDisplay(period.endDate, calendarType)} · {daysCount} days
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {!isSelected && (
                      <button
                        type="button"
                        onClick={() => void setActivePeriodId(period.id)}
                        className="px-3 py-1.5 rounded-[10px] border border-[var(--line)] text-xs font-bold text-[var(--ink)] hover:border-[#a62cff] transition-colors min-h-[36px] cursor-pointer"
                      >
                        Select
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => startEditPeriod(period)}
                      aria-label={`Edit ${period.name}`}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[10px] border border-[var(--line)] text-xs font-bold text-[var(--ink)] hover:border-[#a62cff] transition-colors min-h-[36px] cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>Edit</span>
                    </button>

                    {confirmDeletePeriodId === period.id ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            void removePeriod(period.id);
                            setConfirmDeletePeriodId(null);
                          }}
                          className="px-2.5 py-1.5 rounded-[10px] bg-[#fbaa47] text-[#10123a] text-xs font-bold min-h-[36px] cursor-pointer"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeletePeriodId(null)}
                          className="px-2.5 py-1.5 rounded-[10px] border border-[var(--line)] text-xs font-bold text-[var(--mute)] min-h-[36px] cursor-pointer"
                        >
                          Keep
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeletePeriodId(period.id)}
                        aria-label={`Delete ${period.name}`}
                        className="inline-flex items-center justify-center p-2 rounded-[10px] border border-[var(--line)] text-[var(--mute)] hover:text-[#fbaa47] hover:border-[#fbaa47] transition-colors min-h-[36px] min-w-[36px] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Section 3 & 4: AI Accounts + Study Subjects */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {/* AI Accounts */}
        <section className="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-[17px] font-bold text-[var(--ink)]">
                AI Accounts
              </h2>
              <p className="mt-1 text-xs text-[var(--mute)]">
                Add, rename, or archive accounts. Archiving preserves all past records and scores.
              </p>
            </div>

            <div className="inline-flex items-center rounded-[10px] bg-[var(--bg)] p-1 border border-[var(--line)]">
              {(['active', 'archived', 'all'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setAccountFilter(tab)}
                  className={`px-2.5 py-1 text-xs font-bold rounded-[7px] capitalize transition-all min-h-[30px] cursor-pointer ${
                    accountFilter === tab
                      ? 'bg-gradient-to-br from-[#7b2cff] to-[#a62cff] text-white'
                      : 'text-[var(--mute)] hover:text-[var(--ink)]'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <form
            onSubmit={(e) => void handleCreateAccount(e)}
            className="mt-4 pt-4 border-t border-[var(--line)] space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                maxLength={SCHEMA_LIMITS.ACCOUNT_NAME_MAX}
                placeholder="Account label (e.g. Claude Pro)"
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
                aria-label="New AI account name"
                className="rounded-[10px] border border-[var(--line)] bg-[var(--bg)] px-3 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--mute)] focus:outline-none focus:ring-2 focus:ring-[#a62cff] min-h-[44px]"
              />
              <select
                aria-label="AI account provider"
                value={accountProvider}
                onChange={(e) => setAccountProvider(e.target.value)}
                className="rounded-[10px] border border-[var(--line)] bg-[var(--bg)] px-3 py-2.5 text-sm text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[#a62cff] min-h-[44px]"
              >
                {AI_PROVIDERS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs text-[var(--mute)]">Accent:</span>
                {ACCENT_COLORS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    aria-label={c.label}
                    onClick={() => setAccountColor(c.id)}
                    className={`h-6 w-6 rounded-full ${c.swatchClass} transition-transform cursor-pointer ${
                      accountColor === c.id
                        ? 'ring-2 ring-offset-2 ring-[#a62cff] ring-offset-[var(--card)] scale-110'
                        : 'opacity-70 hover:opacity-100'
                    }`}
                  />
                ))}
              </div>

              <button
                type="submit"
                disabled={accountSaving}
                className="inline-flex items-center gap-1.5 rounded-[10px] bg-gradient-to-br from-[#7b2cff] to-[#a62cff] hover:opacity-95 disabled:opacity-60 px-4 py-2 text-xs font-bold text-white transition-opacity min-h-[40px] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{accountSaving ? 'Adding...' : 'Add Account'}</span>
              </button>
            </div>
            {accountError && (
              <p className="text-xs text-orange-600 dark:text-[#fbaa47]">{accountError}</p>
            )}
          </form>

          <div className="mt-5 divide-y divide-[var(--line)] border-t border-[var(--line)]">
            {filteredAccounts.length === 0 ? (
              <p className="py-5 text-xs text-[var(--mute)]">
                No {accountFilter === 'all' ? '' : accountFilter} AI accounts yet.
              </p>
            ) : (
              filteredAccounts.map((acc) => {
                const isEditing = editingAccountId === acc.id;
                if (isEditing) {
                  return (
                    <div key={acc.id} className="py-3 space-y-2.5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input
                          type="text"
                          maxLength={SCHEMA_LIMITS.ACCOUNT_NAME_MAX}
                          value={editAccountName}
                          onChange={(e) => setEditAccountName(e.target.value)}
                          className="rounded-[10px] border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--ink)] min-h-[40px]"
                        />
                        <select
                          value={editAccountProvider}
                          onChange={(e) => setEditAccountProvider(e.target.value)}
                          className="rounded-[10px] border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--ink)] min-h-[40px]"
                        >
                          {AI_PROVIDERS.map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          {ACCENT_COLORS.map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              aria-label={c.label}
                              onClick={() => setEditAccountColor(c.id)}
                              className={`h-5 w-5 rounded-full ${c.swatchClass} cursor-pointer ${
                                editAccountColor === c.id
                                  ? 'ring-2 ring-offset-2 ring-[#a62cff] ring-offset-[var(--card)]'
                                  : 'opacity-65'
                              }`}
                            />
                          ))}
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void handleSaveAccountEdit(acc.id)}
                            className="inline-flex items-center gap-1 rounded-[10px] bg-[#4ade80] text-[#10123a] px-3 py-1.5 text-xs font-bold min-h-[34px] cursor-pointer"
                          >
                            <Check className="h-3.5 w-3.5" />
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingAccountId(null)}
                            className="inline-flex items-center gap-1 rounded-[10px] border border-[var(--line)] px-3 py-1.5 text-xs font-bold text-[var(--mute)] min-h-[34px] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={acc.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`h-2.5 w-2.5 rounded-full shrink-0 ${getColorSwatch(
                          acc.accentColor
                        )}`}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[var(--ink)] truncate">
                          {acc.name}
                        </p>
                        <p className="text-xs text-[var(--mute)]">
                          {acc.provider}
                          {acc.archived && (
                            <span className="text-orange-600 dark:text-[#fbaa47]">
                              {' '}
                              · Archived
                            </span>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEditAccount(acc)}
                        aria-label={`Rename ${acc.name}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[10px] border border-[var(--line)] text-xs font-bold text-[var(--ink)] hover:border-[#a62cff] min-h-[36px] cursor-pointer"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        <span>Rename</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void toggleArchiveAiAccount(acc.id, !acc.archived)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[10px] border text-xs font-bold min-h-[36px] cursor-pointer ${
                          acc.archived
                            ? 'border-[#4ade80]/50 text-emerald-700 dark:text-[#4ade80] hover:bg-[#4ade80]/10'
                            : 'border-[var(--line)] text-[var(--mute)] hover:border-[#fbaa47] hover:text-[#fbaa47]'
                        }`}
                      >
                        {acc.archived ? (
                          <>
                            <ArchiveRestore className="h-3.5 w-3.5" />
                            <span>Restore</span>
                          </>
                        ) : (
                          <>
                            <Archive className="h-3.5 w-3.5" />
                            <span>Archive</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Study Subjects */}
        <section className="rounded-2xl border border-[var(--line)] bg-[var(--card)] p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-[17px] font-bold text-[var(--ink)]">
                Study Subjects
              </h2>
              <p className="mt-1 text-xs text-[var(--mute)]">
                Add, rename, or archive subjects. Past session logs and scores stay intact.
              </p>
            </div>

            <div className="inline-flex items-center rounded-[10px] bg-[var(--bg)] p-1 border border-[var(--line)]">
              {(['active', 'archived', 'all'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setSubjectFilter(tab)}
                  className={`px-2.5 py-1 text-xs font-bold rounded-[7px] capitalize transition-all min-h-[30px] cursor-pointer ${
                    subjectFilter === tab
                      ? 'bg-gradient-to-br from-[#7b2cff] to-[#a62cff] text-white'
                      : 'text-[var(--mute)] hover:text-[var(--ink)]'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <form
            onSubmit={(e) => void handleCreateSubject(e)}
            className="mt-4 pt-4 border-t border-[var(--line)] space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                maxLength={SCHEMA_LIMITS.SUBJECT_NAME_MAX}
                placeholder="Subject (e.g. Algorithms)"
                value={subjectName}
                onChange={(e) => setSubjectName(e.target.value)}
                aria-label="New study subject name"
                className="sm:col-span-2 rounded-[10px] border border-[var(--line)] bg-[var(--bg)] px-3 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--mute)] focus:outline-none focus:ring-2 focus:ring-[#a62cff] min-h-[44px]"
              />
              <div className="relative">
                <input
                  type="number"
                  min={0}
                  max={168}
                  step={0.5}
                  value={subjectHours}
                  onChange={(e) => setSubjectHours(e.target.value)}
                  aria-label="Weekly target hours"
                  className="w-full rounded-[10px] border border-[var(--line)] bg-[var(--bg)] px-3 py-2.5 pr-12 text-sm font-mono tabular-nums text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[#a62cff] min-h-[44px]"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[var(--mute)] pointer-events-none">
                  hrs/wk
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs text-[var(--mute)]">Accent:</span>
                {ACCENT_COLORS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    aria-label={c.label}
                    onClick={() => setSubjectColor(c.id)}
                    className={`h-6 w-6 rounded-full ${c.swatchClass} transition-transform cursor-pointer ${
                      subjectColor === c.id
                        ? 'ring-2 ring-offset-2 ring-[#a62cff] ring-offset-[var(--card)] scale-110'
                        : 'opacity-70 hover:opacity-100'
                    }`}
                  />
                ))}
              </div>

              <button
                type="submit"
                disabled={subjectSaving}
                className="inline-flex items-center gap-1.5 rounded-[10px] bg-gradient-to-br from-[#7b2cff] to-[#a62cff] hover:opacity-95 disabled:opacity-60 px-4 py-2 text-xs font-bold text-white transition-opacity min-h-[40px] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{subjectSaving ? 'Adding...' : 'Add Subject'}</span>
              </button>
            </div>
            {subjectError && (
              <p className="text-xs text-orange-600 dark:text-[#fbaa47]">{subjectError}</p>
            )}
          </form>

          <div className="mt-5 divide-y divide-[var(--line)] border-t border-[var(--line)]">
            {filteredSubjects.length === 0 ? (
              <p className="py-5 text-xs text-[var(--mute)]">
                No {subjectFilter === 'all' ? '' : subjectFilter} study subjects yet.
              </p>
            ) : (
              filteredSubjects.map((subj) => {
                const isEditing = editingSubjectId === subj.id;
                if (isEditing) {
                  return (
                    <div key={subj.id} className="py-3 space-y-2.5">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <input
                          type="text"
                          maxLength={SCHEMA_LIMITS.SUBJECT_NAME_MAX}
                          value={editSubjectName}
                          onChange={(e) => setEditSubjectName(e.target.value)}
                          className="sm:col-span-2 rounded-[10px] border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--ink)] min-h-[40px]"
                        />
                        <input
                          type="number"
                          min={0}
                          max={168}
                          step={0.5}
                          value={editSubjectHours}
                          onChange={(e) => setEditSubjectHours(e.target.value)}
                          className="rounded-[10px] border border-[var(--line)] bg-[var(--bg)] px-3 py-2 text-sm font-mono tabular-nums text-[var(--ink)] min-h-[40px]"
                        />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          {ACCENT_COLORS.map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              aria-label={c.label}
                              onClick={() => setEditSubjectColor(c.id)}
                              className={`h-5 w-5 rounded-full ${c.swatchClass} cursor-pointer ${
                                editSubjectColor === c.id
                                  ? 'ring-2 ring-offset-2 ring-[#a62cff] ring-offset-[var(--card)]'
                                  : 'opacity-65'
                              }`}
                            />
                          ))}
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void handleSaveSubjectEdit(subj.id)}
                            className="inline-flex items-center gap-1 rounded-[10px] bg-[#4ade80] text-[#10123a] px-3 py-1.5 text-xs font-bold min-h-[34px] cursor-pointer"
                          >
                            <Check className="h-3.5 w-3.5" />
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingSubjectId(null)}
                            className="inline-flex items-center gap-1 rounded-[10px] border border-[var(--line)] px-3 py-1.5 text-xs font-bold text-[var(--mute)] min-h-[34px] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={subj.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`h-2.5 w-2.5 rounded-full shrink-0 ${getColorSwatch(
                          subj.accentColor
                        )}`}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[var(--ink)] truncate">
                          {subj.name}
                        </p>
                        <p className="text-xs text-[var(--mute)] tabular-nums">
                          Target: {subj.targetHoursPerWeek} hrs/week
                          {subj.archived && (
                            <span className="text-orange-600 dark:text-[#fbaa47]">
                              {' '}
                              · Archived
                            </span>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEditSubject(subj)}
                        aria-label={`Rename ${subj.name}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[10px] border border-[var(--line)] text-xs font-bold text-[var(--ink)] hover:border-[#a62cff] min-h-[36px] cursor-pointer"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        <span>Rename</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void toggleArchiveSubject(subj.id, !subj.archived)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[10px] border text-xs font-bold min-h-[36px] cursor-pointer ${
                          subj.archived
                            ? 'border-[#4ade80]/50 text-emerald-700 dark:text-[#4ade80] hover:bg-[#4ade80]/10'
                            : 'border-[var(--line)] text-[var(--mute)] hover:border-[#fbaa47] hover:text-[#fbaa47]'
                        }`}
                      >
                        {subj.archived ? (
                          <>
                            <ArchiveRestore className="h-3.5 w-3.5" />
                            <span>Restore</span>
                          </>
                        ) : (
                          <>
                            <Archive className="h-3.5 w-3.5" />
                            <span>Archive</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* Section 5: Reset Data */}
      <section className="rounded-2xl border border-rose-500/35 bg-[var(--card)] p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="font-display text-[17px] font-bold text-[var(--ink)] flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-rose-500 shrink-0" />
              <span>Reset all my data</span>
            </h2>
            <p className="mt-1 text-xs text-[var(--mute)]">
              Permanently deletes your daily records and tracking periods from Firestore for your
              signed-in account. Your AI account names, study subjects, theme, and calendar
              preference will be kept.
            </p>
          </div>

          {!resetOpen && (
            <button
              type="button"
              onClick={() => {
                setResetOpen(true);
                setResetConfirmText('');
                setResetError(null);
                setResetDone(false);
              }}
              className="inline-flex items-center justify-center gap-2 rounded-[10px] border border-rose-500/50 bg-rose-500/10 hover:bg-rose-500/20 px-4 py-2.5 text-xs font-bold text-rose-600 dark:text-rose-400 transition-colors min-h-[42px] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Reset all my data</span>
            </button>
          )}
        </div>

        {resetDone && !resetOpen && (
          <div
            role="status"
            className="mt-4 rounded-[10px] border border-[#4ade80]/40 bg-[#4ade80]/10 px-3.5 py-2.5 text-xs font-medium text-emerald-700 dark:text-[#4ade80]"
          >
            Your daily records and tracking periods have been permanently deleted.
          </div>
        )}

        {resetOpen && (
          <form
            onSubmit={(e) => void handleResetAllData(e)}
            className="mt-4 pt-4 border-t border-[var(--line)] space-y-3"
          >
            <p className="text-xs font-medium text-[var(--ink)]">
              This action cannot be undone. Type{' '}
              <span className="font-mono font-bold text-rose-600 dark:text-rose-400">RESET</span>{' '}
              to permanently delete all your daily records and tracking periods.
            </p>

            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
              <input
                type="text"
                value={resetConfirmText}
                onChange={(e) => setResetConfirmText(e.target.value)}
                placeholder="Type RESET to confirm"
                aria-label="Type RESET to confirm"
                autoComplete="off"
                className="w-full sm:max-w-[240px] rounded-[10px] border border-[var(--line)] bg-[var(--bg)] px-3.5 py-2 text-sm font-mono text-[var(--ink)] placeholder:text-[var(--mute)] focus:outline-none focus:ring-2 focus:ring-rose-500 min-h-[42px]"
              />

              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={resetConfirmText !== 'RESET' || resetting}
                  className="inline-flex items-center justify-center gap-1.5 rounded-[10px] bg-rose-600 hover:bg-rose-500 disabled:opacity-45 disabled:cursor-not-allowed px-4 py-2 text-xs font-bold text-white transition-opacity min-h-[42px] whitespace-nowrap cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{resetting ? 'Deleting...' : 'Permanently delete'}</span>
                </button>

                <button
                  type="button"
                  disabled={resetting}
                  onClick={() => {
                    setResetOpen(false);
                    setResetConfirmText('');
                    setResetError(null);
                  }}
                  className="inline-flex items-center justify-center rounded-[10px] border border-[var(--line)] px-3.5 py-2 text-xs font-bold text-[var(--mute)] hover:text-[var(--ink)] min-h-[42px] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>

            {resetError && (
              <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
                {resetError}
              </p>
            )}
          </form>
        )}
      </section>
    </div>
  );
}
