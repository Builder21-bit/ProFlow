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
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import type {
  AccentColor,
  AiAccount,
  CalendarType,
  DailyRecord,
  DailyRecordPatch,
  Subject,
  ThemeMode,
  TrackingPeriod,
  UserProfile,
} from '../types/proflow';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testConnection,
} from '../lib/firebase';
import {
  createAiAccount,
  createSubject,
  createTrackingPeriod,
  deleteTrackingPeriod,
  ensureUserProfile,
  resetUserTrackingData,
  saveDailyRecordsBatch,
  seedDefaultEntitiesIfNeeded,
  setAiAccountArchived,
  setSubjectArchived,
  updateAiAccount,
  updateSubject,
  updateTrackingPeriod,
  updateUserPreferences,
} from '../lib/firestoreStore';
import { getTodayLocalDateKey } from '../lib/calendar';
import { getPeriodStatus, sortPeriodsDescending } from '../lib/periods';

const LOCAL_THEME_KEY = 'proflow_theme';

function readInitialTheme(): ThemeMode {
  try {
    const stored = window.localStorage.getItem(LOCAL_THEME_KEY);
    if (stored === 'light' || stored === 'dark') {
      return stored;
    }
  } catch {
    // Ignore storage failures
  }
  return 'dark';
}

function applyThemeToDom(theme: ThemeMode): void {
  const root = document.documentElement;
  if (theme === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
  try {
    window.localStorage.setItem(LOCAL_THEME_KEY, theme);
  } catch {
    // Ignore storage failures
  }
}

export interface UnsavedGuardHandler {
  isDirty: boolean;
  saveChanges: () => Promise<void>;
  discardChanges: () => void;
}

interface ProflowContextValue {
  user: User | null;
  authReady: boolean;
  dataReady: boolean;
  authError: string | null;
  signingIn: boolean;
  profile: UserProfile | null;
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
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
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
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profileReady, setProfileReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [localTheme, setLocalTheme] = useState<ThemeMode>(readInitialTheme);
  const [periods, setPeriods] = useState<TrackingPeriod[]>([]);
  const [aiAccounts, setAiAccounts] = useState<AiAccount[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [dailyRecords, setDailyRecords] = useState<Record<string, DailyRecord>>({});
  const [firestoreError, setFirestoreError] = useState<Error | null>(null);

  const guardRef = useRef<UnsavedGuardHandler | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);

  if (firestoreError) {
    throw firestoreError;
  }

  useEffect(() => {
    void testConnection();
  }, []);

  const effectiveTheme: ThemeMode = profile?.theme ?? localTheme;

  useEffect(() => {
    applyThemeToDom(effectiveTheme);
  }, [effectiveTheme]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      setAuthError(null);

      if (!nextUser) {
        setProfile(null);
        setProfileReady(false);
        setPeriods([]);
        setAiAccounts([]);
        setSubjects([]);
        setDailyRecords({});
        return;
      }

      setProfileReady(false);
      try {
        const ensured = await ensureUserProfile(nextUser, readInitialTheme());
        await seedDefaultEntitiesIfNeeded(nextUser.uid, ensured);
        setProfile(ensured);
        setProfileReady(true);
      } catch (error) {
        setFirestoreError(error instanceof Error ? error : new Error(String(error)));
      }
    });

    return unsubscribe;
  }, []);

  const uid = user?.uid ?? null;

  useEffect(() => {
    if (!authReady || !uid || !profileReady) return;

    const userPath = `users/${uid}`;
    const unsubProfile = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          setProfile(snap.data() as UserProfile);
        }
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.GET, userPath);
        } catch (wrapped) {
          setFirestoreError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );

    const periodsPath = `users/${uid}/periods`;
    const periodsQuery = query(
      collection(db, 'users', uid, 'periods'),
      where('ownerId', '==', uid),
      limit(100)
    );
    const unsubPeriods = onSnapshot(
      periodsQuery,
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<TrackingPeriod, 'id'>),
        }));
        setPeriods(sortPeriodsDescending(list));
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, periodsPath);
        } catch (wrapped) {
          setFirestoreError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );

    const accountsPath = `users/${uid}/aiAccounts`;
    const accountsQuery = query(
      collection(db, 'users', uid, 'aiAccounts'),
      where('ownerId', '==', uid),
      limit(100)
    );
    const unsubAccounts = onSnapshot(
      accountsQuery,
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AiAccount, 'id'>),
        }));
        list.sort((a, b) => a.name.localeCompare(b.name));
        setAiAccounts(list);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, accountsPath);
        } catch (wrapped) {
          setFirestoreError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );

    const subjectsPath = `users/${uid}/subjects`;
    const subjectsQuery = query(
      collection(db, 'users', uid, 'subjects'),
      where('ownerId', '==', uid),
      limit(100)
    );
    const unsubSubjects = onSnapshot(
      subjectsQuery,
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Subject, 'id'>),
        }));
        list.sort((a, b) => a.name.localeCompare(b.name));
        setSubjects(list);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, subjectsPath);
        } catch (wrapped) {
          setFirestoreError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );

    const recordsPath = `users/${uid}/dailyRecords`;
    const recordsQuery = query(
      collection(db, 'users', uid, 'dailyRecords'),
      where('ownerId', '==', uid),
      limit(500)
    );
    const unsubRecords = onSnapshot(
      recordsQuery,
      (snapshot) => {
        const nextMap: Record<string, DailyRecord> = {};
        for (const d of snapshot.docs) {
          const data = d.data() as Partial<DailyRecord>;
          nextMap[d.id] = {
            id: d.id,
            ownerId: data.ownerId ?? uid,
            date: data.date ?? d.id,
            isRestDay: Boolean(data.isRestDay),
            aiStatuses: data.aiStatuses ?? {},
            studySubjectIds: Array.isArray(data.studySubjectIds) ? data.studySubjectIds : [],
            studyLabDsa: Boolean(data.studyLabDsa),
            studyLabNm: Boolean(data.studyLabNm),
            didRead: Boolean(data.didRead),
            notes: data.notes ?? '',
            createdAt: data.createdAt,
            updatedAt: data.updatedAt,
          };
        }
        setDailyRecords(nextMap);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, recordsPath);
        } catch (wrapped) {
          setFirestoreError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );

    return () => {
      unsubProfile();
      unsubPeriods();
      unsubAccounts();
      unsubSubjects();
      unsubRecords();
    };
  }, [authReady, uid, profileReady]);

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
  const effectiveCalendarType: CalendarType = profile?.calendarType ?? 'gregorian';

  const activePeriod = useMemo<TrackingPeriod | null>(() => {
    if (periods.length === 0) return null;
    const preferredId = profile?.activePeriodId;
    if (preferredId) {
      const match = periods.find((p) => p.id === preferredId);
      if (match) return match;
    }
    const current = periods.find((p) => getPeriodStatus(p, todayKey) === 'active');
    return current ?? periods[0] ?? null;
  }, [periods, profile?.activePeriodId, todayKey]);

  const signInWithGoogle = useCallback(async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to sign in with Google.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(msg);
      }
    } finally {
      setSigningIn(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    await firebaseSignOut(auth);
  }, []);

  const setTheme = useCallback(
    async (theme: ThemeMode) => {
      setLocalTheme(theme);
      applyThemeToDom(theme);
      if (uid && profileReady) {
        await updateUserPreferences(uid, { theme });
      }
    },
    [uid, profileReady]
  );

  const setCalendarType = useCallback(
    async (calendarType: CalendarType) => {
      if (!uid || !profileReady) return;
      await updateUserPreferences(uid, { calendarType });
    },
    [uid, profileReady]
  );

  const setActivePeriodId = useCallback(
    async (periodId: string) => {
      if (!uid || !profileReady) return;
      await updateUserPreferences(uid, { activePeriodId: periodId });
    },
    [uid, profileReady]
  );

  const addPeriod = useCallback(
    async (input: { name: string; startDate: string; endDate: string }) => {
      if (!uid) throw new Error('Must be signed in.');
      const newId = await createTrackingPeriod(uid, input);
      await updateUserPreferences(uid, { activePeriodId: newId });
      return newId;
    },
    [uid]
  );

  const editPeriod = useCallback(
    async (periodId: string, input: { name: string; startDate: string; endDate: string }) => {
      if (!uid) throw new Error('Must be signed in.');
      await updateTrackingPeriod(uid, periodId, input);
    },
    [uid]
  );

  const removePeriod = useCallback(
    async (periodId: string) => {
      if (!uid) throw new Error('Must be signed in.');
      await deleteTrackingPeriod(uid, periodId);
      if (profile?.activePeriodId === periodId) {
        const remaining = periods.filter((p) => p.id !== periodId);
        await updateUserPreferences(uid, {
          activePeriodId: remaining[0]?.id ?? '',
        });
      }
    },
    [uid, profile?.activePeriodId, periods]
  );

  const addAiAccount = useCallback(
    async (input: { name: string; provider: string; accentColor: AccentColor }) => {
      if (!uid) throw new Error('Must be signed in.');
      return createAiAccount(uid, input);
    },
    [uid]
  );

  const editAiAccount = useCallback(
    async (accountId: string, input: { name: string; provider: string; accentColor: AccentColor }) => {
      if (!uid) throw new Error('Must be signed in.');
      await updateAiAccount(uid, accountId, input);
    },
    [uid]
  );

  const toggleArchiveAiAccount = useCallback(
    async (accountId: string, archived: boolean) => {
      if (!uid) throw new Error('Must be signed in.');
      await setAiAccountArchived(uid, accountId, archived);
    },
    [uid]
  );

  const addSubject = useCallback(
    async (input: { name: string; targetHoursPerWeek: number; accentColor: AccentColor }) => {
      if (!uid) throw new Error('Must be signed in.');
      return createSubject(uid, input);
    },
    [uid]
  );

  const editSubject = useCallback(
    async (
      subjectId: string,
      input: { name: string; targetHoursPerWeek: number; accentColor: AccentColor }
    ) => {
      if (!uid) throw new Error('Must be signed in.');
      await updateSubject(uid, subjectId, input);
    },
    [uid]
  );

  const toggleArchiveSubject = useCallback(
    async (subjectId: string, archived: boolean) => {
      if (!uid) throw new Error('Must be signed in.');
      await setSubjectArchived(uid, subjectId, archived);
    },
    [uid]
  );

  const saveDailyRecords = useCallback(
    async (patches: DailyRecordPatch[]) => {
      if (!uid) throw new Error('Must be signed in.');
      await saveDailyRecordsBatch(uid, dailyRecords, patches);
    },
    [uid, dailyRecords]
  );

  const resetAllData = useCallback(async () => {
    if (!uid) throw new Error('Must be signed in.');
    await resetUserTrackingData(uid);
    setDailyRecords({});
    setPeriods([]);
  }, [uid]);

  const value = useMemo<ProflowContextValue>(
    () => ({
      user,
      authReady,
      dataReady: authReady && (!user || profileReady),
      authError,
      signingIn,
      profile,
      theme: effectiveTheme,
      calendarType: effectiveCalendarType,
      periods,
      activePeriod,
      aiAccounts,
      subjects,
      dailyRecords,
      todayKey,
      isDirty,
      registerUnsavedGuard,
      runWithUnsavedCheck,
      pendingNavigationAction: pendingAction,
      resolvePendingNavigation,
      signInWithGoogle,
      signOut,
      setTheme,
      setCalendarType,
      setActivePeriodId,
      addPeriod,
      editPeriod,
      removePeriod,
      addAiAccount,
      editAiAccount,
      toggleArchiveAiAccount,
      addSubject,
      editSubject,
      toggleArchiveSubject,
      saveDailyRecords,
      resetAllData,
    }),
    [
      user,
      authReady,
      profileReady,
      authError,
      signingIn,
      profile,
      effectiveTheme,
      effectiveCalendarType,
      periods,
      activePeriod,
      aiAccounts,
      subjects,
      dailyRecords,
      todayKey,
      isDirty,
      registerUnsavedGuard,
      runWithUnsavedCheck,
      pendingAction,
      resolvePendingNavigation,
      signInWithGoogle,
      signOut,
      setTheme,
      setCalendarType,
      setActivePeriodId,
      addPeriod,
      editPeriod,
      removePeriod,
      addAiAccount,
      editAiAccount,
      toggleArchiveAiAccount,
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
