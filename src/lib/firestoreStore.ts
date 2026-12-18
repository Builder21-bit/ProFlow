import type { User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  DEFAULT_AI_ACCOUNTS,
  DEFAULT_STUDY_SUBJECTS,
  SCHEMA_LIMITS,
  type AccentColor,
  type AiAccountStatus,
  type CalendarType,
  type DailyRecord,
  type DailyRecordPatch,
  type ThemeMode,
  type UserProfile,
} from '../types/proflow';
import { db, handleFirestoreError, OperationType } from './firebase';

function sanitizeString(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export async function ensureUserProfile(
  user: User,
  fallbackTheme: ThemeMode = 'dark'
): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);

  let snap;
  try {
    snap = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  const cleanDisplayName =
    sanitizeString(
      user.displayName || user.email?.split('@')[0] || 'PROFLOW User',
      SCHEMA_LIMITS.DISPLAY_NAME_MAX
    ) || 'PROFLOW User';
  const cleanEmail = sanitizeString(user.email || '', SCHEMA_LIMITS.EMAIL_MAX);
  const cleanPhotoUrl = user.photoURL
    ? sanitizeString(user.photoURL, SCHEMA_LIMITS.PHOTO_URL_MAX)
    : undefined;

  if (!snap.exists()) {
    const newProfilePayload: Record<string, unknown> = {
      uid: user.uid,
      email: cleanEmail,
      displayName: cleanDisplayName,
      theme: fallbackTheme,
      calendarType: 'gregorian' as CalendarType,
      activePeriodId: '',
      defaultsSeeded: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (cleanPhotoUrl) {
      newProfilePayload.photoURL = cleanPhotoUrl;
    }

    try {
      await setDoc(ref, newProfilePayload);
      const createdSnap = await getDoc(ref);
      return createdSnap.data() as UserProfile;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  const existing = snap.data() as UserProfile;
  const needsProfileSync =
    existing.displayName !== cleanDisplayName ||
    (cleanPhotoUrl && existing.photoURL !== cleanPhotoUrl);

  if (needsProfileSync) {
    const updates: Record<string, unknown> = {
      displayName: cleanDisplayName,
      updatedAt: serverTimestamp(),
    };
    if (cleanPhotoUrl) {
      updates.photoURL = cleanPhotoUrl;
    }
    try {
      await updateDoc(ref, updates);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  return existing;
}

export async function seedDefaultEntitiesIfNeeded(
  uid: string,
  profile: UserProfile
): Promise<void> {
  if (profile.defaultsSeeded) return;

  const accountsRef = collection(db, 'users', uid, 'aiAccounts');
  const subjectsRef = collection(db, 'users', uid, 'subjects');

  let accountsEmpty = false;
  let subjectsEmpty = false;

  try {
    const accSnap = await getDocs(query(accountsRef, where('ownerId', '==', uid), limit(1)));
    accountsEmpty = accSnap.empty;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${uid}/aiAccounts`);
  }

  try {
    const subjSnap = await getDocs(query(subjectsRef, where('ownerId', '==', uid), limit(1)));
    subjectsEmpty = subjSnap.empty;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${uid}/subjects`);
  }

  const batch = writeBatch(db);

  if (accountsEmpty) {
    for (const acc of DEFAULT_AI_ACCOUNTS) {
      const ref = doc(accountsRef);
      batch.set(ref, {
        ownerId: uid,
        name: acc.name,
        provider: acc.provider,
        accentColor: acc.accentColor,
        archived: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  }

  if (subjectsEmpty) {
    for (const subj of DEFAULT_STUDY_SUBJECTS) {
      const ref = doc(subjectsRef);
      batch.set(ref, {
        ownerId: uid,
        name: subj.name,
        targetHoursPerWeek: subj.targetHoursPerWeek,
        accentColor: subj.accentColor,
        archived: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  }

  batch.update(doc(db, 'users', uid), {
    defaultsSeeded: true,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}

export async function updateUserPreferences(
  uid: string,
  updates: Partial<Pick<UserProfile, 'theme' | 'calendarType' | 'activePeriodId'>>
): Promise<void> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (updates.theme !== undefined) payload.theme = updates.theme;
  if (updates.calendarType !== undefined) payload.calendarType = updates.calendarType;
  if (updates.activePeriodId !== undefined) {
    payload.activePeriodId = updates.activePeriodId;
  }

  try {
    await updateDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createTrackingPeriod(
  uid: string,
  input: { name: string; startDate: string; endDate: string }
): Promise<string> {
  const path = `users/${uid}/periods`;
  const cleanName = sanitizeString(input.name, SCHEMA_LIMITS.PERIOD_NAME_MAX);
  if (!cleanName) {
    throw new Error('Period name cannot be empty.');
  }
  if (
    !SCHEMA_LIMITS.DATE_KEY_REGEX.test(input.startDate) ||
    !SCHEMA_LIMITS.DATE_KEY_REGEX.test(input.endDate)
  ) {
    throw new Error('Dates must follow YYYY-MM-DD format.');
  }
  if (input.startDate > input.endDate) {
    throw new Error('Start date cannot be after end date.');
  }

  try {
    const docRef = await addDoc(collection(db, 'users', uid, 'periods'), {
      ownerId: uid,
      name: cleanName,
      startDate: input.startDate,
      endDate: input.endDate,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTrackingPeriod(
  uid: string,
  periodId: string,
  input: { name: string; startDate: string; endDate: string }
): Promise<void> {
  const path = `users/${uid}/periods/${periodId}`;
  const cleanName = sanitizeString(input.name, SCHEMA_LIMITS.PERIOD_NAME_MAX);
  if (!cleanName) {
    throw new Error('Period name cannot be empty.');
  }
  if (
    !SCHEMA_LIMITS.DATE_KEY_REGEX.test(input.startDate) ||
    !SCHEMA_LIMITS.DATE_KEY_REGEX.test(input.endDate)
  ) {
    throw new Error('Dates must follow YYYY-MM-DD format.');
  }
  if (input.startDate > input.endDate) {
    throw new Error('Start date cannot be after end date.');
  }

  try {
    await updateDoc(doc(db, 'users', uid, 'periods', periodId), {
      name: cleanName,
      startDate: input.startDate,
      endDate: input.endDate,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTrackingPeriod(uid: string, periodId: string): Promise<void> {
  const path = `users/${uid}/periods/${periodId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'periods', periodId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createAiAccount(
  uid: string,
  input: { name: string; provider: string; accentColor: AccentColor }
): Promise<string> {
  const path = `users/${uid}/aiAccounts`;
  const cleanName = sanitizeString(input.name, SCHEMA_LIMITS.ACCOUNT_NAME_MAX);
  const cleanProvider = sanitizeString(input.provider, SCHEMA_LIMITS.PROVIDER_MAX);
  if (!cleanName || !cleanProvider) {
    throw new Error('Account name and provider are required.');
  }

  try {
    const docRef = await addDoc(collection(db, 'users', uid, 'aiAccounts'), {
      ownerId: uid,
      name: cleanName,
      provider: cleanProvider,
      accentColor: input.accentColor,
      archived: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateAiAccount(
  uid: string,
  accountId: string,
  input: { name: string; provider: string; accentColor: AccentColor }
): Promise<void> {
  const path = `users/${uid}/aiAccounts/${accountId}`;
  const cleanName = sanitizeString(input.name, SCHEMA_LIMITS.ACCOUNT_NAME_MAX);
  const cleanProvider = sanitizeString(input.provider, SCHEMA_LIMITS.PROVIDER_MAX);
  if (!cleanName || !cleanProvider) {
    throw new Error('Account name and provider are required.');
  }

  try {
    await updateDoc(doc(db, 'users', uid, 'aiAccounts', accountId), {
      name: cleanName,
      provider: cleanProvider,
      accentColor: input.accentColor,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function setAiAccountArchived(
  uid: string,
  accountId: string,
  archived: boolean
): Promise<void> {
  const path = `users/${uid}/aiAccounts/${accountId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'aiAccounts', accountId), {
      archived,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createSubject(
  uid: string,
  input: { name: string; targetHoursPerWeek: number; accentColor: AccentColor }
): Promise<string> {
  const path = `users/${uid}/subjects`;
  const cleanName = sanitizeString(input.name, SCHEMA_LIMITS.SUBJECT_NAME_MAX);
  if (!cleanName) {
    throw new Error('Subject name is required.');
  }
  const clampedHours = Math.min(
    SCHEMA_LIMITS.SUBJECT_HOURS_MAX,
    Math.max(SCHEMA_LIMITS.SUBJECT_HOURS_MIN, Number(input.targetHoursPerWeek) || 0)
  );

  try {
    const docRef = await addDoc(collection(db, 'users', uid, 'subjects'), {
      ownerId: uid,
      name: cleanName,
      targetHoursPerWeek: clampedHours,
      accentColor: input.accentColor,
      archived: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSubject(
  uid: string,
  subjectId: string,
  input: { name: string; targetHoursPerWeek: number; accentColor: AccentColor }
): Promise<void> {
  const path = `users/${uid}/subjects/${subjectId}`;
  const cleanName = sanitizeString(input.name, SCHEMA_LIMITS.SUBJECT_NAME_MAX);
  if (!cleanName) {
    throw new Error('Subject name is required.');
  }
  const clampedHours = Math.min(
    SCHEMA_LIMITS.SUBJECT_HOURS_MAX,
    Math.max(SCHEMA_LIMITS.SUBJECT_HOURS_MIN, Number(input.targetHoursPerWeek) || 0)
  );

  try {
    await updateDoc(doc(db, 'users', uid, 'subjects', subjectId), {
      name: cleanName,
      targetHoursPerWeek: clampedHours,
      accentColor: input.accentColor,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function setSubjectArchived(
  uid: string,
  subjectId: string,
  archived: boolean
): Promise<void> {
  const path = `users/${uid}/subjects/${subjectId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'subjects', subjectId), {
      archived,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

function sanitizeAiStatuses(
  statuses: Record<string, AiAccountStatus> | undefined
): Record<string, AiAccountStatus> {
  if (!statuses) return {};
  const result: Record<string, AiAccountStatus> = {};
  const entries = Object.entries(statuses).slice(0, 50);
  for (const [accountId, status] of entries) {
    if (
      SCHEMA_LIMITS.ID_REGEX.test(accountId) &&
      (status === 'building' || status === 'pending' || status === 'idle')
    ) {
      result[accountId] = status;
    }
  }
  return result;
}

function sanitizeSubjectIds(ids: string[] | undefined): string[] {
  if (!ids) return [];
  const unique = new Set<string>();
  for (const id of ids) {
    if (SCHEMA_LIMITS.ID_REGEX.test(id) && id.length <= 128) {
      unique.add(id);
      if (unique.size >= 50) break;
    }
  }
  return Array.from(unique);
}

export async function saveDailyRecordsBatch(
  uid: string,
  existingRecords: Record<string, DailyRecord>,
  patches: DailyRecordPatch[]
): Promise<void> {
  if (patches.length === 0) return;

  const CHUNK_SIZE = 400;
  for (let i = 0; i < patches.length; i += CHUNK_SIZE) {
    const chunk = patches.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);

    for (const patch of chunk) {
      if (!SCHEMA_LIMITS.DATE_KEY_REGEX.test(patch.date)) {
        throw new Error(`Invalid date key: ${patch.date}`);
      }

      const ref = doc(db, 'users', uid, 'dailyRecords', patch.date);
      const existing = existingRecords[patch.date];

      if (existing) {
        const updatePayload: Record<string, unknown> = {
          updatedAt: serverTimestamp(),
        };
        if (patch.isRestDay !== undefined) {
          updatePayload.isRestDay = Boolean(patch.isRestDay);
        }
        if (patch.aiStatuses !== undefined) {
          updatePayload.aiStatuses = sanitizeAiStatuses(patch.aiStatuses);
        }
        if (patch.studySubjectIds !== undefined) {
          updatePayload.studySubjectIds = sanitizeSubjectIds(patch.studySubjectIds);
        }
        if (patch.studyLabDsa !== undefined) {
          updatePayload.studyLabDsa = Boolean(patch.studyLabDsa);
        }
        if (patch.studyLabNm !== undefined) {
          updatePayload.studyLabNm = Boolean(patch.studyLabNm);
        }
        if (patch.didRead !== undefined) {
          updatePayload.didRead = Boolean(patch.didRead);
        }
        if (patch.notes !== undefined) {
          updatePayload.notes = sanitizeString(patch.notes, SCHEMA_LIMITS.NOTES_MAX);
        }
        batch.update(ref, updatePayload);
      } else {
        batch.set(ref, {
          ownerId: uid,
          date: patch.date,
          isRestDay: Boolean(patch.isRestDay ?? false),
          aiStatuses: sanitizeAiStatuses(patch.aiStatuses),
          studySubjectIds: sanitizeSubjectIds(patch.studySubjectIds),
          studyLabDsa: Boolean(patch.studyLabDsa ?? false),
          studyLabNm: Boolean(patch.studyLabNm ?? false),
          didRead: Boolean(patch.didRead ?? false),
          notes: sanitizeString(patch.notes ?? '', SCHEMA_LIMITS.NOTES_MAX),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${uid}/dailyRecords`);
    }
  }
}

export async function resetUserTrackingData(uid: string): Promise<void> {
  const deleteCollectionInBatches = async (subcollection: 'dailyRecords' | 'periods') => {
    const path = `users/${uid}/${subcollection}`;
    const colRef = collection(db, 'users', uid, subcollection);

    while (true) {
      let snap;
      try {
        snap = await getDocs(query(colRef, where('ownerId', '==', uid), limit(400)));
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, path);
      }

      if (snap.empty) {
        break;
      }

      const batch = writeBatch(db);
      for (const docSnap of snap.docs) {
        batch.delete(docSnap.ref);
      }

      try {
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }

      if (snap.size < 400) {
        break;
      }
    }
  };

  await deleteCollectionInBatches('dailyRecords');
  await deleteCollectionInBatches('periods');
  await updateUserPreferences(uid, { activePeriodId: '' });
}

