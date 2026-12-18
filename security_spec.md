# PROFLOW Security Specification

## 1. Data Invariants
1. **Strict User Isolation**: Every document lives under `/users/{userId}` and belongs solely to that authenticated, email-verified user (`request.auth.uid == userId`). No user can read, list, create, update, or delete another user's profile, periods, AI accounts, study subjects, or daily records.
2. **PII Protection**: `/users/{userId}` stores email and displayName; `allow list` on `/users` is strictly forbidden (`false`), and `allow get` is restricted to `isOwner(userId)`.
3. **Immutability & Ownership Binding**: `uid` (on UserProfile) and `ownerId` (on subcollection documents) must equal `request.auth.uid` on create and cannot change on update. `createdAt` must equal `request.time` on create and remain immutable on update. `updatedAt` must equal `request.time` on both create and update.
4. **Orphan Prevention**: All subcollection documents (`periods`, `aiAccounts`, `subjects`, `dailyRecords`) require the parent `/users/{userId}` document to exist on create.
5. **Local Date Key & Range Integrity**: `TrackingPeriod.startDate` and `endDate` must match `^\d{4}-\d{2}-\d{2}$` (10 chars) and satisfy `startDate <= endDate`. `DailyRecord` document ID (`dateKey`) must match `^\d{4}-\d{2}-\d{2}$` and equal `incoming().date`.
6. **Archive History Integrity**: Archiving an AI account or study subject updates only `archived` and `updatedAt` (or name/color/target via explicit allowed actions), never modifying historical `dailyRecords`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Cross-User Profile Read/Write**: User B attempts `get` or `update` on `/users/userA`. -> `PERMISSION_DENIED`.
2. **Blanket User Enumeration (`list /users`)**: Authenticated user attempts `list` on `/users`. -> `PERMISSION_DENIED`.
3. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts to create `/users/{uid}`. -> `PERMISSION_DENIED`.
4. **Shadow Field Injection (Ghost Field)**: User creates a period with `{ ..., isAdmin: true }` or updates with `{ name: "X", role: "superuser" }`. -> `PERMISSION_DENIED`.
5. **Identity Spoofing on Subcollection Create**: User A creates `/users/userA/periods/p1` with `ownerId: "userB"`. -> `PERMISSION_DENIED`.
6. **Immutable Owner Mutation**: User A updates `/users/userA/subjects/s1` changing `ownerId` to `"userB"`. -> `PERMISSION_DENIED`.
7. **Timestamp Forgery**: User A creates a period with a backdated `createdAt` instead of `serverTimestamp()`. -> `PERMISSION_DENIED`.
8. **Path ID Poisoning**: User A attempts to write `/users/userA/periods/invalid$id!with*badchars` or a 300-char ID. -> `PERMISSION_DENIED`.
9. **Resource Exhaustion / String Overflow**: User A creates an AI account with a 500-character `name` (limit: 80). -> `PERMISSION_DENIED`.
10. **Inverted Period Date Range**: User A creates a period with `startDate: "2026-05-10"` and `endDate: "2026-05-01"`. -> `PERMISSION_DENIED`.
11. **Daily Record Date Key Mismatch**: User A writes `/users/userA/dailyRecords/2026-04-14` with `date: "2026-04-15"`. -> `PERMISSION_DENIED`.
12. **Type Poisoning on Whitelisted Update**: User A updates `theme` on `/users/userA` to `123` or `"neon-pink"` instead of `'dark' | 'light'`. -> `PERMISSION_DENIED`.
