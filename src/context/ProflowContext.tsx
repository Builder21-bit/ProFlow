import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  SCHEMA_LIMITS,
  type AccentColor,
  type AiAccount,
  type CalendarType,
  type DailyRecord,
  type DailyRecordPatch,
  type Subject,
  type ThemeMode,
  type TrackingPeriod,
} from '../types/proflow';
import { getTodayLocalDateKey } from '../lib/calendar';
import { getPeriodStatus, sortPeriodsDescending } from '../lib/periods';
import {
  generateLocalId,
  loadLocalWorkspace,
  LOCAL_OWNER_ID,
  sanitizeAiStatuses,
  sanitizeSubjectIds,
  sanitizeText,
  saveLocalWorkspace,
  type LocalWorkspaceState,
} from '../lib/localStore';

function applyThemeToDom(theme: ThemeMode): void {
  const root = document.documentElement;
  if (theme === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
}

export interface UnsavedGuardHandler {
  isDirty: boolean;
  saveChanges: () => Promise<void>;
  discardChanges: () => void;
}

interface ProflowContextValue {
  theme: ThemeMode;
  calendarType: CalendarType;
  periods: TrackingPeriod[];
  activePeriod: TrackingPeriod | null;
  aiAccounts: AiAccount[];
  subjects: Subject[];
  dailyRecords: Record<string, DailyRecord>;
  todayKey: string;
  isDirty: boolean;
  registerUnsavedGuard: (guard: UnsavedGuardHandler | null) => void;
  runWithUnsavedCheck: (action: () => void) => void;
  pendingNavigationAction: (() => void) | null;
  resolvePendingNavigation: (mode: 'save' | 'discard' | 'cancel') => Promise<void>;
  setTheme: (theme: ThemeMode) => Promise<void>;
  setCalendarType: (calendarType: CalendarType) => Promise<void>;
  setActivePeriodId: (periodId: string) => Promise<void>;
  addPeriod: (input: { name: string; startDate: string; endDate: string }) => Promise<string>;
  editPeriod: (
    periodId: string,
    input: { name: string; startDate: string; endDate: string }
  ) => Promise<void>;
  removePeriod: (periodId: string) => Promise<void>;
  addAiAccount: (input: {
    name: string;
    provider: string;
    accentColor: AccentColor;
  }) => Promise<string>;
  editAiAccount: (
    accountId: string,
    input: { name: string; provider: string; accentColor: AccentColor }
  ) => Promise<void>;
  toggleArchiveAiAccount: (accountId: string, archived: boolean) => Promise<void>;
  setAiAccountTokenPercent: (accountId: string, percent: number) => void;
  addSubject: (input: {
    name: string;
    targetHoursPerWeek: number;
    accentColor: AccentColor;
  }) => Promise<string>;
  editSubject: (
    subjectId: string,
    input: { name: string; targetHoursPerWeek: number; accentColor: AccentColor }
  ) => Promise<void>;
  toggleArchiveSubject: (subjectId: string, archived: boolean) => Promise<void>;
  saveDailyRecords: (patches: DailyRecordPatch[]) => Promise<void>;
  resetAllData: () => Promise<void>;
}

const ProflowContext = createContext<ProflowContextValue | null>(null);

export function ProflowProvider({ children }: { children: ReactNode }) {
  const [workspace, setWorkspace] = useState<LocalWorkspaceState>(() => loadLocalWorkspace());

  const guardRef = useRef<UnsavedGuardHandler | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);

  useEffect(() => {
    applyThemeToDom(workspace.theme);
  }, [workspace.theme]);

  const updateWorkspace = useCallback(
    (updater: (prev: LocalWorkspaceState) => LocalWorkspaceState) => {
      setWorkspace((prev) => {
        const next = updater(prev);
        saveLocalWorkspace(next);
        return next;
      });
    },
    []
  );

  const registerUnsavedGuard = useCallback((guard: UnsavedGuardHandler | null) => {
    guardRef.current = guard;
    setIsDirty(Boolean(guard?.isDirty));
  }, []);

  const runWithUnsavedCheck = useCallback((action: () => void) => {
    if (guardRef.current?.isDirty) {
      setPendingAction(() => action);
      return;
    }
    action();
  }, []);

  const resolvePendingNavigation = useCallback(
    async (mode: 'save' | 'discard' | 'cancel') => {
      const action = pendingAction;
      if (mode === 'cancel' || !action) {
        setPendingAction(null);
        return;
      }
      if (mode === 'save' && guardRef.current) {
        await guardRef.current.saveChanges();
      } else if (mode === 'discard' && guardRef.current) {
        guardRef.current.discardChanges();
      }
      setPendingAction(null);
      action();
    },
    [pendingAction]
  );

  const todayKey = getTodayLocalDateKey();

  const activePeriod = useMemo<TrackingPeriod | null>(() => {
    if (workspace.periods.length === 0) return null;
    if (workspace.activePeriodId) {
      const match = workspace.periods.find((p) => p.id === workspace.activePeriodId);
      if (match) return match;
    }
    const current = workspace.periods.find((p) => getPeriodStatus(p, todayKey) === 'active');
    return current ?? workspace.periods[0] ?? null;
  }, [workspace.periods, workspace.activePeriodId, todayKey]);

  const setTheme = useCallback(
    async (theme: ThemeMode) => {
      applyThemeToDom(theme);
      updateWorkspace((prev) => ({ ...prev, theme }));
    },
    [updateWorkspace]
  );

  const setCalendarType = useCallback(
    async (calendarType: CalendarType) => {
      updateWorkspace((prev) => ({ ...prev, calendarType }));
    },
    [updateWorkspace]
  );

  const setActivePeriodId = useCallback(
    async (periodId: string) => {
      updateWorkspace((prev) => ({ ...prev, activePeriodId: periodId }));
    },
    [updateWorkspace]
  );

  const addPeriod = useCallback(
    async (input: { name: string; startDate: string; endDate: string }) => {
      const cleanName = sanitizeText(input.name, SCHEMA_LIMITS.PERIOD_NAME_MAX);
      if (!cleanName) throw new Error('Period name cannot be empty.');
      if (
        !SCHEMA_LIMITS.DATE_KEY_REGEX.test(input.startDate) ||
        !SCHEMA_LIMITS.DATE_KEY_REGEX.test(input.endDate)
      ) {
        throw new Error('Dates must follow YYYY-MM-DD format.');
      }
      if (input.startDate > input.endDate) {
        throw new Error('Start date cannot be after end date.');
      }

      const newId = generateLocalId('period');
      const now = Date.now();
      const nextPeriod: TrackingPeriod = {
        id: newId,
        ownerId: LOCAL_OWNER_ID,
        name: cleanName,
        startDate: input.startDate,
        endDate: input.endDate,
        createdAt: now,
        updatedAt: now,
      };
      updateWorkspace((prev) => ({
        ...prev,
        activePeriodId: newId,
        periods: sortPeriodsDescending([...prev.periods, nextPeriod]),
      }));
      return newId;
    },
    [updateWorkspace]
  );

  const editPeriod = useCallback(
    async (periodId: string, input: { name: string; startDate: string; endDate: string }) => {
      const cleanName = sanitizeText(input.name, SCHEMA_LIMITS.PERIOD_NAME_MAX);
      if (!cleanName) throw new Error('Period name cannot be empty.');
      if (
        !SCHEMA_LIMITS.DATE_KEY_REGEX.test(input.startDate) ||
        !SCHEMA_LIMITS.DATE_KEY_REGEX.test(input.endDate)
      ) {
        throw new Error('Dates must follow YYYY-MM-DD format.');
      }
      if (input.startDate > input.endDate) {
        throw new Error('Start date cannot be after end date.');
      }

      const now = Date.now();
      updateWorkspace((prev) => ({
        ...prev,
        periods: sortPeriodsDescending(
          prev.periods.map((p) =>
            p.id === periodId
              ? {
                  ...p,
                  name: cleanName,
                  startDate: input.startDate,
                  endDate: input.endDate,
                  updatedAt: now,
                }
              : p
          )
        ),
      }));
    },
    [updateWorkspace]
  );

  const removePeriod = useCallback(
    async (periodId: string) => {
      updateWorkspace((prev) => {
        const remaining = prev.periods.filter((p) => p.id !== periodId);
        return {
          ...prev,
          periods: remaining,
          activePeriodId:
            prev.activePeriodId === periodId ? remaining[0]?.id ?? '' : prev.activePeriodId,
        };
      });
    },
    [updateWorkspace]
  );

  const addAiAccount = useCallback(
    async (input: { name: string; provider: string; accentColor: AccentColor }) => {
      const cleanName = sanitizeText(input.name, SCHEMA_LIMITS.ACCOUNT_NAME_MAX);
      const cleanProvider = sanitizeText(input.provider, SCHEMA_LIMITS.PROVIDER_MAX);
      if (!cleanName || !cleanProvider) {
        throw new Error('Account name and provider are required.');
      }

      const newId = generateLocalId('ai');
      const now = Date.now();
      updateWorkspace((prev) => {
        const next = [
          ...prev.aiAccounts,
          {
            id: newId,
            ownerId: LOCAL_OWNER_ID,
            name: cleanName,
            provider: cleanProvider,
            accentColor: input.accentColor,
            archived: false,
            tokenRemainingPercent: 100,
            createdAt: now,
            updatedAt: now,
          },
        ];
        next.sort((a, b) => a.name.localeCompare(b.name));
        return { ...prev, aiAccounts: next };
      });
      return newId;
    },
    [updateWorkspace]
  );

  const editAiAccount = useCallback(
    async (
      accountId: string,
      input: { name: string; provider: string; accentColor: AccentColor }
    ) => {
      const cleanName = sanitizeText(input.name, SCHEMA_LIMITS.ACCOUNT_NAME_MAX);
      const cleanProvider = sanitizeText(input.provider, SCHEMA_LIMITS.PROVIDER_MAX);
      if (!cleanName || !cleanProvider) {
        throw new Error('Account name and provider are required.');
      }

      const now = Date.now();
      updateWorkspace((prev) => {
        const next = prev.aiAccounts.map((a) =>
          a.id === accountId
            ? {
                ...a,
                name: cleanName,
                provider: cleanProvider,
                accentColor: input.accentColor,
                updatedAt: now,
              }
            : a
        );
        next.sort((a, b) => a.name.localeCompare(b.name));
        return { ...prev, aiAccounts: next };
      });
    },
    [updateWorkspace]
  );

  const toggleArchiveAiAccount = useCallback(
    async (accountId: string, archived: boolean) => {
      const now = Date.now();
      updateWorkspace((prev) => ({
        ...prev,
        aiAccounts: prev.aiAccounts.map((a) =>
          a.id === accountId ? { ...a, archived, updatedAt: now } : a
        ),
      }));
    },
    [updateWorkspace]
  );

  const setAiAccountTokenPercent = useCallback(
    (accountId: string, percent: number) => {
      const clamped = Math.round(Math.min(100, Math.max(0, Number(percent) || 0)));
      const now = Date.now();
      updateWorkspace((prev) => ({
        ...prev,
        aiAccounts: prev.aiAccounts.map((a) =>
          a.id === accountId
            ? { ...a, tokenRemainingPercent: clamped, updatedAt: now }
            : a
        ),
      }));
    },
    [updateWorkspace]
  );

  const addSubject = useCallback(
    async (input: { name: string; targetHoursPerWeek: number; accentColor: AccentColor }) => {
      const cleanName = sanitizeText(input.name, SCHEMA_LIMITS.SUBJECT_NAME_MAX);
      if (!cleanName) throw new Error('Subject name is required.');
      const clampedHours = Math.min(
        SCHEMA_LIMITS.SUBJECT_HOURS_MAX,
        Math.max(SCHEMA_LIMITS.SUBJECT_HOURS_MIN, Number(input.targetHoursPerWeek) || 0)
      );

      const newId = generateLocalId('subj');
      const now = Date.now();
      updateWorkspace((prev) => {
        const next = [
          ...prev.subjects,
          {
            id: newId,
            ownerId: LOCAL_OWNER_ID,
            name: cleanName,
            targetHoursPerWeek: clampedHours,
            accentColor: input.accentColor,
            archived: false,
            createdAt: now,
            updatedAt: now,
          },
        ];
        next.sort((a, b) => a.name.localeCompare(b.name));
        return { ...prev, subjects: next };
      });
      return newId;
    },
    [updateWorkspace]
  );

  const editSubject = useCallback(
    async (
      subjectId: string,
      input: { name: string; targetHoursPerWeek: number; accentColor: AccentColor }
    ) => {
      const cleanName = sanitizeText(input.name, SCHEMA_LIMITS.SUBJECT_NAME_MAX);
      if (!cleanName) throw new Error('Subject name is required.');
      const clampedHours = Math.min(
        SCHEMA_LIMITS.SUBJECT_HOURS_MAX,
        Math.max(SCHEMA_LIMITS.SUBJECT_HOURS_MIN, Number(input.targetHoursPerWeek) || 0)
      );

      const now = Date.now();
      updateWorkspace((prev) => {
        const next = prev.subjects.map((s) =>
          s.id === subjectId
            ? {
                ...s,
                name: cleanName,
                targetHoursPerWeek: clampedHours,
                accentColor: input.accentColor,
                updatedAt: now,
              }
            : s
        );
        next.sort((a, b) => a.name.localeCompare(b.name));
        return { ...prev, subjects: next };
      });
    },
    [updateWorkspace]
  );

  const toggleArchiveSubject = useCallback(
    async (subjectId: string, archived: boolean) => {
      const now = Date.now();
      updateWorkspace((prev) => ({
        ...prev,
        subjects: prev.subjects.map((s) =>
          s.id === subjectId ? { ...s, archived, updatedAt: now } : s
        ),
      }));
    },
    [updateWorkspace]
  );

  const saveDailyRecords = useCallback(
    async (patches: DailyRecordPatch[]) => {
      if (patches.length === 0) return;
      const now = Date.now();
      updateWorkspace((prev) => {
        const nextRecords = { ...prev.dailyRecords };
        for (const patch of patches) {
          if (!SCHEMA_LIMITS.DATE_KEY_REGEX.test(patch.date)) {
            throw new Error(`Invalid date key: ${patch.date}`);
          }
          const existing = nextRecords[patch.date];
          nextRecords[patch.date] = {
            id: patch.date,
            ownerId: LOCAL_OWNER_ID,
            date: patch.date,
            isRestDay: Boolean(patch.isRestDay ?? existing?.isRestDay ?? false),
            aiStatuses:
              patch.aiStatuses !== undefined
                ? sanitizeAiStatuses(patch.aiStatuses)
                : existing?.aiStatuses ?? {},
            studySubjectIds:
              patch.studySubjectIds !== undefined
                ? sanitizeSubjectIds(patch.studySubjectIds)
                : existing?.studySubjectIds ?? [],
            studyLabDsa: Boolean(patch.studyLabDsa ?? existing?.studyLabDsa ?? false),
            studyLabNm: Boolean(patch.studyLabNm ?? existing?.studyLabNm ?? false),
            didRead: Boolean(patch.didRead ?? existing?.didRead ?? false),
            notes:
              patch.notes !== undefined
                ? sanitizeText(patch.notes, SCHEMA_LIMITS.NOTES_MAX)
                : existing?.notes ?? '',
            createdAt: existing?.createdAt ?? now,
            updatedAt: now,
          };
        }
        return { ...prev, dailyRecords: nextRecords };
      });
    },
    [updateWorkspace]
  );

  const resetAllData = useCallback(async () => {
    updateWorkspace((prev) => ({
      ...prev,
      activePeriodId: '',
      periods: [],
      dailyRecords: {},
    }));
  }, [updateWorkspace]);

  const value = useMemo<ProflowContextValue>(
    () => ({
      theme: workspace.theme,
      calendarType: workspace.calendarType,
      periods: workspace.periods,
      activePeriod,
      aiAccounts: workspace.aiAccounts,
      subjects: workspace.subjects,
      dailyRecords: workspace.dailyRecords,
      todayKey,
      isDirty,
      registerUnsavedGuard,
      runWithUnsavedCheck,
      pendingNavigationAction: pendingAction,
      resolvePendingNavigation,
      setTheme,
      setCalendarType,
      setActivePeriodId,
      addPeriod,
      editPeriod,
      removePeriod,
      addAiAccount,
      editAiAccount,
      toggleArchiveAiAccount,
      setAiAccountTokenPercent,
      addSubject,
      editSubject,
      toggleArchiveSubject,
      saveDailyRecords,
      resetAllData,
    }),
    [
      workspace.theme,
      workspace.calendarType,
      workspace.periods,
      activePeriod,
      workspace.aiAccounts,
      workspace.subjects,
      workspace.dailyRecords,
      todayKey,
      isDirty,
      registerUnsavedGuard,
      runWithUnsavedCheck,
      pendingAction,
      resolvePendingNavigation,
      setTheme,
      setCalendarType,
      setActivePeriodId,
      addPeriod,
      editPeriod,
      removePeriod,
      addAiAccount,
      editAiAccount,
      toggleArchiveAiAccount,
      setAiAccountTokenPercent,
      addSubject,
      editSubject,
      toggleArchiveSubject,
      saveDailyRecords,
      resetAllData,
    ]
  );

  return <ProflowContext.Provider value={value}>{children}</ProflowContext.Provider>;
}

export function useProflow(): ProflowContextValue {
  const ctx = useContext(ProflowContext);
  if (!ctx) {
    throw new Error('useProflow must be used inside ProflowProvider');
  }
  return ctx;
}
