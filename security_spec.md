# Security Specification — Lumen Textbook Helper (Firestore)

## 1. Data Invariants
1. **Default Deny**: No path outside `/users/{userId}` and its explicit subcollections (`meta`, `studySets`, `assistantSessions`, `quickNotes`) is readable or writable.
2. **Owner-Only PII Isolation**: Every user profile (`/users/{userId}`) contains `email` and is readable/writable solely by `request.auth.uid == userId` (verified users only for writes). Cross-user `get` and all `list` queries on `/users` are denied.
3. **Parent Master Gate**: Every subcollection document (`meta`, `studySets`, `assistantSessions`, `quickNotes`) requires the parent `/users/{userId}` document to exist on create/write and checks `request.auth.uid == userId` plus `ownerId == request.auth.uid` (and `resource.data.ownerId == request.auth.uid` on `list` queries).
4. **Immutable Ownership & Timestamps**: `userId`/`ownerId`/`id` and `createdAt` cannot change after creation. `createdAt` must equal `request.time` on `create`, and `updatedAt` must equal `request.time` on `create` and `update`.
5. **Strict Schemas & Size Bounds**: Every document checks `keys().hasAll(...)` and `keys().hasOnly(...)` on create, `affectedKeys().hasOnly(...)` on update, `isValidId()` regex `^[a-zA-Z0-9_\-]+$` on path variables and ID fields, bounded `.size()` checks on every string and list, and native Firestore types (no JSON strings).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Profile Read**: Read `/users/userA` with `auth: null` -> `PERMISSION_DENIED`.
2. **Cross-User PII Leak**: User B reads `/users/userA` -> `PERMISSION_DENIED`.
3. **Users Collection Scraping**: User A lists `/users` -> `PERMISSION_DENIED`.
4. **Unverified Email Write**: User A with `email_verified: false` creates `/users/userA` -> `PERMISSION_DENIED`.
5. **Shadow/Ghost Field Injection**: User A creates `/users/userA` with extra field `isAdmin: true` -> `PERMISSION_DENIED`.
6. **Identity Spoofing on StudySet**: User A creates `/users/userA/studySets/set1` with `ownerId: "userB"` -> `PERMISSION_DENIED`.
7. **ID Poisoning**: User A creates `/users/userA/studySets/bad$id..with.chars` -> `PERMISSION_DENIED`.
8. **Client Timestamp Forgery**: User A creates `/users/userA/quickNotes/scratchpad` with hardcoded past `createdAt` instead of `request.time` -> `PERMISSION_DENIED`.
9. **Immutable Field Tampering**: User A updates `/users/userA/studySets/set1` modifying `createdAt` or `ownerId` -> `PERMISSION_DENIED`.
10. **Value Poisoning on Update**: User A updates `/users/userA/quickNotes/scratchpad` with `content` > 10,000 chars or a number instead of string -> `PERMISSION_DENIED`.
11. **Unbounded Array Bomb**: User A writes `/users/userA/assistantSessions/chat1` with 61 messages (limit 60) or `/users/userA/meta/telemetry` with 121 `activeDates` (limit 120) -> `PERMISSION_DENIED`.
12. **Orphaned Subcollection Write**: User A creates `/users/userA/studySets/set1` before `/users/userA` profile exists -> `PERMISSION_DENIED`.
