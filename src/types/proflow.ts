import type { Timestamp } from 'firebase/firestore';

export type NavSection =
  | 'dashboard'
  | 'ai-accounts'
  | 'study-session'
  | 'reading-tracker'
  | 'settings';

export type ThemeMode = 'dark' | 'light';
export type CalendarType = 'gregorian' | 'nepali';
export type AccentColor = 'purple' | 'violet' | 'blue' | 'emerald' | 'amber';
export type AiAccountStatus = 'building' | 'pending' | 'idle';

export const SCHEMA_LIMITS = {
  DISPLAY_NAME_MAX: 100,
  EMAIL_MAX: 200,
  PHOTO_URL_MAX: 500,
  PERIOD_NAME_MAX: 80,
  ACCOUNT_NAME_MAX: 80,
  PROVIDER_MAX: 40,
  SUBJECT_NAME_MAX: 80,
  SUBJECT_HOURS_MIN: 0,
  SUBJECT_HOURS_MAX: 168,
  NOTES_MAX: 1000,
  ID_REGEX: /^[a-zA-Z0-9_-]+$/,
  DATE_KEY_REGEX: /^\d{4}-\d{2}-\d{2}$/,
} as const;

export const AI_STATUS_META: Record<
  AiAccountStatus,
  {
    label: string;
    shortLabel: string;
    textClass: string;
    bgClass: string;
    borderClass: string;
    dotClass: string;
    solidClass: string;
  }
> = {
  building: {
    label: 'Building',
    shortLabel: 'Building',
    textClass: 'text-emerald-700 dark:text-[#4ade80]',
    bgClass: 'bg-[#4ade80]/15',
    borderClass: 'border-[#4ade80]/50',
    dotClass: 'bg-[#4ade80]',
    solidClass: 'bg-[#4ade80] text-[#10123a] border-[#4ade80]',
  },
  pending: {
    label: 'Pending / Token Exhausted',
    shortLabel: 'Pending / Exhausted',
    textClass: 'text-orange-700 dark:text-[#fbaa47]',
    bgClass: 'bg-[#fbaa47]/15',
    borderClass: 'border-[#fbaa47]/50',
    dotClass: 'bg-[#fbaa47]',
    solidClass: 'bg-[#fbaa47] text-[#10123a] border-[#fbaa47]',
  },
  idle: {
    label: 'Idle / Free',
    shortLabel: 'Idle / Free',
    textClass: 'text-blue-700 dark:text-[#4b9cff]',
    bgClass: 'bg-[#4b9cff]/15',
    borderClass: 'border-[#4b9cff]/50',
    dotClass: 'bg-[#4b9cff]',
    solidClass: 'bg-[#4b9cff] text-[#10123a] border-[#4b9cff]',
  },
};

export const DEFAULT_AI_ACCOUNTS: {
  name: string;
  provider: string;
  accentColor: AccentColor;
}[] = [
  { name: 'Creator', provider: 'ChatGPT', accentColor: 'purple' },
  { name: 'Primelo', provider: 'Claude', accentColor: 'violet' },
  { name: 'Subu', provider: 'Gemini', accentColor: 'blue' },
  { name: 'Simon03', provider: 'ChatGPT', accentColor: 'emerald' },
  { name: 'Simon54', provider: 'Gemini', accentColor: 'amber' },
  { name: 'Twisted Tail', provider: 'Claude', accentColor: 'purple' },
];

export const DEFAULT_STUDY_SUBJECTS: {
  name: string;
  targetHoursPerWeek: number;
  accentColor: AccentColor;
}[] = [
  { name: 'Numerical Methods', targetHoursPerWeek: 6, accentColor: 'purple' },
  { name: 'DSA', targetHoursPerWeek: 8, accentColor: 'violet' },
  { name: 'System Design', targetHoursPerWeek: 5, accentColor: 'blue' },
  { name: 'Microcontroller', targetHoursPerWeek: 5, accentColor: 'emerald' },
  { name: 'Networks', targetHoursPerWeek: 5, accentColor: 'amber' },
];

export const ACCENT_COLORS: {
  id: AccentColor;
  label: string;
  swatchClass: string;
  textClass: string;
}[] = [
  {
    id: 'purple',
    label: 'Purple',
    swatchClass: 'bg-purple-500',
    textClass: 'text-purple-600 dark:text-purple-300',
  },
  {
    id: 'violet',
    label: 'Violet',
    swatchClass: 'bg-violet-500',
    textClass: 'text-violet-600 dark:text-violet-300',
  },
  {
    id: 'blue',
    label: 'Blue',
    swatchClass: 'bg-blue-500',
    textClass: 'text-blue-600 dark:text-blue-300',
  },
  {
    id: 'emerald',
    label: 'Green',
    swatchClass: 'bg-emerald-500',
    textClass: 'text-emerald-600 dark:text-emerald-400',
  },
  {
    id: 'amber',
    label: 'Orange',
    swatchClass: 'bg-orange-500',
    textClass: 'text-orange-600 dark:text-orange-400',
  },
];

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  theme: ThemeMode;
  calendarType: CalendarType;
  activePeriodId: string;
  defaultsSeeded?: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface TrackingPeriod {
  id: string;
  ownerId: string;
  name: string;
  startDate: string;
  endDate: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface AiAccount {
  id: string;
  ownerId: string;
  name: string;
  provider: string;
  accentColor: AccentColor;
  archived: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Subject {
  id: string;
  ownerId: string;
  name: string;
  targetHoursPerWeek: number;
  accentColor: AccentColor;
  archived: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface DailyRecord {
  id: string;
  ownerId: string;
  date: string;
  isRestDay: boolean;
  aiStatuses: Record<string, AiAccountStatus>;
  studySubjectIds: string[];
  studyLabDsa: boolean;
  studyLabNm: boolean;
  didRead: boolean;
  notes: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type DailyRecordPatch = Partial<
  Pick<
    DailyRecord,
    'isRestDay' | 'aiStatuses' | 'studySubjectIds' | 'studyLabDsa' | 'studyLabNm' | 'didRead' | 'notes'
  >
> & {
  date: string;
};
