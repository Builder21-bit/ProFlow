/**
 * PROFLOW Firestore Security Rules Verification Suite (Dirty Dozen Specification)
 * Intended for execution with @firebase/rules-unit-testing against Firestore Emulator.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  actorUid: string | null;
  emailVerified: boolean;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_TESTS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Cross-user profile read',
    operation: 'get',
    path: 'users/userA',
    actorUid: 'userB',
    emailVerified: true,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Blanket user enumeration',
    operation: 'list',
    path: 'users',
    actorUid: 'userA',
    emailVerified: true,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Unverified email profile creation',
    operation: 'create',
    path: 'users/userA',
    actorUid: 'userA',
    emailVerified: false,
    payload: {
      uid: 'userA',
      email: 'a@example.com',
      displayName: 'User A',
      photoURL: '',
      theme: 'dark',
      calendarType: 'gregorian',
      activePeriodId: '',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Shadow field injection on period create',
    operation: 'create',
    path: 'users/userA/periods/p1',
    actorUid: 'userA',
    emailVerified: true,
    payload: {
      ownerId: 'userA',
      name: 'Q2 Sprint',
      startDate: '2026-04-14',
      endDate: '2026-05-14',
      isAdmin: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Identity spoofing on subcollection create',
    operation: 'create',
    path: 'users/userA/periods/p1',
    actorUid: 'userA',
    emailVerified: true,
    payload: {
      ownerId: 'userB',
      name: 'Spoofed',
      startDate: '2026-04-14',
      endDate: '2026-05-14',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Immutable ownerId mutation on update',
    operation: 'update',
    path: 'users/userA/subjects/s1',
    actorUid: 'userA',
    emailVerified: true,
    payload: {
      ownerId: 'userB',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Client-forged timestamp on create',
    operation: 'create',
    path: 'users/userA/periods/p2',
    actorUid: 'userA',
    emailVerified: true,
    payload: {
      ownerId: 'userA',
      name: 'Forged Time',
      startDate: '2026-04-14',
      endDate: '2026-05-14',
      createdAt: '2020-01-01T00:00:00Z',
      updatedAt: '2020-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Path ID poisoning with invalid characters',
    operation: 'create',
    path: 'users/userA/periods/bad$id*chars',
    actorUid: 'userA',
    emailVerified: true,
    payload: {
      ownerId: 'userA',
      name: 'Bad ID',
      startDate: '2026-04-14',
      endDate: '2026-05-14',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Oversized name string exhaustion (>80 chars)',
    operation: 'create',
    path: 'users/userA/aiAccounts/acc1',
    actorUid: 'userA',
    emailVerified: true,
    payload: {
      ownerId: 'userA',
      name: 'A'.repeat(150),
      provider: 'Gemini',
      accentColor: 'purple',
      archived: false,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Inverted period date range (startDate > endDate)',
    operation: 'create',
    path: 'users/userA/periods/p3',
    actorUid: 'userA',
    emailVerified: true,
    payload: {
      ownerId: 'userA',
      name: 'Backwards',
      startDate: '2026-05-20',
      endDate: '2026-05-01',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Daily record date key mismatch',
    operation: 'create',
    path: 'users/userA/dailyRecords/2026-04-14',
    actorUid: 'userA',
    emailVerified: true,
    payload: {
      ownerId: 'userA',
      date: '2026-04-15',
      notes: 'Mismatch',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Invalid enum value on theme update',
    operation: 'update',
    path: 'users/userA',
    actorUid: 'userA',
    emailVerified: true,
    payload: {
      theme: 'neon-pink',
    },
    expected: 'PERMISSION_DENIED',
  },
];
