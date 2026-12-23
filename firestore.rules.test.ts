// Firestore Security Rules Test Suite (Phase 0 TDD — Dirty Dozen Invariants)
// To execute locally with @firebase/rules-unit-testing against the Firestore emulator:
//   npm install -D @firebase/rules-unit-testing vitest
//   npx vitest run firestore.rules.test.ts

import { readFileSync } from 'node:fs';

export const DIRTY_DOZEN_TESTS = [
  {
    id: 1,
    name: 'Unauthenticated profile read is denied',
    path: 'users/userA',
    operation: 'get',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Cross-user PII read on /users/{userId} is denied',
    path: 'users/userA',
    operation: 'get',
    auth: { uid: 'userB', email: 'b@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Listing /users collection is denied',
    path: 'users',
    operation: 'list',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Unverified email write to /users/{userId} is denied',
    path: 'users/userA',
    operation: 'create',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: false },
    payload: {
      userId: 'userA',
      fullName: 'Alice',
      email: 'a@example.com',
      createdAt: 'REQUEST_TIME',
      updatedAt: 'REQUEST_TIME',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Shadow field (isAdmin) injection on profile create is denied',
    path: 'users/userA',
    operation: 'create',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: {
      userId: 'userA',
      fullName: 'Alice',
      email: 'a@example.com',
      isAdmin: true,
      createdAt: 'REQUEST_TIME',
      updatedAt: 'REQUEST_TIME',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Identity spoofing (ownerId mismatch) on studySets create is denied',
    path: 'users/userA/studySets/set1',
    operation: 'create',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: {
      id: 'set1',
      ownerId: 'userB',
      subject: 'Physics',
      language: 'en',
      sourceText: 'Force equals mass times acceleration.',
      createdAtIso: '2026-12-23T00:00:00.000Z',
      rapLines: ['a', 'b', 'c', 'd'],
      cheatSheet: ['1', '2', '3'],
      quiz: [{}, {}, {}],
      data: {},
      createdAt: 'REQUEST_TIME',
      updatedAt: 'REQUEST_TIME',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Invalid document ID characters (ID poisoning) is denied',
    path: 'users/userA/studySets/bad$id',
    operation: 'create',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Client-forged createdAt timestamp on quickNotes create is denied',
    path: 'users/userA/quickNotes/scratchpad',
    operation: 'create',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: {
      id: 'scratchpad',
      ownerId: 'userA',
      content: 'hello',
      createdAt: '2020-01-01T00:00:00.000Z',
      updatedAt: 'REQUEST_TIME',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Immutable ownerId/createdAt mutation on studySet update is denied',
    path: 'users/userA/studySets/set1',
    operation: 'update',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: { ownerId: 'userB' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Value poisoning (>10k chars) on quickNotes update is denied',
    path: 'users/userA/quickNotes/scratchpad',
    operation: 'update',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: { content: 'x'.repeat(10001), updatedAt: 'REQUEST_TIME' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Unbounded array (>120 activeDates) on telemetry write is denied',
    path: 'users/userA/meta/telemetry',
    operation: 'update',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: {
      activeDates: Array.from({ length: 121 }, (_, i) => `2026-01-${String((i % 28) + 1).padStart(2, '0')}`),
      updatedAt: 'REQUEST_TIME',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Orphaned subcollection write without parent /users/{userId} doc is denied',
    path: 'users/userNoProfile/studySets/set1',
    operation: 'create',
    auth: { uid: 'userNoProfile', email: 'np@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
] as const;

export function loadRulesText(): string {
  return readFileSync('firestore.rules', 'utf8');
}
