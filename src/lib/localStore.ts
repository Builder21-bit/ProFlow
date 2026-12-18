import {
  DEFAULT_AI_ACCOUNTS,
  DEFAULT_STUDY_SUBJECTS,
  SCHEMA_LIMITS,
  type AiAccount,
  type AiAccountStatus,
  type CalendarType,
  type DailyRecord,
  type Subject,
  type ThemeMode,
  type TrackingPeriod,
} from '../types/proflow';
import { sortPeriodsDescending } from './periods';

export const LOCAL_OWNER_ID = 'personal';
const WORKSPACE_STORAGE_KEY = 'proflow_workspace_v1';
const LEGACY_THEME_KEY = 'proflow_theme';

export interface LocalWorkspaceState {
  theme: ThemeMode;
  calendarType: CalendarType;
  activePeriodId: string;
  periods: TrackingPeriod[];
  aiAccounts: AiAccount[];
  subjects: Subject[];
  dailyRecords: Record<string, DailyRecord>;
}

export function generateLocalId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function sanitizeText(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export function sanitizeAiStatuses(
  statuses: Record<string, AiAccountStatus> | undefined
): Record<string, AiAccountStatus> {
  if (!statuses || typeof statuses !== 'object') return {};
  const result: Record<string, AiAccountStatus> = {};
  for (const [accountId, status] of Object.entries(statuses).slice(0, 50)) {
    if (
      SCHEMA_LIMITS.ID_REGEX.test(accountId) &&
      (status === 'building' || status === 'pending' || status === 'idle')
    ) {
      result[accountId] = status;
    }
  }
  return result;
}

export function sanitizeSubjectIds(ids: string[] | undefined): string[] {
  if (!Array.isArray(ids)) return [];
  const unique = new Set<string>();
  for (const id of ids) {
    if (typeof id === 'string' && SCHEMA_LIMITS.ID_REGEX.test(id) && id.length <= 128) {
      unique.add(id);
      if (unique.size >= 50) break;
    }
  }
  return Array.from(unique);
}

function createDefaultWorkspaceState(): LocalWorkspaceState {
  const now = Date.now();
  let initialTheme: ThemeMode = 'dark';
  try {
    const storedTheme = window.localStorage.getItem(LEGACY_THEME_KEY);
    if (storedTheme === 'light' || storedTheme === 'dark') {
      initialTheme = storedTheme;
    }
  } catch {
    // Ignore storage access errors
  }

  const aiAccounts: AiAccount[] = DEFAULT_AI_ACCOUNTS.map((acc, idx) => ({
    id: `ai_default_${idx}`,
    ownerId: LOCAL_OWNER_ID,
    name: acc.name,
    provider: acc.provider,
    accentColor: acc.accentColor,
    archived: false,
    tokenRemainingPercent: 100,
    createdAt: now,
    updatedAt: now,
  }));
  aiAccounts.sort((a, b) => a.name.localeCompare(b.name));

  const subjects: Subject[] = DEFAULT_STUDY_SUBJECTS.map((subj, idx) => ({
    id: `subj_default_${idx}`,
    ownerId: LOCAL_OWNER_ID,
    name: subj.name,
    targetHoursPerWeek: subj.targetHoursPerWeek,
    accentColor: subj.accentColor,
    archived: false,
    createdAt: now,
    updatedAt: now,
  }));
  subjects.sort((a, b) => a.name.localeCompare(b.name));

  return {
    theme: initialTheme,
    calendarType: 'gregorian',
    activePeriodId: '',
    periods: [],
    aiAccounts,
    subjects,
    dailyRecords: {},
  };
}

export function loadLocalWorkspace(): LocalWorkspaceState {
  const defaults = createDefaultWorkspaceState();
  try {
    const raw = window.localStorage.getItem(WORKSPACE_STORAGE_KEY);
    if (!raw) {
      saveLocalWorkspace(defaults);
      return defaults;
    }
    const parsed = JSON.parse(raw) as Partial<LocalWorkspaceState>;
    const theme: ThemeMode = parsed.theme === 'light' ? 'light' : 'dark';
    const calendarType: CalendarType = parsed.calendarType === 'nepali' ? 'nepali' : 'gregorian';
    const periods = Array.isArray(parsed.periods)
      ? sortPeriodsDescending(parsed.periods)
      : [];
    const aiAccounts =
      Array.isArray(parsed.aiAccounts) && parsed.aiAccounts.length > 0
        ? parsed.aiAccounts
            .map((acc) => ({
              ...acc,
              tokenRemainingPercent:
                typeof acc.tokenRemainingPercent === 'number' &&
                Number.isFinite(acc.tokenRemainingPercent)
                  ? Math.round(Math.min(100, Math.max(0, acc.tokenRemainingPercent)))
                  : 100,
            }))
            .sort((a, b) => a.name.localeCompare(b.name))
        : defaults.aiAccounts;
    const subjects =
      Array.isArray(parsed.subjects) && parsed.subjects.length > 0
        ? [...parsed.subjects].sort((a, b) => a.name.localeCompare(b.name))
        : defaults.subjects;
    const dailyRecords =
      parsed.dailyRecords && typeof parsed.dailyRecords === 'object'
        ? parsed.dailyRecords
        : {};
    const activePeriodId =
      typeof parsed.activePeriodId === 'string' ? parsed.activePeriodId : '';

    return {
      theme,
      calendarType,
      activePeriodId,
      periods,
      aiAccounts,
      subjects,
      dailyRecords,
    };
  } catch {
    return defaults;
  }
}

export function saveLocalWorkspace(state: LocalWorkspaceState): void {
  try {
    window.localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(state));
    window.localStorage.setItem(LEGACY_THEME_KEY, state.theme);
  } catch {
    // Ignore storage quota or private mode errors
  }
}
